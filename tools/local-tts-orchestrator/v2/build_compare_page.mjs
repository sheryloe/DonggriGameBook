// Listening page for one chapter root: the chosen B take next to the current production take, numbered rows, agy scores
// and the judge's notes. Open the html in Chrome/Edge from the file system (the in-app preview pane cannot play it).
//   node build_compare_page.mjs <chapter_root> <out_dir>
import fs from "node:fs";
import path from "node:path";
const [root, out] = process.argv.slice(2).map((p) => path.resolve(p));
const R = "F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator";
const { summary, rows } = JSON.parse(fs.readFileSync(path.join(root, "decision.json"), "utf8"));
const lines = JSON.parse(fs.readFileSync(path.join(root, "lines.json"), "utf8"));
const cur = (l) => `${R}/${l.kind === "dialogue" ? "production-v4" : "production-v4b"}/${l.chapter}/lines/${l.id}.wav`;
const label = { accepted: "B 채택(9점대)", accepted_b: "B 채택(8점대)", fallback_not_worse: "B 채택(기준 미달이지만 현행 이상)", keep_current: "현행 유지(B 전부 불합격)", current_better: "현행 유지(현행이 B보다 확실히 좋음)", retake: "재녹음 대기", unjudged: "판정 대기" };
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
fs.mkdirSync(path.join(out, "clips"), { recursive: true });
const f1 = (x) => (x == null ? "-" : Number(x).toFixed(1));
let html = "";
rows.forEach((r, i) => {
  const n = i + 1, l = lines.find((x) => x.id === r.id);
  const c = `clips/${n}c.wav`; fs.copyFileSync(cur(l), path.join(out, c));
  let b = "";
  if (r.pick) { b = `clips/${n}b.wav`; fs.copyFileSync(r.pick.file, path.join(out, b)); }
  const whyAll = r.takes.map((t) => `${t.run}/t${t.take}: ${t.machine_ok ? `agy ${f1(t.mood)}/${f1(t.voice)}/${f1(t.natural)}` : t.why.join(", ")}`).join("<br>");
  html += `<tr class="${r.status}"><td><label><input type="checkbox" value="${n}"> ${n}</label><br><small>${esc(r.id)}</small></td>
<td><b>${esc(r.speaker.replace("npc_", ""))}</b> · ${esc(r.tone)}<br>${esc(l.text)}<br><small>${esc(l.direction)}</small></td>
<td>현행<br><audio controls preload="none" src="${c}"></audio><br><small>agy 분위기 ${f1(r.current.mood)} · 목소리 ${f1(r.current.voice)} · 자연 ${f1(r.current.natural)} (${r.current.n}회)</small></td>
<td>${label[r.status] ?? r.status}${b ? `<br><audio controls preload="none" src="${b}"></audio><br><small>${r.pick.run}/t${r.pick.take} · agy 분위기 ${f1(r.pick.mood)} · 목소리 ${f1(r.pick.voice)} · 자연 ${f1(r.pick.natural)}${r.pick.issues.length ? "<br>지적: " + esc(r.pick.issues.join(" / ")) : ""}</small>` : ""}<details><summary>테이크 ${r.takes.length}개</summary><small>${whyAll}</small></details>${r.flag ? `<br><small>사용자 메모: ${esc(r.flag)}</small>` : ""}</td></tr>\n`;
});
const counts = Object.entries(summary.counts).map(([k, v]) => `${label[k] ?? k} ${v}`).join(" · ");
const page = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(path.basename(root))} 청취</title>
<style>body{font-family:system-ui,sans-serif;margin:16px;background:#fafafa;color:#222}table{border-collapse:collapse;width:100%}td{border-bottom:1px solid #ddd;padding:8px;vertical-align:top;font-size:14px}small{color:#666}tr.keep_current{background:#eee}tr.retake,tr.unjudged{background:#fff3e0}audio{width:230px}#cmd{width:100%;font-family:monospace}summary{cursor:pointer;color:#666;font-size:12px}</style>
<h1>${esc(path.basename(root))} · ${rows.length}줄</h1><p>${counts} · agy 판정 유효 ${summary.agy_valid_passes} · 채택분 평균 분위기 ${f1(summary.picked_avg.mood)} (현행 ${f1(summary.current_avg.mood)})</p>
<p>이상하게 들리는 줄의 체크박스를 켜고 아래 버튼을 누르면 명령이 나옵니다. 그 명령을 실행하면 그 줄의 채택 테이크가 제외되고 다음 재녹음 라운드에 들어갑니다.</p>
<button onclick="go()">제외 명령 만들기</button> <input id="note" placeholder="메모(선택)" size="40"><br><textarea id="cmd" rows="2" readonly></textarea>
<table>${html}</table>
<script>function go(){const n=[...document.querySelectorAll('input[type=checkbox]:checked')].map(x=>x.value);const note=document.getElementById('note').value.replace(/"/g,'');document.getElementById('cmd').value=n.length?'node tools/local-tts-orchestrator/v2/flag_lines.mjs "${root.replace(/\\/g, "/")}" '+n.join(' ')+(note?' --note="'+note+'"':''):'선택된 줄이 없습니다'}</script>`;
fs.writeFileSync(path.join(out, "index.html"), page);
console.log(JSON.stringify({ page: path.join(out, "index.html"), rows: rows.length, counts: summary.counts }));
