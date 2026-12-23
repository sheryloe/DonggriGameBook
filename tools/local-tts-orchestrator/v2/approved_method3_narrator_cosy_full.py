# Whole-sentence narration with CosyVoice3 zero-shot cloning of the designed voice (prompt = the design audio and
# its transcript): one generation per line, no splicing, no instruction. Then Whisper checks every take.
import gc
import json
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
sys.argv = [sys.argv[0], "plan"]
import beat_production as base  # noqa: E402

DESIGN = Path("F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator/narrator-v1/design")
AUDITION = Path("F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator/narrator-v1/audition")
OUT = Path("F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator/narrator-v1/whole")
LINES = {
    "brief": "새벽 네 시, 꺼진 송신탑이 한 번 떨었고 편성실 스피커가 열여덟 초 동안 살아났다.",
    "ambush": "물속에서 무언가 서류함을 밀어 종이가 한 장씩 떠오른다. 지금 정해야 한다.",
    "return": "살린 목소리는 가방 안에 있고, 놓친 이름은 아직 저 아래에 있다.",
}


def main() -> None:
    os.environ["HF_HUB_OFFLINE"] = "1"; os.environ["TRANSFORMERS_OFFLINE"] = "1"; os.environ["HF_DATASETS_OFFLINE"] = "1"
    os.environ["MODELSCOPE_CACHE"] = r"F:\DonggriPlatform_Asset\tools\voice\CosyVoice3-P1-v1\cache\modelscope"
    sys.path.insert(0, str(base.SOURCE_HOME)); sys.path.insert(0, str(base.SOURCE_HOME / "third_party" / "Matcha-TTS"))
    sys.modules["wetext"] = None
    import numpy as np
    import soundfile as sf
    import torch
    from cosyvoice.cli.cosyvoice import AutoModel
    from cosyvoice.utils.common import set_all_random_seed
    from transformers import pipeline

    meta = json.loads((DESIGN / "designs.json").read_text(encoding="utf-8"))
    chosen = json.loads((AUDITION / "audition.json").read_text(encoding="utf-8"))["chosen"]
    model = AutoModel(model_dir=str(base.MODEL_HOME), fp16=False)
    rate = 24_000
    rows = []
    for name in meta["designs"]:
        prompt = DESIGN / chosen[name]["file"]
        # the 10 s prompt is the start of the reference passage; give the matching transcript prefix
        prompt_text = meta["reference_text"]
        for key, text in LINES.items():
            for take in range(2):
                set_all_random_seed(98000 + take)
                chunks = [o["tts_speech"].detach().float().cpu() for o in model.inference_zero_shot(text, f"{base.PREFIX}{base.END}{prompt_text}", str(prompt), stream=False, speed=1.0, text_frontend=False)]
                audio = torch.cat(chunks, dim=1).squeeze().numpy().astype(np.float32)
                audio = audio * (0.891 / float(np.max(np.abs(audio))))
                path = OUT / f"{name}.{key}.cosyfull.take{take + 1}.wav"
                sf.write(str(path), audio, rate, subtype="PCM_16")
                rows.append({"design": name, "line": key, "method": "cosyvoice_zero_shot_whole", "take": take + 1, "file": path.name, "text": text, "seconds": round(len(audio) / rate, 2)})
                print(f"[COSY] {name} {key} take{take + 1} {len(audio) / rate:.1f}s", flush=True)
    del model; gc.collect(); torch.cuda.empty_cache()
    asr = pipeline("automatic-speech-recognition", model=str(base.ASR_HOME), tokenizer=str(base.ASR_HOME), feature_extractor=str(base.ASR_HOME), device=-1, torch_dtype=torch.float32)
    qwen = []
    for row in qwen + rows:
        audio, sr = sf.read(str(OUT / row["file"]), dtype="float32", always_2d=True)
        heard = asr({"array": audio[:, 0], "sampling_rate": sr}, generate_kwargs={"language": "ko", "task": "transcribe"}, return_timestamps=True)["text"].strip()
        row["asr"], row["cer"] = heard, round(base.cer(row["text"], heard), 3)
        print(f"[QA] {row['file']} cer={row['cer']} | {heard}", flush=True)
    (OUT / "cosy_full.json").write_text(json.dumps(qwen + rows, ensure_ascii=False, indent=1), encoding="utf-8")
    print("[DONE]", flush=True)


if __name__ == "__main__":
    main()
