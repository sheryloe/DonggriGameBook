// Quest-chase simulation: driver.mjs (real UI clicks) with a planner that walks the deadline quest's chain on purpose.
// Each EVENT / CHAPTER_MAP / SAFEHOUSE step re-reads the live store (window.__part1Store), solves the chain from that state
// (quest_chain_solver.mjs) and clicks the first action of the shortest plan. Quest done or expired -> the driver's normal strategy.
// Usage: node probe_quest_chase.mjs run <first|second|last> <n> [url]      one run
//        node probe_quest_chase.mjs all [reps=1] [url]                       first/second/last x reps, sequential, stops after two identical failures
// Aggregate with: node probe_quest_chase_agg.mjs [root]
// Needs the DEV server (window.__part1Store). Output: F:/temp/p1-quest-chase/<strategy>-<n>/{deadline.jsonl,chase.jsonl,summary.json,steps.jsonl}
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = "F:/temp/p1-quest-chase";
const SOLVER_URL = pathToFileURL(path.join(here, "quest_chain_solver.mjs")).href;
const IDS = ["EV_CH01_WRITER_RESCUE", "EV_CH02_TIDE_SCAN", "EV_CH02_SLUICE_DIAGNOSTIC", "EV_CH03_RESCUE_DETOUR", "EV_CH04_VENDOR_BARTER", "EV_CH05_ARC_RELAY"];

const SAMPLER = `
const dl = fs.createWriteStream(path.join(out, "deadline.jsonl"));
const chaseLog = fs.createWriteStream(path.join(out, "chase.jsonl"));
const seenResult = new Set();
async function sampleStore(tag, extra = {}) {
  try {
    const s = await page.evaluate((ids) => {
      const g = window.__part1Store && window.__part1Store.getState();
      if (!g) return null;
      const term = {};
      for (const [k, v] of Object.entries(g.questTerminalStates || {})) term[k] = { st: v.status, why: v.reason, at: v.elapsedHours };
      const stt = g.stats || {};
      return {
        el: g.elapsedHours, ch: g.currentChapterId, ent: g.chapterEnteredAt, ev: g.currentEventId, node: g.currentNodeId, scr: g.currentScreenId,
        flags: g.deadlineFlags, term, done: ids.filter((i) => (g.completedEvents || []).includes(i)), nDone: (g.completedEvents || []).length,
        failed: g.failedQuestIds, missed: g.missedQuestIds,
        inj: stt.injury, inf: stt.infection, noise: stt.noise, sta: stt.stamina, mental: stt.mental,
      };
    }, ${JSON.stringify(IDS)});
    if (s) dl.write(JSON.stringify({ t: Date.now() - startT, tag, step, ...extra, ...s }) + "\\n");
  } catch (e) { /* page navigating */ }
}
`;

// injected right after "let acted = null; let desc = "";"
const CHASE_CALL = `
  if (chaseOn && (screen === "EVENT" || screen === "CHAPTER_MAP" || screen === "SAFEHOUSE")) {
    const r = await chaseStep(screen, p, injury);
    if (r) { acted = r.acted; desc = r.desc; }
  }
  if (desc) { /* chased */ } else `;

const CHASE_FN = `
const chaseOn = true;
const SOLVER = await import(${JSON.stringify(SOLVER_URL)});
const chaseSnap = () => page.evaluate(() => {
  const g = window.__part1Store && window.__part1Store.getState();
  if (!g) return null;
  return { scr: g.currentScreenId, ch: g.currentChapterId, ent: g.chapterEnteredAt, el: g.elapsedHours, node: g.currentNodeId, ev: g.currentEventId,
    pt: g.pendingTravel, flags: g.flags, stats: g.stats, inv: (g.inventory || []).map((i) => [i.item_id, i.quantity]), done: g.completedEvents, dlf: g.deadlineFlags };
});
let lastChasePlan = { key: "", plan: null };
let chaseFallbacks = 0;
async function chaseStep(screen, p, injury) {
  const s = await chaseSnap();
  if (!s || !s.ch) return null;
  const quest = SOLVER.QUESTS.find(([qid, ch, target]) => ch === s.ch && !(s.done || []).includes(target) && s.dlf?.[qid] !== "expired" && s.dlf?.[qid] !== "resolved");
  if (!quest) return null;
  if (screen === "SAFEHOUSE" && injury >= 80) return null; // survival first: the driver's normal rest
  const [qid, , target, hours] = quest;
  const chapter = SOLVER.loadChapter(s.ch);
  const enteredAt = s.ent?.[s.ch];
  if (enteredAt === undefined) return null;
  const flags = new Set(Object.entries(s.flags || {}).filter(([, v]) => v === true).map(([k]) => k));
  const stats = {}; for (const [k, v] of Object.entries(s.stats || {})) stats[k] = v;
  const items = {}; for (const [id, q] of s.inv || []) items[id] = (items[id] ?? 0) + q;
  const init = { node: s.node, ev: screen === "EVENT" ? s.ev : null, pt: s.pt && s.pt.chapterId === s.ch ? { t: s.pt.targetNodeId, e: s.pt.eventId, src: s.pt.sourceEventId ?? null } : null, flags, stats, items, done: new Set(s.done || []), t: s.el - enteredAt };
  const key = JSON.stringify([screen, init.node, init.ev, init.pt, init.t, [...flags].sort(), init.done.size, qid]);
  let plan;
  if (lastChasePlan.key === key) plan = lastChasePlan.plan;
  else {
    plan = SOLVER.solve(chapter, { target, deadline: hours, init, assumeCarry: false, cap: 400000, horizon: 30 });
    let relaxed = null;
    if (plan.minT === null) relaxed = SOLVER.solve(chapter, { target, deadline: hours, init, assumeCarry: false, relax: true, cap: 400000, horizon: 30 });
    plan.relaxed = relaxed;
    lastChasePlan = { key, plan };
    chaseLog.write(JSON.stringify({ t: Date.now() - startT, step, screen, qid, node: init.node, ev: init.ev, tRel: init.t, deadline: hours, predictedT: plan.minT, blocked: plan.minT === null, firstAct: plan.path?.[1]?.act ?? null,
      relaxedPath: relaxed?.path?.map((x) => "t=" + x.t + " " + x.label).slice(0, 14) ?? null, relaxedMinT: relaxed?.minT ?? null }) + "\\n");
  }
  if (plan.minT === null || !plan.path || plan.path.length < 2) return null;
  const act = plan.path[1].act;
  const fb = (why) => { chaseFallbacks++; chaseLog.write(JSON.stringify({ t: Date.now() - startT, step, fallback: why, act, screen, node: init.node, ev: init.ev }) + "\\n"); return null; };
  if (act.k === "choice") {
    if (screen !== "EVENT" || s.ev !== act.eventId) return fb("choice-not-on-screen");
    const card = p.choices.find((c) => c.id === act.choiceId);
    if (!card && p.outcome.length) return null; // outcome events advance through the progression control, not a choice card
    if (!card || !card.en) return fb(card ? "choice-card-not-enabled" : "choice-card-missing");
    const ok = await click(page.locator(".choice-card").nth(card.i), "chase-choice:" + act.choiceId);
    return { acted: ok, desc: "choice:" + act.choiceId + "|chase " + qid };
  }
  if (act.k === "move") {
    if (screen === "SAFEHOUSE") {
      const sc = p.secondary.find((x) => /지도로 나가기/.test(x.t));
      if (!sc) return fb("no-safehouse-exit");
      const ok = await click(page.locator("button.secondary-action").nth(sc.i), "chase-safehouse-exit");
      return { acted: ok, desc: "safehouse-exit|chase " + qid };
    }
    if (screen !== "CHAPTER_MAP") return fb("move-not-on-map");
    const nd = p.nodes.find((n) => n.id === act.to);
    if (!nd || nd.d) return fb("node-disabled:" + act.to);
    const ok = await click(page.locator("button[data-map-node-id]").nth(nd.i), "chase-node:" + act.to);
    return { acted: ok, desc: "node:" + act.to + "|chase " + qid };
  }
  if (act.k === "open") {
    if (screen === "SAFEHOUSE") {
      const title = chapter.events.find((e) => e.event_id === act.eventId)?.title ?? "";
      const btn = p.primary.find((b) => !b.d && b.t.includes(title.slice(0, 14)));
      if (!btn) return fb("safehouse-event-button-missing:" + act.eventId);
      const ok = await click(page.locator("button.primary-action").nth(btn.i), "chase-safehouse-event:" + act.eventId);
      return { acted: ok, desc: "safehouse-event:" + act.eventId + "|chase " + qid };
    }
    if (screen !== "CHAPTER_MAP") return fb("open-not-on-map");
    const cur = p.nodes.find((n) => n.id === s.node);
    if (!cur || cur.d) return fb("current-node-disabled");
    const ok = await click(page.locator("button[data-map-node-id]").nth(cur.i), "chase-open:" + s.node);
    return { acted: ok, desc: "node:" + s.node + "|chase-open " + qid };
  }
  return null;
}
`;

function patchedDriver() {
  let src = fs.readFileSync(path.join(here, "driver.mjs"), "utf8");
  const a1 = "const rec = (o) => log.write(JSON.stringify({ t: Date.now() - startT, ...o }) + \"\\n\");";
  const a2 = "const screen = p.screen ?? \"NONE\";";
  const a3 = "rec({ ev: \"step\", step, screen, h: p.h[0], chapter: chapterNow, desc, hud: p.hud.slice(0, 120) });";
  const a4 = "log.end();";
  const a5 = "let acted = null; let desc = \"\";\n  if (screen === \"PROLOGUE\") {";
  const a6 = "while (step < steps && (Date.now() - startT) < maxMinutes * 60000) {";
  for (const a of [a1, a2, a3, a4, a5, a6]) if (src.split(a).length !== 2) throw new Error("driver.mjs anchor changed or not unique: " + a);
  src = src.replace(a1, a1 + SAMPLER);
  src = src.replace(a2, a2 + `
  if (screen === "RESULT") {
    const chNow = await page.evaluate(() => window.__part1Store?.getState().currentChapterId);
    if (!seenResult.has(chNow)) {
      let req = null;
      for (let i = 0; i < 16 && !req; i++) {
        req = await page.evaluate(() => {
          const chip = document.querySelector(".result-readiness-panel .status-chip")?.textContent ?? "";
          const m = /(\\d+)\\s*\\/\\s*(\\d+)/.exec(chip) ?? /필수 목표\\s*(\\d+)\\s*\\/\\s*(\\d+)/.exec(document.body.innerText);
          return m ? [Number(m[1]), Number(m[2])] : null;
        });
        if (!req) await sleep(500);
      }
      if (req || chNow !== "CH05") seenResult.add(chNow);
      await sampleStore("result", { req });
    }
  }`);
  src = src.replace(a3, a3 + ` await sampleStore("step", { screen, desc: desc.slice(0, 60) });`);
  src = src.replace(a4, a4 + " dl.end(); chaseLog.end();");
  src = src.replace(a5, "let acted = null; let desc = \"\";" + CHASE_CALL + "if (screen === \"PROLOGUE\") {");
  src = src.replace(a6, CHASE_FN + a6);
  return src;
}

function runOne(strategy, n, url) {
  const name = `${strategy}-${n}`;
  fs.mkdirSync(OUT, { recursive: true });
  const driverPath = path.join(OUT, "_driver_patched.mjs");
  fs.writeFileSync(driverPath, patchedDriver());
  const cfgPath = path.join(OUT, `_cfg_${name}.json`);
  fs.writeFileSync(cfgPath, JSON.stringify({ name, w: 375, h: 812, steps: 1500, strategy, battle: "first", heal: true, url, outRoot: OUT, maxMinutes: 16, shotEvery: 100000, snapshotOnChapter: false }));
  const r = spawnSync(process.execPath, [driverPath, cfgPath], { encoding: "utf8", timeout: 20 * 60 * 1000, maxBuffer: 1 << 26 });
  fs.mkdirSync(path.join(OUT, name), { recursive: true });
  fs.writeFileSync(path.join(OUT, name, "driver_stdout.txt"), (r.stdout ?? "") + "\n--stderr--\n" + (r.stderr ?? ""));
  let summary = null;
  try { summary = JSON.parse(fs.readFileSync(path.join(OUT, name, "summary.json"), "utf8")); } catch { /* no summary */ }
  return { name, ended: summary?.ended ?? "no-summary", steps: summary?.steps, minutes: summary?.minutes, chapters: summary?.chaptersSeen, issues: summary?.issues, status: r.status, signal: r.signal };
}

const [mode, arg2, arg3, arg4] = process.argv.slice(2);
if (mode === "all") {
  const reps = Number(arg2 ?? 1); const url = arg3 ?? "http://localhost:5173/";
  const results = []; let lastFail = null;
  for (let n = 1; n <= reps; n++) for (const strategy of ["first", "second", "last"]) {
    const res = runOne(strategy, n, url);
    results.push(res); console.log(JSON.stringify(res));
    fs.writeFileSync(path.join(OUT, "batch_progress.json"), JSON.stringify(results, null, 1));
    const bad = res.ended !== "ending-reached";
    if (bad && lastFail === res.ended) { console.log("STOP: same failure twice in a row: " + res.ended); process.exit(2); }
    lastFail = bad ? res.ended : null;
  }
} else if (mode === "run") {
  console.log(JSON.stringify(runOne(arg2 ?? "first", arg3 ?? "1", arg4 ?? "http://localhost:5173/")));
} else if (mode === "patch") {
  fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, "_driver_patched.mjs"), patchedDriver()); console.log("wrote patched driver");
}
