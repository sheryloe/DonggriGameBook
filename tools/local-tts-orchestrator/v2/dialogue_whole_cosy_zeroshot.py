# P1 voice v3 — dialogue lines with CosyVoice3 ZERO-SHOT cloning (no instruct2 tone prompt): Gemini rated instruct2 output
# 3.5/10 (foreign accent) while zero-shot with an exact prompt transcript rated 9.0. References: refs-v3 clean windows.
#   <cosy venv python> dialogue_whole_cosy_zeroshot.py <directions-p1-754.json> <out_dir> <chapter> [max_takes]
import json, os, sys, time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
ARGS, sys.argv = sys.argv[1:], [sys.argv[0], "plan"]
from beat_production import PREFIX, END, cer, norm, SOURCE_HOME, MODEL_HOME, ASR_HOME  # noqa: E402

REFS = Path(os.environ.get("P1_NPC_REFS", "F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator/refs-v3/reference-manifest-v3.json"))
directions_path, out, chapter = Path(ARGS[0]), Path(ARGS[1]), ARGS[2]
max_takes = int(ARGS[3]) if len(ARGS) > 3 else 3
# Optional retake: ARGS[4] = json file {"ids":[...], "round": n} -> those lines are regenerated with fresh seeds (round*1000 offset).
RETAKE = json.loads(Path(ARGS[4]).read_text(encoding="utf-8")) if len(ARGS) > 4 else None
RETAKE_IDS = set(RETAKE["ids"]) if RETAKE else set()
SEED_OFFSET = (RETAKE["round"] * 1000) if RETAKE else 0
if (out / "SKIP_DIALOGUE").exists():
    print("[SKIP] SKIP_DIALOGUE sentinel present", flush=True); print("[DONE]", flush=True); raise SystemExit(0)
rows = [r for r in json.loads(directions_path.read_text(encoding="utf-8")) if r["chapter"] == chapter and (not RETAKE_IDS or r["id"] in RETAKE_IDS) and r["kind"] == "dialogue"]
refs = json.loads(REFS.read_text(encoding="utf-8"))["references"]
missing = sorted({r["speaker"] for r in rows if r["speaker"] not in refs or not Path(refs[r["speaker"]]["slice"]).is_file()})
if missing:
    raise SystemExit(f"reference_missing:{missing}")

os.environ.update({"HF_HUB_OFFLINE": "1", "TRANSFORMERS_OFFLINE": "1", "HF_DATASETS_OFFLINE": "1", "MODELSCOPE_CACHE": r"F:\DonggriPlatform_Asset\tools\voice\CosyVoice3-P1-v1\cache\modelscope"})
sys.path.insert(0, str(SOURCE_HOME)); sys.path.insert(0, str(SOURCE_HOME / "third_party" / "Matcha-TTS"))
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


def trim(a, pad=0.10):
    act = np.flatnonzero(np.abs(a) >= 0.01)
    if not act.size:
        return a
    lead = int(pad * rate)
    core = a[max(0, int(act[0] - lead)):min(len(a), int(act[-1] + lead))]
    return np.concatenate([np.zeros(max(0, lead - int(act[0])), dtype=a.dtype), core])


print(f"[LOAD] {len(rows)} dialogue lines for {chapter}", flush=True)
asr = pipeline("automatic-speech-recognition", model=str(ASR_HOME), tokenizer=str(ASR_HOME), feature_extractor=str(ASR_HOME), device=-1, torch_dtype=torch.float32)
model = AutoModel(model_dir=str(MODEL_HOME), fp16=False)
started = time.time()
for index, row in enumerate(rows, 1):
    final = out / "lines" / f"{row['id']}.wav"
    if final.exists() and row["id"] not in RETAKE_IDS:
        continue
    if final.exists():
        retired = out / "retired"; retired.mkdir(exist_ok=True)
        os.replace(final, retired / f"{row['id']}.r{RETAKE['round']}.wav")
    ref = refs[row["speaker"]]
    best = None
    for take in range(max_takes):
        seed = 930000 + SEED_OFFSET + index * 10 + take
        set_all_random_seed(seed)
        chunks = [o["tts_speech"].detach().float().cpu() for o in model.inference_zero_shot(row["text"], f"{PREFIX}{END}{ref['ref_text']}", ref["slice"], stream=False, speed=1.0, text_frontend=False)]
        clip = trim(torch.cat(chunks, dim=1).squeeze().numpy().astype(np.float32))
        if not clip.size or not np.all(np.isfinite(clip)):
            continue
        heard = asr({"array": clip, "sampling_rate": rate}, generate_kwargs={"language": "ko", "task": "transcribe"}, return_timestamps=True)["text"].strip()
        score = cer(row["text"], heard)
        too_long = len(clip) / rate > 1.2 + 0.36 * len(norm(row["text"]))
        cand = {"take": take + 1, "round": RETAKE["round"] if RETAKE else 0, "seed": seed, "cer": round(score, 3), "asr": heard, "seconds": round(len(clip) / rate, 2), "too_long": too_long, "clip": clip}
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
        fh.write(json.dumps({"id": row["id"], "speaker": row["speaker"], "tone": row["tone"], "engine": f"cosyvoice3-zeroshot-{REFS.stem}", "text": row["text"], **best}, ensure_ascii=False) + "\n")
    print(f"[LINE] {index}/{len(rows)} {row['speaker']} {best['seconds']}s cer={best['cer']} take={best['take']} elapsed={(time.time() - started) / 60:.1f}m", flush=True)
print("[DONE]", flush=True)
