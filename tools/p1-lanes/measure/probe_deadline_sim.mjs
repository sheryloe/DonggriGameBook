// Deadline-expiry simulation: runs driver.mjs (real UI clicks) with a store sampler injected, writes deadline.jsonl per run.
// Usage: node probe_deadline_sim.mjs <first|second|last> <runNo> [url]     one run
//        node probe_deadline_sim.mjs all [reps=3] [url]                    first/second/last x reps, sequential, stops after two identical failures in a row
// Needs the DEV server (window.__part1Store). Output: F:/temp/p1-deadline-sim/<strategy>-<n>/{deadline.jsonl,summary.json,steps.jsonl}
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = "F:/temp/p1-deadline-sim";
const IDS = ["EV_CH01_WRITER_RESCUE", "EV_CH02_TIDE_SCAN", "EV_CH02_SLUICE_DIAGNOSTIC", "EV_CH03_RESCUE_DETOUR", "EV_CH04_VENDOR_BARTER", "EV_CH05_ARC_RELAY"];

const SAMPLER = `
const dl = fs.createWriteStream(path.join(out, "deadline.jsonl"));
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
        el: g.elapsedHours, ch: g.currentChapterId, ent: g.chapterEnteredAt, ev: g.currentEventId, node: g.currentNodeId,
        flags: g.deadlineFlags, term, done: ids.filter((i) => (g.completedEvents || []).includes(i)), nDone: (g.completedEvents || []).length,
        failed: g.failedQuestIds, missed: g.missedQuestIds,
        inj: stt.injury, inf: stt.infection, noise: stt.noise, sta: stt.stamina, mental: stt.mental,
      };
    }, ${JSON.stringify(IDS)});
    if (s) dl.write(JSON.stringify({ t: Date.now() - startT, tag, step, ...extra, ...s }) + "\\n");
  } catch (e) { /* page navigating */ }
}
`;

function patchedDriver() {
  let src = fs.readFileSync(path.join(here, "driver.mjs"), "utf8");
  const a1 = "const rec = (o) => log.write(JSON.stringify({ t: Date.now() - startT, ...o }) + \"\\n\");";
  const a2 = "const screen = p.screen ?? \"NONE\";";
  const a3 = "rec({ ev: \"step\", step, screen, h: p.h[0], chapter: chapterNow, desc, hud: p.hud.slice(0, 120) });";
  const a4 = "log.end();";
  for (const a of [a1, a2, a3, a4]) if (src.split(a).length !== 2) throw new Error("driver.mjs anchor changed or not unique: " + a);
  src = src.replace(a1, a1 + SAMPLER);
  src = src.replace(a2, a2 + `
  if (screen === "RESULT") {
    // non-last chapters show the count in .result-readiness-panel .status-chip once the reveal reaches phase 1; the ending screen prints 「필수 목표 x/y」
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
      if (req || chNow !== "CH05") seenResult.add(chNow); // the ending screen reveals the count late: keep trying there
      await sampleStore("result", { req });
    }
  }`);
  src = src.replace(a3, a3 + ` await sampleStore("step", { screen, desc: desc.slice(0, 60) });`);
  src = src.replace(a4, a4 + " dl.end();");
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
  fs.writeFileSync(path.join(OUT, name, "driver_stdout.txt"), (r.stdout ?? "") + "\n--stderr--\n" + (r.stderr ?? ""));
  let summary = null;
  try { summary = JSON.parse(fs.readFileSync(path.join(OUT, name, "summary.json"), "utf8")); } catch { /* no summary */ }
  return { name, ended: summary?.ended ?? "no-summary", steps: summary?.steps, minutes: summary?.minutes, chapters: summary?.chaptersSeen, issues: summary?.issues, status: r.status, signal: r.signal };
}

const [mode, arg2, arg3] = process.argv.slice(2);
if (mode === "all") {
  const reps = Number(arg2 ?? 3); const url = arg3 ?? "http://localhost:5173/";
  const results = []; let lastFail = null;
  for (let n = 1; n <= reps; n++) for (const strategy of ["first", "second", "last"]) {
    const res = runOne(strategy, n, url);
    results.push(res); console.log(JSON.stringify(res));
    fs.writeFileSync(path.join(OUT, "batch_progress.json"), JSON.stringify(results, null, 1));
    const bad = res.ended !== "ending-reached";
    if (bad && lastFail === res.ended) { console.log("STOP: same failure twice in a row: " + res.ended); process.exit(2); }
    lastFail = bad ? res.ended : null;
  }
} else {
  console.log(JSON.stringify(runOne(mode, arg2 ?? "1", arg3 ?? "http://localhost:5173/")));
}
