# Builds a partial-promotion source tree (production-<tag>/<CH>/{lines,dialogue-results.jsonl}) for the dialogue lines of one or more speakers that were
# re-converted onto a new reference voice (oh_vc.py output). Everything else in the game stays byte-identical because the promotion then runs with
# --allow-partial --kinds=dialogue on the chapters listed here only (b2_finalize.sh P1_SOURCE / P1_CHAPTERS / P1_PARTIAL / P1_KINDS).
#   <cosy venv python> oh_assemble.py <out_dir> <speaker>=<vc_dir/label> [<speaker>=<vc_dir/label> ...]
#   e.g. oh_assemble.py .../production-spk npc_seo_jinseo=.../vc_seo/sj1 npc_han_yeji=.../vc_han/hy1
# Lines are trimmed with trim_lines.py (0.10 s pads). The sidecar carries the Qwen take B2 picked and the engine label; cer stays null (the
# ASR check is done on the comparison page, not repeated here). 오태식's first run (refs-oh-v7 A_warm_baritone.s1) used this logic with fixed values.
import glob, json, os, shutil, subprocess, sys
R = "F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator"
out = sys.argv[1]
pairs = dict(a.split("=", 1) for a in sys.argv[2:] if "=" in a)
ENGINE = "qwen3-1.7b-voicedesign-performance+cosyvoice3-vc-refs-v8-redesign"
d = json.load(open(f"{R}/directions-v2/directions-p1-754.json", encoding="utf8"))
dec = {}
for dd in ["pilot-b2-ch01", "b2-CH01", "b2-CH02", "b2-CH03", "b2-CH04", "b2-CH05"]:
    f = f"{R}/{dd}/decision.json"
    if os.path.exists(f):
        for r in json.load(open(f, encoding="utf8"))["rows"]: dec[r["id"]] = r
shutil.rmtree(out, ignore_errors=True)
side = {}
for spk, vc in pairs.items():
    for l in [x for x in d if x["speaker"] == spk]:
        ch = l["chapter"]; hit = sorted(glob.glob(f"{vc}/{l['id']}.pick_*.wav"))
        if not hit: raise SystemExit(f"missing conversion for {l['id']} in {vc}")
        os.makedirs(f"{out}/{ch}/lines", exist_ok=True)
        shutil.copyfile(hit[0], f"{out}/{ch}/lines/{l['id']}.wav")
        pk = dec[l["id"]]["pick"]
        side.setdefault(ch, []).append({"id": l["id"], "speaker": l["speaker"], "tone": l["tone"], "engine": ENGINE, "text": l["text"], "take": pk["take"], "round": 0 if pk["run"] == "root" else int(pk["run"][1:]), "cer": None, "spcer": None, "asr": None, "seconds": None, "too_long": False})
for ch, rows in sorted(side.items()):
    subprocess.run([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), "trim_lines.py"), f"{out}/{ch}/lines"], check=True, stdout=subprocess.DEVNULL, env={**os.environ, "PYTHONUTF8": "1"})
    open(f"{out}/{ch}/dialogue-results.jsonl", "w", encoding="utf8").write("\n".join(json.dumps(r, ensure_ascii=False) for r in rows) + "\n")
    print(ch, len(rows), "lines ->", f"{out}/{ch}")
print("chapters for P1_CHAPTERS:", " ".join(sorted(side)))
