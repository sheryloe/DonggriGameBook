#!/usr/bin/env python3
"""r232 item 2/4: register survey of app-owned Korean strings (apps/part1/src/**/*.ts(x), not chapter JSON, not generated).

For every string literal / template literal / JSX text that contains Hangul, find sentence endings and classify:
  F  formal polite   (…습니다 / …ㅂ니다 / …십시오 / …세요 / …하세요 / …마세요 / …ㄹ까요)
  H  해요체          (…해요 / …예요 / …에요 / …어요 / …아요 / …죠 / …지요)
  P  plain written   (…다. / …한다 / …된다 / …않는다 / …없다 / …이다 / …았다 / …었다)
Narration (battle log, ending/coda text, scene text) is plain by design; instruction/explanation text is F.
usage: python an_tone_r232.py [--list P] [--file name-substr]
"""
import glob
import os
import re
import sys
from collections import Counter, defaultdict

ROOT = "G:/Donggri_DevDrive/repos/DonggrolGameBook/apps/part1/src"
STR_RE = re.compile(r'`((?:[^`\\]|\\.)*)`|"((?:[^"\\\n]|\\.)*)"|\'((?:[^\'\\\n]|\\.)*)\'')
JSX_TEXT_RE = re.compile(r'>([^<>{}\n]*[가-힣][^<>{}\n]*)<')
HANGUL = re.compile(r'[가-힣]')
F_END = re.compile(r'(습니다|입니다|ㅂ니다|십시오|세요|세요요|까요|니다|시오)(?=[.!?」”)\s·—,…\]]|$)')
H_END = re.compile(r'(해요|예요|에요|어요|아요|죠|지요|네요|래요|거예요|할게요|돼요|있어요|없어요)(?=[.!?」”)\s·—,…\]]|$)')
P_END = re.compile(r'(한다|된다|는다|ㄴ다|이다|았다|었다|했다|였다|없다|있다|않다|된다|린다|른다|닿는다|말한다|[가-힣]다)(?=[.!?」”)\s·—,…\]]|$)')


def classify(sentence):
    s = sentence.strip()
    if not HANGUL.search(s):
        return None
    if F_END.search(s):
        return "F"
    if H_END.search(s):
        return "H"
    if P_END.search(s):
        return "P"
    return None


def sentences(text):
    text = re.sub(r'\$\{[^}]*\}', 'X', text)
    parts = re.split(r'(?<=[.!?。])\s+|\n', text)
    return [p for p in parts if HANGUL.search(p)]


def main():
    list_kind = sys.argv[sys.argv.index("--list") + 1] if "--list" in sys.argv else None
    only = sys.argv[sys.argv.index("--file") + 1] if "--file" in sys.argv else None
    sys.stdout.reconfigure(encoding="utf-8")
    per_file = defaultdict(Counter)
    listed = []
    for path in sorted(glob.glob(ROOT + "/**/*.ts*", recursive=True)):
        rel = os.path.relpath(path, ROOT).replace("\\", "/")
        if rel.startswith("generated") or rel.startswith("content/") or rel.endswith(".json"):
            continue
        if only and only not in rel:
            continue
        src = open(path, encoding="utf-8").read()
        lines = src.splitlines()
        for ln, line in enumerate(lines, 1):
            stripped = line.strip()
            if stripped.startswith("//") or stripped.startswith("*") or stripped.startswith("/*") or stripped.startswith("{/*"):
                continue
            texts = []
            for m in STR_RE.finditer(line):
                texts.append(next(g for g in m.groups() if g is not None))
            for m in JSX_TEXT_RE.finditer(line):
                texts.append(m.group(1))
            for t in texts:
                for sent in sentences(t):
                    k = classify(sent)
                    if k:
                        per_file[rel][k] += 1
                        if list_kind and k == list_kind:
                            listed.append((rel, ln, sent.strip()[:130]))
    tot = Counter()
    print(f"{'file':52s}  F    H    P")
    for rel, c in sorted(per_file.items(), key=lambda kv: -sum(kv[1].values())):
        tot.update(c)
        print(f"{rel:52s} {c['F']:4d} {c['H']:4d} {c['P']:4d}")
    print(f"TOTAL F={tot['F']} H={tot['H']} P={tot['P']}")
    if list_kind:
        print(f"-- {list_kind} sentences ({len(listed)})")
        for rel, ln, sent in listed:
            print(f"{rel}:{ln}: {sent}")


if __name__ == "__main__":
    main()
