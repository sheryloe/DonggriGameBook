# Checks for the "sounds wrong" failures the pronunciation gate misses (CosyVoice venv, CPU):
#   speaker similarity (CAM++ vs the character's reference), tail noise after the last word, and loudness.
#   <cosy venv python> voice_sanity.py <items.json> <out.json>
# items: [{id, file, speaker}]  speaker = "narrator" or npc id from refs-v6.
import json, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
ARGS, sys.argv = sys.argv[1:], [sys.argv[0], "plan"]
from beat_production import MODEL_HOME  # noqa: E402
import numpy as np, onnxruntime, soundfile as sf, torch, torchaudio  # noqa: E402
import torchaudio.compliance.kaldi as kaldi  # noqa: E402
R = Path("F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator")
refs = json.loads((R / "refs-v6/reference-manifest-v6.json").read_text(encoding="utf-8"))["references"]
NARR = R / "narrator-v1/design/A_archivist_male.take1.wav"
session = onnxruntime.InferenceSession(str(MODEL_HOME / "campplus.onnx"), providers=["CPUExecutionProvider"])
def load16k(p):
    a, sr = sf.read(str(p), dtype="float32", always_2d=True); m = torch.from_numpy(a[:, 0])
    return torchaudio.functional.resample(m, sr, 16000) if sr != 16000 else m
def embed(p):
    f = kaldi.fbank(load16k(p).unsqueeze(0), num_mel_bins=80, dither=0, sample_frequency=16000); f = f - f.mean(dim=0, keepdim=True)
    v = session.run(None, {session.get_inputs()[0].name: f.unsqueeze(0).numpy()})[0].flatten(); return v / np.linalg.norm(v)
items = json.loads(Path(ARGS[0]).read_text(encoding="utf-8")); anchors = {}
_prev = Path(ARGS[1])
out = json.loads(_prev.read_text(encoding="utf-8")) if _prev.exists() else []   # resume: clips already measured are kept
_have = {r["id"] for r in out}
for it in items:
    if it["id"] in _have: continue
    sp = it["speaker"]
    if sp not in anchors: anchors[sp] = embed(NARR if sp == "narrator" else refs[sp]["slice"])
    y = load16k(it["file"]).numpy(); hop = 160
    rms = np.sqrt(np.convolve(y ** 2, np.ones(400) / 400, mode="same"))[::hop]; db = 20 * np.log10(rms + 1e-6)
    act = np.where(db > db.max() - 35)[0]; last = act[-1] if act.size else len(db) - 1
    tail_s = (len(db) - 1 - last) * hop / 16000
    # energy in the final 0.3 s relative to the loudest frame: breath/hiss/garbage after the line
    tail_db = float(db[-30:].max() - db.max()) if len(db) > 30 else 0.0
    out.append({"id": it["id"], "file": it["file"], "speaker": sp, "spk_sim": round(float(np.dot(embed(it["file"]), anchors[sp])), 3),
                "tail_silence_s": round(tail_s, 2), "tail_db": round(tail_db, 1), "rms_db": round(float(20 * np.log10(np.sqrt(np.mean(y ** 2)) + 1e-9)), 1)})
    print(f"[S] {it['id']} sim={out[-1]['spk_sim']} tail={out[-1]['tail_db']}", flush=True)
Path(ARGS[1]).write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8"); print("[DONE]", flush=True)
