#!/usr/bin/env python3
"""r233 item 1: count the same phrase read twice inside one accessible name, on every screen state (a11y/*.yml dumps from driver cfg.axe).

usage: python an_a11y_dups_r233.py <root> [--show N] [--files]
 - walks <root>/**/a11y/*.yml; reads every node that has a quoted name (button, group, region, status, ...; not img/link/heading/navigation)
 - splits the name into words (punctuation dropped), finds any word n-gram (n >= 2, >= 4 chars without spaces) that occurs at
   two non-overlapping positions of the same name -> one "dup phrase" per distinct maximal phrase in that name
 - a name whose first part (before " - ") is a single word that appears again later also counts (single-word place names)
 - skipped: the route-axes note (axis rows share a suffix) and phrases with a signed number (separate delta rows)
 - numbers are tokens, so 「성공 72% ... 성공 88%」 is not a repeat but 「23시간 남음 ... 23시간 남음」 is.
Prints totals, kinds (role), screens and the most common patterns; --files prints per-file counts.
"""
import glob
import json
import os
import re
import sys
from collections import Counter

NAME_RE = re.compile(r"""^\s*- '?(?P<role>[a-z]+) "(?P<name>(?:[^"\\]|\\.)*)\"""")
SKIP_ROLES = {"img", "navigation", "heading", "link"}


def words(name):
    out = []
    for tok in re.split(r'[\s,—·()「」\[\]:;/]+', name):
        tok = tok.strip('.')
        if tok:
            out.append(tok)
    return out


def repeats(name):
    w = words(name)
    found = []
    n_w = len(w)
    covered = [False] * n_w
    for n in range(min(8, n_w // 2), 1, -1):
        seen = {}
        for i in range(0, n_w - n + 1):
            if any(covered[i:i + n]):
                continue
            gram = tuple(w[i:i + n])
            if len("".join(gram)) < 4:
                continue
            if gram in seen and seen[gram] + n <= i:
                found.append(" ".join(gram))
                for k in range(seen[gram], seen[gram] + n):
                    covered[k] = True
                for k in range(i, i + n):
                    covered[k] = True
            elif gram not in seen:
                seen[gram] = i
    if " — " in name:
        first, rest = name.split(" — ", 1)
        fw = words(first)
        if len(fw) == 1 and len(fw[0]) >= 3 and fw[0] in words(rest) and not any(fw[0] in f for f in found):
            found.append(fw[0])
    return found


def analyze(path):
    rows = []
    for line in open(path, encoding="utf-8").read().splitlines():
        m = NAME_RE.match(line)
        if not m:
            continue
        role, name = m.group("role"), m.group("name")
        if role in SKIP_ROLES:
            continue
        name = name.replace('\\"', '"')
        if name.startswith("결말이 읽는 경로 값"):
            continue  # four axis rows 「X 경로 미정 · Y 경로 미정」 share a suffix on purpose
        for phrase in repeats(name):
            if re.search(r'[+\-]\d', phrase):
                continue  # stat delta rows 「부상 +2」 listed in two different sections (gain list / effect list)
            rows.append((role, phrase, name))
    return rows


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    root = sys.argv[1]
    show = int(sys.argv[sys.argv.index("--show") + 1]) if "--show" in sys.argv else 15
    files = sorted(glob.glob(os.path.join(root, "**", "a11y", "*.yml"), recursive=True))
    tot = Counter()
    pats = Counter()
    roles = Counter()
    per_screen = Counter()
    perfile = {}
    examples = {}
    for f in files:
        rows = analyze(f)
        perfile[os.path.relpath(f, root)] = len(rows)
        if rows:
            tot["files_with_dup"] += 1
        tot["dup_phrases"] += len(rows)
        screen = re.sub(r'^\d+_CH\d+_', '', os.path.basename(f))
        screen = re.split(r'_', screen)[0]
        for role, phrase, name in rows:
            key = re.sub(r'\d+', 'N', phrase)
            pats[key] += 1
            roles[role] += 1
            per_screen[screen] += 1
            examples.setdefault(key, name[:170])
    tot["files"] = len(files)
    print(json.dumps(dict(tot), ensure_ascii=False))
    print("-- by role", dict(roles))
    print("-- by screen", dict(per_screen))
    print(f"-- distinct phrases ({len(pats)})")
    for pat, n in pats.most_common(show):
        print(f"  {n:4d}  {pat}   e.g. {examples[pat]}")
    if "--files" in sys.argv:
        for k, v in perfile.items():
            if v:
                print(v, k)


if __name__ == "__main__":
    main()
