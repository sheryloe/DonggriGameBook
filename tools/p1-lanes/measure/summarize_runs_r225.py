# r225: per-run fight metrics from driver_r225.mjs summary.json files.
# Usage: python summarize_runs_r225.py <runsDir> <name> [<name> ...]
import json, sys, os
runs = sys.argv[1]
for name in sys.argv[2:]:
    p = os.path.join(runs, name, "summary.json")
    j = json.load(open(p, encoding="utf8"))
    fights = j["fights"]
    ordf = [f for f in fights if not f.get("boss")]
    bos = [f for f in fights if f.get("boss")]
    bc = j.get("battleClicks", {})
    hand = sum(f["presses"] for f in fights)
    print(f"== {name} ended={j['ended']} steps={j['steps']} min={j['minutes']} issues={j['issues']} overflowN={j['overflowN']} smallN={len(j['small'])} clipped={[(c.get('t') or c.get('k') or str(c)[:40], c.get('n')) for c in j['clipped']][:3]}")
    print(f"   fights={len(fights)} ordinary={len(ordf)} boss={len(bos)} handPresses={hand} cardTaps={bc.get('cardTaps')} autoClicks={bc.get('autoClicks')} total={ (bc.get('cardTaps') or 0) + (bc.get('autoClicks') or 0)} autoStops={bc.get('autoStopCount', 0)} reasons={[x['note'][:90] for x in bc.get('autoStopLog', [])]}")
    one = sum(1 for f in ordf if f["presses"] == 1)
    print(f"   ordinary presses={[f['presses'] for f in ordf]} one-press={one}/{len(ordf)} max={max([f['presses'] for f in ordf] or [0])}")
    print(f"   boss presses={[f['presses'] for f in bos]} mean={sum(f['presses'] for f in bos)/max(1,len(bos)):.2f}")
    mk = sum(1 for f in fights for m in f.get('marked', []) if m)
    allp = sum(len(f.get('marked', [])) for f in fights)
    print(f"   cards pressed carrying ▲: {mk}/{allp}; maxSame={max([f['maxSame'] for f in fights] or [0])}")
    print(f"   r224 keys: { {k: (v if not isinstance(v, (dict, list)) else '...') for k, v in j.get('r224', {}).items()} }")
    print(f"   band: {json.dumps({k: j['band'][k] for k in ('settledControlOverlapSamples','settledControlOverlapMaxPx','textOverlapMaxPx','controlOverlapMaxPx') if k in j['band']})}")
    print(f"   docHMax={j.get('docHMax')} reload={json.dumps(j.get('r224', {}).get('reload'), ensure_ascii=False)[:300]}")
