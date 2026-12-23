"""r236 (copy of sum_runs_r235.py): adds, per run, the battle first-screen two-card count EXCLUDING the entries measured while the previous fight's settlement panel covered the screen
(a one-press fight ends before the driver's 1.5 s measure, so the measured 'first screen' is that fight's 「이탈 정산」 panel; r236 fights can end in one press, r235 fights could not), the presses split into ordinary / boss,
and the per-fight press list. Usage: python -I -X utf8 sum_runs_r236.py <runsRoot>"""
import json, sys, glob, os
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "sum_runs_r235.py"), encoding="utf8").read().split("root = sys.argv[1]")[0])
root = sys.argv[1]
for d in sorted(glob.glob(root + '/*/')):
    f = d + 'summary.json'
    if not os.path.exists(f):
        continue
    s = json.load(open(f, encoding='utf8'))
    r = s.get('r228', {}); bf = r.get('battleFirst2', [])
    covered = lambda b: any(('정산' in (row.get('t') or '') or '조우 손실' in (row.get('t') or '')) for row in b.get('rows', []))
    clean = [b for b in bf if not covered(b)]
    two = lambda L: sum(1 for b in L if b['fully'] >= 2)
    fights = s.get('fights', [])
    pr = [len(x.get('picks', [])) for x in fights]
    bosses = [len(x.get('picks', [])) for x in fights if x.get('boss')]
    ords = [len(x.get('picks', [])) for x in fights if not x.get('boss')]
    ef = (s.get('r227') or {}).get('eventFirst', [])
    cin = sum(1 for e in ef if e.get('cardIn'))
    print(f"{os.path.basename(d[:-1])}: presses={sum(pr)} ordinary={sum(ords)}/{len(ords)} boss={sum(bosses)}/{len(bosses)} list={pr}")
    print(f"   BATTLE two-cards raw {two(bf)}/{len(bf)}  settlement-covered {len(bf)-len(clean)}  clean {two(clean)}/{len(clean)} (ordinary {two([b for b in clean if not b.get('boss')])}/{len([b for b in clean if not b.get('boss')])} boss {two([b for b in clean if b.get('boss')])}/{len([b for b in clean if b.get('boss')])})")
    print(f"   EVENT first card {cin}/{len(ef)} " + ' '.join(f"{c}:{sum(1 for e in ef if e['chapter']==c and e['cardIn'])}/{sum(1 for e in ef if e['chapter']==c)}" for c in ['CH01','CH02','CH03','CH04','CH05']))
