# P1 voice v5 — design the ten NPC voices with Qwen3-TTS 1.7B VoiceDesign (local), the same casting path that produced the
# approved narrator voice A: each design speaks one neutral conversational passage (~12 s) that becomes the CosyVoice3
# zero-shot prompt (exact transcript known, no Speaker-1 tag, no stray speech). Genders/ages: V1_CHARACTER_BIBLE §1-1.
#   <qwen venv python> npc_voice_design.py <out_dir> [takes=3]
import gc, json, sys, time
from pathlib import Path

sys.path.append("F:/DonggriPlatform_Asset/tools/voice/Qwen3TTS06B/.venv/Lib/site-packages")
import numpy as np
import soundfile as sf
import torch
from qwen_tts.inference.qwen3_tts_model import Qwen3TTSModel

MODEL = "E:/DonggriPlatform_Asset/models/tts/Qwen3-TTS-12Hz-1.7B-VoiceDesign/5ecdb67327fd37bb2e042aab12ff7391903235d3"
OUT = Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
TAKES = int(sys.argv[2]) if len(sys.argv) > 2 else 3
REFERENCE_TEXT = "여기까지 오는 데 생각보다 오래 걸렸어. 길은 두 갈래야. 하나는 물에 잠겼고, 하나는 아직 확인 못 했어. 어느 쪽이든 날이 밝기 전에 정해야 해."
BASE = " Realistic close-mic Korean speech for a serious post-apocalypse story game, natural breathing and pauses, never theatrical, never bright, never like an announcer or advertisement."
DESIGNS = {
    "npc_yoon_haein": "A Korean woman in her late thirties, a radio operator speaking to a companion. Mid-range, dry, even voice, calm and factual, slightly tired, sentences close flatly downward." + BASE,
    "npc_oh_taesik": "A Korean man in his mid fifties, a field recovery chief giving procedure. Low, thick chest voice, slow breathing, pressed throat, no emotion, every sentence lands heavily at the bottom." + BASE,
    "npc_han_yeji": "A Korean woman in her mid twenties, a nervous records assistant. Higher-pitched, thin, short of breath, hesitant starts, sentence ends rise as if asking for confirmation." + BASE,
    "npc_jung_noah": "A Korean man in his early forties, a waterway courier and dealer. Mid-low, relaxed unhurried rhythm, wry and transactional, clipped casual sentence endings." + BASE,
    "npc_seo_jinseo": "A Korean man in his late forties, a boat owner at a derelict dock. Low, blunt, gruff, few words, short flat casual endings." + BASE,
    "npc_baek_dohyeong": "A Korean man in his mid forties, a slippery pass dealer making excuses. Mid-range, quick and smooth, evasive, polite words but sentence ends trail off leaving room to escape." + BASE,
    "npc_ahn_bogyeong": "A Korean woman in her early fifties, former facility manager leading a lower-level base. Mid-low, short and firm, practical, commanding plain speech with hard endings." + BASE,
    "npc_ryu_seon": "A Korean woman in her early forties, an elegant upper-floor garden representative. Mid-range, slow and deliberate, polite formal speech, composed and slightly cold." + BASE,
    "npc_han_somyeong": "A Korean man in his late forties, a former night supervisor of a sorting unit. Mid-low, slightly slow, weary, responsible, a sigh hidden under plain statements." + BASE,
    "npc_kim_ara": "A Korean woman in her early forties, a research engineer who checks numbers. Mid-range, crisp, precise articulation, measured pace, sentences close with conditions." + BASE,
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
    for take in range(TAKES):
        path = OUT / f"{name}.take{take + 1}.wav"
        if path.exists():
            continue
        seed = 92000 + take
        torch.manual_seed(seed); np.random.seed(seed)
        t0 = time.time()
        wavs, rate = model.generate_voice_design(text=REFERENCE_TEXT, instruct=instruct, language="korean", do_sample=True, temperature=0.8, top_p=0.9)
        audio = np.asarray(wavs[0], dtype=np.float32).reshape(-1)
        if not audio.size or not np.all(np.isfinite(audio)):
            print(f"[GEN] {name} take{take + 1} invalid waveform", flush=True); continue
        audio = audio * (0.891 / float(np.max(np.abs(audio))))
        sf.write(str(path), audio, int(rate), subtype="PCM_16")
        results.append({"design": name, "take": take + 1, "seed": seed, "file": path.name, "seconds": round(len(audio) / rate, 2), "rate": int(rate), "gen_seconds": round(time.time() - t0, 1)})
        print(f"[GEN] {name} take{take + 1} {len(audio) / rate:.1f}s in {time.time() - t0:.0f}s", flush=True)
(OUT / "designs.json").write_text(json.dumps({"model": MODEL, "device": device, "reference_text": REFERENCE_TEXT, "designs": DESIGNS, "results": results}, ensure_ascii=False, indent=2), encoding="utf-8")
print("[DONE]", flush=True)
