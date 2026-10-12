# Ceiling experiment, variant C refs: narrator A description + a mood sentence per tone -> Qwen3-TTS VoiceDesign (identity may drift).
#   <qwen venv python> ceiling_design_qwen.py <out_dir>
import json, sys, time
from pathlib import Path
sys.path.append("F:/DonggriPlatform_Asset/tools/voice/Qwen3TTS06B/.venv/Lib/site-packages")
import numpy as np, soundfile as sf, torch
from qwen_tts.inference.qwen3_tts_model import Qwen3TTSModel
MODEL = "E:/DonggriPlatform_Asset/models/tts/Qwen3-TTS-12Hz-1.7B-VoiceDesign/5ecdb67327fd37bb2e042aab12ff7391903235d3"
OUT = Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
A = json.loads(Path("F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator/narrator-v1/design/designs.json").read_text(encoding="utf-8"))["designs"]["A_archivist_male"]
TEXT = "비가 그친 뒤에도 도시는 조용해지지 않았다. 멀리서 무너진 간판이 바람에 흔들렸고, 우리는 남은 기록을 가방 깊숙이 넣은 채 다음 골목으로 걸어 들어갔다."
MOODS = {
    "calm": "He speaks calmly and evenly, unhurried, quietly observing.",
    "tense": "He speaks tensely, holding his breath, alert, as if something is about to move in the dark; shorter phrases, pressure under the words.",
    "grave": "He speaks gravely and heavily, slow, the weight of loss in every sentence.",
    "hushed": "He speaks in a hushed near-whisper, close to the microphone, careful not to be heard.",
    "dry": "He speaks dryly and flatly, matter-of-fact, almost bored, a faint edge of irony.",
    "weary": "He speaks wearily, exhausted, sighing between phrases, voice dragging at the ends.",
    "sorrow": "He speaks with restrained sorrow, voice slightly unsteady, pausing to hold himself together.",
}
model = Qwen3TTSModel.from_pretrained(MODEL, device_map="cuda:0", dtype=torch.float16)
rows = []
for mood, sent in MOODS.items():
    p = OUT / f"C_ref.{mood}.wav"
    if p.exists(): continue
    torch.manual_seed(91000); np.random.seed(91000)
    wavs, rate = model.generate_voice_design(text=TEXT, instruct=A + " " + sent, language="korean", do_sample=True, temperature=0.8, top_p=0.9)
    a = np.asarray(wavs[0], dtype=np.float32).reshape(-1); a = a * (0.891 / float(np.max(np.abs(a))))
    sf.write(str(p), a, int(rate), subtype="PCM_16"); rows.append({"mood": mood, "file": p.name, "seconds": round(len(a) / rate, 2)})
    print(f"[C-REF] {mood} {len(a)/rate:.1f}s", flush=True)
(OUT / "C_refs.json").write_text(json.dumps({"text": TEXT, "moods": MOODS, "rows": rows}, ensure_ascii=False, indent=1), encoding="utf-8")
print("[DONE]", flush=True)
