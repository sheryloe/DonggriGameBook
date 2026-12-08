"""r238 (copy of sum_runs_r237.py): the chapter-entry stamina is the stamina at the FIRST card press of each chapter (battles.json, 기력 N/100 before the press), not the save written when the driver first read the chapter label (that save came after the first fight: r237 reported 17 / 24 for what were 38 / 35 at entry); adds the lowest stamina seen before / after any press, presses at stamina <= 5, and the 숨 돌림 lines of the settlements.
r237 (copy of sum_runs_r236.py + r237 fields): adds per run the body-fold facts (events with a voice hold, folded, kept open under a scrolled reader, folded while a recording was playing, recordings started while the fold was closed),
the event first-card count split by voice-pending, the hands' priced cards (no free card / every card pays / mean priced), the fatal line (one row, 「다른 카드 보기」 count and heights), the chapter-entry stamina read from the saves, and the 4 fatal-line checks.
Usage: python -I -X utf8 sum_runs_r237.py <runsRoot>"""
import json, sys, glob, os
root = sys.argv[1]
for d in sorted(glob.glob(root + '/*/')):
    f = d + 'summary.json'
    if not os.path.exists(f):
        continue
    s = json.load(open(f, encoding='utf8'))
    fights = s.get('fights', [])
    pr = [len(x.get('picks', [])) for x in fights]
    bosses = [len(x.get('picks', [])) for x in fights if x.get('boss')]
    ords = [len(x.get('picks', [])) for x in fights if not x.get('boss')]
    r = s.get('r228', {}); bf = r.get('battleFirst2', [])
    covered = lambda b: any(('정산' in (row.get('t') or '') or '조우 손실' in (row.get('t') or '')) for row in b.get('rows', []))
    clean = [b for b in bf if not covered(b)]
    two = lambda L: sum(1 for b in L if b['fully'] >= 2)
    ef = (s.get('r227') or {}).get('eventFirst', [])
    efc = [e for e in ef if e.get('cards', 0) > 0]
    cin = sum(1 for e in efc if e.get('cardIn'))
    r237 = s.get('r237') or {}
    fo = r237.get('fold', {}); pl = r237.get('plays', {}); hd = r237.get('hands', {}); ev = r237.get('eventFirst', {})
    ent = []
    for n in range(2, 6):
        p = d + f'save_CH0{n}.json'
        if os.path.exists(p):
            st = json.load(open(p, encoding='utf8')); st = st.get('state', st)['stats']
            ent.append(f"{round(st.get('injury',0))}/{round(st.get('infection',0))}/{round(st.get('stamina',0))}")
    print(f"{os.path.basename(d[:-1])}: ended={s.get('ended')} steps={s.get('steps')} min={s.get('minutes')} presses={sum(pr)} ordinary={sum(ords)}/{len(ords)} boss={sum(bosses)}/{len(bosses)} list={pr}")
    print(f"   issues={s.get('issues')} overflow={s.get('overflowN')} small={len(s.get('small', []))} clipped={len(s.get('clipped', []))} axeStates={(s.get('r231') or {}).get('axeStates')} crit={(s.get('r231') or {}).get('axeCritical')} serious={(s.get('r231') or {}).get('axeSerious')} moderate={(s.get('r231') or {}).get('axeModerate')}")
    print(f"   entry injury/infection/stamina CH02..05 (save at chapter label, after the first fight): {ent}")
    import re as _re
    bp = os.path.join(d, 'battles.json'); first = {}; lows = []; low5 = 0
    if os.path.exists(bp):
        for r in json.load(open(bp, encoding='utf8')):
            m = _re.search(r'위협 기록 / 제(\d)장', r.get('before') or ''); a1 = _re.search(r'기력\s*(\d+)/100', r.get('before') or ''); a2 = _re.search(r'기력\s*(\d+)/100', r.get('after') or '')
            if m and a1 and m.group(1) not in first: first[m.group(1)] = int(a1.group(1))
            for x in (a1, a2):
                if x: lows.append(int(x.group(1)))
        low5 = sum(1 for v in lows if v <= 5)
    print(f"   ENTRY stamina at the first press CH01..05: {[first.get(str(n)) for n in range(1, 6)]}  lowest seen {min(lows) if lows else None}  readings<=5: {low5}/{len(lows)}")
    print(f"   BATTLE two-cards raw {two(bf)}/{len(bf)} clean {two(clean)}/{len(clean)}  EVENT first card {cin}/{len(efc)} " + ' '.join(f"{c}:{sum(1 for e in efc if e['chapter']==c and e['cardIn'])}/{sum(1 for e in efc if e['chapter']==c)}" for c in ['CH01','CH02','CH03','CH04','CH05']) + f"  voicePending {sum(1 for e in efc if e.get('voicePending'))}")
    print(f"   FOLD events={fo.get('events')} voiceHold={fo.get('withVoiceHold')} closed={fo.get('closed')} keptOpen={fo.get('keptOpen')} closedWhilePlaying={fo.get('closedWhilePlaying')} | plays={pl.get('n')} whileClosed={pl.get('whileClosed')}")
    print(f"   HANDS n={hd.get('n')} open>=2 {hd.get('withOpenGe2')} noFree={hd.get('noFreeCard')} allPay={hd.get('allPay')} meanPriced={hd.get('meanPriced')} fatalShown={hd.get('fatalShown')} oneRow={hd.get('fatalOneRow')} withMore={hd.get('fatalWithMore')} moreH={hd.get('fatalMoreH')} fatalH={sorted(hd.get('fatalHeights', []))[-5:] if hd.get('fatalHeights') else None}")
    sd = (s.get('r229') or {}); fl = (s.get('r235') or {}).get('fatalLine', {})
    print(f"   settle checked={sd.get('settleChecked')} mismatch={sd.get('settleMismatch')} | fatal-line hands={fl.get('handsWithLine')} cardOnlyChecked={fl.get('cardOnlyChecked')} mismatch={fl.get('cardOnlyMismatch')} fatalChecked={fl.get('fatalChecked')}/{fl.get('fatalMismatch')} endedChecked={fl.get('endedChecked')}/{fl.get('endedMismatch')}")
