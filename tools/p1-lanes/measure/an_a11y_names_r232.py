#!/usr/bin/env python3
"""r232 item 1: count duplicated numbers and value-before-label order in accessibility-tree dumps (a11y/*.yml from driver cfg.axe).

usage: python an_a11y_names_r232.py <dir-or-glob-root> [--show N]
 - walks every a11y/*.yml under the root
 - D1 "dup": a node name (button/link/group/progressbar/region/status/...) in which the same number appears twice
   (names that contain a plus/minus delta such as 「+1」 are skipped: those are separate item lines, not duplicates)
 - D2 "flip" (BATTLE dumps only; result screens read label then value): a value-only line (strong/text that is just a number, with optional %) directly followed by a label-only text line
   (value read before its name), within the same parent.
 - D3 "stray": names with a lone separator (" , " / " ,") left by block joins.
Prints per-kind totals, distinct patterns, and per-file counts as JSON when --json is given.
"""
import glob
import json
import os
import re
import sys
from collections import Counter

NAME_RE = re.compile(r'^\s*- (?P<role>[a-z]+) "(?P<name>(?:[^"\\]|\\.)*)"')
LINE_RE = re.compile(r'^(?P<indent>\s*)- (?P<role>[a-z]+)(?: "(?P<name>(?:[^"\\]|\\.)*)")?(?:(?:: (?P<text>.*))|:)?(?: \[[^\]]*\])*$')
NUM_RE = re.compile(r'\d+')
VALUE_ONLY = re.compile(r'^"?[\d.,]+%?"?$')
LABEL_HINT = re.compile(r'^(부상 누적|감염 위험|소음|기력|오염|접근 압박|시간|기한)')


def analyze(path):
    dup, flip, stray = [], [], []
    lines = open(path, encoding="utf-8").read().splitlines()
    parsed = []
    for line in lines:
        m = LINE_RE.match(line)
        if not m:
            parsed.append(None)
            continue
        parsed.append((len(m.group("indent")), m.group("role"), m.group("name"), m.group("text")))
    for entry in parsed:
        if not entry:
            continue
        _, role, name, text = entry
        if name is not None and role not in ("link", "img", "navigation", "complementary", "heading"):
            adjacent = re.search(r'(?<![\d.])(\d+)%?\s+(?![\d%])', name)
            hud_name = re.match(r'^(부상 누적|감염 위험|오염|소음)', name) is not None
            nums = NUM_RE.findall(name)
            repeated = any(c >= 2 for c in Counter(nums).values())
            if adjacent or (hud_name and repeated):
                dup.append((role, name))
            if re.search(r'\s,|,\s*$', name) and ' , ' in name or name.startswith(' ,'):
                stray.append((role, name))
    battle = "BATTLE" in os.path.basename(path)
    # D2: classify same-indent neighbours as V (value-only line) / L (label line); a maximal alternating V/L run that
    # STARTS with V is read value-before-name. A run starting with L (label, value, label, value) is the right order.
    kinds = []
    for entry in parsed:
        if not entry:
            kinds.append(("x", 0, ""))
            continue
        ind, role, name, text = entry
        t = (text or "").strip().strip('"')
        if role in ("text", "strong", "paragraph") and t and VALUE_ONLY.match(t):
            kinds.append(("V", ind, t))
        elif role in ("text", "strong", "paragraph") and t and LABEL_HINT.match(t):
            kinds.append(("L", ind, t))
        else:
            kinds.append(("x", ind, t))
    i = 0
    while battle and i < len(kinds):
        k, ind, t = kinds[i]
        if k not in ("V", "L"):
            i += 1
            continue
        j = i
        seen_l = False
        prev = None
        while j < len(kinds) and kinds[j][0] in ("V", "L") and kinds[j][1] == ind and kinds[j][0] != prev:
            prev = kinds[j][0]
            if prev == "L":
                seen_l = True
            j += 1
        if k == "V" and seen_l:
            flip.append((kinds[i][2], kinds[i + 1][2]))
        i = max(j, i + 1)
    return dup, flip, stray


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    root = sys.argv[1]
    show = 12
    if "--show" in sys.argv:
        show = int(sys.argv[sys.argv.index("--show") + 1])
    files = sorted(glob.glob(os.path.join(root, "**", "a11y", "*.yml"), recursive=True))
    totals = {"files": len(files), "dup_files": 0, "dup": 0, "flip_files": 0, "flip": 0, "stray_files": 0, "stray": 0}
    patterns = {"dup": Counter(), "flip": Counter(), "stray": Counter()}
    for f in files:
        dup, flip, stray = analyze(f)
        if dup:
            totals["dup_files"] += 1
        if flip:
            totals["flip_files"] += 1
        if stray:
            totals["stray_files"] += 1
        totals["dup"] += len(dup)
        totals["flip"] += len(flip)
        totals["stray"] += len(stray)
        for role, name in dup:
            patterns["dup"][re.sub(r'\d+', 'N', name)[:110] + f" [{role}]"] += 1
        for v, l in flip:
            patterns["flip"][f"{v} / {l}"[:60]] += 1
        for role, name in stray:
            patterns["stray"][re.sub(r'\d+', 'N', name)[:110] + f" [{role}]"] += 1
    print(json.dumps(totals, ensure_ascii=False))
    for kind in ("dup", "flip", "stray"):
        print(f"-- {kind} distinct patterns ({len(patterns[kind])})")
        for pat, n in patterns[kind].most_common(show):
            print(f"  {n:4d}  {pat}")


if __name__ == "__main__":
    main()
