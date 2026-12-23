# r233 (copy of sum_runs_r232.py + press kinds, auto-armed tags, map window cards, dup phrases): per-run summary lines of driver_r233 summary.json files (usage: python sum_runs_r232.py <runs root>)
import json, sys, glob, os, collections, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import an_a11y_dups_r233 as dups
sys.stdout.reconfigure(encoding="utf8")
root = sys.argv[1]
for d in sorted(glob.glob(root + '/*/')):
    f = d + 'summary.json'
    if not os.path.exists(f):
        continue
    s = json.load(open(f, encoding='utf8'))
    r = s.get('r228', {}); r9 = s.get('r229', {}); r7 = s.get('r227', {}); r31 = s.get('r231', {})
    iss = s.get('issues', {}); issn = sum((len(v) if isinstance(v, list) else v) for v in iss.values()) if isinstance(iss, dict) else iss
    e = r.get('edge', {}); bf = r.get('battleFirst2', []); two = sum(1 for b in bf if b['fully'] >= 2)
    ma = r.get('mapAll', []); st = r9.get('settlements', []); aud = s.get('audio', {})
    ef = r7.get('eventFirst', []); byc = collections.defaultdict(lambda: [0, 0])
    for x in ef:
        byc[x['chapter']][0] += 1; byc[x['chapter']][1] += 1 if x['cardIn'] else 0
    band = s.get('band', {}) or {}
    fights = s.get('fights', []); presses = sum(len(x.get('picks', [])) for x in fights)
    print(f"{os.path.basename(d[:-1])}: steps={s.get('steps')} min={s.get('minutes')} ended={s.get('ended')} final={s.get('finalScreen')} issues={issn} presses={presses} overflowN={s.get('overflowN')} smallN={len(s.get('small', []))} clipped={len(s.get('clipped', []))}")
    print(f"   EDGE steps={e.get('steps')} over={e.get('over')} max={e.get('max')}  BATTLE two-cards {two}/{len(bf)}  MAP mid both={sum(1 for m in ma if m['both'])}/{len(ma)}  descIn={sum(1 for m in ma if m['descIn'])}/{len(ma)} curBehindBar={sum(1 for m in ma if m.get('curBehindBar'))}")
    print(f"   EVENT first card in window {sum(v[1] for v in byc.values())}/{len(ef)} per-chapter { {k: f'{v[1]}/{v[0]}' for k, v in sorted(byc.items())} }  BAND textOverlapMaxPx={band.get('textOverlapMaxPx')} controlOverlapMaxPx={band.get('controlOverlapMaxPx')}")
    print(f"   SETTLE fights={len(st)} lost={r9.get('settleLost')} checked={r9.get('settleChecked')} mismatch={r9.get('settleMismatch')} clipped(top)={r9.get('settleClipped')} | AUDIO plays={aud.get('plays')} errorsN={aud.get('errorsN')} bgmAbortN={r9.get('bgmAbortN')}")
    print(f"   AXE states={r31.get('axeStates')} critical={r31.get('axeCritical')} serious={r31.get('axeSerious')} moderate={r31.get('axeModerate')} dumps={r31.get('a11yDumps')} severe={r31.get('axeStatesWithSevere')}")
    axl = [(m['chapter'], m.get('axisLastBar'), m.get('axisWhatBar'), m.get('barH'), m.get('barShown'), m.get('both'), m.get('curBehindBar')) for m in ma if m.get('axisLastBar') or m.get('axisLastAbove')]
    chg = [a for a in axl if a[1] and '→' in a[1]]
    print(f"   AXIS map arrivals with a 「방금」 line={len(axl)}/{len(ma)}  moved={len(chg)} " + ' | '.join(f"{a[0]}:{a[1]} what={a[2]} barH={a[3]} shown={a[4]} both={a[5]} behind={a[6]}" for a in chg[:6]))
    ng = s.get('r224', {}).get('endingNewGame')
    print(f"   ENDING newGame={ng}")

    # r233: press kinds (steps.jsonl desc), auto-armed tags, map window cards, dup phrases over the run's a11y dumps
    kinds = collections.Counter()
    try:
        for line in open(d + 'steps.jsonl', encoding='utf8'):
            r_ = json.loads(line); desc = r_.get('desc')
            if not desc: continue
            k = desc.split(':')[0].split('|')[0]
            if k == 'choice': k = 'choice-singlepath' if '한 갈래 길' in desc else ('choice-fight' if '교전 선택' in desc else 'choice-field')
            if k.startswith('battle'): k = 'battle'
            kinds[k] += 1
    except FileNotFoundError:
        pass
    tags = s.get('r233', {}).get('pressTags', [])
    armed = collections.Counter((t['kind'], t['armed']) for t in tags)
    print(f"   PRESS total={sum(kinds.values())} kinds={dict(kinds)} tags={dict(armed)}")
    mw = s.get('r233', {}).get('mapWin', [])
    nw = [m.get('nodeWin') for m in ma if m.get('nodeWin')]
    if nw:
        print(f"   MAPWIN arrivals={len(nw)} reachIn(sum)={sum(x['reachIn'] for x in nw)} lockIn(sum)={sum(x['lockIn'] for x in nw)} anyIn={sum(x['anyIn'] for x in nw)} reachTotal={sum(x['reachTotal'] for x in nw)} lockTotal(rendered)={sum(x['lockTotal'] for x in nw)} foldRow={sum(1 for x in nw if x['foldRow'])} canvasH(avg)={round(sum(x['canvasH'] for x in nw)/len(nw))} canvasTop(avg)={round(sum(x['canvasTop'] for x in nw)/len(nw))} firstWindowReachCards(per arrival)={[x['reachIn'] for x in nw]}")
    drows = []
    for f_ in sorted(glob.glob(d + 'a11y/*.yml')):
        drows += dups.analyze(f_)
    print(f"   DUPS dump files={len(glob.glob(d + 'a11y/*.yml'))} dup phrases={len(drows)} in names={len(set((x[2]) for x in drows))}")
