# Generate N candidate takes per line WITHOUT in-process ASR (the Whisper-on-CPU step inside the CosyVoice process hung
# repeatedly, 2026-10-11). Resumable: existing take files are skipped. Narration/system use the voice-A tone references
# (variant B), dialogue uses the refs-v5 NPC voices. Selection happens later in a separate process (pick_takes.mjs).
#   <cosy venv python> gen_takes.py <ids.json {"ids":[...]}> <out_dir> [takes=6] [seed_base=990000]
import json, os, sys, time
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
ARGS, sys.argv = sys.argv[1:], [sys.argv[0], "plan"]
from beat_production import PREFIX, END, SOURCE_HOME, MODEL_HOME  # noqa: E402
R = Path("F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator")
ids = json.loads(Path(ARGS[0]).read_text(encoding="utf-8"))["ids"]; out = Path(ARGS[1]); out.mkdir(parents=True, exist_ok=True)
TAKES = int(ARGS[2]) if len(ARGS) > 2 else 6; BASE = int(ARGS[3]) if len(ARGS) > 3 else 990000
rows = {r["id"]: r for r in json.loads((R / "directions-v2/directions-p1-754.json").read_text(encoding="utf-8"))}
ov = json.loads((Path(__file__).parent / "tts-text-overrides.json").read_text(encoding="utf-8"))["overrides"]
npc = json.loads(Path(os.environ.get("P1_NPC_REFS", str(R / "refs-v5/reference-manifest-v5.json"))).read_text(encoding="utf-8"))["references"]
EXP = R / "ceiling-exp-v1"
NARR_TEXT = "비가 그친 뒤에도 도시는 조용해지지 않았다. 멀리서 무너진 간판이 바람에 흔들렸고, 우리는 남은 기록을 가방 깊숙이 넣은 채 다음 골목으로 걸어 들어갔다."
TONE_REF = {"calm": "calm", "tense": "tense", "grave": "grave", "hushed": "hushed", "dry": "dry", "weary": "weary", "sorrow": "sorrow",
            "urgent": "tense", "threat": "tense", "firm": "tense", "resolved": "tense", "relief": "calm", "tender": "calm", "earnest": "calm",
            "worried": "hushed", "hesitant": "hushed", "bitter": "dry", "wry": "dry", "cold_polite": "dry", "command": "tense", "held_anger": "grave", "casual": "dry", "pleading": "sorrow", "defensive": "dry"}
os.environ.update({"HF_HUB_OFFLINE": "1", "TRANSFORMERS_OFFLINE": "1", "HF_DATASETS_OFFLINE": "1", "MODELSCOPE_CACHE": r"F:\DonggriPlatform_Asset\tools\voice\CosyVoice3-P1-v1\cache\modelscope"})
sys.path.insert(0, str(SOURCE_HOME)); sys.path.insert(0, str(SOURCE_HOME / "third_party" / "Matcha-TTS")); sys.modules["wetext"] = None
import numpy as np, soundfile as sf, torch  # noqa: E402
from cosyvoice.cli.cosyvoice import AutoModel  # noqa: E402
from cosyvoice.utils.common import set_all_random_seed  # noqa: E402
rate = 24_000
def trim(a, pad=0.10):
    act = np.flatnonzero(np.abs(a) >= 0.01)
    if not act.size: return a
    lead = int(pad * rate); core = a[max(0, int(act[0] - lead)):min(len(a), int(act[-1] + lead))]
    return np.concatenate([np.zeros(max(0, lead - int(act[0])), dtype=a.dtype), core])
todo = [(i, t) for i in ids for t in range(TAKES) if not (out / f"{i}.t{t + 1}.wav").exists()]
print(f"[LOAD] {len(todo)} takes to generate", flush=True)
if not todo: print("[DONE]", flush=True); raise SystemExit(0)
model = AutoModel(model_dir=str(MODEL_HOME), fp16=False)
started = time.time()
for n, (lid, t) in enumerate(todo, 1):
    r = rows[lid]; text = ov[lid]["tts"] if lid in ov else r["text"]
    if r["kind"] == "dialogue":
        ref = npc[r["speaker"]]; prompt_text, prompt_wav, speed = ref["ref_text"], ref["slice"], 1.0
    else:
        prompt_text, prompt_wav = NARR_TEXT, str(EXP / f"B_ref.{TONE_REF.get(r['tone'], 'calm')}.wav"); speed = 1.0 if r["kind"] == "narration" else 1.05
    set_all_random_seed(BASE + n * 7 + t)
    chunks = [o["tts_speech"].detach().float().cpu() for o in model.inference_zero_shot(text, f"{PREFIX}{END}{prompt_text}", prompt_wav, stream=False, speed=speed, text_frontend=False)]
    a = trim(torch.cat(chunks, dim=1).squeeze().numpy().astype(np.float32))
    if not a.size or not np.all(np.isfinite(a)): print(f"[BAD] {lid} t{t + 1}", flush=True); continue
    a = a * (0.891 / float(np.max(np.abs(a))))
    p = out / f"{lid}.t{t + 1}.wav"; part = p.with_suffix(".part.wav")
    sf.write(str(part), a, rate, subtype="PCM_16"); os.replace(part, p)
    print(f"[TAKE] {n}/{len(todo)} {lid} t{t + 1} {len(a) / rate:.1f}s elapsed={(time.time() - started) / 60:.1f}m", flush=True)
print("[DONE]", flush=True)
