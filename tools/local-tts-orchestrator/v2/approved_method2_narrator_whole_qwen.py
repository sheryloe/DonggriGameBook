# Whole-sentence narration with Qwen3 VoiceDesign: one generation per line, the mood arc described in the instruction
# (no splicing). Same voice descriptions as the designs the user liked.
import json
import sys
import time
from pathlib import Path

sys.path.append("F:/DonggriPlatform_Asset/tools/voice/Qwen3TTS06B/.venv/Lib/site-packages")
import numpy as np
import soundfile as sf
import torch
from qwen_tts.inference.qwen3_tts_model import Qwen3TTSModel

MODEL = "E:/DonggriPlatform_Asset/models/tts/Qwen3-TTS-12Hz-1.7B-VoiceDesign/5ecdb67327fd37bb2e042aab12ff7391903235d3"
DESIGN = Path("F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator/narrator-v1/design")
OUT = Path("F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator/narrator-v1/whole")
OUT.mkdir(parents=True, exist_ok=True)
designs = json.loads((DESIGN / "designs.json").read_text(encoding="utf-8"))["designs"]
LINES = {
    "brief": ("새벽 네 시, 꺼진 송신탑이 한 번 떨었고 편성실 스피커가 열여덟 초 동안 살아났다.",
              "Read it as one continuous sentence with natural Korean phrasing. Start quiet and matter-of-fact on the time, let the voice drop slightly in wonder at the dead tower trembling, and end with restrained tension on the speaker coming alive. No exaggeration."),
    "ambush": ("물속에서 무언가 서류함을 밀어 종이가 한 장씩 떠오른다. 지금 정해야 한다.",
               "Low and hushed for the first sentence as if not to be heard, then a short pause, and the last sentence firm and urgent but still quiet."),
    "return": ("살린 목소리는 가방 안에 있고, 놓친 이름은 아직 저 아래에 있다.",
               "Tired and steady for the first half, then the second half heavier and quieter, holding back grief. Slow, natural pacing."),
}
model = Qwen3TTSModel.from_pretrained(MODEL, device_map="cuda:0", dtype=torch.float16)
rows = []
for name, voice in designs.items():
    for key, (text, arc) in LINES.items():
        for take in range(2):
            seed = 97000 + take
            torch.manual_seed(seed); np.random.seed(seed)
            t0 = time.time()
            wavs, rate = model.generate_voice_design(text=text, instruct=f"{voice} {arc}", language="korean", do_sample=True, temperature=0.7, top_p=0.9)
            audio = np.asarray(wavs[0], dtype=np.float32).reshape(-1)
            audio = audio * (0.891 / float(np.max(np.abs(audio))))
            path = OUT / f"{name}.{key}.qwen.take{take + 1}.wav"
            sf.write(str(path), audio, int(rate), subtype="PCM_16")
            rows.append({"design": name, "line": key, "method": "qwen_voicedesign_whole", "take": take + 1, "file": path.name, "text": text, "seconds": round(len(audio) / rate, 2)})
            print(f"[QWEN] {name} {key} take{take + 1} {len(audio) / rate:.1f}s in {time.time() - t0:.0f}s", flush=True)
(OUT / "qwen.json").write_text(json.dumps(rows, ensure_ascii=False, indent=1), encoding="utf-8")
print("[DONE]", flush=True)

