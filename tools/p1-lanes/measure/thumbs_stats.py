"""Pixel statistics for probe_thumbs_pix.mjs output: mean gray per node, locked-node mean, same-chapter pair correlation (64x32 grayscale, z-normalised).
Usage: python -I -X utf8 thumbs_stats.py <outDir>
"""
import json
import sys
import itertools
from pathlib import Path
import numpy as np
from PIL import Image

root = Path(sys.argv[1])
index = json.loads((root / "index.json").read_text(encoding="utf8"))
rows = []
for n in index:
    p = root / n["chapter"] / f"{n['id']}.png"
    if not n.get("shot") or not p.exists():
        continue
    im = Image.open(p).convert("L")
    a = np.asarray(im, dtype=np.float64)
    small = np.asarray(im.resize((64, 32), Image.BILINEAR), dtype=np.float64)
    z = (small - small.mean()) / (small.std() or 1.0)
    rows.append({**n, "mean": float(a.mean()), "z": z})

res = {"nodes": len(rows), "distinct_src": len({r["src"] for r in rows if r["src"]}), "per_chapter": {}}
locked = [r["mean"] for r in rows if r["locked"]]
unlocked = [r["mean"] for r in rows if not r["locked"]]
res["locked_mean"] = float(np.mean(locked)) if locked else None
res["locked_n"] = len(locked)
res["locked_lt40"] = sum(1 for v in locked if v < 40)
res["unlocked_mean"] = float(np.mean(unlocked)) if unlocked else None
pairs = []
for ch in sorted({r["chapter"] for r in rows}):
    rs = [r for r in rows if r["chapter"] == ch]
    srcs = {}
    for r in rs:
        srcs.setdefault(r["src"], []).append(r["id"])
    same = {k: v for k, v in srcs.items() if k and len(v) > 1}
    res["per_chapter"][ch] = {"nodes": len(rs), "distinct_src": len([k for k in srcs if k]), "shared_src": same}
    for a, b in itertools.combinations(rs, 2):
        c = float((a["z"] * b["z"]).mean())
        pairs.append({"ch": ch, "a": a["id"], "b": b["id"], "corr": round(c, 3), "same_src": bool(a["src"] and a["src"] == b["src"])})
res["same_src_pairs"] = sorted([p for p in pairs if p["same_src"]], key=lambda p: -p["corr"])
res["max_same_src_corr"] = max([p["corr"] for p in pairs if p["same_src"]], default=None)
res["pairs_corr_gt_0_5"] = [p for p in pairs if p["corr"] > 0.5]
res["max_corr_any"] = max([p["corr"] for p in pairs], default=None)
res["nodes_mean"] = {f"{r['chapter']}:{r['id']}": [round(r["mean"], 1), r["locked"]] for r in rows}
(root / "stats.json").write_text(json.dumps(res, ensure_ascii=False, indent=1), encoding="utf8")
print(json.dumps({k: res[k] for k in ["nodes", "distinct_src", "locked_mean", "locked_n", "locked_lt40", "unlocked_mean", "max_same_src_corr", "max_corr_any"]}, ensure_ascii=False))
print("pairs corr>0.5:", len(res["pairs_corr_gt_0_5"]), [(p["ch"], p["a"], p["b"], p["corr"]) for p in res["pairs_corr_gt_0_5"][:12]])
print({k: (v["nodes"], v["distinct_src"]) for k, v in res["per_chapter"].items()})
