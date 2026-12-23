# Compares every changed voice cue (new mp3 in public/) with its original line wav: Whisper transcript (Korean), duration,
# active RMS and longest in-line silence. Flags: transcript CER > 0.05, RMS differs by > 1.5 dB, new cue longer than the original + 0.15 s.
#   python verify_cues_asr.py <changed_cues2.json> <out.json>
import sys, os, json, re
import numpy as np, soundfile as sf, torch
from transformers import pipeline
rows = json.load(open(sys.argv[1], encoding="utf8")); out = sys.argv[2]
ASR = r"E:\DonggriPlatform_Asset\models\asr\openai-whisper-small\973afd24965f72e36ca33b3055d56a652f456b4d"
gpu = os.environ.get("P1_ASR_GPU", "1") == "1" and torch.cuda.is_available()
asr = pipeline("automatic-speech-recognition", model=ASR, tokenizer=ASR, feature_extractor=ASR, device=0 if gpu else -1, torch_dtype=torch.float16 if gpu else torch.float32)
def load(p):
    x, sr = sf.read(p, dtype="float32")
    if x.ndim > 1: x = x.mean(1)
    return x, sr
def stats(x, sr):
    n = int(sr * 0.01); k = len(x) // n
    db = 20 * np.log10(np.sqrt((x[:k * n].reshape(k, n) ** 2).mean(1) + 1e-12))
    sil = db < max(-40.0, db.max() - 35); act = np.where(~sil)[0]
    best = cur = 0
    for s in sil[act[0]:act[-1] + 1]:
        cur = cur + 1 if s else 0; best = max(best, cur)
    return len(x) / sr, float(np.mean(db[~sil])), best * 0.01, float(np.abs(x).max())
def heard(x, sr):
    if sr != 16000:
        m = int(len(x) * 16000 / sr); x = np.interp(np.linspace(0, len(x) - 1, m), np.arange(len(x)), x).astype("float32")
    return asr({"array": x, "sampling_rate": 16000}, generate_kwargs={"language": "ko", "task": "transcribe"}, return_timestamps=True)["text"].strip()
norm = lambda t: re.sub(r"[^가-힣0-9]", "", t)
def ed(a, b):
    d = list(range(len(b) + 1))
    for i in range(1, len(a) + 1):
        p, d[0] = d[0], i
        for j in range(1, len(b) + 1):
            t = d[j]; d[j] = min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] != b[j - 1])); p = t
    return d[-1]
res = []
for r in rows:
    xo, so = load(r["orig"]); xn, sn = load(r["new_mp3"])
    do, ro, go, po = stats(xo, so); dn, rn, gn, pn = stats(xn, sn)
    to, tn = heard(xo, so), heard(xn, sn)
    cer = ed(norm(to), norm(tn)) / max(1, len(norm(to)))
    flags = []
    if cer > 0.05: flags.append("text")
    if abs(rn - ro) > 1.5: flags.append("loudness")
    if dn > do + 0.15: flags.append("longer")
    if pn > 0.995: flags.append("clip")
    res.append({"id": r["line_id"], "speaker": r["speaker"], "gapfixed": r["gapfixed"], "dur_orig": round(do, 2), "dur_new": round(dn, 2), "rms_orig": round(ro, 2), "rms_new": round(rn, 2), "gap_orig": round(go, 2), "gap_new": round(gn, 2), "peak_new": round(pn, 3), "cer": round(cer, 3), "flags": flags, "before": to, "after": tn})
json.dump(res, open(out, "w", encoding="utf8"), ensure_ascii=False, indent=1)
bad = [x for x in res if x["flags"]]
print(f"checked {len(res)} cues; flagged {len(bad)}")
for f in ["text", "loudness", "longer", "clip"]: print(f, sum(1 for x in res if f in x["flags"]))
