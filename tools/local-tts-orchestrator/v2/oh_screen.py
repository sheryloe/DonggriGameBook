# Screens 오태식 reference candidates before cloning: f0, share of voiced frames, brightness (3-6.5 kHz vs 0.5-1 kHz, dB), Whisper transcript CER.
# Healthy targets (other characters' references): voiced >= 0.70, brightness <= -9 dB, f0 80-120 Hz for this role.
#   <cosy venv python> oh_screen.py <ref_dir> [more wav files or dirs...]
import sys, re, glob, os, numpy as np, soundfile as sf, pyworld as pw, librosa, torch
from transformers import pipeline
REFTEXT = "여기까지 오는 데 생각보다 오래 걸렸어. 길은 두 갈래야. 하나는 물에 잠겼고, 하나는 아직 확인 못 했어. 어느 쪽이든 날이 밝기 전에 정해야 해."
ASR = r"E:\DonggriPlatform_Asset\models\asr\openai-whisper-small\973afd24965f72e36ca33b3055d56a652f456b4d"
gpu = torch.cuda.is_available()
asr = pipeline("automatic-speech-recognition", model=ASR, tokenizer=ASR, feature_extractor=ASR, device=0 if gpu else -1, torch_dtype=torch.float16 if gpu else torch.float32)
norm = lambda t: re.sub(r"[^가-힣0-9]", "", t)
def ed(a, b):
    d = list(range(len(b) + 1))
    for i in range(1, len(a) + 1):
        p, d[0] = d[0], i
        for j in range(1, len(b) + 1):
            t = d[j]; d[j] = min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] != b[j - 1])); p = t
    return d[-1]
def measure(p):
    x, sr = sf.read(p, dtype="float64")
    if x.ndim > 1: x = x.mean(1)
    f0, _ = pw.harvest(x, sr, f0_floor=60, f0_ceil=400, frame_period=10); v = f0[f0 > 0]
    S = np.abs(librosa.stft(x.astype("float32"), n_fft=2048, hop_length=512)) ** 2
    f = librosa.fft_frequencies(sr=sr, n_fft=2048); m = S.mean(1)
    hot = 10 * np.log10(m[(f >= 3000) & (f < 6500)].sum() / m[(f >= 500) & (f < 1000)].sum())
    y = x.astype("float32")
    if sr != 16000: y = np.interp(np.linspace(0, len(y) - 1, int(len(y) * 16000 / sr)), np.arange(len(y)), y).astype("float32")
    heard = asr({"array": y, "sampling_rate": 16000}, generate_kwargs={"language": "ko", "task": "transcribe"}, return_timestamps=True)["text"].strip()
    cer = ed(norm(REFTEXT), norm(heard)) / len(norm(REFTEXT))
    return dict(f0=round(float(np.median(v))), voiced=round(len(v) / len(f0), 2), hot=round(float(hot), 1), dur=round(len(x) / sr, 1), cer=round(cer, 3))
files = []
for a in sys.argv[1:]:
    files += sorted(glob.glob(os.path.join(a, "*.wav"))) if os.path.isdir(a) else [a]
print(f"{'file':34s} f0Hz voiced  hot(dB)  dur  cer")
for p in files:
    r = measure(p)
    ok = "OK " if r["voiced"] >= 0.70 and r["hot"] <= -9 and 75 <= r["f0"] <= 125 and r["cer"] <= 0.1 else "   "
    print(f"{ok}{os.path.basename(p):32s} {r['f0']:4d}  {r['voiced']:.2f}  {r['hot']:7.1f}  {r['dur']:4.1f}  {r['cer']:.3f}")
