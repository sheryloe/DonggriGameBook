# Listening page for one speaker's voice candidates (P1_SPK, default npc_oh_taesik): every line of the speaker in the current game take, the
# B2 take and each candidate reference, level-matched (same active RMS) so loudness does not decide the comparison. The letters A, B, C...
# are what the listener names in chat.
#   <cosy venv python> oh_page.py <out_dir> label=Name|vc_dir|reference_wav ...    (vc dirs come from oh_vc.py; label is only an id)
import glob, html, json, os, sys
import numpy as np, soundfile as sf
R = "F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator"
SPK = os.environ.get("P1_SPK", "npc_oh_taesik")
NAMES = {"npc_oh_taesik": "오태식", "npc_seo_jinseo": "서진서", "npc_han_yeji": "한예지", "npc_yoon_haein": "윤해인", "npc_jung_noah": "정노아", "npc_baek_dohyeong": "백도형", "npc_ahn_bogyeong": "안보경", "npc_ryu_seon": "류세온", "npc_han_somyeong": "한소명", "npc_kim_ara": "김아라"}
out = sys.argv[1]
cands = [a.split("=", 1)[1].split("|", 2) for a in sys.argv[2:] if "=" in a]   # [[name, vc_dir, ref_wav], ...]
os.makedirs(out + "/clips", exist_ok=True)
d = json.load(open(R + "/directions-v2/directions-p1-754.json", encoding="utf8"))
lines = [x for x in d if x["speaker"] == SPK]
dec = {}
for dd in ["pilot-b2-ch01", "b2-CH01", "b2-CH02", "b2-CH03", "b2-CH04", "b2-CH05"]:
    f = f"{R}/{dd}/decision.json"
    if os.path.exists(f):
        for r in json.load(open(f, encoding="utf8"))["rows"]: dec[r["id"]] = r
cur_ref = json.load(open(f"{R}/refs-v6/reference-manifest-v6.json", encoding="utf8"))["references"][SPK]["slice"]
def level(src, dst, target=-23.0):
    x, sr = sf.read(src, dtype="float32")
    if x.ndim > 1: x = x.mean(1)
    n = int(sr * 0.02); k = len(x) // n
    e = np.sqrt((x[:k * n].reshape(k, n) ** 2).mean(1) + 1e-12); act = e > e.max() * 0.1
    rms = 20 * np.log10(np.sqrt((e[act] ** 2).mean()) + 1e-12)
    y = x * 10 ** ((target - rms) / 20); pk = np.abs(y).max()
    if pk > 0.97: y *= 0.97 / pk
    sf.write(dst, y, sr, subtype="PCM_16")
cols = [("A", "지금 게임 (현행)"), ("B", "B2 새 녹음 (옛 기준 목소리)")] + [(chr(ord("C") + i), c[0]) for i, c in enumerate(cands)]
def cell(letter, path, i):
    if not path or not os.path.exists(path): return "<td>-</td>"
    dst = f"{out}/clips/{i}{letter}.wav"; level(path, dst)
    return f'<td><b>{letter}</b><br><audio controls preload="none" src="clips/{i}{letter}.wav"></audio></td>'
rows = '<tr><td><b>기준 목소리</b><br><small>12초 샘플</small></td><td>변환에 쓰는 기준 목소리 자체입니다. 지금 게임과 B2 새 녹음은 같은 옛 기준 목소리(A·B)를 씁니다.</td>' + cell("A", cur_ref, 0) + "<td>-</td>"
for j, (name, vc, ref) in enumerate(cands): rows += cell(chr(ord("C") + j), ref, 0)
rows += "</tr>\n"
for i, l in enumerate(lines, 1):
    cur = f"{R}/production-v4/{l['chapter']}/lines/{l['id']}.wav"
    pick = dec.get(l["id"], {}).get("pick")
    rows += f'<tr><td><b>{i}</b><br><small>{html.escape(l["chapter"])}</small></td><td>{html.escape(l["text"])}</td>' + cell("A", cur, i) + cell("B", pick["file"] if pick else None, i)
    for j, (name, vc, ref) in enumerate(cands):
        hit = sorted(glob.glob(f"{vc}/{l['id']}.pick_*.wav"))
        rows += cell(chr(ord("C") + j), hit[0] if hit else None, i)
    rows += "</tr>\n"
head = "".join(f"<th>{a}<br><small>{html.escape(n)}</small></th>" for a, n in cols)
who = NAMES.get(SPK, SPK)
page = f'''<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{who} 목소리 후보</title>
<style>body{{font-family:system-ui,"Malgun Gothic",sans-serif;margin:16px;background:#fafafa;color:#222}}table{{border-collapse:collapse;width:100%}}th,td{{border-bottom:1px solid #ddd;padding:8px;vertical-align:top;font-size:14px;text-align:left}}th small{{font-weight:400;color:#666}}audio{{width:190px}}small{{color:#666}}</style>
<h1>{who} 목소리 후보 · {len(lines)}줄</h1>
<p>같은 대사를 여러 목소리로 만들었습니다. 소리 크기는 모두 맞춰 두었습니다. 쇠소리·긁는 소리가 없고 {who}답게 들리는 글자(A~{cols[-1][0]})를 채팅으로 알려 주세요. 맨 윗줄은 기준 목소리 샘플이고, 1번부터가 실제 대사입니다.</p>
<table><tr><th>#</th><th>대사</th>{head}</tr>{rows}</table>'''
open(out + "/index.html", "w", encoding="utf8").write(page)
print("page", out + "/index.html", len(lines), "lines", len(cols), "columns")
