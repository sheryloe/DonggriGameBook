# Converts the Qwen performance takes of one speaker's lines (P1_SPK, default npc_oh_taesik; 오태식 has six) onto new reference voices (CosyVoice3 voice conversion, the same call the
# B2 runner uses in mood_exp_cosy.py) so candidates can be compared on real lines.
#   <cosy venv python> oh_vc.py <out_dir> label=ref.wav [label=ref.wav ...]
# Source per line: the Qwen take that B2 picked (decision.json); with --all-takes every Qwen take of the line.
import json, os, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
ARGS, sys.argv = sys.argv[1:], [sys.argv[0], "plan"]
from beat_production import SOURCE_HOME, MODEL_HOME  # noqa: E402
R = Path("F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator")
out = Path(ARGS[0]); allt = "--all-takes" in ARGS
refs = dict(a.split("=", 1) for a in ARGS[1:] if "=" in a)
os.environ.update({"HF_HUB_OFFLINE": "1", "TRANSFORMERS_OFFLINE": "1", "HF_DATASETS_OFFLINE": "1", "MODELSCOPE_CACHE": r"F:\DonggriPlatform_Asset\tools\voice\CosyVoice3-P1-v1\cache\modelscope"})
sys.path.insert(0, str(SOURCE_HOME)); sys.path.insert(0, str(SOURCE_HOME / "third_party" / "Matcha-TTS")); sys.modules["wetext"] = None
import numpy as np, soundfile as sf, torch  # noqa: E402
from cosyvoice.cli.cosyvoice import AutoModel  # noqa: E402
from cosyvoice.utils.common import set_all_random_seed  # noqa: E402
d = json.loads((R / "directions-v2/directions-p1-754.json").read_text(encoding="utf-8"))
SPK = os.environ.get("P1_SPK", "npc_oh_taesik")
lines = [x for x in d if x["speaker"] == SPK]
dec = {}
for dd in ["pilot-b2-ch01", "b2-CH01", "b2-CH02", "b2-CH03", "b2-CH04", "b2-CH05"]:
    f = R / dd / "decision.json"
    if f.exists():
        for r in json.loads(f.read_text(encoding="utf-8"))["rows"]: dec[r["id"]] = (dd, r)
model = AutoModel(model_dir=str(MODEL_HOME), fp16=False)
def cat(gen):
    a = torch.cat([o["tts_speech"].detach().float().cpu() for o in gen], dim=1).squeeze().numpy().astype(np.float32)
    return a * (0.891 / float(np.max(np.abs(a))))
for label, ref in refs.items():
    (out / label).mkdir(parents=True, exist_ok=True)
    for l in lines:
        dd, r = dec[l["id"]]
        srcs = []
        if allt:
            for t in r["takes"]:
                q = Path(t["file"]).parent.parent / "qwen" / Path(t["file"]).name
                if q.exists(): srcs.append((f"t{t['run']}_{t['take']}", q))
        else:
            pk = r["pick"]; q = Path(pk["file"]).parent.parent / "qwen" / Path(pk["file"]).name
            srcs.append((f"pick_{pk['run']}_{pk['take']}", q))
        for tag, q in srcs:
            p = out / label / f"{l['id']}.{tag}.wav"
            if p.exists(): continue
            if sf.info(str(q)).duration > 21: print("[RUNAWAY]", q.name, flush=True); continue
            set_all_random_seed(98000)
            sf.write(str(p), cat(model.inference_vc(str(q), ref, stream=False)), 24000, subtype="PCM_16")
            print("[VC]", label, p.name, flush=True)
print("[DONE]", flush=True)
