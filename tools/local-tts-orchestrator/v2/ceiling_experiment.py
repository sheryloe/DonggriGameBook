# Ceiling experiment (CH01 narration, 3 lines per major tone): can mood-carrying prompts lift the flat-intonation ceiling?
#   A  baseline  = production-v4 clone (already generated)
#   B  mood ref via CosyVoice instruct2 on voice A (ref passage spoken in the tone) -> zero-shot per line with that ref
#   C  mood ref via Qwen VoiceDesign (A description + mood)                        -> zero-shot per line with that ref
#   D  direct instruct2 per line: prompt = voice A, instruct = tone sentence (no zero-shot)
#   <cosy venv python> ceiling_experiment.py <exp_dir>
import json, os, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
ARGS, sys.argv = sys.argv[1:], [sys.argv[0], "plan"]
from beat_production import PREFIX, END, TONES, SOURCE_HOME, MODEL_HOME  # noqa: E402
X = Path(ARGS[0]); (X / "lines").mkdir(parents=True, exist_ok=True)
DESIGN = Path("F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator/narrator-v1/design")
A_WAV = DESIGN / "A_archivist_male.take1.wav"; A_TEXT = json.loads((DESIGN / "designs.json").read_text(encoding="utf-8"))["reference_text"]
REF_SHORT = "비가 그친 뒤에도 도시는 조용해지지 않았다. 멀리서 무너진 간판이 바람에 흔들렸고, 우리는 남은 기록을 가방 깊숙이 넣은 채 다음 골목으로 걸어 들어갔다."
TONE_SET = ["calm", "tense", "grave", "hushed", "dry", "weary", "sorrow"]
rows = [r for r in json.loads(Path("F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator/directions-v2/directions-p1-754.json").read_text(encoding="utf-8")) if r["chapter"] == "CH01" and r["kind"] == "narration" and r["tone"] in TONE_SET]
pick = []
for t in TONE_SET:
    pick += [r for r in rows if r["tone"] == t][:3]
ov = json.loads((Path(__file__).parent / "tts-text-overrides.json").read_text(encoding="utf-8"))["overrides"]
os.environ.update({"HF_HUB_OFFLINE": "1", "TRANSFORMERS_OFFLINE": "1", "HF_DATASETS_OFFLINE": "1", "MODELSCOPE_CACHE": r"F:\DonggriPlatform_Asset\tools\voice\CosyVoice3-P1-v1\cache\modelscope"})
sys.path.insert(0, str(SOURCE_HOME)); sys.path.insert(0, str(SOURCE_HOME / "third_party" / "Matcha-TTS")); sys.modules["wetext"] = None
import numpy as np, soundfile as sf, torch  # noqa: E402
from cosyvoice.cli.cosyvoice import AutoModel  # noqa: E402
from cosyvoice.utils.common import set_all_random_seed  # noqa: E402
rate = 24_000
model = AutoModel(model_dir=str(MODEL_HOME), fp16=False)

def gen(fn, *a, seed=98000, **k):
    set_all_random_seed(seed)
    out = torch.cat([o["tts_speech"].detach().float().cpu() for o in fn(*a, stream=False, speed=1.0, text_frontend=False, **k)], dim=1).squeeze().numpy().astype(np.float32)
    return out * (0.891 / float(np.max(np.abs(out))))

def trim(a, pad=0.10):
    act = np.flatnonzero(np.abs(a) >= 0.01)
    if not act.size: return a
    lead = int(pad * rate); core = a[max(0, int(act[0] - lead)):min(len(a), int(act[-1] + lead))]
    return np.concatenate([np.zeros(max(0, lead - int(act[0])), dtype=a.dtype), core])

# B refs: voice A speaking the passage in each tone
for t in TONE_SET:
    p = X / f"B_ref.{t}.wav"
    if not p.exists():
        sf.write(str(p), gen(model.inference_instruct2, REF_SHORT, f"{PREFIX} {TONES[t]}{END}", str(A_WAV)), rate, subtype="PCM_16"); print(f"[B-REF] {t}", flush=True)
items = []
for r in pick:
    text = ov[r["id"]]["tts"] if r["id"] in ov else r["text"]; t = r["tone"]
    for v in ("B", "C", "D"):
        p = X / "lines" / f"{v}.{r['id']}.wav"
        if not p.exists():
            if v == "B": a = gen(model.inference_zero_shot, text, f"{PREFIX}{END}{REF_SHORT}", str(X / f"B_ref.{t}.wav"))
            elif v == "C":
                cref = X / f"C_ref.{t}.wav"
                if not cref.exists(): continue
                a = gen(model.inference_zero_shot, text, f"{PREFIX}{END}{REF_SHORT}", str(cref))
            else: a = gen(model.inference_instruct2, text, f"{PREFIX} {TONES[t]}{END}", str(A_WAV))
            sf.write(str(p), trim(a), rate, subtype="PCM_16"); print(f"[LINE] {v} {r['id']}", flush=True)
        items.append({"id": f"{v}|{r['id']}", "file": str(p).replace("\\", "/"), "text": text})
    base = Path(f"F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator/production-v4/CH01/lines/{r['id']}.wav")
    items.append({"id": f"A|{r['id']}", "file": str(base).replace("\\", "/"), "text": text})
import random; random.Random(7).shuffle(items)
(X / "judge-items.json").write_text(json.dumps(items, ensure_ascii=False, indent=1), encoding="utf-8")
print("[DONE]", flush=True)
