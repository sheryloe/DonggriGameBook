# Pronunciation-aware re-scoring: Whisper writes spelling, the script is spelling, but what the voice must get right is the
# PRONUNCIATION. Both sides go through Korean G2P (g2pk2 + python-mecab-ko shim), digits in the ASR are read out
# (native numbers before native counters), and CER is computed on jamo. Adds `pcer` to every row of metrics.json.
#   <supertonic venv python> phonetic_rescore.py <metrics.json>
import sys, json, re, types, importlib.machinery, unicodedata
import mecab
sh = types.ModuleType("eunjeon"); sh.Mecab = mecab.MeCab; sh.__spec__ = importlib.machinery.ModuleSpec("eunjeon", None); sys.modules["eunjeon"] = sh
from g2pk2 import G2p
g2p = G2p()
NATIVE = {1:"한",2:"두",3:"세",4:"네",5:"다섯",6:"여섯",7:"일곱",8:"여덟",9:"아홉",10:"열",11:"열한",12:"열두",13:"열세",14:"열네",15:"열다섯",16:"열여섯",17:"열일곱",18:"열여덟",19:"열아홉",20:"스무"}
SINO = "영일이삼사오육칠팔구"
COUNTERS = ("개","명","장","번","시","갈래","곳","점","사람","발","칸","줄","살","대","척")
def sino(n):
    if n == 0: return "영"
    out = ""; units = [(1000,"천"),(100,"백"),(10,"십")]
    for u, w in units:
        d = n // u
        if d: out += ("" if d == 1 else SINO[d]) + w; n %= u
    return out + (SINO[n] if n else "")
def read_digits(t):
    def rep(m):
        n = int(m.group(1)); rest = t[m.end():m.end()+3]
        if n in NATIVE and any(rest.lstrip().startswith(c) for c in COUNTERS): return NATIVE[n]
        return sino(n)
    return re.sub(r"(\d+)", rep, t)
def jamo(t):
    t = re.sub(r"[^가-힣]", "", t)
    return unicodedata.normalize("NFD", t)
def cer(a, b):
    if not a: return 0.0
    d = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        prev, d[0] = d[0], i
        for j, cb in enumerate(b, 1):
            prev, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, prev + (ca != cb))
    return d[len(b)] / len(a)
path = sys.argv[1]; rows = json.load(open(path, encoding="utf-8"))
for r in rows:
    if "spcer" in r and "pcer" in r: continue  # already scored (this runs again for every check of a folder)
    ref = jamo(g2p(r["text"])); hyp = jamo(g2p(read_digits(r["asr"])))
    r["pcer"] = round(cer(ref, hyp), 3)
    syl = lambda t: re.sub(r"[^가-힣]", "", t)
    r["spcer"] = round(cer(syl(g2p(r["text"])), syl(g2p(read_digits(r["asr"])))), 3)
json.dump(rows, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
v = [r["pcer"] for r in rows]
sv = [r["spcer"] for r in rows]
print(json.dumps({"mean_spcer": round(sum(sv)/len(sv), 4), "spcer_gt_0.10": sum(x > 0.10 for x in sv), "spcer_gt_0.15": sum(x > 0.15 for x in sv), "lines": len(rows), "mean_pcer": round(sum(v)/len(v), 4), "pcer_gt_0.10": sum(x > 0.10 for x in v), "pcer_gt_0.15": sum(x > 0.15 for x in v), "mean_cer": round(sum(r["cer"] for r in rows)/len(rows), 4), "cer_gt_0.15": sum(r["cer"] > 0.15 for r in rows)}))
