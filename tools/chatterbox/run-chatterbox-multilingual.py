#!/usr/bin/env python3
"""Generate Korean WAV files with Chatterbox Multilingual.

Node scripts own queueing, approval, and MP3 conversion. This runner only
loads the model once and writes WAV files for one item or a batch.
"""

from __future__ import annotations

import argparse
import inspect
import json
import random
import sys
import time
import traceback
from pathlib import Path
from typing import Any

import torch
import torchaudio as ta


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Donggri Chatterbox Multilingual file inference")
    parser.add_argument("--batch-json")
    parser.add_argument("--txt-path")
    parser.add_argument("--output-wav")
    parser.add_argument("--audio-prompt-path")
    parser.add_argument("--language-id", default="ko")
    parser.add_argument("--model-version", default="v2", choices=["v2", "v3"])
    parser.add_argument("--device", default="auto", choices=["auto", "cuda", "cpu", "mps"])
    parser.add_argument("--exaggeration", type=float, default=0.5)
    parser.add_argument("--cfg-weight", type=float, default=0.45)
    parser.add_argument("--temperature", type=float, default=0.65)
    parser.add_argument("--seed", type=int, default=0)
    return parser.parse_args()


def select_device(requested: str) -> str:
    if requested != "auto":
        return requested
    if torch.cuda.is_available():
        return "cuda"
    if getattr(torch.backends, "mps", None) and torch.backends.mps.is_available():
        return "mps"
    return "cpu"


def load_targets(args: argparse.Namespace) -> list[dict[str, Any]]:
    if args.batch_json:
        batch_path = Path(args.batch_json).resolve()
        if not batch_path.exists():
            raise FileNotFoundError(f"Batch JSON not found: {batch_path}")
        payload = json.loads(batch_path.read_text(encoding="utf-8"))
        targets = payload.get("items", payload if isinstance(payload, list) else [])
        if not isinstance(targets, list) or not targets:
            raise ValueError(f"Batch JSON has no items: {batch_path}")
        return targets

    missing = [name for name in ["txt_path", "output_wav"] if not getattr(args, name)]
    if missing:
        raise ValueError(f"Missing required single-file args: {', '.join(missing)}")

    return [
        {
            "id": Path(args.output_wav).stem,
            "txt_path": args.txt_path,
            "output_wav": args.output_wav,
            "audio_prompt_path": args.audio_prompt_path,
            "language_id": args.language_id,
            "exaggeration": args.exaggeration,
            "cfg_weight": args.cfg_weight,
            "temperature": args.temperature,
            "seed": args.seed,
        }
    ]


def load_model(device: str, model_version: str):
    from chatterbox.mtl_tts import ChatterboxMultilingualTTS  # noqa: PLC0415
    import perth  # noqa: PLC0415

    if getattr(perth, "PerthImplicitWatermarker", None) is None:
        perth.PerthImplicitWatermarker = perth.DummyWatermarker

    try:
        return ChatterboxMultilingualTTS.from_pretrained(device=device, t3_model=model_version)
    except TypeError:
        if model_version != "v2":
            raise
        return ChatterboxMultilingualTTS.from_pretrained(device=device)


def supported_kwargs(model: Any, target: dict[str, Any]) -> dict[str, Any]:
    params = inspect.signature(model.generate).parameters
    candidates = {
        "language_id": target.get("language_id") or "ko",
        "audio_prompt_path": target.get("audio_prompt_path") or None,
        "exaggeration": float(target.get("exaggeration", 0.5)),
        "cfg_weight": float(target.get("cfg_weight", 0.45)),
        "temperature": float(target.get("temperature", 0.65)),
    }
    return {key: value for key, value in candidates.items() if key in params and value is not None}


def set_seed(seed: int) -> None:
    if seed <= 0:
        return
    random.seed(seed)
    torch.manual_seed(seed)
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(seed)


def save_wav(file_path: Path, wav: Any, sample_rate: int) -> None:
    if isinstance(wav, tuple):
        wav = wav[0]
    if not torch.is_tensor(wav):
        wav = torch.as_tensor(wav)
    wav = wav.detach().cpu()
    if wav.ndim == 1:
        wav = wav.unsqueeze(0)
    file_path.parent.mkdir(parents=True, exist_ok=True)
    ta.save(str(file_path), wav, sample_rate)


def main() -> int:
    args = parse_args()
    targets = load_targets(args)
    device = select_device(args.device)
    started_at = time.time()

    print(
        json.dumps(
            {
                "status": "loading",
                "provider": f"chatterbox-multilingual-{args.model_version}",
                "device": device,
                "targets": len(targets),
            },
            ensure_ascii=False,
        ),
        flush=True,
    )

    model = load_model(device, args.model_version)
    sample_rate = int(getattr(model, "sr", 24000))
    completed = []

    for index, target in enumerate(targets, start=1):
        target_id = target.get("id") or Path(target["output_wav"]).stem
        txt_path = Path(target["txt_path"]).resolve()
        output_wav = Path(target["output_wav"]).resolve()
        if not txt_path.exists():
            raise FileNotFoundError(f"Input text file not found for {target_id}: {txt_path}")

        text = txt_path.read_text(encoding="utf-8").strip()
        if not text:
            raise ValueError(f"Input text file is empty for {target_id}: {txt_path}")

        audio_prompt = target.get("audio_prompt_path")
        if audio_prompt and not Path(audio_prompt).exists():
            raise FileNotFoundError(f"Reference audio not found for {target_id}: {audio_prompt}")

        seed = int(target.get("seed") or args.seed or 0)
        set_seed(seed)

        generate_kwargs = supported_kwargs(model, target)
        print(
            json.dumps(
                {
                    "status": "generating",
                    "index": index,
                    "total": len(targets),
                    "id": target_id,
                    "language_id": generate_kwargs.get("language_id"),
                    "has_reference_audio": bool(generate_kwargs.get("audio_prompt_path")),
                    "output_wav": str(output_wav),
                },
                ensure_ascii=False,
            ),
            flush=True,
        )

        with torch.inference_mode():
            wav = model.generate(text, **generate_kwargs)

        save_wav(output_wav, wav, sample_rate)
        completed.append({"id": target_id, "output_wav": str(output_wav)})
        print(
            json.dumps({"status": "completed_item", "id": target_id, "output_wav": str(output_wav)}, ensure_ascii=False),
            flush=True,
        )

    print(
        json.dumps(
            {
                "status": "completed",
                "completed": len(completed),
                "items": completed,
                "elapsed_seconds": round(time.time() - started_at, 3),
            },
            ensure_ascii=False,
        ),
        flush=True,
    )
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as exc:  # noqa: BLE001
        print(
            json.dumps(
                {
                    "status": "failed",
                    "error": str(exc),
                    "traceback": traceback.format_exc(limit=8),
                },
                ensure_ascii=False,
            ),
            file=sys.stderr,
            flush=True,
        )
        raise SystemExit(1)
