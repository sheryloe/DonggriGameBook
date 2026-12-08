# P1 voice v2 — pick one narration take per line (CosyVoice venv, CPU): Whisper CER + CAM++ similarity to voice A + length.
#   <cosy venv python> narration_select.py <directions-p1-754.json> <out_dir> <chapter>
# Copies the pick to out/lines/<id>.wav and writes out/narration-selection.json (lines needing a retake are listed).
import json
import shutil
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
ARGS, sys.argv = sys.argv[1:], [sys.argv[0], "plan"]
import beat_production as base  # noqa: E402

directions_path, out, chapter = Path(ARGS[0]), Path(ARGS[1]), ARGS[2]
REFERENCE = Path("F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator/narrator-v1/design/A_archivist_male.take1.wav")
CAMPPLUS = base.MODEL_HOME / "campplus.onnx"


def main() -> None:
    import numpy as np
    import onnxruntime
    import soundfile as sf
    import torch
    import torchaudio
    import torchaudio.compliance.kaldi as kaldi
    from transformers import pipeline

    rows = [r for r in json.loads(directions_path.read_text(encoding="utf-8")) if r["chapter"] == chapter and r["kind"] != "dialogue"]
    session = onnxruntime.InferenceSession(str(CAMPPLUS), providers=["CPUExecutionProvider"])
    asr = pipeline("automatic-speech-recognition", model=str(base.ASR_HOME), tokenizer=str(base.ASR_HOME), feature_extractor=str(base.ASR_HOME), device=-1, torch_dtype=torch.float32)

    def load16k(path):
        audio, sr = sf.read(str(path), dtype="float32", always_2d=True)
        mono = torch.from_numpy(audio[:, 0])
        return torchaudio.functional.resample(mono, sr, 16000) if sr != 16000 else mono

    def embed(path):
        feat = kaldi.fbank(load16k(path).unsqueeze(0), num_mel_bins=80, dither=0, sample_frequency=16000)
        feat = feat - feat.mean(dim=0, keepdim=True)
        vec = session.run(None, {session.get_inputs()[0].name: feat.unsqueeze(0).numpy()})[0].flatten()
        return vec / np.linalg.norm(vec)

    reference = embed(REFERENCE)
    cache_path = out / "narration-qa-cache.json"
    cache = json.loads(cache_path.read_text(encoding="utf-8")) if cache_path.exists() else {}
    (out / "lines").mkdir(parents=True, exist_ok=True)
    picks, retake = {}, []
    for row in rows:
        scored = []
        for take in sorted((out / "takes").glob(f"{row['id']}.t*.wav")):
            if take.name not in cache:
                audio = load16k(take).numpy()
                heard = asr({"array": audio, "sampling_rate": 16000}, generate_kwargs={"language": "ko", "task": "transcribe"}, return_timestamps=True)["text"].strip()
                cache[take.name] = {"asr": heard, "cer": round(base.cer(row["text"], heard), 3), "sim": round(float(np.dot(embed(take), reference)), 3), "seconds": round(len(audio) / 16000, 2)}
                cache_path.write_text(json.dumps(cache, ensure_ascii=False), encoding="utf-8")
            scored.append({"file": take.name, **cache[take.name]})
        if not scored:
            retake.append(row["id"])
            continue
        has_number = any(ch.isdigit() for ch in row["text"])
        max_cer = 0.25 if has_number else 0.12
        too_long = lambda t: t["seconds"] > 1.5 + 0.32 * len(base.norm(row["text"]))  # noqa: E731
        good = [t for t in scored if t["cer"] <= max_cer and t["sim"] >= 0.5 and not too_long(t)]
        pick = max(good, key=lambda t: (t["sim"] - t["cer"])) if good else min(scored, key=lambda t: (too_long(t), t["cer"], -t["sim"]))
        shutil.copyfile(out / "takes" / pick["file"], out / "lines" / f"{row['id']}.wav")
        picks[row["id"]] = {**pick, "passed": bool(good), "takes": len(scored)}
        if not good:
            retake.append(row["id"])
    sims = sorted(v["sim"] for v in picks.values())
    report = {"chapter": chapter, "lines": len(rows), "picked": len(picks), "passed": sum(v["passed"] for v in picks.values()), "retake": retake,
              "sim_min_median": [sims[0], sims[len(sims) // 2]] if sims else None, "picks": picks}
    (out / "narration-selection.json").write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding="utf-8")
    print(json.dumps({k: report[k] for k in ("chapter", "lines", "picked", "passed", "sim_min_median")} | {"retake": len(retake)}), flush=True)


if __name__ == "__main__":
    main()
