// Listening sample for the B2 voice set: 10 narration lines (2 per chapter) + 10 dialogue lines (1 per speaker), picked by a fixed
// hash so the same call gives the same list. Builds a decision.json/lines.json root and runs build_compare_page.mjs on it.
//   node build_sample_page.mjs [out_dir]     (default: <repo>/output/b2-sample)
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
const R = "F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator";
const out = path.resolve(process.argv[2] ?? "G:/Donggri_DevDrive/repos/DonggrolGameBook/output/b2-sample");
const root = `${R}/b2-sample`;
const dirs = ["pilot-b2-ch01", "b2-CH01", "b2-CH02", "b2-CH03", "b2-CH04", "b2-CH05"];
const rows = [], lines = [];
for (const d of dirs) {
  const dec = JSON.parse(fs.readFileSync(`${R}/${d}/decision.json`, "utf8")).rows, ls = JSON.parse(fs.readFileSync(`${R}/${d}/lines.json`, "utf8"));
  for (const r of dec) { const l = ls.find((x) => x.id === r.id); if (l) { rows.push({ ...r, dir: d }); lines.push(l); } }
}
const avg = (a) => { const v = a.filter((x) => typeof x === "number"); return v.length ? v.reduce((p, q) => p + q, 0) / v.length : null; };
const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const usable = (r) => r.pick && r.status === "accepted"; // judged B picks only; the unjudged ones are listed separately below
const pickBy = (arr, n) => arr.sort((a, b) => hash(a.id) - hash(b.id)).slice(0, n);
const chosen = [];
for (const ch of ["CH01", "CH02", "CH03", "CH04", "CH05"]) chosen.push(...pickBy(rows.filter((r) => r.id.startsWith(ch + ".") && r.speaker === "narrator" && usable(r)), 2));
for (const sp of [...new Set(rows.filter((r) => r.speaker !== "narrator").map((r) => r.speaker))]) chosen.push(...pickBy(rows.filter((r) => r.speaker === sp && usable(r)), 1));
// plus 4 lines accepted without any judgment (2 narration, 2 dialogue) so the user hears what "판정 없이 채택" sounds like
const un = rows.filter((r) => r.status === "accepted_unjudged" && r.pick);
chosen.push(...pickBy(un.filter((r) => r.speaker === "narrator"), 2), ...pickBy(un.filter((r) => r.speaker !== "narrator"), 2));
fs.mkdirSync(root, { recursive: true });
fs.writeFileSync(`${root}/decision.json`, JSON.stringify({ summary: { counts: chosen.reduce((c, r) => ({ ...c, [r.status]: (c[r.status] ?? 0) + 1 }), {}), agy_valid_passes: "-",
  picked_avg: { mood: avg(chosen.filter((r) => r.pick).map((r) => r.pick.mood)) }, current_avg: { mood: avg(chosen.filter((r) => r.current.n > 0).map((r) => r.current.mood)) } }, rows: chosen }, null, 1));
fs.writeFileSync(`${root}/lines.json`, JSON.stringify(chosen.map((r) => lines.find((l) => l.id === r.id)), null, 1));
execFileSync("node", ["build_compare_page.mjs", root, out], { stdio: "inherit" });
// the exclusion button of the chapter pages writes into the sample root, which feeds nothing: replace it with a plain instruction
const pg = path.join(out, "index.html");
let h = fs.readFileSync(pg, "utf8");
h = h.replace(/<p>이상하게 들리는[\s\S]*?<\/p>/, "<p>이상하게 들리는 줄의 번호(왼쪽 숫자)를 채팅으로 알려주세요. 번호로 줄을 찾아 현행 유지 또는 재녹음 대상으로 돌립니다. 1~10번은 내레이션, 11~20번은 인물별 대사 1줄씩, 21~24번은 agy가 판정을 못 해서 기계 검사만으로 채택된 줄입니다. 줄은 점수와 상관없이 고정된 규칙으로 뽑았습니다.</p>");
h = h.replace(/<button onclick="go\(\)">[\s\S]*?<\/textarea>/, "");
fs.writeFileSync(pg, h);
console.log(`sample: ${chosen.length} lines -> ${out}/index.html`);
