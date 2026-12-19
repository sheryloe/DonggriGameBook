# P1 voice v2 — dialogue lines, one whole-line CosyVoice3 instruct2 generation per take (no beat splicing).
#   <cosy venv python> dialogue_whole_cosy.py <directions-p1-754.json> <out_dir> <chapter> [max_takes]
# Picks the take with the lowest Whisper CER that is not abnormally long. Resumable; writes nothing in the repo.
import json
import os
import re
import sys
import time
from pathlib import Path

SOURCE_HOME = Path(r"F:\DonggriPlatform_Asset\tools\voice\CosyVoice3-P1-v1\source")
MODEL_HOME = Path(r"E:\DonggriPlatform_Asset\models\tts\Fun-CosyVoice3-0.5B-2512\29e01c4e8d000f4bcd70751be16fa94bf3d85a18")
ASR_HOME = Path(r"E:\DonggriPlatform_Asset\models\asr\openai-whisper-small\973afd24965f72e36ca33b3055d56a652f456b4d")
REFERENCE_MANIFEST = Path(r"G:\Donggri_DevDrive\repos\DonggrolGameBook\tools\local-tts-orchestrator\reference-manifest.json")
sys.path.insert(0, str(Path(__file__).parent))
ARGS, sys.argv = sys.argv[1:], [sys.argv[0], "plan"]  # beat_production parses argv at import
from beat_production import TONES, PREFIX, END, cer, norm  # noqa: E402  (same tone table and scoring)

directions_path, out, chapter = Path(ARGS[0]), Path(ARGS[1]), ARGS[2]
max_takes = int(ARGS[3]) if len(ARGS) > 3 else 4
rows = [r for r in json.loads(directions_path.read_text(encoding="utf-8")) if r["chapter"] == chapter and r["kind"] == "dialogue"]
refs = json.loads(REFERENCE_MANIFEST.read_text(encoding="utf-8"))["references"]
missing = sorted({r["speaker"] for r in rows if not refs.get(r["speaker"]) or not Path(refs[r["speaker"]]["slice"]).is_file()})
if missing:
    raise SystemExit(f"reference_missing:{missing}")

os.environ.update({"HF_HUB_OFFLINE": "1", "TRANSFORMERS_OFFLINE": "1", "HF_DATASETS_OFFLINE": "1", "MODELSCOPE_CACHE": r"F:\DonggriPlatform_Asset\tools\voice\CosyVoice3-P1-v1\cache\modelscope"})
sys.path.insert(0, str(SOURCE_HOME))
sys.path.insert(0, str(SOURCE_HOME / "third_party" / "Matcha-TTS"))
sys.modules["wetext"] = None
import numpy as np  # noqa: E402
import soundfile as sf  # noqa: E402
import torch  # noqa: E402
from cosyvoice.cli.cosyvoice import AutoModel  # noqa: E402
from cosyvoice.utils.common import set_all_random_seed  # noqa: E402
from transformers import pipeline  # noqa: E402

if not torch.cuda.is_available():
    raise RuntimeError("cuda_unavailable_no_fallback")
rate = 24_000
(out / "lines").mkdir(parents=True, exist_ok=True)
ledger = out / "dialogue-results.jsonl"


def trim(a, pad=0.04):
    act = np.flatnonzero(np.abs(a) >= 0.01)
    return a if not act.size else a[max(0, int(act[0] - pad * rate)):min(len(a), int(act[-1] + pad * rate))]


print(f"[LOAD] {len(rows)} dialogue lines for {chapter}", flush=True)
asr = pipeline("automatic-speech-recognition", model=str(ASR_HOME), tokenizer=str(ASR_HOME), feature_extractor=str(ASR_HOME), device=-1, torch_dtype=torch.float32)
model = AutoModel(model_dir=str(MODEL_HOME), fp16=False)
started, done = time.time(), 0
for index, row in enumerate(rows, 1):
    final = out / "lines" / f"{row['id']}.wav"
    if final.exists():
        continue
    best = None
    for take in range(max_takes):
        seed = 920000 + index * 10 + take
        set_all_random_seed(seed)
        chunks = [o["tts_speech"].detach().float().cpu() for o in model.inference_instruct2(row["text"], f"{PREFIX} {TONES[row['tone']]}{END}", refs[row["speaker"]]["slice"], stream=False, speed=1.0, text_frontend=False)]
        clip = trim(torch.cat(chunks, dim=1).squeeze().numpy().astype(np.float32))
        if not clip.size or not np.all(np.isfinite(clip)):
            continue
        heard = asr({"array": clip, "sampling_rate": rate}, generate_kwargs={"language": "ko", "task": "transcribe"}, return_timestamps=True)["text"].strip()
        score = cer(row["text"], heard)
        too_long = len(clip) / rate > 1.2 + 0.36 * len(norm(row["text"]))
        cand = {"take": take + 1, "seed": seed, "cer": round(score, 3), "asr": heard, "seconds": round(len(clip) / rate, 2), "too_long": too_long, "clip": clip}
        if best is None or (cand["too_long"], cand["cer"]) < (best["too_long"], best["cer"]):
            best = cand
        if score <= 0.03 and not too_long:
            break
    if best is None:
        print(f"[FAIL] {row['id']}", flush=True)
        continue
    audio = best.pop("clip")
    audio = audio * (0.891 / float(np.max(np.abs(audio))))
    part = final.with_suffix(".wav.part")
    sf.write(str(part), audio, rate, subtype="PCM_16", format="WAV")
    os.replace(part, final)
    with ledger.open("a", encoding="utf-8") as fh:
        fh.write(json.dumps({"id": row["id"], "speaker": row["speaker"], "tone": row["tone"], "text": row["text"], **best}, ensure_ascii=False) + "\n")
    done += 1
    el = time.time() - started
    print(f"[LINE] {index}/{len(rows)} {row['speaker']} {best['seconds']}s cer={best['cer']} take={best['take']} elapsed={el / 60:.1f}m", flush=True)
print("[DONE]", flush=True)
