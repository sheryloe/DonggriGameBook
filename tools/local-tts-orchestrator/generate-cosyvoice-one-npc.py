from __future__ import annotations

import argparse
import gc
import hashlib
import json
import os
import re
import shutil
import sys
import traceback
from datetime import datetime, timezone
from pathlib import Path


APPROVAL_ID = "APR-DGB-LOCAL-TRIVOICE-ONE-NPC-002"
JOB_ID = "e1c1cb10bfc0b5196b39"
ENGINE_ID = "cosyvoice3-0.5b"
SEED = 51022
SPEED = 1.0

ROOT = Path(__file__).resolve().parents[2]
LINE_LOCK = ROOT / "docs" / "ops" / "PART1_TTS_DIALOGUE_LINE_LOCK.json"
SOURCE_HOME = Path(r"F:\DonggriPlatform_Asset\tools\voice\CosyVoice3-P1-v1\source")
MODEL_HOME = Path(r"E:\DonggriPlatform_Asset\models\tts\Fun-CosyVoice3-0.5B-2512\29e01c4e8d000f4bcd70751be16fa94bf3d85a18")
ASR_HOME = Path(r"E:\DonggriPlatform_Asset\models\asr\openai-whisper-small\973afd24965f72e36ca33b3055d56a652f456b4d")
REFERENCE = Path(r"E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-12\p1-four-layer-refactor\20260812T230432+0900-02\snapshot\repo\private\reference\audio\voices\yoon_haein.wav")
REFERENCE_SHA256 = "6756688ce8a031ae971ac0297916b17dbd1425cc0f4e3a6b0fa96f754bc4206b"

TEXT = "기록을 건질지 사람부터 찾을지, 안에 들어가면 바로 정해야 해."
TEXT_SHA256 = "c0bfc2cc794ca10846895109ce6a577479f3b9221819b36d1d7626752fd3f85b"
POINTER = "CH01/EV_CH01_BRIEFING/EV_CH01_BRIEFING_lit_dialogue/L2"
INSTRUCTION = (
    "You are a helpful assistant. Speak in Korean as Yoon Hae-in, a female field-radio "
    "operator in her early thirties. Use a low restrained close-mic voice with controlled "
    "urgency and slightly short breath. Deliver the first contrast analytically, then land "
    "the final decision as an immediate field command. Natural and realistic; never bright, "
    "commercial, robotic, heroic, or theatrical.<|endofprompt|>"
)

OUTPUT = Path(r"F:\DonggriPlatform_Asset\runtime\DonggrolGameBook\tts-orchestrator\trivoice-v1\ch01\yoon_haein\002\cosyvoice3-0.5b\e1c1cb10bfc0b5196b39.wav")
RESULT = OUTPUT.with_suffix(".result.json")
ATTEMPTS = OUTPUT.parent / "attempts"

MODEL_FILES = {
    "CosyVoice-BlankEN/config.json": 659,
    "CosyVoice-BlankEN/generation_config.json": 242,
    "CosyVoice-BlankEN/merges.txt": 1_402_109,
    "CosyVoice-BlankEN/model.safetensors": 988_097_824,
    "CosyVoice-BlankEN/tokenizer_config.json": 1_287,
    "CosyVoice-BlankEN/vocab.json": 2_776_833,
    "campplus.onnx": 28_303_423,
    "config.json": 2,
    "configuration.json": 47,
    "cosyvoice3.yaml": 6_934,
    "flow.pt": 1_329_116_148,
    "hift.pt": 83_202_622,
    "llm.pt": 2_024_669_519,
    "speech_tokenizer_v3.onnx": 969_451_503,
}


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(4 * 1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def normalize_transcript(text: str) -> str:
    return re.sub(r"[^0-9a-z가-힣]", "", text.lower())


def write_json_exclusive(path: Path, value: dict[str, object]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("x", encoding="utf-8", newline="\n") as handle:
        json.dump(value, handle, ensure_ascii=False, indent=2)
        handle.write("\n")


def write_wav_exclusive(path: Path, audio, sample_rate: int, sf) -> None:
    import numpy as np

    path.parent.mkdir(parents=True, exist_ok=True)
    if path.exists():
        raise RuntimeError(f"output_already_exists:{path}")
    part = path.with_name(path.name + ".part")
    if part.exists():
        raise RuntimeError(f"output_partial_exists:{part}")
    array = np.asarray(audio, dtype=np.float32).reshape(-1)
    if not array.size or int(np.count_nonzero(~np.isfinite(array))):
        raise RuntimeError("invalid_generated_waveform")
    peak = float(np.max(np.abs(array)))
    if peak <= 0:
        raise RuntimeError("silent_generated_waveform")
    array = array * (0.891250938 / peak)
    fade_samples = min(int(sample_rate * 0.005), array.size // 2)
    if fade_samples:
        fade = np.linspace(0.0, 1.0, fade_samples, dtype=np.float32)
        array[:fade_samples] *= fade
        array[-fade_samples:] *= fade[::-1]
    sf.write(str(part), array, sample_rate, subtype="PCM_16", format="WAV")
    os.rename(part, path)


def wav_metrics(path: Path, sf) -> dict[str, object]:
    import numpy as np

    audio, rate = sf.read(str(path), dtype="float32", always_2d=True)
    mono = audio[:, 0]
    absolute = np.abs(mono)
    active = np.flatnonzero(absolute >= 0.005)
    duration = float(len(mono) / rate)
    metrics = {
        "path": str(path),
        "bytes": path.stat().st_size,
        "sha256": sha256(path),
        "duration_seconds": duration,
        "sample_rate": int(rate),
        "channels": int(audio.shape[1]),
        "peak": float(absolute.max()) if absolute.size else 0.0,
        "clipped_samples": int(np.count_nonzero(absolute >= 0.999)),
        "leading_silence_seconds": float(active[0] / rate) if active.size else duration,
        "trailing_silence_seconds": float((len(mono) - 1 - active[-1]) / rate) if active.size else duration,
    }
    metrics["passed"] = bool(
        rate == 24_000
        and audio.shape[1] == 1
        and 2.0 <= duration <= 30.0
        and metrics["clipped_samples"] == 0
        and metrics["leading_silence_seconds"] < 1.5
        and metrics["trailing_silence_seconds"] < 2.0
    )
    return metrics


def validate_authorities() -> dict[str, object]:
    if hashlib.sha256(TEXT.encode("utf-8")).hexdigest() != TEXT_SHA256:
        raise RuntimeError("embedded_text_hash_failed")
    lock = json.loads(LINE_LOCK.read_text(encoding="utf-8"))
    entries = [entry for entry in lock.get("entries", []) if entry.get("ordinal") == 2]
    if len(entries) != 1:
        raise RuntimeError("locked_line_missing_or_duplicated")
    entry = entries[0]
    expected = {
        "pointer": POINTER,
        "speaker_id": "npc_yoon_haein",
        "speaker_label": "윤해인",
        "transcript": TEXT,
        "transcript_sha256": TEXT_SHA256,
    }
    for key, value in expected.items():
        if entry.get(key) != value:
            raise RuntimeError(f"locked_line_drift:{key}")
    if not REFERENCE.is_file() or sha256(REFERENCE) != REFERENCE_SHA256:
        raise RuntimeError("reference_missing_or_hash_drift")
    if not SOURCE_HOME.is_dir() or not MODEL_HOME.is_dir() or not ASR_HOME.is_dir():
        raise RuntimeError("local_dependency_missing")
    drift = []
    for relative, expected_bytes in MODEL_FILES.items():
        path = MODEL_HOME / relative
        if not path.is_file() or path.stat().st_size != expected_bytes:
            drift.append(relative)
    if drift:
        raise RuntimeError(f"model_manifest_drift:{','.join(drift)}")
    if OUTPUT.exists() or RESULT.exists():
        raise RuntimeError("candidate_or_result_already_exists")
    if not str(OUTPUT).startswith(str(Path(r"F:\DonggriPlatform_Asset\runtime\DonggrolGameBook\tts-orchestrator\trivoice-v1"))):
        raise RuntimeError("output_boundary_failed")
    return {
        "line_lock": str(LINE_LOCK),
        "text_sha256": TEXT_SHA256,
        "reference": str(REFERENCE),
        "reference_sha256": REFERENCE_SHA256,
        "model": str(MODEL_HOME),
        "asr": str(ASR_HOME),
        "output": str(OUTPUT),
    }


def build_plan() -> dict[str, object]:
    authorities = validate_authorities()
    return {
        "schema": "donggrol.local_tts_one_npc.v1",
        "mode": "plan",
        "approval_id": APPROVAL_ID,
        "job_id": JOB_ID,
        "engine_id": ENGINE_ID,
        "speaker_id": "npc_yoon_haein",
        "speaker_label": "윤해인",
        "ordinal": 2,
        "pointer": POINTER,
        "text": TEXT,
        "instruction": INSTRUCTION,
        "seed": SEED,
        "speed": SPEED,
        "authorities": authorities,
        "runtime_promotion_authorized": False,
        "writes_performed": False,
    }


def generate() -> dict[str, object]:
    authorities = validate_authorities()
    os.environ["HF_HUB_OFFLINE"] = "1"
    os.environ["TRANSFORMERS_OFFLINE"] = "1"
    os.environ["HF_DATASETS_OFFLINE"] = "1"
    os.environ["MODELSCOPE_CACHE"] = str(Path(r"F:\DonggriPlatform_Asset\tools\voice\CosyVoice3-P1-v1\cache\modelscope"))
    sys.path.insert(0, str(SOURCE_HOME))
    sys.path.insert(0, str(SOURCE_HOME / "third_party" / "Matcha-TTS"))
    sys.modules["wetext"] = None

    import soundfile as sf
    import torch
    from cosyvoice.cli.cosyvoice import AutoModel
    from cosyvoice.utils.common import set_all_random_seed
    from transformers import pipeline

    if not torch.cuda.is_available():
        raise RuntimeError("cuda_unavailable_no_fallback")

    attempt_id = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%fZ") + f"-{JOB_ID}"
    attempt_dir = ATTEMPTS / attempt_id
    attempt_dir.mkdir(parents=True, exist_ok=False)
    started = now_iso()
    try:
        reference_audio, reference_rate = sf.read(str(REFERENCE), dtype="float32", always_2d=True)
        reference_slice = attempt_dir / "yoon_haein.prompt8s.wav"
        write_wav_exclusive(reference_slice, reference_audio[: min(len(reference_audio), reference_rate * 8), 0], int(reference_rate), sf)

        print(f"[GENERATE] job={JOB_ID} speaker=윤해인 seed={SEED}", flush=True)
        model = AutoModel(model_dir=str(MODEL_HOME), fp16=False)
        set_all_random_seed(SEED)
        chunks = []
        for output in model.inference_instruct2(
            TEXT,
            INSTRUCTION,
            str(reference_slice),
            stream=False,
            speed=SPEED,
            text_frontend=False,
        ):
            chunks.append(output["tts_speech"].detach().float().cpu())
        if not chunks:
            raise RuntimeError("no_audio_generated")
        generated = torch.cat(chunks, dim=1).squeeze().numpy()
        attempt_wav = attempt_dir / f"{JOB_ID}.wav"
        write_wav_exclusive(attempt_wav, generated, 24_000, sf)
        metrics = wav_metrics(attempt_wav, sf)
        if not metrics["passed"]:
            raise RuntimeError("mechanical_audio_gate_failed")

        del model
        gc.collect()
        torch.cuda.empty_cache()

        print("[QA] local Whisper-small transcript check", flush=True)
        asr = pipeline(
            "automatic-speech-recognition",
            model=str(ASR_HOME),
            tokenizer=str(ASR_HOME),
            feature_extractor=str(ASR_HOME),
            device=-1,
            torch_dtype=torch.float32,
        )
        audio, rate = sf.read(str(attempt_wav), dtype="float32", always_2d=True)
        transcript = asr(
            {"array": audio[:, 0], "sampling_rate": int(rate)},
            generate_kwargs={"language": "ko", "task": "transcribe"},
            return_timestamps=True,
        )["text"].strip()
        transcript_exact = normalize_transcript(transcript) == normalize_transcript(TEXT)

        OUTPUT.parent.mkdir(parents=True, exist_ok=True)
        with attempt_wav.open("rb") as source, OUTPUT.open("xb") as destination:
            shutil.copyfileobj(source, destination, length=4 * 1024 * 1024)
        final_metrics = wav_metrics(OUTPUT, sf)
        result = {
            "schema": "donggrol.local_tts_one_npc.v1",
            "status": "candidate_generated_pending_human_listening" if transcript_exact else "candidate_generated_transcript_gate_failed",
            "approval_id": APPROVAL_ID,
            "job_id": JOB_ID,
            "engine_id": ENGINE_ID,
            "speaker_id": "npc_yoon_haein",
            "speaker_label": "윤해인",
            "ordinal": 2,
            "pointer": POINTER,
            "text": TEXT,
            "text_sha256": TEXT_SHA256,
            "instruction": INSTRUCTION,
            "seed": SEED,
            "speed": SPEED,
            "authorities": authorities,
            "reference_slice": {"path": str(reference_slice), "sha256": sha256(reference_slice)},
            "audio": final_metrics,
            "asr": {"model": str(ASR_HOME), "transcript": transcript, "normalized_exact_match": transcript_exact},
            "human_listening_approved": False,
            "runtime_promotion_authorized": False,
            "attempt_dir": str(attempt_dir),
            "started_at": started,
            "completed_at": now_iso(),
        }
        write_json_exclusive(RESULT, result)
        write_json_exclusive(attempt_dir / "result.json", result)
        print(json.dumps(result, ensure_ascii=False, indent=2), flush=True)
        return result
    except Exception as exc:
        failure = {
            "schema": "donggrol.local_tts_one_npc.v1",
            "status": "failed_closed",
            "approval_id": APPROVAL_ID,
            "job_id": JOB_ID,
            "attempt_dir": str(attempt_dir),
            "error": f"{type(exc).__name__}:{exc}",
            "traceback": traceback.format_exc(),
            "started_at": started,
            "failed_at": now_iso(),
            "runtime_promotion_authorized": False,
        }
        write_json_exclusive(attempt_dir / "failure.json", failure)
        raise
    finally:
        gc.collect()
        if "torch" in locals() and torch.cuda.is_available():
            torch.cuda.empty_cache()


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--plan", action="store_true")
    parser.add_argument("--apply", action="store_true")
    parser.add_argument("--approval", default="")
    args = parser.parse_args()
    if args.plan == args.apply:
        raise RuntimeError("choose_exactly_one_mode")
    if args.plan:
        print(json.dumps(build_plan(), ensure_ascii=False, indent=2))
        return 0
    if args.approval != APPROVAL_ID:
        raise RuntimeError("exact_approval_required")
    result = generate()
    return 0 if result["asr"]["normalized_exact_match"] else 2


if __name__ == "__main__":
    raise SystemExit(main())
