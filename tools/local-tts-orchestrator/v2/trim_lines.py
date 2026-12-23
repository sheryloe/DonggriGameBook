# Trims lead/tail silence of every wav in a lines/ folder to 0.10 s pads (Supertonic leaves ~0.6 s / 0.7 s). In place.
#   <any python with numpy+soundfile> trim_lines.py <lines_dir>
import sys, glob, numpy as np, soundfile as sf
PAD = 0.10; THR = 0.01
n = 0
for f in glob.glob(sys.argv[1].rstrip("/\\") + "/*.wav"):
    a, sr = sf.read(f, dtype="float32", always_2d=True); x = a[:, 0]
    idx = np.flatnonzero(np.abs(x) > THR)
    if not idx.size: continue
    s, e = max(0, idx[0] - int(PAD * sr)), min(len(x), idx[-1] + int(PAD * sr))
    y = x[s:e].copy()
    # clips that start on the first sample (CosyVoice) get the same 0.10 s of lead-in so onsets are not clipped in playback
    lead_missing = int(PAD * sr) - idx[0]
    if lead_missing > 0: y = np.concatenate([np.zeros(lead_missing, dtype=np.float32), y])
    if s == 0 and e == len(x) and lead_missing <= 0: continue
    r = min(int(0.005 * sr), len(y) // 2)
    if r: ramp = np.linspace(0, 1, r, dtype=np.float32); y[:r] *= ramp; y[-r:] *= ramp[::-1]
    sf.write(f, y, sr, subtype="PCM_16"); n += 1
print(f"[TRIM] {n} files")
