// 3-way listening page for narration pacing: current production / B2 as recorded / B2 with long silences shortened (gapfix.py).
//   node build_gap_sample.mjs [out_dir]    rows = the 10 narration lines of output/b2-sample + the 6 lines with the longest cut
import fs from "node:fs";
import path from "node:path";
const R = "F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator";
const FIX = "F:/temp/b2-gapfix-nar";
const out = path.resolve(process.argv[2] ?? "G:/Donggri_DevDrive/repos/DonggrolGameBook/output/b2-gap-sample");
const all = JSON.parse(fs.readFileSync(`${R}/directions-v2/directions-p1-754.json`, "utf8"));
const byId = new Map(all.map((l) => [l.id, l]));
const rep = JSON.parse(fs.readFileSync(`${FIX}/gapfix-report.json`, "utf8"));
const sampleIds = JSON.parse(fs.readFileSync(`${R}/b2-sample/decision.json`, "utf8")).rows.filter((r) => r.speaker === "narrator" && r.status === "accepted").map((r) => r.id);
const worst = [...rep].sort((a, b) => b.cut_s - a.cut_s).map((r) => r.id).filter((i) => !sampleIds.includes(i)).slice(0, 6);
const ids = [...sampleIds, ...worst];
fs.mkdirSync(path.join(out, "clips"), { recursive: true });
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
let rows = "";
ids.forEach((id, i) => {
  const n = i + 1, l = byId.get(id), ch = l.chapter, r = rep.find((x) => x.id === id);
  const cur = `${R}/production-v4b/${ch}/lines/${id}.wav`, b2 = `${R}/production-b2/${ch}/lines/${id}.wav`;
  const fx = fs.existsSync(`${FIX}/${ch}/lines/${id}.wav`) ? `${FIX}/${ch}/lines/${id}.wav` : b2;
  fs.copyFileSync(cur, `${out}/clips/${n}a.wav`); fs.copyFileSync(b2, `${out}/clips/${n}b.wav`); fs.copyFileSync(fx, `${out}/clips/${n}c.wav`);
  rows += `<tr><td><b>${n}</b><br><small>${esc(id)}</small></td><td>${esc(l.text)}<br><small>${esc(l.direction ?? "")}</small></td>
<td>A 현행<br><audio controls preload="none" src="clips/${n}a.wav"></audio></td>
<td>B 새 녹음 그대로<br><audio controls preload="none" src="clips/${n}b.wav"></audio><br><small>${r.dur_before}초</small></td>
<td>C 새 녹음 + 긴 무음 줄임<br><audio controls preload="none" src="clips/${n}c.wav"></audio><br><small>${r.dur_after}초 (무음 ${r.cut_s}초 줄임)</small></td></tr>\n`;
});
const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>내레이션 속도 비교</title>
<style>body{font-family:system-ui,sans-serif;margin:16px;background:#fafafa;color:#222}table{border-collapse:collapse;width:100%}td{border-bottom:1px solid #ddd;padding:8px;vertical-align:top;font-size:14px}audio{width:230px}small{color:#666}</style>
<h1>내레이션 속도 비교 · ${ids.length}줄</h1>
<p>A는 지금 production 음성, B는 새로 녹음한 그대로, C는 B에서 줄 안의 0.7초 넘는 무음만 0.5초로 줄인 것입니다(말하는 부분은 그대로). 1~10번은 앞선 샘플과 같은 줄이고 11~16번은 B에서 무음이 가장 길었던 줄입니다. 들으시고 A·B·C 중 어느 쪽이 나은지, 이상한 줄 번호를 채팅으로 알려 주세요.</p>
<table>${rows}</table>`;
fs.writeFileSync(path.join(out, "index.html"), html);
console.log(`gap sample: ${ids.length} rows -> ${out}/index.html`, JSON.stringify({ worst }));
