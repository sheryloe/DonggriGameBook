"""r235: one block per run directory (driver_r235.mjs output): ending, presses, issues, overflow, battle first screen two-cards (ordinary / boss apart), settlement mismatch, fatal-line comparison, axe.
Usage: python -I -X utf8 sum_runs_r235.py <runsRoot>"""
import json, sys, glob, os

root = sys.argv[1]
for d in sorted(glob.glob(root + '/*/')):
    f = d + 'summary.json'
    if not os.path.exists(f):
        continue
    s = json.load(open(f, encoding='utf8'))
    r = s.get('r228', {}); r9 = s.get('r229', {}); r31 = s.get('r231', {}); r35 = (s.get('r235') or {}).get('fatalLine') or {}
    iss = s.get('issues', {})
    issn = sum((len(v) if isinstance(v, list) else v) for v in iss.values()) if isinstance(iss, dict) else iss
    e = r.get('edge', {}); bf = r.get('battleFirst2', [])
    ordn = [b for b in bf if not b.get('boss')]; bos = [b for b in bf if b.get('boss')]
    two = lambda L: sum(1 for b in L if b['fully'] >= 2)
    fights = s.get('fights', []); presses = sum(len(x.get('picks', [])) for x in fights)
    st = r9.get('settlements', [])
    aud = s.get('audio', {})
    print(f"{os.path.basename(d[:-1])}: steps={s.get('steps')} min={s.get('minutes')} ended={s.get('ended')} final={s.get('finalScreen')} issues={issn} presses(card)={presses} overflowN={s.get('overflowN')} smallN={len(s.get('small', []))} clipped={len(s.get('clipped', []))} errors(audio)={aud.get('errorsN')}")
    print(f"   EDGE steps={e.get('steps')} over={e.get('over')} max={e.get('max')}  BATTLE two-cards all {two(bf)}/{len(bf)} ordinary {two(ordn)}/{len(ordn)} boss {two(bos)}/{len(bos)}  boss card2Bottom={[b.get('card2Bottom') for b in bos]} H={bos[0]['H'] if bos else None}")
    print(f"   SETTLE fights={len(st)} lost={r9.get('settleLost')} checked={r9.get('settleChecked')} mismatch={r9.get('settleMismatch')} clipped(top)={r9.get('settleClipped')}")
    print(f"   FATAL-LINE handsWithLine={r35.get('handsWithLine')} presses={r35.get('presses')} withDetail={r35.get('pressesWithDetail')} cardOnly checked={r35.get('cardOnlyChecked')} mismatch={r35.get('cardOnlyMismatch')} | fatal checked={r35.get('fatalChecked')} mismatch={r35.get('fatalMismatch')} | ended checked={r35.get('endedChecked')} mismatch={r35.get('endedMismatch')} records={len(r35.get('fatalRecords', []))}")
    print(f"   AXE states={r31.get('axeStates')} critical={r31.get('axeCritical')} serious={r31.get('axeSerious')} moderate={r31.get('axeModerate')} severe={r31.get('axeStatesWithSevere')}")
    ng = s.get('r224', {}).get('endingNewGame')
    print(f"   ENDING newGame={ng}")
    bc = s.get('battleClicks', {})
    print(f"   PRESS cardTaps={bc.get('cardTaps')} autoClicks={bc.get('autoClicks')} waits={bc.get('waits')} steps={s.get('steps')}")
