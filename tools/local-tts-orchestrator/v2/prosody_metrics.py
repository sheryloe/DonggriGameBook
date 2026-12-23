# Machine-ear metrics for TTS clips (no listening model involved): pronunciation (Whisper CER) + prosody (F0 spread,
# energy dynamics, pauses, rate) + a spectrogram PNG per clip for image-capable reviewers (Claude / codex).
#   <supertonic venv python> prosody_metrics.py <items.json> <out.json> [png_dir]
# items: [{id, file, text}]
import json, sys, os
from pathlib import Path
import numpy as np, soundfile as sf, librosa
os.environ.update({"HF_HUB_OFFLINE": "1", "TRANSFORMERS_OFFLINE": "1"})
items = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8")); out = Path(sys.argv[2]); png = Path(sys.argv[3]) if len(sys.argv) > 3 else None
if png: png.mkdir(parents=True, exist_ok=True)
done = {r["id"]: r for r in json.loads(out.read_text(encoding="utf-8"))} if out.exists() else {}
import torch; from transformers import pipeline
ASR = r"E:\DonggriPlatform_Asset\models\asr\openai-whisper-small\973afd24965f72e36ca33b3055d56a652f456b4d"
_gpu = os.environ.get("P1_ASR_GPU") == "1" and torch.cuda.is_available()  # sequential runner: GPU is free, keeps the CPU responsive
asr = pipeline("automatic-speech-recognition", model=ASR, tokenizer=ASR, feature_extractor=ASR, device=0 if _gpu else -1, torch_dtype=torch.float16 if _gpu else torch.float32)
import re
def norm(t): return re.sub(r"[^0-9A-Za-z가-힣]", "", t)
def cer(a, b):
    a, b = norm(a), norm(b)
    if not a: return 0.0
    d = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        prev, d[0] = d[0], i
        for j, cb in enumerate(b, 1):
            prev, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, prev + (ca != cb))
    return d[len(b)] / len(a)
for it in items:
    if it["id"] in done: continue
    y, sr = sf.read(it["file"], dtype="float32", always_2d=True); y = y[:, 0]
    if sr != 16000: y16 = librosa.resample(y, orig_sr=sr, target_sr=16000)
    else: y16 = y
    f0, vflag, _ = librosa.pyin(y16, fmin=60, fmax=400, sr=16000, frame_length=1024, hop_length=160)
    v = f0[np.isfinite(f0)]
    st = 12 * np.log2(v / np.median(v)) if v.size > 10 else np.array([0.0])
    rms = librosa.feature.rms(y=y16, frame_length=1024, hop_length=160)[0]; db = 20 * np.log10(rms + 1e-6)
    active = db > (db.max() - 35)
    # pauses: runs of inactive frames >= 0.25 s inside the clip
    runs, cur = [], 0
    for a in active:
        if not a: cur += 1
        else:
            if cur >= 25: runs.append(cur)
            cur = 0
    heard = asr({"array": y16, "sampling_rate": 16000}, generate_kwargs={"language": "ko", "task": "transcribe"}, return_timestamps=True)["text"].strip()
    dur = len(y) / sr; chars = len(norm(it["text"]))
    r = {"id": it["id"], "file": it["file"], "text": it["text"], "asr": heard, "cer": round(cer(it["text"], heard), 3), "seconds": round(dur, 2), "chars_per_sec": round(chars / max(dur, 0.1), 2),
         "f0_median_hz": round(float(np.median(v)), 1) if v.size else None, "f0_std_st": round(float(np.std(st)), 2), "f0_range_st": round(float(np.percentile(st, 95) - np.percentile(st, 5)), 2),
         "voiced_frac": round(float(np.mean(vflag)), 3), "peak": round(float(np.max(np.abs(y))), 3), "clip_frames": int(np.sum(np.abs(y) >= 0.999)), "max_gap_s": round(max(runs) / 100, 2) if runs else 0.0, "energy_std_db": round(float(np.std(db[active])), 2), "pauses": len(runs), "pause_total_s": round(sum(runs) / 100, 2)}
    if png:
        import matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt
        S = librosa.amplitude_to_db(np.abs(librosa.stft(y16, n_fft=1024, hop_length=160)), ref=np.max)
        fig, ax = plt.subplots(2, 1, figsize=(10, 4), sharex=True); t = np.arange(S.shape[1]) * 160 / 16000
        ax[0].imshow(S[:300], origin="lower", aspect="auto", extent=[0, t[-1], 0, 300 * 16000 / 1024], cmap="magma"); ax[0].set_ylabel("Hz"); ax[0].set_title(f"{it['id']}  |  {it['text'][:40]}", fontsize=9)
        tf = np.arange(len(f0)) * 160 / 16000; ax[1].plot(tf, f0, ".", ms=2); ax[1].set_ylim(60, 400); ax[1].set_ylabel("F0 Hz"); ax[1].set_xlabel("s")
        fig.tight_layout(); fig.savefig(png / (it["id"].replace("|", "_").replace(".", "_") + ".png"), dpi=80); plt.close(fig)
    done[it["id"]] = r; out.write_text(json.dumps(list(done.values()), ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"[M] {it['id']} cer={r['cer']} f0std={r['f0_std_st']} range={r['f0_range_st']} e={r['energy_std_db']} p={r['pauses']}", flush=True)
print("[DONE]", flush=True)
