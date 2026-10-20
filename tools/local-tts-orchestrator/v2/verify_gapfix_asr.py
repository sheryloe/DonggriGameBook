# Verifies that the silence-shortening (gapfix.py) did not touch speech: transcribes the original and the shortened wav of every
# changed line with Whisper (Korean) and compares the two transcripts. A pass needs identical text or CER <= 0.05 against each other.
#   python verify_gapfix_asr.py <report.json> <originals dir with <CH>/lines/<id>.wav> <shortened dir> <out.json>
# The two dirs are laid out like production-b2 / production-b2-gapfix-*/ (CHxx/lines/<id>.wav).
import sys, os, json, re
import numpy as np, soundfile as sf, torch
from transformers import pipeline
rep, odir, fdir, out = sys.argv[1:5]
ASR = r"E:\DonggriPlatform_Asset\models\asr\openai-whisper-small\973afd24965f72e36ca33b3055d56a652f456b4d"
gpu = os.environ.get("P1_ASR_GPU", "1") == "1" and torch.cuda.is_available()
asr = pipeline("automatic-speech-recognition", model=ASR, tokenizer=ASR, feature_extractor=ASR, device=0 if gpu else -1, torch_dtype=torch.float16 if gpu else torch.float32)
def heard(path):
    x, sr = sf.read(path, dtype="float32")
    if x.ndim > 1: x = x.mean(1)
    if sr != 16000:
        n = int(len(x) * 16000 / sr); x = np.interp(np.linspace(0, len(x) - 1, n), np.arange(len(x)), x).astype("float32")
    return asr({"array": x, "sampling_rate": 16000}, generate_kwargs={"language": "ko", "task": "transcribe"}, return_timestamps=True)["text"].strip()
norm = lambda t: re.sub(r"[^가-힣0-9]", "", t)
def ed(a, b):
    d = list(range(len(b) + 1))
    for i in range(1, len(a) + 1):
        p, d[0] = d[0], i
        for j in range(1, len(b) + 1):
            t = d[j]; d[j] = min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] != b[j - 1])); p = t
    return d[-1]
rows = [r for r in json.load(open(rep, encoding="utf8")) if r.get("cuts")]
res = []; bad = 0
for r in rows:
    ch = r["id"].split(".")[0]
    a = os.path.join(odir, ch, "lines", r["id"] + ".wav"); b = os.path.join(fdir, ch, "lines", r["id"] + ".wav")
    if not (os.path.exists(a) and os.path.exists(b)): continue
    ta, tb = heard(a), heard(b)
    cer = ed(norm(ta), norm(tb)) / max(1, len(norm(ta)))
    ok = cer <= 0.05; bad += (not ok)
    res.append({"id": r["id"], "cut_s": r["cut_s"], "cer_between": round(cer, 3), "ok": ok, "before": ta, "after": tb})
json.dump({"checked": len(res), "failed": bad, "rows": res}, open(out, "w", encoding="utf8"), ensure_ascii=False, indent=1)
print(f"checked {len(res)} lines, mismatching {bad}")
