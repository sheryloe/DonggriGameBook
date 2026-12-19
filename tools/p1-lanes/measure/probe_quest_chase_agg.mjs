// Aggregates F:/temp/p1-quest-chase/<strategy>-<n>/{deadline.jsonl,chase.jsonl} (probe_quest_chase.mjs) per deadline quest.
// Usage: node probe_quest_chase_agg.mjs [root=F:/temp/p1-quest-chase]   -> prints markdown, writes report.md + report.json
// "완료 시간" = hours from chapter entry to the moment the completion event is on screen with a selectable choice
// (the engine completes the event before the choice's own hours pass, so that is the number the deadline is tested against).
import fs from "node:fs";
import path from "node:path";
import { QUESTS } from "./quest_chain_solver.mjs";

const root = process.argv[2] ?? "F:/temp/p1-quest-chase";
const med = (a) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const fmt = (v) => (v === null || v === undefined ? "-" : Number.isInteger(v) ? String(v) : v.toFixed(1));
let staticMin = {};
try { for (const r of JSON.parse(fs.readFileSync(path.join(root, "static_permissive.json"), "utf8"))) staticMin[r.qid ?? r.qid] = r; } catch { /* no static file */ }

const runs = [];
for (const dir of fs.existsSync(root) ? fs.readdirSync(root) : []) {
  const f = path.join(root, dir, "deadline.jsonl");
  if (!/^(first|second|last)-\d+$/.test(dir) || !fs.existsSync(f)) continue;
  const rows = fs.readFileSync(f, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
  const chase = fs.existsSync(path.join(root, dir, "chase.jsonl")) ? fs.readFileSync(path.join(root, dir, "chase.jsonl"), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [];
  let summary = null; try { summary = JSON.parse(fs.readFileSync(path.join(root, dir, "summary.json"), "utf8")); } catch { /* unfinished */ }
  if (summary && rows.length) runs.push({ name: dir, rows, chase, summary });
}

const per = [];
for (const run of runs) {
  const last = run.rows.at(-1); const ent = last.ent ?? {};
  for (const [qid, ch, target, hours] of QUESTS) {
    const e0 = ent[ch];
    if (e0 === undefined) { per.push({ run: run.name, qid, status: "미도달" }); continue; }
    const sel = run.rows.find((r) => r.ev === target && r.scr === "EVENT" && r.ch === ch);
    const selT = sel ? sel.el - e0 : null;
    const status = last.flags?.[qid] === "resolved" ? "성공" : last.flags?.[qid] === "expired" ? "만료" : "미결";
    const expAt = last.term?.[qid]?.reason === "deadline" || last.flags?.[qid] === "expired" ? (last.term?.[qid]?.at ?? null) : null;
    // hours by category from chapter entry to the selection moment
    const cat = {}; const lim = sel ? sel.t : Infinity;
    for (let i = 1; i < run.rows.length; i++) {
      const r = run.rows[i]; if (r.t > lim || r.ch !== ch) continue;
      const d = r.el - run.rows[i - 1].el; if (!(d > 0)) continue;
      const dsc = r.desc ?? ""; const k = /^rest:/.test(dsc) ? "휴식" : /^battle/.test(dsc) ? "교전" : /^node:/.test(dsc) ? "이동" : /^(choice:|safehouse-event)/.test(dsc) ? "선택" : "기타";
      cat[k] = (cat[k] ?? 0) + d;
    }
    const cs = run.chase.filter((c) => c.qid === qid);
    const firstPred = cs.find((c) => c.predictedT !== undefined);
    const blocked = cs.filter((c) => c.blocked);
    const fallbacks = run.chase.filter((c) => c.fallback && c.ev && (QUESTS.find((q) => q[0] === qid)[1] === ch) && cs.length > 0 && c.t >= (cs[0]?.t ?? 0) && c.t <= (cs.at(-1)?.t ?? 0));
    per.push({ run: run.name, qid, ch, hours, status, selT, slack: selT === null ? null : hours - selT, expAt: expAt === null ? null : expAt - e0, cat, firstPredicted: firstPred?.predictedT ?? null,
      blockedN: blocked.length, blockedWhy: blocked[0]?.relaxedPath ?? null, fallbackN: fallbacks.length, fallbackWhy: [...new Set(fallbacks.map((f) => f.fallback))] });
  }
}

const lines = [];
lines.push(`# 의뢰 추적 시뮬레이션 (${runs.length}판: ${runs.map((r) => r.name + "=" + r.summary.ended).join(", ")})`, "");
lines.push("| 의뢰 | 기한(h) | 정적 최단(h) | 추적 성공/만료 | 완료 시간(h) 판별 | 중앙값 | 여유 중앙값 | 정적 최단 대비 +h | 늘어난 시간(이동/선택/교전/휴식/기타) | 막힘 |", "|---|---|---|---|---|---|---|---|---|---|");
const summary = [];
for (const [qid, ch, target, hours] of QUESTS) {
  const rs = per.filter((p) => p.qid === qid);
  const ok = rs.filter((p) => p.status === "성공").length; const ex = rs.filter((p) => p.status === "만료").length;
  const sels = rs.map((p) => p.selT).filter((v) => v !== null && v !== undefined);
  const sm = staticMin[qid]?.minT ?? null;
  const catSum = {}; for (const p of rs) for (const [k, v] of Object.entries(p.cat ?? {})) catSum[k] = (catSum[k] ?? 0) + v;
  const catAvg = Object.fromEntries(Object.entries(catSum).map(([k, v]) => [k, v / Math.max(1, rs.filter((p) => p.cat).length)]));
  const blockedRuns = rs.filter((p) => p.blockedN > 0).length;
  const medSel = med(sels);
  summary.push({ qid, ch, hours, staticMin: sm, ok, ex, selTimes: sels, medSel, slackMed: medSel === null ? null : hours - medSel, catAvg, blockedRuns, blockedWhy: rs.find((p) => p.blockedN)?.blockedWhy ?? null, fallbacks: [...new Set(rs.flatMap((p) => p.fallbackWhy ?? []))] });
  lines.push(`| ${qid} | ${hours} | ${fmt(sm)} | ${ok}/${ex} | ${sels.join(", ") || "-"} | ${fmt(medSel)} | ${fmt(medSel === null ? null : hours - medSel)} | ${fmt(medSel === null || sm === null ? null : medSel - sm)} | ${Object.entries(catAvg).map(([k, v]) => k + " " + fmt(v)).join(" / ")} | ${blockedRuns ? "막힘 " + blockedRuns + "판" : "없음"} |`);
}
lines.push("", "## 판별 상세");
for (const p of per) lines.push(`- ${p.run} ${p.qid}: ${p.status}${p.selT !== null && p.selT !== undefined ? ` 완료 ${p.selT}h (여유 ${p.slack}h)` : ""}${p.expAt !== null && p.expAt !== undefined ? ` 만료 ${p.expAt}h` : ""}${p.firstPredicted !== null && p.firstPredicted !== undefined ? ` 계획 첫 예측 ${p.firstPredicted}h` : ""}${p.fallbackN ? ` 폴백 ${p.fallbackN}회(${(p.fallbackWhy ?? []).join(",")})` : ""}${p.blockedN ? ` 막힘 ${p.blockedN}회` : ""}`);
fs.writeFileSync(path.join(root, "report.md"), lines.join("\n") + "\n");
fs.writeFileSync(path.join(root, "report.json"), JSON.stringify({ runs: runs.map((r) => ({ name: r.name, ended: r.summary.ended, steps: r.summary.steps, minutes: r.summary.minutes, issues: r.summary.issues })), per, summary }, null, 1));
console.log(lines.join("\n"));
