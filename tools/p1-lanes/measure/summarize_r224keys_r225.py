# r225: the r224 behaviours a run must keep (map axes line on arrival, new-game button inside two screens, band overlaps, reload in a fight) from driver_r225.mjs summary.json files.
# Usage: python -X utf8 summarize_r224keys_r225.py <runsDir> <name> [<name> ...]
import json, sys, os
for name in sys.argv[2:]:
    j = json.load(open(os.path.join(sys.argv[1], name, "summary.json"), encoding="utf8"))
    r = j["r224"]
    arr = [a for a in r["mapArrivals"] if a["chapter"] != "CH01"]
    vis = sum(1 for a in arr if a["axesVisibleSomewhere"])
    eng = r["endingNewGame"]
    rl = r.get("reload") or {}
    print(f"{name}: mapAxes visible {vis}/{len(arr)} (ch2-5); newGame top={eng.get('top')} insideTwoScreens={eng.get('insideTwoScreens')} (twoScreens={eng.get('twoScreens')}, coda={eng.get('codaFold')}); reload back={rl.get('backInBattle')} samePressure={rl.get('samePressure')} sameRepeats={rl.get('sameRepeats')} ({rl.get('before', {}).get('pressure')}->{rl.get('after', {}).get('pressure')}); band settled overlap samples={j['band'].get('settledControlOverlapSamples')} max={j['band'].get('settledControlOverlapMaxPx')} text max={j['band'].get('textOverlapMaxPx')}; inlineBandEvents={r.get('inlineBandEvents')}/{r.get('eventSteps')}")
