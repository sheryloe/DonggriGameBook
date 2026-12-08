# Mood experiment step 2 (CosyVoice3): variant A = per-speaker tone reference (the speaker's own voice reading the reference
# passage in the line's tone via instruct2) then zero-shot; variant B = voice conversion of the Qwen performance onto the
# speaker's reference voice (keeps Qwen's prosody, swaps timbre). Plus the current production take for comparison.
#   <cosy venv python> mood_exp_cosy.py <exp_dir>
import json, os, sys, shutil
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
ARGS, sys.argv = sys.argv[1:], [sys.argv[0], "plan"]
from beat_production import PREFIX, END, TONES, SOURCE_HOME, MODEL_HOME  # noqa: E402
R = Path("F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator"); X = Path(ARGS[0])
for d in ("A", "B", "ref", "cur"): (X / d).mkdir(parents=True, exist_ok=True)
lines = json.loads((X / "lines.json").read_text(encoding="utf-8"))
ov = json.loads((Path(__file__).parent / "tts-text-overrides.json").read_text(encoding="utf-8"))["overrides"]
npc = json.loads((R / "refs-v6/reference-manifest-v6.json").read_text(encoding="utf-8"))["references"]
NARR_WAV = str(R / "narrator-v1/design/A_archivist_male.take1.wav")
NARR_TEXT = json.loads((R / "narrator-v1/design/designs.json").read_text(encoding="utf-8"))["reference_text"]
PASSAGE = "비가 그친 뒤에도 도시는 조용해지지 않았다. 멀리서 무너진 간판이 바람에 흔들렸고, 우리는 남은 기록을 가방 깊숙이 넣은 채 다음 골목으로 걸어 들어갔다."
os.environ.update({"HF_HUB_OFFLINE": "1", "TRANSFORMERS_OFFLINE": "1", "HF_DATASETS_OFFLINE": "1", "MODELSCOPE_CACHE": r"F:\DonggriPlatform_Asset\tools\voice\CosyVoice3-P1-v1\cache\modelscope"})
sys.path.insert(0, str(SOURCE_HOME)); sys.path.insert(0, str(SOURCE_HOME / "third_party" / "Matcha-TTS")); sys.modules["wetext"] = None
import numpy as np, soundfile as sf, torch  # noqa: E402
from cosyvoice.cli.cosyvoice import AutoModel  # noqa: E402
from cosyvoice.utils.common import set_all_random_seed  # noqa: E402
rate = 24000; model = AutoModel(model_dir=str(MODEL_HOME), fp16=False)
def cat(gen):
    a = torch.cat([o["tts_speech"].detach().float().cpu() for o in gen], dim=1).squeeze().numpy().astype(np.float32)
    return a * (0.891 / float(np.max(np.abs(a))))
items = []
for r in lines:
    sp = "narrator" if r["kind"] != "dialogue" else r["speaker"]
    ref_wav = NARR_WAV if sp == "narrator" else npc[sp]["slice"]
    text = ov[r["id"]]["tts"] if r["id"] in ov else r["text"]
    tone_ref = X / "ref" / f"{sp}.{r['tone']}.wav"
    SKIP_A = os.environ.get("P1_SKIP_A") == "1"  # B-only production runs
    if not SKIP_A and not tone_ref.exists():
        set_all_random_seed(98000); sf.write(str(tone_ref), cat(model.inference_instruct2(PASSAGE, f"{PREFIX} {TONES.get(r['tone'], TONES['calm'])}{END}", ref_wav, stream=False, text_frontend=False)), rate, subtype="PCM_16")
    for t in range(int(os.environ.get("P1_TAKES", "2"))):  # must match the Qwen take count (3 in B2 runs)
        pa = X / "A" / f"{r['id']}.t{t+1}.wav"
        if not SKIP_A and not pa.exists():
            set_all_random_seed(99000 + t); sf.write(str(pa), cat(model.inference_zero_shot(text, f"{PREFIX}{END}{PASSAGE}", str(tone_ref), stream=False, text_frontend=False)), rate, subtype="PCM_16")
        q = X / "qwen" / f"{r['id']}.t{t+1}.wav"; pb = X / "B" / f"{r['id']}.t{t+1}.wav"
        if q.exists() and not pb.exists() and sf.info(str(q)).duration > 21:  # legit takes are < 19 s; a take at the 24 s frame cap is a runaway
            print(f"[RUNAWAY] {q.name} {sf.info(str(q)).duration:.0f}s skipped", flush=True)
        elif q.exists() and not pb.exists():
            sf.write(str(pb), cat(model.inference_vc(str(q), ref_wav, stream=False)), rate, subtype="PCM_16")
        items += [{"id": f"A|{r['id']}|t{t+1}", "file": str(pa).replace("\\", "/"), "text": text}, {"id": f"B|{r['id']}|t{t+1}", "file": str(pb).replace("\\", "/"), "text": text}, {"id": f"Q|{r['id']}|t{t+1}", "file": str(q).replace("\\", "/"), "text": text}]
    cur = R / ("production-v4" if r["kind"] == "dialogue" else "production-v4b") / r["chapter"] / "lines" / f"{r['id']}.wav"
    shutil.copyfile(cur, X / "cur" / f"{r['id']}.wav"); items.append({"id": f"C|{r['id']}|t1", "file": str(X / "cur" / f"{r['id']}.wav").replace("\\", "/"), "text": text})
    print(f"[LINE] {r['id']}", flush=True)
(X / "items.json").write_text(json.dumps(items, ensure_ascii=False, indent=1), encoding="utf-8"); print("[DONE]", flush=True)
