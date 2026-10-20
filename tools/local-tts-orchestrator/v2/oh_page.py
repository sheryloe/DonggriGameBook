# Listening page for the 오태식 voice candidates: the six lines, each in the current game take, the B2 take and every candidate reference,
# level-matched (same active RMS) so loudness does not decide the comparison. Letters A, B, C... are what the listener names in chat.
#   <cosy venv python> oh_page.py <out_dir> label=Name:path_to_vc_dir ...    (vc dirs come from oh_vc.py)
import json, os, sys, glob, shutil, html
import numpy as np, soundfile as sf
R = "F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator"
out = sys.argv[1]; cands = [a.split("=", 1) for a in sys.argv[2:] if "=" in a]
os.makedirs(out + "/clips", exist_ok=True)
d = json.load(open(R + "/directions-v2/directions-p1-754.json", encoding="utf8"))
lines = [x for x in d if x["speaker"] == "npc_oh_taesik"]
dec = {}
for dd in ["pilot-b2-ch01", "b2-CH01", "b2-CH02", "b2-CH03", "b2-CH04", "b2-CH05"]:
    f = f"{R}/{dd}/decision.json"
    if os.path.exists(f):
        for r in json.load(open(f, encoding="utf8"))["rows"]: dec[r["id"]] = r
def level(src, dst, target=-23.0):
    x, sr = sf.read(src, dtype="float32")
    if x.ndim > 1: x = x.mean(1)
    n = int(sr * 0.02); k = len(x) // n
    e = np.sqrt((x[:k * n].reshape(k, n) ** 2).mean(1) + 1e-12); act = e > e.max() * 0.1
    rms = 20 * np.log10(np.sqrt((e[act] ** 2).mean()) + 1e-12)
    y = x * 10 ** ((target - rms) / 20); pk = np.abs(y).max()
    if pk > 0.97: y *= 0.97 / pk
    sf.write(dst, y, sr, subtype="PCM_16")
cols = [("A", "지금 게임 (현행)"), ("B", "B2 새 녹음 (옛 기준 목소리)")] + [(chr(ord("C") + i), name) for i, (_, name) in enumerate([c[1].split(":", 1) for c in cands])]
def cell(letter, path, i):
    if not path or not os.path.exists(path): return "<td>-</td>"
    dst = f"{out}/clips/{i}{letter}.wav"; level(path, dst)
    return f'<td><b>{letter}</b><br><audio controls preload="none" src="clips/{i}{letter}.wav"></audio></td>'
rows = ""
# row 0: the reference voices themselves
refs = [("A", f"{R}/refs-v6/npc_oh_taesik.shift-5.5.wav"), ("B", f"{R}/refs-v6/npc_oh_taesik.shift-5.5.wav")]
rows += '<tr><td><b>기준 목소리</b><br><small>12초 샘플</small></td><td>변환에 쓰는 기준 목소리 자체입니다. 지금 게임과 B2 새 녹음은 같은 옛 기준 목소리(A·B)를 씁니다.</td>'
rows += cell("A", refs[0][1], 0) + "<td>-</td>"
for j, (lab, spec) in enumerate(cands):
    name, vc = spec.split(":", 1)
    ref = {"cA": f"{R}/refs-oh-v7/design/A_warm_baritone.s1.wav", "cC1": f"{R}/refs-oh-v7/design/C_dry_clerk.s1.wav", "cC3": f"{R}/refs-oh-v7/design/C_dry_clerk.s3.wav", "cC1t": f"{R}/refs-oh-v7/tamed/C_dry_clerk.s1.tame6.wav"}.get(lab)
    rows += cell(chr(ord("C") + j), ref, 0)
rows += "</tr>\n"
for i, l in enumerate(lines, 1):
    cur = f"{R}/production-v4/{l['chapter']}/lines/{l['id']}.wav"
    b2 = dec[l["id"]]["pick"]["file"]
    rows += f'<tr><td><b>{i}</b><br><small>{html.escape(l["chapter"])}</small></td><td>{html.escape(l["text"])}</td>' + cell("A", cur, i) + cell("B", b2, i)
    for j, (lab, spec) in enumerate(cands):
        vc = spec.split(":", 1)[1]
        hit = sorted(glob.glob(f"{vc}/{l['id']}.pick_*.wav"))
        rows += cell(chr(ord("C") + j), hit[0] if hit else None, i)
    rows += "</tr>\n"
head = "".join(f"<th>{a}<br><small>{html.escape(n)}</small></th>" for a, n in cols)
page = f'''<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>오태식 목소리 후보</title>
<style>body{{font-family:system-ui,"Malgun Gothic",sans-serif;margin:16px;background:#fafafa;color:#222}}table{{border-collapse:collapse;width:100%}}th,td{{border-bottom:1px solid #ddd;padding:8px;vertical-align:top;font-size:14px;text-align:left}}th small{{font-weight:400;color:#666}}audio{{width:190px}}small{{color:#666}}</style>
<h1>오태식 목소리 후보 · 6줄</h1>
<p>같은 대사를 여러 목소리로 만들었습니다. 소리 크기는 모두 맞춰 두었습니다. 쇠소리·긁는 소리가 없고 오태식답게 들리는 글자(A~{cols[-1][0]})를 채팅으로 알려 주세요. 맨 윗줄은 기준 목소리 샘플이고, 1~6번이 실제 대사입니다.</p>
<table><tr><th>#</th><th>대사</th>{head}</tr>{rows}</table>'''
open(out + "/index.html", "w", encoding="utf8").write(page)
print("page", out + "/index.html", len(lines), "lines", len(cols), "columns")
