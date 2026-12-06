# Full P1 voice production with beat-level directions (local CosyVoice3 only).
# Candidates go under the F: candidate root; game files are never written. Resumable: finished lines are skipped.
from __future__ import annotations

import gc
import json
import os
import re
import sys
import time
from pathlib import Path

SCRATCH = Path(__file__).parent
SOURCE_HOME = Path(r"F:\DonggriPlatform_Asset\tools\voice\CosyVoice3-P1-v1\source")
MODEL_HOME = Path(r"E:\DonggriPlatform_Asset\models\tts\Fun-CosyVoice3-0.5B-2512\29e01c4e8d000f4bcd70751be16fa94bf3d85a18")
ASR_HOME = Path(r"E:\DonggriPlatform_Asset\models\asr\openai-whisper-small\973afd24965f72e36ca33b3055d56a652f456b4d")
REFERENCE_MANIFEST = Path(r"G:\Donggri_DevDrive\repos\DonggrolGameBook\tools\local-tts-orchestrator\reference-manifest.json")
MODE = sys.argv[1]  # plan | generate
OUT = Path(sys.argv[2]) if len(sys.argv) > 2 else None
ONLY = {int(x) for x in sys.argv[3].split(",")} if len(sys.argv) > 3 else None
MAX_TAKES = 4

PREFIX = "You are a helpful assistant."
END = "<|endofprompt|>"
TONES = {
    "calm": "请用冷静、低沉的语气说一句话。",
    "urgent": "请用急促、紧迫的语气说一句话。",
    "firm": "请用坚定、克制的语气说一句话。",
    "weary": "请用疲惫、压抑的语气说一句话。",
    "held_anger": "请用压抑着愤怒的语气说一句话。",
    "casual": "请用轻松、漫不经心的语气说一句话。",
    "threat": "请用低沉、带有威胁的语气慢慢地说一句话。",
    "hesitant": "请用犹豫、小心翼翼的语气说一句话。",
    "worried": "请用担忧、不安的语气说一句话。",
    "grave": "请用沉重、严肃的语气慢慢地说一句话。",
    "hushed": "请用压低声音、小声地说一句话。",
    "dry": "请用平淡、干巴巴的语气说一句话。",
    "bitter": "请用苦涩、带着讽刺的语气说一句话。",
    "tender": "请用温和、带着安慰的语气说一句话。",
    "tense": "请用紧张、屏住呼吸的语气说一句话。",
    "resolved": "请用下定决心的语气坚定地说一句话。",
    "cold_polite": "请用冷淡、有礼貌的语气说一句话。",
    "sorrow": "请用悲伤、克制的语气说一句话。",
    "command": "请用果断、命令的语气说一句话。",
    "wry": "请用带着冷笑、嘲讽的语气说一句话。",
    "pleading": "请用恳求的语气说一句话。",
    "defensive": "请用辩解、不服气的语气说一句话。",
    "relief": "请用松了一口气、带着激动的语气说一句话。",
    "earnest": "请用认真、诚恳的语气说一句话。",
}
BEAT = re.compile(r"\s*(.+?)\s*\[([a-z_]+)(?:\s+(\d+))?\]")


def squash(text: str) -> str:
    return re.sub(r"\s+", "", text)


def norm(text: str) -> str:
    return re.sub(r"[^0-9a-z가-힣]", "", text.lower())


def cer(ref: str, hyp: str) -> float:
    a, b = norm(ref), norm(hyp)
    if not a:
        return 0.0 if not b else 1.0
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
        prev = cur
    return prev[-1] / len(a)


def load_plan() -> list[dict]:
    cues = {row["n"]: row for row in json.loads((SCRATCH / "cues.json").read_text(encoding="utf-8"))}
    refs = json.loads(REFERENCE_MANIFEST.read_text(encoding="utf-8"))["references"]
    plan, problems = [], []
    for raw in (SCRATCH / "directions.txt").read_text(encoding="utf-8").splitlines():
        if not raw.strip() or raw.startswith("#"):
            continue
        number, body = raw.split("|", 1)
        cue = cues[int(number)]
        beats = [{"text": m.group(1), "tone": m.group(2), "pause_ms": int(m.group(3) or 0)} for m in BEAT.finditer(body)]
        if squash("".join(b["text"] for b in beats)) != squash(cue["text"]):
            problems.append(f"text_drift:{number}")
        for beat in beats:
            if beat["tone"] not in TONES:
                problems.append(f"unknown_tone:{number}:{beat['tone']}")
        reference = refs.get(f"npc_{cue['speaker']}")
        if not reference or not Path(reference["slice"]).is_file():
            problems.append(f"reference_missing:{number}:{cue['speaker']}")
        plan.append({**cue, "beats": beats, "reference": reference["slice"] if reference else None})
    missing = sorted(set(cues) - {row["n"] for row in plan})
    if missing:
        problems.append(f"cues_without_direction:{missing}")
    if problems:
        raise SystemExit("plan_invalid: " + "; ".join(problems))
    return plan


def main() -> None:
    plan = load_plan()
    beats = sum(len(row["beats"]) for row in plan)
    if MODE == "plan":
        tones: dict[str, int] = {}
        for row in plan:
            for beat in row["beats"]:
                tones[beat["tone"]] = tones.get(beat["tone"], 0) + 1
        print(json.dumps({"lines": len(plan), "beats": beats, "tones": dict(sorted(tones.items(), key=lambda kv: -kv[1]))}, ensure_ascii=False))
        return

    os.environ["HF_HUB_OFFLINE"] = "1"
    os.environ["TRANSFORMERS_OFFLINE"] = "1"
    os.environ["HF_DATASETS_OFFLINE"] = "1"
    os.environ["MODELSCOPE_CACHE"] = r"F:\DonggriPlatform_Asset\tools\voice\CosyVoice3-P1-v1\cache\modelscope"
    sys.path.insert(0, str(SOURCE_HOME))
    sys.path.insert(0, str(SOURCE_HOME / "third_party" / "Matcha-TTS"))
    sys.modules["wetext"] = None

    import numpy as np
    import soundfile as sf
    import torch
    from cosyvoice.cli.cosyvoice import AutoModel
    from cosyvoice.utils.common import set_all_random_seed
    from transformers import pipeline

    if not torch.cuda.is_available():
        raise RuntimeError("cuda_unavailable_no_fallback")
    rate = 24_000
    lines_dir, takes_dir = OUT / "lines", OUT / "takes"
    lines_dir.mkdir(parents=True, exist_ok=True)
    takes_dir.mkdir(parents=True, exist_ok=True)
    ledger = OUT / "results.jsonl"

    def log(message: str) -> None:
        print(message, flush=True)

    def trim(array, pad=0.03):
        active = np.flatnonzero(np.abs(array) >= 0.01)
        if not active.size:
            return array
        return array[max(0, int(active[0] - pad * rate)):min(len(array), int(active[-1] + pad * rate))]

    def fade(array, seconds=0.008):
        n = min(int(seconds * rate), len(array) // 2)
        if n:
            ramp = np.linspace(0.0, 1.0, n, dtype=np.float32)
            array = array.copy()
            array[:n] *= ramp
            array[-n:] *= ramp[::-1]
        return array

    def rms(array):
        return float(np.sqrt(np.mean(array ** 2))) if array.size else 0.0

    log("[LOAD] Whisper-small (CPU) + CosyVoice3 fp32 (GPU)")
    asr = pipeline("automatic-speech-recognition", model=str(ASR_HOME), tokenizer=str(ASR_HOME), feature_extractor=str(ASR_HOME), device=-1, torch_dtype=torch.float32)
    model = AutoModel(model_dir=str(MODEL_HOME), fp16=False)

    def hear(array) -> str:
        return asr({"array": array, "sampling_rate": rate}, generate_kwargs={"language": "ko", "task": "transcribe"}, return_timestamps=True)["text"].strip()

    started = time.time()
    done = 0
    for row in plan:
        if ONLY and row["n"] not in ONLY:
            continue
        final = lines_dir / f"{row['id']}.wav"
        if final.exists():
            done += 1
            continue
        chosen = []
        for index, beat in enumerate(row["beats"]):
            best = None
            for take in range(MAX_TAKES):
                seed = 810000 + row["n"] * 100 + index * 10 + take
                set_all_random_seed(seed)
                chunks = [out["tts_speech"].detach().float().cpu() for out in model.inference_instruct2(beat["text"], f"{PREFIX} {TONES[beat['tone']]}{END}", row["reference"], stream=False, speed=1.0, text_frontend=False)]
                clip = trim(torch.cat(chunks, dim=1).squeeze().numpy().astype(np.float32))
                if not clip.size or not np.all(np.isfinite(clip)):
                    continue
                heard = hear(clip)
                score = cer(beat["text"], heard)
                # A clip much longer than the text warrants usually carries repeated or invented syllables.
                too_long = len(clip) / rate > 0.9 + 0.42 * len(norm(beat["text"]))
                candidate = {"take": take + 1, "seed": seed, "cer": round(score, 3), "asr": heard, "seconds": round(len(clip) / rate, 2), "too_long": too_long, "clip": clip}
                if best is None or (candidate["too_long"], candidate["cer"]) < (best["too_long"], best["cer"]):
                    best = candidate
                if score == 0 and not too_long:
                    break
            if best is None:
                raise RuntimeError(f"no_valid_take:{row['n']}:{index}")
            sf.write(str(takes_dir / f"{row['id']}.beat{index + 1}.wav"), best["clip"], rate, subtype="PCM_16", format="WAV")
            chosen.append(best)
        levels = [rms(c["clip"]) for c in chosen]
        target = float(np.median(levels))
        joined = []
        for beat, candidate, level in zip(row["beats"], chosen, levels):
            gain = min(max(target / level if level else 1.0, 10 ** (-3 / 20)), 10 ** (3 / 20))
            joined.append(fade(candidate["clip"] * gain))
            if beat["pause_ms"]:
                joined.append(np.zeros(int(rate * beat["pause_ms"] / 1000), dtype=np.float32))
        audio = np.concatenate(joined)
        audio = fade(audio * (0.891 / float(np.max(np.abs(audio)))), 0.005)
        part = final.with_suffix(".wav.part")
        sf.write(str(part), audio, rate, subtype="PCM_16", format="WAV")
        os.replace(part, final)
        worst = max(c["cer"] for c in chosen)
        record = {"n": row["n"], "id": row["id"], "ch": row["ch"], "speaker": row["speaker"], "text": row["text"], "seconds": round(len(audio) / rate, 2), "worst_beat_cer": worst,
                  "beats": [{"text": b["text"], "tone": b["tone"], "pause_ms": b["pause_ms"], **{k: c[k] for k in ("take", "seed", "cer", "asr", "seconds", "too_long")}} for b, c in zip(row["beats"], chosen)]}
        with ledger.open("a", encoding="utf-8") as handle:
            handle.write(json.dumps(record, ensure_ascii=False) + "\n")
        done += 1
        elapsed = time.time() - started
        log(f"[LINE] {done}/{len(plan)} #{row['n']} {row['speaker']} {record['seconds']}s worst_cer={worst} takes={[c['take'] for c in chosen]} elapsed={elapsed / 60:.1f}m")
    del model
    gc.collect()
    torch.cuda.empty_cache()
    log("[DONE]")


if __name__ == "__main__":
    main()
