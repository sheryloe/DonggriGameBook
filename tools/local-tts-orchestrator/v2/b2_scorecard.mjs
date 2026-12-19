// Machine scorecard for the B2 voice set: what the user approves on (no per-line listening required, listening pages are optional).
//   node b2_scorecard.mjs [--out=<json path>]
// Reads decision.json of pilot-b2-ch01 and b2-CH01..CH05. Prints Korean tables and writes voice-b2-scorecard.json.
// "채택분 평균" is best-of-N selection and therefore biased upward; "B 전체 테이크 평균" (every judged B take) is the fair
// comparison against the current take, and both are shown.
import fs from "node:fs";
const R = "F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator";
const out = (process.argv.find((a) => a.startsWith("--out=")) ?? `--out=${R}/voice-b2-scorecard.json`).slice(6);
const dirs = ["pilot-b2-ch01", "b2-CH01", "b2-CH02", "b2-CH03", "b2-CH04", "b2-CH05"];
const rows = [];
const missing = [];
for (const d of dirs) {
  const f = `${R}/${d}/decision.json`;
  if (!fs.existsSync(f)) { missing.push(d); continue; }
  for (const r of JSON.parse(fs.readFileSync(f, "utf8")).rows) rows.push({ ...r, dir: d, chapter: r.id.split(".")[0] });
}
// lines without a judgment (accepted_unjudged) carry null scores; they must not count as 0 (they pulled the adopted means down on 10/20)
const avg = (a) => { const v = a.filter((x) => typeof x === "number" && Number.isFinite(x)); return v.length ? Number((v.reduce((s, x) => s + x, 0) / v.length).toFixed(2)) : null; };
const kindOf = (r) => (r.speaker === "narrator" ? "내레이션·시스템" : "대사");
function block(sel) {
  const rs = rows.filter(sel);
  const st = {}; for (const r of rs) st[r.status] = (st[r.status] ?? 0) + 1;
  const picked = rs.filter((r) => r.pick), allB = rs.flatMap((r) => r.takes).filter((t) => t.n > 0 && t.machine_ok);
  const cur = rs.filter((r) => r.current.n > 0);
  const pickedTakes = picked.map((r) => r.takes.find((t) => t.run === r.pick.run && t.take === r.pick.take)).filter(Boolean);
  return { lines: rs.length, status: st,
    b_picked: { mood: avg(picked.map((r) => r.pick.mood)), voice: avg(picked.map((r) => r.pick.voice)), natural: avg(picked.map((r) => r.pick.natural)), spcer: avg(pickedTakes.map((t) => t.spcer)), speaker_sim: avg(pickedTakes.map((t) => t.sim)) },
    b_all_machine_ok_takes: { mood: avg(allB.map((t) => t.mood)), voice: avg(allB.map((t) => t.voice)), natural: avg(allB.map((t) => t.natural)), n: allB.length },
    current: { mood: avg(cur.map((r) => r.current.mood)), voice: avg(cur.map((r) => r.current.voice)), natural: avg(cur.map((r) => r.current.natural)), lines: cur.length } };
}
const card = { generated: new Date().toISOString(), missing_dirs: missing, total: block(() => true), by_chapter: {}, by_kind: {}, by_speaker: {}, unresolved: rows.filter((r) => ["retake", "unjudged"].includes(r.status)).map((r) => r.id), keep_current_lines: rows.filter((r) => ["keep_current", "current_better"].includes(r.status)).map((r) => `${r.id} (${r.status})`), flagged_by_user: rows.filter((r) => r.flag).map((r) => r.id) };
for (const ch of ["CH01", "CH02", "CH03", "CH04", "CH05"]) card.by_chapter[ch] = block((r) => r.chapter === ch);
for (const k of ["내레이션·시스템", "대사"]) card.by_kind[k] = block((r) => kindOf(r) === k);
for (const sp of [...new Set(rows.map((r) => r.speaker))]) card.by_speaker[sp] = block((r) => r.speaker === sp);
fs.writeFileSync(out, JSON.stringify(card, null, 1));
const f2 = (x) => (x == null ? "-" : x.toFixed(1));
const line = (name, b) => {
  const s = b.status, B = (s.accepted ?? 0) + (s.accepted_b ?? 0) + (s.fallback_not_worse ?? 0), C = (s.keep_current ?? 0) + (s.current_better ?? 0), W = (s.retake ?? 0) + (s.unjudged ?? 0);
  return `${name.padEnd(16)} ${String(b.lines).padStart(4)}줄 | B ${String(B).padStart(4)} 현행 ${String(C).padStart(3)} 미완 ${String(W).padStart(3)} | 분위기 채택 ${f2(b.b_picked.mood)} / B전체 ${f2(b.b_all_machine_ok_takes.mood)} / 현행 ${f2(b.current.mood)} | 목소리 ${f2(b.b_picked.voice)}/${f2(b.current.voice)} | 자연 ${f2(b.b_picked.natural)}/${f2(b.current.natural)} | 발음오류 ${b.b_picked.spcer ?? "-"}`;
};
console.log(line("전체", card.total));
for (const [k, v] of Object.entries(card.by_kind)) console.log(line(k, v));
for (const [k, v] of Object.entries(card.by_chapter)) console.log(line(k, v));
for (const [k, v] of Object.entries(card.by_speaker)) console.log(line(k.replace("npc_", ""), v));
console.log(`\n미완 ${card.unresolved.length}줄 | 현행 유지 ${card.keep_current_lines.length}줄 | 사용자 표시 ${card.flagged_by_user.length}줄 | 폴더 없음: ${missing.join(",") || "-"}\n저장: ${out}`);
