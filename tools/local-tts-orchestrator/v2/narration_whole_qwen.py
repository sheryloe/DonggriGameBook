# P1 voice v2 — narration/system lines: one Qwen3 VoiceDesign generation per take with voice A + the line's flow direction.
#   <qwen venv python> narration_whole_qwen.py <directions-p1-754.json> <out_dir> <chapter> [takes]
# Generates `takes` seeds per line into out/takes (resumable); QA/selection is a separate CPU step.
import json
import sys
import time
import zlib
from pathlib import Path

sys.path.append("F:/DonggriPlatform_Asset/tools/voice/Qwen3TTS06B/.venv/Lib/site-packages")
import numpy as np  # noqa: E402
import soundfile as sf  # noqa: E402
import torch  # noqa: E402
from qwen_tts.inference.qwen3_tts_model import Qwen3TTSModel  # noqa: E402

MODEL = "E:/DonggriPlatform_Asset/models/tts/Qwen3-TTS-12Hz-1.7B-VoiceDesign/5ecdb67327fd37bb2e042aab12ff7391903235d3"
VOICE = json.loads(Path("F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator/narrator-v1/design/designs.json").read_text(encoding="utf-8"))["designs"]["A_archivist_male"]
directions_path, out, chapter = Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3]
takes = int(sys.argv[4]) if len(sys.argv) > 4 else 2
rows = [r for r in json.loads(directions_path.read_text(encoding="utf-8")) if r["chapter"] == chapter and r["kind"] != "dialogue"]
if len(sys.argv) > 5:  # optional retake list (narration-selection.json "retake" ids)
    only = set(json.loads(Path(sys.argv[5]).read_text(encoding="utf-8"))["retake"])
    rows = [r for r in rows if r["id"] in only]
(out / "takes").mkdir(parents=True, exist_ok=True)
todo = [(r, t) for r in rows for t in range(takes) if not (out / "takes" / f"{r['id']}.t{t + 1}.wav").exists()]
print(f"[BATCH] {chapter} {len(todo)} takes to generate ({len(rows)} lines x {takes})", flush=True)
if not todo:
    print("[DONE]", flush=True)
    sys.exit(0)
model = Qwen3TTSModel.from_pretrained(MODEL, device_map="cuda:0", dtype=torch.float16)
started = time.time()
for index, (row, take) in enumerate(todo, 1):
    seed = 97000 + take  # same seeds as the approved 10-02 samples
    torch.manual_seed(seed)
    np.random.seed(seed % (2 ** 32))
    # 2026-10-07: exactly the instruct shape of the samples the user approved on 10-02 (VOICE + " " + direction).
    # The extra "Read the whole line…" prefix and the pace sentence were not in those samples and were dropped.
    instruct = f"{VOICE} {row['direction']}"
    target = out / "takes" / f"{row['id']}.t{take + 1}.wav"
    try:
        wavs, rate = model.generate_voice_design(text=row["text"], instruct=instruct, language="korean", do_sample=True, temperature=0.7, top_p=0.9)
        audio = np.asarray(wavs[0], dtype=np.float32).reshape(-1)
        if not audio.size or not np.all(np.isfinite(audio)):
            raise RuntimeError("invalid_waveform")
        audio = audio * (0.891 / float(np.max(np.abs(audio))))
        part = target.with_suffix(".wav.part")
        sf.write(str(part), audio, int(rate), subtype="PCM_16", format="WAV")
        part.replace(target)
        status = f"{len(audio) / rate:.1f}s"
    except Exception as error:  # keep going; the driver restarts on crashes and QA lists gaps
        status = f"ERROR {type(error).__name__}: {str(error)[:100]}"
        torch.cuda.empty_cache()
    el = time.time() - started
    print(f"[GEN] {index}/{len(todo)} {target.name} {status} elapsed={el / 60:.1f}m eta={(el / index) * (len(todo) - index) / 60:.0f}m", flush=True)
print("[DONE]", flush=True)
