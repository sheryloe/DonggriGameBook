# Speech-only comparison: removes the silent frames from the old (live) and new cue, then compares the two speech-only signals by their
# log-magnitude spectrograms (25 ms frames, 10 ms hop, best lag within +-3 frames; a waveform correlation is far too sensitive to a 5 ms shift).
# Identical speech gives a spectrogram correlation close to 1 and the same speech-only length.
#   python verify_cues_speech.py <changed_cues3.json> <out.json>
import sys, json
import numpy as np, soundfile as sf
rows = json.load(open(sys.argv[1], encoding="utf8"))
def speech(p):
    x, sr = sf.read(p, dtype="float32")
    if x.ndim > 1: x = x.mean(1)
    n = int(sr * 0.01); k = len(x) // n
    db = 20 * np.log10(np.sqrt((x[:k * n].reshape(k, n) ** 2).mean(1) + 1e-12))
    keep = db >= max(-40.0, db.max() - 35)
    y = np.concatenate([x[i * n:(i + 1) * n] for i in range(k) if keep[i]]) if keep.any() else x
    return y, sr
def spec(y, sr):
    if sr != 16000:
        m = int(len(y) * 16000 / sr); y = np.interp(np.linspace(0, len(y) - 1, m), np.arange(len(y)), y).astype("float32")
    w = np.hanning(400); hop = 160
    fr = np.stack([y[i:i + 400] * w for i in range(0, len(y) - 400, hop)])
    mag = np.abs(np.fft.rfft(fr, n=512, axis=1))[:, 3:130]
    return np.log(mag + 1e-4)
res = []
for r in rows:
    a, sra = speech(r["orig"]); b, srb = speech(r["new_mp3"])
    A, B = spec(a, sra), spec(b, srb); best = -1.0
    for d in range(-3, 4):
        u, v = (A[d:], B[:len(B) - d]) if d >= 0 else (A[:len(A) + d], B[-d:])
        m = min(len(u), len(v))
        if m < 20: continue
        u, v = u[:m], v[:m]
        u = u - u.mean(1, keepdims=True); v = v - v.mean(1, keepdims=True)
        c = float(np.mean(np.sum(u * v, 1) / (np.linalg.norm(u, axis=1) * np.linalg.norm(v, axis=1) + 1e-9)))
        best = max(best, c)
    res.append({"id": r["line_id"], "gapfixed": r["gapfixed"], "speech_len_old": round(len(a) / sra, 3), "speech_len_new": round(len(b) / srb, 3), "corr": round(best, 4)})
json.dump(res, open(sys.argv[2], "w"), indent=1)
low = [x for x in res if x["corr"] < 0.9 or abs(x["speech_len_old"] - x["speech_len_new"]) > 0.05]
print(f"checked {len(res)} cues; corr<0.9 or speech length differs >50ms: {len(low)}")
for g in (True, False):
    s = [x["corr"] for x in res if x["gapfixed"] == g]
    print("gapfixed" if g else "non-gapfixed", "n", len(s), "corr min", min(s), "median", sorted(s)[len(s) // 2])
for x in low[:8]: print(" ", x)
