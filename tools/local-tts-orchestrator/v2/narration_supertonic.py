# P1 voice v2 — narration/system lines with Supertonic 3 (CPU, ONNX). One call per line, no splicing.
#   <supertonic venv python> narration_supertonic.py <directions-p1-754.json> <out_dir> <chapter> <style M1..M5> [speed]
# Writes out/lines/<id>.wav directly (Supertonic is deterministic enough that selection is a listening step, not a CER race).
import json, sys, time
from pathlib import Path
import numpy as np
from supertonic import TTS

directions_path, out, chapter, style_name = Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3], sys.argv[4]
speed = float(sys.argv[5]) if len(sys.argv) > 5 else 0.95
rows = [r for r in json.loads(directions_path.read_text(encoding="utf-8")) if r["chapter"] == chapter and r["kind"] != "dialogue"]
# Spoken-form overrides (digits + native counters): the engine reads "1장" as 일장, so those lines get Korean number words.
_ov = json.loads((Path(__file__).parent / "tts-text-overrides.json").read_text(encoding="utf-8"))["overrides"]
for r in rows:
    r["tts_text"] = _ov[r["id"]]["tts"] if r["id"] in _ov else r["text"]
(out / "lines").mkdir(parents=True, exist_ok=True)
tts = TTS(model_dir="F:/DonggriPlatform_Asset/tools/voice/Supertonic3-Audition-v1/model/supertonic-3", auto_download=False)
style = tts.get_voice_style(voice_name=style_name)
ledger = out / "narration-supertonic.jsonl"
started = time.time()
for i, r in enumerate(rows, 1):
    f = out / "lines" / f"{r['id']}.wav"
    if f.exists():
        continue
    # system lines a touch flatter/faster than narration
    sp = speed + (0.05 if r["kind"] == "system" else 0.0)
    wav, dur = tts.synthesize(r["tts_text"], voice_style=style, lang="ko", speed=sp, total_steps=16)
    dur = float(np.asarray(dur).reshape(-1)[0])
    tts.save_audio(wav, str(f))
    with ledger.open("a", encoding="utf-8") as fh:
        fh.write(json.dumps({"id": r["id"], "style": style_name, "speed": sp, "seconds": round(dur, 2), "text": r["text"], "tts_text": r["tts_text"]}, ensure_ascii=False) + "\n")
    print(f"[ST] {i}/{len(rows)} {r['id']} {dur:.1f}s elapsed={(time.time() - started) / 60:.1f}m", flush=True)
print("[DONE]", flush=True)
