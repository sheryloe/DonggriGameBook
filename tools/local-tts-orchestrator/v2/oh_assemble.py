# Builds production-oh/<CH>/ for a partial promotion of the six 오태식 dialogue lines on the new reference voice (refs-oh-v7 A_warm_baritone.s1):
#   lines/<id>.wav (trimmed with trim_lines.py), dialogue-results.jsonl (engine sidecar the promotion reads).
# Everything else in the game stays byte-identical because the promotion runs with --allow-partial --kinds=dialogue on these two chapters only.
#   <cosy venv python> oh_assemble.py <vc_dir> [out_dir]
import glob, json, os, shutil, subprocess, sys
R = "F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator"
vc = sys.argv[1]; out = sys.argv[2] if len(sys.argv) > 2 else f"{R}/production-oh"
ENGINE = "qwen3-1.7b-voicedesign-performance+cosyvoice3-vc-refs-oh-v7"
CER = {"EV_CH01_BRIEFING_hub_oh_taesik.L0": 0.1, "EV_CH05_EXTRACTION_oh_taesik_stay.L0": 0.1, "EV_CH05_EXTRACTION_oh_taesik_stay.L1": 0.056}  # whisper-small vs script, 2026-10-21 (numeral spelling counted as errors)
d = json.load(open(f"{R}/directions-v2/directions-p1-754.json", encoding="utf8"))
dec = {}
for dd in ["pilot-b2-ch01", "b2-CH01", "b2-CH02", "b2-CH03", "b2-CH04", "b2-CH05"]:
    f = f"{R}/{dd}/decision.json"
    if os.path.exists(f):
        for r in json.load(open(f, encoding="utf8"))["rows"]: dec[r["id"]] = r
shutil.rmtree(out, ignore_errors=True)
side = {}
for l in [x for x in d if x["speaker"] == "npc_oh_taesik"]:
    ch = l["chapter"]; hit = sorted(glob.glob(f"{vc}/{l['id']}.pick_*.wav"))
    if not hit: raise SystemExit(f"missing conversion for {l['id']}")
    os.makedirs(f"{out}/{ch}/lines", exist_ok=True)
    shutil.copyfile(hit[0], f"{out}/{ch}/lines/{l['id']}.wav")
    pk = dec[l["id"]]["pick"]
    key = l["id"][len(ch) + 1:]
    side.setdefault(ch, []).append({"id": l["id"], "speaker": l["speaker"], "tone": l["tone"], "engine": ENGINE, "text": l["text"], "take": pk["take"], "round": 0 if pk["run"] == "root" else int(pk["run"][1:]), "cer": CER.get(key, 0.0), "spcer": None, "asr": None, "seconds": None, "too_long": False})
cp = sys.executable
for ch, rows in side.items():
    subprocess.run([cp, os.path.join(os.path.dirname(os.path.abspath(__file__)), "trim_lines.py"), f"{out}/{ch}/lines"], check=True, stdout=subprocess.DEVNULL, env={**os.environ, "PYTHONUTF8": "1"})
    open(f"{out}/{ch}/dialogue-results.jsonl", "w", encoding="utf8").write("\n".join(json.dumps(r, ensure_ascii=False) for r in rows) + "\n")
    print(ch, len(rows), "lines ->", f"{out}/{ch}")
