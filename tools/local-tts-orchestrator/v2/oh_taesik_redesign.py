# 오태식 reference redesign (2026-10-21). The v5 design ("pressed throat, slow breathing") came out rough and bright: 3-6.5 kHz sits at -3..-4 dB
# against 0.5-1 kHz (other characters -10..-17 dB) and only 47-74 % of frames are voiced, so every clone sounded like scraping metal.
# This script designs new candidates with the same casting path (Qwen3-TTS 1.7B VoiceDesign, local) using clean low baritone wording,
# then prints the same measures so the candidates can be screened before any cloning.
#   <qwen venv python> oh_taesik_redesign.py <out_dir> [seeds=3]
import gc, json, sys, time
from pathlib import Path

sys.path.append("F:/DonggriPlatform_Asset/tools/voice/Qwen3TTS06B/.venv/Lib/site-packages")
import numpy as np
import soundfile as sf
import torch
from qwen_tts.inference.qwen3_tts_model import Qwen3TTSModel

MODEL = "E:/DonggriPlatform_Asset/models/tts/Qwen3-TTS-12Hz-1.7B-VoiceDesign/5ecdb67327fd37bb2e042aab12ff7391903235d3"
OUT = Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
SEEDS = int(sys.argv[2]) if len(sys.argv) > 2 else 3
REFERENCE_TEXT = "여기까지 오는 데 생각보다 오래 걸렸어. 길은 두 갈래야. 하나는 물에 잠겼고, 하나는 아직 확인 못 했어. 어느 쪽이든 날이 밝기 전에 정해야 해."
BASE = " Realistic close-mic Korean speech for a serious post-apocalypse story game, natural pauses, never theatrical, never bright, never like an announcer or advertisement."
DESIGNS = {
    "A_warm_baritone": "A Korean man in his mid fifties, a field recovery chief giving procedure. Deep, warm baritone with a relaxed throat, smooth and clean steady tone, no rasp, no hoarseness, no whispery noise. Slow and flat, no emotion, every sentence settles calmly at the bottom." + BASE,
    "B_round_bass": "A Korean man in his mid fifties, a heavy-set field recovery chief speaking quietly. Very low, round and soft bass-baritone, resonant chest voice, voice is clean and even with no gravel or breathiness, plain unhurried delivery, endings drop low and stay level." + BASE,
    "C_dry_clerk": "A Korean man in his mid fifties, a stern equipment clerk reading out a procedure. Low and dry matter-of-fact voice, clean tidy diction, smooth voice without roughness or whisper, firm and economical, no emotion." + BASE,
}

started = time.time()
try:
    model = Qwen3TTSModel.from_pretrained(MODEL, device_map="cuda:0", dtype=torch.float16); device = "cuda fp16"
except Exception as error:
    print(f"[LOAD] GPU load failed: {type(error).__name__}: {str(error)[:200]} -> CPU", flush=True)
    gc.collect(); torch.cuda.empty_cache()
    model = Qwen3TTSModel.from_pretrained(MODEL, device_map="cpu", dtype=torch.float32); device = "cpu fp32"
print(f"[LOAD] {device} in {time.time() - started:.0f}s", flush=True)
results = []
for name, instruct in DESIGNS.items():
    for k in range(SEEDS):
        path = OUT / f"{name}.s{k + 1}.wav"
        if path.exists():
            continue
        seed = 93000 + k
        torch.manual_seed(seed); np.random.seed(seed)
        t0 = time.time()
        wavs, rate = model.generate_voice_design(text=REFERENCE_TEXT, instruct=instruct, language="korean", do_sample=True, temperature=0.8, top_p=0.9)
        audio = np.asarray(wavs[0], dtype=np.float32).reshape(-1)
        if not audio.size or not np.all(np.isfinite(audio)):
            print(f"[GEN] {name} s{k + 1} invalid waveform", flush=True); continue
        audio = audio * (0.891 / float(np.max(np.abs(audio))))
        sf.write(str(path), audio, int(rate), subtype="PCM_16")
        results.append({"design": name, "seed": seed, "file": path.name, "seconds": round(len(audio) / rate, 2), "rate": int(rate)})
        print(f"[GEN] {name} s{k + 1} {len(audio) / rate:.1f}s in {time.time() - t0:.0f}s", flush=True)
(OUT / "designs.json").write_text(json.dumps({"model": MODEL, "device": device, "reference_text": REFERENCE_TEXT, "designs": DESIGNS, "results": results}, ensure_ascii=False, indent=2), encoding="utf-8")
print("[DONE]", flush=True)
