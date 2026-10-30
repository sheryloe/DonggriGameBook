#!/usr/bin/env python
"""Merges the two scoring parts (rows 1-50 and 51-100) into one table and checks the sums.

Usage: python -X utf8 merge_rescore_parts.py <SCORE_PART_AE.md> <SCORE_PART_FJ.md> <out.md> [--expect-total N]

Each part must hold a table whose lines start with `| <row number> | <name> | **<score>** |`. The merge fails (exit 1) when a row
is missing or duplicated, when a score is not a number, or when a part's own 「구간 합계」 lines disagree with the sums recomputed from its rows.
Bands are ten rows each: A = 1-10 ... J = 91-100.
"""
import re, sys, pathlib

BANDS = "ABCDEFGHIJ"
ROW = re.compile(r"^\|\s*(\d+)\s*\|\s*(.+?)\s*\|\s*\*{0,2}([0-9]+(?:\.[0-9]+)?)\*{0,2}[^|]*\|(.*)$")
BAND = re.compile(r"^\|\s*([A-J])\b[^|]*\|\s*\*{0,2}(\d+)\*{0,2}\s*\|")


def parse(path):
    """Rows are read only under a heading that starts with `## 행`, band sums only under `## 구간 합계`; other tables
    (승인 Y 원자, 측정 불가, 내려간 행) also start with `| <row> |` and must not count as rows."""
    rows, bands = {}, {}
    section = ""
    for line in pathlib.Path(path).read_text(encoding="utf-8").splitlines():
        if line.startswith("## "):
            section = "rows" if line.startswith("## 행") else ("bands" if line.startswith("## 구간 합계") else "")
            continue
        if section == "rows":
            m = ROW.match(line)
            if m:
                n = int(m.group(1))
                if 1 <= n <= 100:
                    if n in rows:
                        raise SystemExit(f"{path}: row {n} appears twice")
                    rows[n] = (m.group(2), float(m.group(3)), line)
        elif section == "bands":
            b = BAND.match(line)
            if b:
                bands[b.group(1)] = int(b.group(2))
    return rows, bands


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    expect = None
    if "--expect-total" in sys.argv:
        expect = int(sys.argv[sys.argv.index("--expect-total") + 1])
        args = [a for a in args if a != str(expect)]
    if len(args) != 3:
        raise SystemExit(__doc__)
    pa, pb, out = args
    ra, ba = parse(pa)
    rb, bb = parse(pb)
    rows = {**ra, **rb}
    if set(ra) & set(rb):
        raise SystemExit(f"rows in both parts: {sorted(set(ra) & set(rb))}")
    missing = [n for n in range(1, 101) if n not in rows]
    if missing:
        raise SystemExit(f"missing rows: {missing}")
    sums = {}
    for i, b in enumerate(BANDS):
        sums[b] = round(sum(rows[n][1] for n in range(i * 10 + 1, i * 10 + 11)))
    problems = []
    for src, bands in ((pa, ba), (pb, bb)):
        for b, v in bands.items():
            if sums[b] != v:
                problems.append(f"{pathlib.Path(src).name}: band {b} says {v}, rows add up to {sums[b]}")
    total = round(sum(v[1] for v in rows.values()))
    if expect is not None and total != expect:
        problems.append(f"total {total} != expected {expect}")
    lines = ["# 합친 채점 (자동)", "", "| 구간 | 점수 |", "|---|---|"]
    lines += [f"| {b} | {sums[b]} |" for b in BANDS]
    lines += [f"| 합계 | {total} |", "", "## 100행", ""]
    lines += [rows[n][2] for n in range(1, 101)]
    pathlib.Path(out).write_text("\n".join(lines) + "\n", encoding="utf-8", newline="")
    print("bands", sums, "total", total)
    if problems:
        print("PROBLEMS:\n  " + "\n  ".join(problems))
        sys.exit(1)


if __name__ == "__main__":
    main()
