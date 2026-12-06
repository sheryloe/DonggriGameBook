# r221: one table row per driver run: ending + the one-line basis, hand presses, the most one card was pressed in a fight, ◎ presses over 3, chapter-entry stamina, deaths, issues.
#   python summarize_runs_r221.py <runsDir> <name> [<name> ...]
import json, re, sys, os

def load(p):
    with open(p, encoding="utf-8") as f:
        return json.load(f)

root = sys.argv[1]
for name in sys.argv[2:]:
    d = os.path.join(root, name)
    try:
        s = load(os.path.join(d, "summary.json"))
    except Exception as e:
        print(name, "NO SUMMARY", e); continue
    fights = s.get("fights", [])
    presses = sum(f["presses"] for f in fights)
    bc = s.get("battleClicks", {})
    entry = {}
    for c in range(1, 6):
        p = os.path.join(d, f"save_CH0{c}.json")
        if os.path.exists(p):
            st = (load(p).get("state") or load(p))["stats"]
            entry[f"CH0{c}"] = {k: st.get(k) for k in ("stamina", "injury", "noise")}
    ending = ""
    tp = os.path.join(d, "ending_text.txt")
    if os.path.exists(tp):
        t = open(tp, encoding="utf-8").read()
        m = re.search(r"(거울의 증언|신호 수호자|밀수 조류|통제된 통로|잿빛 탈출)", t)
        ending = m.group(1) if m else ""
        b = re.search(r"어느 결말의 조건도 다 채우지 못[^\n]*", t)
        basis = b.group(0) if b else ""
    else:
        basis = ""
    dead = [e for e in s.get("events", []) if e.get("kind") in ("death", "failure")]
    print(json.dumps({
        "name": name, "ended": s.get("ended"), "steps": s.get("steps"), "minutes": s.get("minutes"), "ending": ending, "basis": basis[:120],
        "fights": len(fights), "handPresses": presses, "cardTaps": bc.get("cardTaps"), "autoClicks": bc.get("autoClicks"), "autoStops": bc.get("autoStops"),
        "maxSamePerFight": max([f["maxSame"] for f in fights] or [0]), "obsPressesMax": max([f["obsPresses"] for f in fights] or [0]),
        "fightsWithObsOver3": sum(1 for f in fights if f["obsPresses"] > 3), "fightsWithSameCardOver3": sum(1 for f in fights if f["maxSame"] > 3),
        "entry": entry, "deathScreens": len(dead), "issues": s.get("issues"), "clipped": [c.get("k") for c in s.get("clipped", [])][:3], "small": len(s.get("small", [])),
    }, ensure_ascii=False))
