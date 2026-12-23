#!/usr/bin/env python3
"""r232 item 4: sentence frames that repeat inside the app's own screens during one run (reads a11y/*.yml dumps).

For each run folder: take every paragraph/text/strong/listitem line of >= 14 characters from the screens that carry
app-owned sentences (RESULT, BATTLE settlement, CHAPTER_MAP, DEADLINE, SAFEHOUSE, EVENT receipts), normalise digits to N and
quoted names to 「X」, and count in how many different dumps of the run the frame appears.  A frame in >= K dumps of one run is
"repeated". Prints per-run totals and the top frames. Chapter text (event body / choice cards) is excluded by screen filter.
usage: python an_repeat_frames_r232.py <root> [--k 3] [--top 25] [--screens RESULT,settlement,CHAPTER_MAP,...]
"""
import glob
import os
import re
import sys
from collections import Counter, defaultdict

LINE = re.compile(r'^\s*- (?:paragraph|text|strong|listitem|status|note|button|group)(?: "[^"]*")?: (?P<t>.+)$')


def frame(t):
    t = t.strip().strip('"')
    t = re.sub(r'「[^」]*」', '「X」', t)
    t = re.sub(r'\d+(?:\.\d+)?', 'N', t)
    return t


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    root = sys.argv[1]
    k = int(sys.argv[sys.argv.index("--k") + 1]) if "--k" in sys.argv else 3
    top = int(sys.argv[sys.argv.index("--top") + 1]) if "--top" in sys.argv else 25
    screens = ("RESULT", "settlement", "CHAPTER_MAP", "DEADLINE", "SAFEHOUSE")
    if "--screens" in sys.argv:
        screens = tuple(sys.argv[sys.argv.index("--screens") + 1].split(","))
    runs = defaultdict(list)
    for f in sorted(glob.glob(os.path.join(root, "**", "a11y", "*.yml"), recursive=True)):
        base = os.path.basename(f)
        if not any(s in base for s in screens):
            continue
        run = os.path.relpath(os.path.dirname(os.path.dirname(f)), root)
        runs[run].append(f)
    grand = Counter()
    per_run_total = {}
    for run, files in sorted(runs.items()):
        seen = defaultdict(set)
        for f in files:
            for line in open(f, encoding="utf-8").read().splitlines():
                m = LINE.match(line)
                if not m:
                    continue
                t = m.group("t")
                if len(t) < 14 or t.startswith("[") or t.endswith("]") and t.startswith("["):
                    continue
                seen[frame(t)].add(os.path.basename(f))
        rep = {fr: len(v) for fr, v in seen.items() if len(v) >= k}
        per_run_total[run] = (len(files), len(rep), sum(rep.values()))
        for fr, n in rep.items():
            grand[fr] += n
    print("run                               dumps  frames>=K  frame-appearances")
    tot_f = tot_a = 0
    for run, (n, fr, ap) in per_run_total.items():
        print(f"{run:34s} {n:5d} {fr:9d} {ap:10d}")
        tot_f += fr
        tot_a += ap
    print(f"TOTAL repeated frames (per run, summed) = {tot_f}, appearances = {tot_a}")
    print(f"-- top {top} frames by appearances over all runs")
    for fr, n in grand.most_common(top):
        print(f"{n:4d}  {fr[:150]}")


if __name__ == "__main__":
    main()
