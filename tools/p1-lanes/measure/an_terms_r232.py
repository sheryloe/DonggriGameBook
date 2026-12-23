#!/usr/bin/env python3
"""r232 item 4: terminology + repeated-frame survey of app-owned strings (apps/part1/src, not chapter JSON, comments skipped).

Terms (one concept each, the name the HUD/glossary uses first):
  gauge 부상:   canonical 「부상 누적」 (stat) / 「부상」 (short, with a %)    variants counted: 부상 누적, 부상, 상처
  gauge 감염:   canonical 「감염 위험」                                       variants: 감염 위험, 감염(not followed by 위험·체·자·원·되), 오염
  pressure:     canonical 「접근 압박」                                       variants: 접근 압박, 압박, 거리, 위협과의 거리
  strain:       canonical 「누적 부담」                                       variants: 누적 부담, 부담
  route axis:   canonical 「경로」                                            variants: 경로 축, 경로, 노선, 성향
Also finds repeated sentence frames: a string with digits and names replaced (N/X) that appears in >= K different source lines.
usage: python an_terms_r232.py [--frames K]
"""
import glob
import os
import re
import sys
from collections import Counter, defaultdict

ROOT = "G:/Donggri_DevDrive/repos/DonggrolGameBook/apps/part1/src"
STR_RE = re.compile(r'`((?:[^`\\]|\\.)*)`|"((?:[^"\\\n]|\\.)*)"|\'((?:[^\'\\\n]|\\.)*)\'')
HANGUL = re.compile(r'[가-힣]')

TERMS = {
    "감염 위험(정식)": re.compile(r'감염 위험'),
    "감염 + 숫자/%·'감염 100' 꼴": re.compile(r'감염(?! 위험)(?:\s*\d|\s*X|\s*100|이 )'),
    "접근 압박(정식)": re.compile(r'접근 압박'),
    "압박(접근 없이)": re.compile(r'(?<!접근 )압박'),
    "위협과의 거리": re.compile(r'위협과의 거리|거리가 (?:줄|늘|벌)'),
    "부상 누적(정식)": re.compile(r'부상 누적'),
    "부상 % 꼴": re.compile(r'부상 ?(?:\$\{|\d)|부상\s*X'),
    "누적 부담(정식)": re.compile(r'누적 부담'),
    "부담(누적 없이)": re.compile(r'(?<!누적 )부담'),
    "경로 축": re.compile(r'경로 축'),
    "경로(축 없이)": re.compile(r'경로(?! 축)'),
    "성향": re.compile(r'성향'),
    "결말 조건표": re.compile(r'결말 조건표'),
    "결말 조건": re.compile(r'결말 조건(?!표)'),
}


def strings():
    for path in sorted(glob.glob(ROOT + "/**/*.ts*", recursive=True)):
        rel = os.path.relpath(path, ROOT).replace("\\", "/")
        if rel.startswith("generated") or rel.startswith("content/"):
            continue
        for ln, line in enumerate(open(path, encoding="utf-8").read().splitlines(), 1):
            s = line.strip()
            if s.startswith("//") or s.startswith("*") or s.startswith("/*") or s.startswith("{/*"):
                continue
            for m in STR_RE.finditer(line):
                t = next(g for g in m.groups() if g is not None)
                if HANGUL.search(t):
                    yield rel, ln, t


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    k = int(sys.argv[sys.argv.index("--frames") + 1]) if "--frames" in sys.argv else 4
    counts = Counter()
    where = defaultdict(list)
    frames = defaultdict(set)
    for rel, ln, t in strings():
        for name, rx in TERMS.items():
            n = len(rx.findall(t))
            if n:
                counts[name] += n
                where[name].append(f"{rel}:{ln}")
        # frame: digits/${...}/quoted names -> N / X ; keep only sentences with a predicate-ish ending
        f = re.sub(r'\$\{[^}]*\}', 'X', t)
        f = re.sub(r'\d+(?:\.\d+)?', 'N', f)
        f = re.sub(r'「[^」]*」', '「X」', f)
        f = f.strip()
        if len(f) >= 14 and re.search(r'(다|요|니다|다\.)$', f.rstrip('.!?」 ')):
            frames[f].add(f"{rel}:{ln}")
    print("-- terms")
    for name in TERMS:
        print(f"{name:34s} {counts[name]:4d}   e.g. {', '.join(where[name][:3])}")
    rep = [(f, sorted(v)) for f, v in frames.items() if len(v) >= k]
    print(f"-- repeated frames (same sentence skeleton in >= {k} source lines): {len(rep)}")
    for f, v in sorted(rep, key=lambda kv: -len(kv[1])):
        print(f"{len(v):3d}  {f[:100]}   {v[0]}")


if __name__ == "__main__":
    main()
