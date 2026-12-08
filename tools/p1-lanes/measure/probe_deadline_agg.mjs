// Aggregates F:/temp/p1-deadline-sim/<strategy>-<n>/deadline.jsonl (from probe_deadline_sim.mjs) into per-quest tables + the A/B/C scenario estimate.
// Usage: node probe_deadline_agg.mjs [root=F:/temp/p1-deadline-sim]   ->  prints markdown, writes report.md + report.json
import fs from "node:fs";
import path from "node:path";

const root = process.argv[2] ?? "F:/temp/p1-deadline-sim";
const Q = [
  { id: "qt_ch01_writer", label: "CH01 편집실 잔류자", ch: "CH01", ev: "EV_CH01_WRITER_RESCUE", node: "YD-04", entry: "EV_CH01_LOBBY_SEARCH", h: 24 },
  { id: "qt_ch02_scan", label: "CH02 조류 기록", ch: "CH02", ev: "EV_CH02_TIDE_SCAN", node: "NR-02", entry: "EV_CH02_MARKET_SWEEP", h: 18 },
  { id: "qt_ch02_sluice", label: "CH02 배수문 진단", ch: "CH02", ev: "EV_CH02_SLUICE_DIAGNOSTIC", node: "NR-06", entry: "EV_CH02_PIER_BARGAIN", h: 31 },
  { id: "qt_ch03_rescue", label: "CH03 유리정원 구조", ch: "CH03", ev: "EV_CH03_RESCUE_DETOUR", node: "JS-07", entry: "EV_CH03_SKYBRIDGE", h: 33 },
  { id: "qt_ch04_vendor", label: "CH04 분류센터 거래선", ch: "CH04", ev: "EV_CH04_VENDOR_BARTER", node: "MJ-03", entry: "EV_CH04_LOBBY_MEET", h: 19 },
  { id: "qt_ch05_relay", label: "CH05 아크-P 중계", ch: "CH05", ev: "EV_CH05_ARC_RELAY", node: "PG-05", entry: "EV_CH05_KIM_ARA", h: 14 },
];
const CHS = ["CH01", "CH02", "CH03", "CH04", "CH05"];
const med = (a) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const fmt = (v, d = 1) => (v === null || v === undefined ? "-" : Number.isInteger(v) ? String(v) : v.toFixed(d));

const runs = [];
for (const dir of fs.existsSync(root) ? fs.readdirSync(root) : []) {
  const f = path.join(root, dir, "deadline.jsonl");
  if (!/^(first|second|last)-\d+$/.test(dir) || !fs.existsSync(f)) continue;
  const rows = fs.readFileSync(f, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
  let summary = null; try { summary = JSON.parse(fs.readFileSync(path.join(root, dir, "summary.json"), "utf8")); } catch { /* run not finished */ }
  if (!summary || !rows.length) continue;
  runs.push({ name: dir, rows, summary });
}

const per = []; // per run x quest
const hoursBy = {}; // chapter -> {rest,battle,travel,choice,other} summed over runs
const reqByCh = Object.fromEntries(CHS.map((c) => [c, { done: 0, total: 0, n: 0 }]));
const chapterLen = Object.fromEntries(CHS.map((c) => [c, []]));
const entryStats = []; // {name, ch, inj, noise, inf, expiredAny}
for (const run of runs) {
  const { rows, name } = run;
  const last = rows.at(-1);
  const ent = last.ent ?? {};
  const exits = {};
  for (const c of CHS) if (ent[c] !== undefined) {
    const nextC = CHS[CHS.indexOf(c) + 1];
    const exit = nextC && ent[nextC] !== undefined ? ent[nextC] : last.el;
    chapterLen[c].push(exit - ent[c]);
    exits[c] = exit;
    const first = rows.find((r) => r.ch === c);
    if (first) entryStats.push({ name, ch: c, inj: first.inj, noise: first.noise, inf: first.inf, sta: first.sta });
  }
  for (const c of CHS) {
    const res = rows.filter((r) => r.tag === "result" && r.ch === c && r.req).at(-1);
    if (res) { reqByCh[c].done += res.req[0]; reqByCh[c].total += res.req[1]; reqByCh[c].n++; }
  }
  for (let i = 1; i < rows.length; i++) { // hours by category, attributed to the action that preceded the clock change
    const d = rows[i].el - rows[i - 1].el; if (!(d > 0)) continue;
    const dsc = rows[i].desc ?? ""; const c = rows[i].ch ?? "?";
    const k = /^rest:/.test(dsc) ? "휴식" : /^battle/.test(dsc) ? "교전" : /^node:/.test(dsc) ? "이동" : /^choice:/.test(dsc) ? "선택" : "기타";
    hoursBy[c] ??= {}; hoursBy[c][k] = (hoursBy[c][k] ?? 0) + d;
  }
  for (const q of Q) {
    const entered = ent[q.ch];
    if (entered === undefined) { per.push({ run: name, q: q.id, status: "미도달", note: "장 미진입" }); continue; }
    const fires = entered + q.h;
    const doneRow = rows.find((r) => (r.done ?? []).includes(q.ev));
    const arrive = rows.find((r) => r.ev === q.ev);
    const nodeRow = rows.find((r) => r.ch === q.ch && r.node === q.node);
    const entryRow = rows.find((r) => r.ev === q.entry);
    const flag = last.flags?.[q.id];
    const term = last.term?.[q.id];
    const out = { run: name, q: q.id, entered, fires, completedAt: doneRow?.el ?? null, nodeAt: nodeRow?.el ?? null, entryAt: entryRow?.el ?? null, arrivedAt: arrive?.el ?? null, flag: flag ?? null, term: term ? `${term.st}/${term.why}` : null };
    if (flag === "resolved" || (doneRow && flag !== "expired")) { out.status = "성공"; out.margin = fires - doneRow.el; }
    else if (flag === "expired") {
      out.status = "만료"; out.expiredAt = term?.at ?? null; out.overrun = term?.at != null ? term.at - fires : null;
      if (doneRow) { out.short = doneRow.el - fires; out.shortBasis = "late-complete"; }
      else if (arrive) { out.short = arrive.el - fires; out.shortBasis = "arrived-late(시작 시각, 완료 비용 미포함)"; }
      else if (nodeRow && nodeRow.el >= fires) { out.short = nodeRow.el - fires; out.shortBasis = "의뢰 노드에 기한 뒤 도착(완료 비용 미포함, 하한)"; }
      else if (nodeRow) { out.short = null; out.shortBasis = "의뢰 노드에 기한 안 도착했으나 미완료(드라이버 경로·선택)"; out.onTime = fires - nodeRow.el;
        // arrived with <= 3h left: the clock was the limit (assume the event itself costs 3h); with more left the run simply did not do it (driver route/choice), time is not the cause
        if (out.onTime <= 3) { out.short = 3 - out.onTime; out.shortBasis = "기한 " + out.onTime + "h 전 도착, 완료 3h 가정(추정)"; } }
      else { out.short = null; out.shortBasis = "의뢰 노드 미방문"; out.ub = (exits[q.ch] ?? last.el) - fires; }
    } else { out.status = "놓침"; }
    per.push(out);
  }
}

const lines = [];
const L = (s = "") => lines.push(s);
L(`# 기한 만료 시뮬레이션 — 표본 ${runs.length}판`);
L(); L("## 판 요약");
L("| 판 | 종료 | 단계 | 분 | 장 | 콘솔/페이지 오류 |"); L("|---|---|---|---|---|---|");
for (const r of runs) L(`| ${r.name} | ${r.summary.ended} | ${r.summary.steps} | ${r.summary.minutes} | ${(r.summary.chaptersSeen ?? []).join(",")} | ${r.summary.issues?.console}/${r.summary.issues?.pageerror} |`);

L(); L("## 의뢰별 (표본 중 해당 장에 들어간 판 기준)");
L("| 의뢰 | 기한h | 진입 판 | 성공 | 만료 | 놓침 | 성공 여유 최소/중앙 | 만료 모자람 중앙(알려진 n) | 만료 중 미도달 | 장 길이 중앙h | 성공 여유 중앙/장길이 |");
L("|---|---|---|---|---|---|---|---|---|---|---|");
const qsum = {};
for (const q of Q) {
  const rs = per.filter((p) => p.q === q.id && p.status !== "미도달");
  const ok = rs.filter((p) => p.status === "성공"), ex = rs.filter((p) => p.status === "만료"), ms = rs.filter((p) => p.status === "놓침");
  const margins = ok.map((p) => p.margin), shorts = ex.map((p) => p.short).filter((v) => v !== null);
  const cl = med(chapterLen[q.ch]);
  qsum[q.id] = { ok: ok.length, ex: ex.length, ms: ms.length, n: rs.length, marginMin: margins.length ? Math.min(...margins) : null, marginMed: med(margins), shortMed: med(shorts), shortN: shorts.length, unreached: ex.filter((p) => p.short === null).length, chapterLenMed: cl };
  const s = qsum[q.id];
  L(`| ${q.label} | ${q.h} | ${s.n} | ${s.ok} | ${s.ex} | ${s.ms} | ${fmt(s.marginMin)} / ${fmt(s.marginMed)} | ${fmt(s.shortMed)} (n=${s.shortN}) | ${s.unreached} | ${fmt(cl)} | ${s.marginMed !== null && cl ? fmt((s.marginMed / cl) * 100, 0) + "%" : "-"} |`);
}

L(); L("## 장별 필수 목표 회수율 (결과 화면 「필수 목표 x/y」 합계)");
L("| 장 | 판 | 회수/전체 | 비율 | 장 길이 중앙h |"); L("|---|---|---|---|---|");
for (const c of CHS) { const r = reqByCh[c]; L(`| ${c} | ${r.n} | ${r.done}/${r.total} | ${r.total ? fmt((r.done / r.total) * 100, 0) + "%" : "-"} | ${fmt(med(chapterLen[c]))} |`); }

L(); L("## 장별 시계 사용(시간, 전 판 합계 → 판당 평균)");
L("| 장 | 이동 | 선택 | 교전 | 휴식 | 기타 |"); L("|---|---|---|---|---|---|");
for (const c of CHS) { const h = hoursBy[c] ?? {}; const n = runs.length || 1; L(`| ${c} | ${["이동", "선택", "교전", "휴식", "기타"].map((k) => fmt((h[k] ?? 0) / n)).join(" | ")} |`); }

L(); L("## 장 진입 상태 vs 의뢰 결과 (평균)");
L("| 의뢰 | 결과 | 판 | 진입 부상 | 진입 소음 | 진입 감염 |"); L("|---|---|---|---|---|---|");
for (const q of Q) for (const st of ["성공", "만료", "놓침"]) {
  const names = per.filter((p) => p.q === q.id && p.status === st).map((p) => p.run);
  const es = entryStats.filter((e) => e.ch === q.ch && names.includes(e.name));
  if (!es.length) continue;
  const avg = (k) => fmt(es.reduce((a, e) => a + Number(e[k] ?? 0), 0) / es.length, 0);
  L(`| ${q.label} | ${st} | ${es.length} | ${avg("inj")} | ${avg("noise")} | ${avg("inf")} |`);
}

L(); L("## 3안 추정 (표본의 모자람·여유로 계산, 재시뮬레이션 아님)");
L("만료 의뢰가 새 기한에서 성공으로 바뀌려면 모자란 시간 ≤ 추가 시간. 표기 a~b/n = 남는 만료 수(a: 모자람이 알려진 것만 전환, b: 미도달 건도 「장 종료까지 쓴 시간 − 기한」 상한이 추가 시간 이내면 전환).");
const scenarios = [
  { key: "A", name: "값 유지", extra: () => 0 },
  { key: "B", name: "만료 최다 1~2개 +5h", extra: (q, top) => (top.includes(q.id) ? 5 : 0) },
  { key: "C", name: "전 의뢰 +25%", extra: (q) => Math.round(q.h * 0.25 * 10) / 10 },
];
const exCount = Q.map((q) => ({ id: q.id, ex: qsum[q.id].ex })).sort((a, b) => b.ex - a.ex);
const top = exCount.filter((e) => e.ex > 0).slice(0, 2).map((e) => e.id);
L(`B 대상(만료 많은 순): ${top.join(", ") || "(만료 없음)"}`);
L("| 안 | " + Q.map((q) => q.label).join(" | ") + " | 합계 만료 | 성공 여유 중앙/장길이(의뢰별) |"); L("|---|" + Q.map(() => "---").join("|") + "|---|---|");
const scenarioOut = {};
for (const sc of scenarios) {
  let total = 0, totalUB = 0; const cells = []; const pct = [];
  for (const q of Q) {
    const x = sc.extra(q, top); const rs = per.filter((p) => p.q === q.id && p.status !== "미도달");
    const stillExpired = rs.filter((p) => p.status === "만료" && !(p.short !== null && p.short <= x)).length;
    const stillUB = rs.filter((p) => p.status === "만료" && !((p.short !== null && p.short <= x) || (p.short === null && p.ub != null && p.ub <= x))).length;
    total += stillExpired; totalUB += stillUB; cells.push(`${stillExpired}~${stillUB}/${rs.length}`);
    const okm = rs.filter((p) => p.status === "성공").map((p) => p.margin + x);
    // expired runs converted to success also carry a margin: x - short
    const conv = rs.filter((p) => p.status === "만료" && p.short !== null && p.short <= x).map((p) => x - p.short);
    const mm = med([...okm, ...conv]); const cl = med(chapterLen[q.ch]);
    pct.push(mm !== null && cl ? `${fmt((mm / cl) * 100, 0)}%` : "-");
  }
  scenarioOut[sc.key] = { total, totalUB };
  L(`| ${sc.key} ${sc.name} | ${cells.join(" | ")} | ${total}~${totalUB} | ${pct.join(" / ")} |`);
}

L(); L("## 정적 참고: 장 진입 노드→의뢰 노드 최단 이동 시간(지도 연결 비용 합, 이벤트 소요 제외)"); L("CH01 YD-04 7h · CH02 NR-02 3h / NR-06 8h · CH03 JS-07 6h · CH04 MJ-03 4h · CH05 PG-05 7h"); L(); L("## 의뢰×판 원자료");
L("| 판 | 의뢰 | 결과 | 진입 | 기한 시각 | 의뢰노드 첫 도착 | 시작이벤트 시각 | 완료 | 도착 | 여유 | 만료감지 | 모자람 | 근거 | 종결 |"); L("|---|---|---|---|---|---|---|---|---|---|---|---|---|---|");
for (const p of per) L(`| ${p.run} | ${p.q} | ${p.status} | ${fmt(p.entered)} | ${fmt(p.fires)} | ${fmt(p.nodeAt)} | ${fmt(p.entryAt)} | ${fmt(p.completedAt)} | ${fmt(p.arrivedAt)} | ${fmt(p.margin)} | ${fmt(p.expiredAt)} | ${fmt(p.short)} | ${p.shortBasis ?? ""} | ${p.term ?? ""} |`);

const md = lines.join("\n");
fs.writeFileSync(path.join(root, "report.md"), md);
fs.writeFileSync(path.join(root, "report.json"), JSON.stringify({ runs: runs.map((r) => ({ name: r.name, ended: r.summary.ended, steps: r.summary.steps })), per, qsum, reqByCh, chapterLen, hoursBy, scenarioOut }, null, 1));
console.log(md);
