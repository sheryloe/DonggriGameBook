# Mood experiment step 1 (Qwen3-TTS 1.7B VoiceDesign): each line performed from its own English direction on top of the
# speaker's designed voice description (approved narrator method 2: VOICE + " " + direction). 2 takes per line.
#   <qwen venv python> mood_exp_qwen.py <exp_dir>
import json, sys
from pathlib import Path
sys.path.append("F:/DonggriPlatform_Asset/tools/voice/Qwen3TTS06B/.venv/Lib/site-packages")
import numpy as np, soundfile as sf, torch
from qwen_tts.inference.qwen3_tts_model import Qwen3TTSModel
R = Path("F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator"); X = Path(sys.argv[1]); (X / "qwen").mkdir(parents=True, exist_ok=True)
MODEL = "E:/DonggriPlatform_Asset/models/tts/Qwen3-TTS-12Hz-1.7B-VoiceDesign/5ecdb67327fd37bb2e042aab12ff7391903235d3"
narr = json.loads((R / "narrator-v1/design/designs.json").read_text(encoding="utf-8"))["designs"]["A_archivist_male"]
npc = json.loads((R / "refs-v5/design/designs.json").read_text(encoding="utf-8"))["designs"]
ov = json.loads((Path(__file__).parent / "tts-text-overrides.json").read_text(encoding="utf-8"))["overrides"]
lines = json.loads((X / "lines.json").read_text(encoding="utf-8"))
model = Qwen3TTSModel.from_pretrained(MODEL, device_map="cuda:0", dtype=torch.float16)
for r in lines:
    voice = narr if r["kind"] != "dialogue" else npc[r["speaker"]]
    text = ov[r["id"]]["tts"] if r["id"] in ov else r["text"]
    for t in range(2):
        p = X / "qwen" / f"{r['id']}.t{t+1}.wav"
        if p.exists(): continue
        torch.manual_seed(97000 + t); np.random.seed(97000 + t)
        wavs, rate = model.generate_voice_design(text=text, instruct=voice + " " + r["direction"], language="korean", do_sample=True, temperature=0.8, top_p=0.9)
        a = np.asarray(wavs[0], dtype=np.float32).reshape(-1); a = a * (0.891 / float(np.max(np.abs(a))))
        sf.write(str(p), a, int(rate), subtype="PCM_16"); print(f"[QWEN] {r['id']} t{t+1} {len(a)/rate:.1f}s", flush=True)
print("[DONE]", flush=True)
