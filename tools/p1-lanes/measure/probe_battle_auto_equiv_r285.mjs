// r285 (copy of probe_battle_auto_equiv_r237.mjs): the readout no longer starts with the card name, so the round that ends the fight inside the auto run is found by the r221 search, started from the rounds the run did record.
// r237 (copy of probe_battle_auto_equiv_r221.mjs): the hand draws (weightedPick) have their own seeded stream, restarted per hand build from (seed, cards pressed), so the hand (and with it the hand-relative certainty price) is the same in the auto run and the manual replay.
// r221 (copy of the r214 probe; when the auto run leaves no record lines — a run that ends inside one click, e.g. seed 210 where the settlement replaces the log in the same commit — the manual script is found by SEARCH: at each missing round every card of the hand is tried in a fresh seeded context and the one whose round row equals the auto run's round row is kept. This was the r220 seed-210 gap: the probe, not the game, failed to rebuild the script; the same seed differs identically at r219 6e65d0e).
// r214 (copy of the r213 probe; the auto run may press 「숨 고르기」 (record line 「N. 숨 고르기 → …」), which the manual replay presses in the same order). r213 (copy of the r212 probe, run with STATS for stamina 0 and injury 85 starts): does 「이 교전 자동 진행」 change any result? Same save, same seeded dice (only Math.random calls made from encounterResolver / BattleScreen are replaced),
// two runs per seed:
//   auto:   press the button once (and 「건너뛰기」 when FAST=1); when the run stops by itself the probe continues by hand with a fixed rule (first card that is not an observation card).
//   manual: press, by hand, exactly the card labels the auto run recorded (plus the hand rule the auto run needed), in the same order.
// Compared: the per-round trace (log line, pressure, injury, infection, stamina, noise), final stats, inventory, dice calls and elapsed hours.
// A boss table: the first round is pressed by hand in both runs (the screen keeps it for the player); `BOSS=1`.
// Usage: node probe_battle_auto_equiv_r214_r212.mjs <devUrl> <saveFile> <outDir> <encounterTable> <seeds comma list> [w=375] [h=812]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";
const [url, saveFile, outDir, table, seedList, w = "375", h = "812"] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const KEY = "donggri-part1-survival-save-v1";
const FAST = process.env.FAST === "1";
const STATS = process.env.STATS ? JSON.parse(process.env.STATS) : null; // e.g. {"injury":76,"stamina":20}: start the encounter close to a stop line
const raw = JSON.parse(fs.readFileSync(saveFile, "utf8"));
const browser = await chromium.launch({ headless: true });

async function once(mode, seed, attempt, script, statsOverride, cand) {
  const obj = JSON.parse(JSON.stringify(raw)); const st = obj.state ?? obj;
  if (statsOverride) Object.assign(st.stats, statsOverride);
  const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
  await ctx.addInitScript(({ k, v, seed, preSeed }) => {
    if (!sessionStorage.getItem("__seeded")) { localStorage.setItem(k, v); sessionStorage.setItem("__seeded", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); }
    let a = preSeed >>> 0; const orig = Math.random.bind(Math); window.__diceCalls = 0;
    const next = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    // r237: the hand is drawn with weightedPick; since the price depends on the hand (the lowest-odds card sets the free line) the hand has to be the same in the auto run and the manual replay. React renders (and StrictMode double-invokes) the hand memo a varying number of times, so draws taken from the dice stream moved the hand
    // from run to run. Hand draws now come from their own stream, restarted at the start of every build from (seed, number of cards pressed so far): the hand after press k is the same in every run; dice (and the 「dice=N/N」 count) are untouched.
    let hb = 0; let hbBusy = false; let hp = 0; window.__handBuilds = 0;
    const nextHand = () => { hb |= 0; hb = (hb + 0x6d2b79f5) | 0; let t = Math.imul(hb ^ (hb >>> 15), 1 | hb); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    Math.random = function () { const lines = (new Error().stack || "").split(String.fromCharCode(10)); const caller = (lines[2] || "").trim();
      if (/weightedPick/.test(caller)) { if (!hbBusy) { hbBusy = true; Promise.resolve().then(() => { hbBusy = false; }); hb = (seed * 17 + Math.floor(hp / 3) * 1009 + 7) >>> 0; window.__handBuilds += 1; } return nextHand(); }
      if (/encounterResolver\.ts|BattleScreen\.tsx/.test(caller) && !/useMemo|renderWith|mountMemo/.test(caller)) { if (/handlePattern/.test(caller)) hp += 1; if (!window.__reseeded && /handlePattern/.test(caller)) { window.__reseeded = true; a = seed >>> 0; window.__diceCalls = 0; } window.__diceCalls += 1; return next(); } return orig(); };
  }, { k: KEY, v: JSON.stringify(obj), seed, preSeed: seed * 1000 + attempt });
  const page = await ctx.newPage();
  const errors = []; page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 120)));
  await page.goto(url, { waitUntil: "networkidle" }); await sleep(1200);
  const dlg = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await dlg.count()) { try { await dlg.click({ timeout: 2000 }); } catch {} await sleep(600); }
  await page.evaluate((table) => {
    window.__trace = []; window.__autoLines = []; const store = window.__part1Store;
    new MutationObserver(() => { for (const li of document.querySelectorAll("[data-part1-auto-log] li")) { const t = li.textContent; if (!window.__autoLines.includes(t)) window.__autoLines.push(t); } }).observe(document.body, { childList: true, subtree: true, characterData: true });
    let lastLen = -1; store.subscribe((s) => { const b = s.battleState; if (b && b.log.length !== lastLen) { lastLen = b.log.length; window.__trace.push({ log: b.log.slice(-1)[0], pressure: Math.round(b.threatPressure * 100) / 100, injury: s.stats.injury, infection: s.stats.infection, stamina: s.stats.stamina, noise: s.stats.noise }); } });
    window.__part1EventRunner.startBattle(table, {});
  }, table);
  await sleep(2200);
  const bossCard = page.locator(".encounter-boss-card"); if (await bossCard.count()) { await bossCard.click().catch(() => {}); await sleep(400); }
  const screen = () => page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id"));
  const read = () => page.evaluate(() => ({
    cards: [...document.querySelectorAll(".bp-card")].map((b, i) => ({ i, d: b.disabled, t: (b.querySelector(".bp-card-title")?.innerText ?? "").replace(/\s*\[\d+\]\s*$/, "").trim() })),
    toggle: (() => { const b = document.querySelector("[data-part1-auto-run]"); return b ? { state: b.getAttribute("data-part1-auto-run"), d: b.disabled, title: b.title } : null; })(),
    skip: Boolean(document.querySelector("[data-part1-auto-skip]")),
    log: [...document.querySelectorAll("[data-part1-auto-log] li")].map((li) => li.textContent),
    note: document.querySelector("[data-part1-auto-note]")?.textContent ?? null,
    panel: document.querySelector("[data-part1-auto-panel]")?.getAttribute("data-part1-auto-panel") ?? null,
    settle: Boolean(document.querySelector(".encounter-settlement")),
  }));
  const fixedRule = (open) => open.find((c) => !/◎/.test(c.t)) ?? open[0];
  let clicks = 0; const picks = []; const autoLines = []; const stops = []; let bossFirst = null; const t0 = Date.now();
  const bossMode = process.env.BOSS === "1";
  let handList = null; let handRounds = 0; let started = false; let skipped = false; let prevPanel = null; let autoFinalLabel = null;
  while (Date.now() - t0 < 150000) {
    if ((await screen()) !== "BATTLE") break;
    const info = await read();
    if (info.settle) { if (mode === "auto" && prevPanel === "running" && autoFinalLabel === null) { const t = await page.evaluate(() => document.querySelector(".encounter-readout")?.textContent ?? ""); autoFinalLabel = t.replace(/\s\d+%.*$/u, "").trim() || null; } await page.locator(".encounter-settlement").click().catch(() => {}); await sleep(500); continue; }
    prevPanel = info.panel;
    // collect the auto run's own record (the screen keeps the last four lines)
    const open = info.cards.filter((c) => !c.d);
    if (open.length === 0) { await sleep(150); continue; }
    if (mode === "auto") {
      if (info.panel === "running") { if (FAST && info.skip && !skipped) { skipped = true; await page.locator("[data-part1-auto-skip]").click().catch(() => {}); clicks += 1; } await sleep(FAST ? 120 : 400); continue; }
      if (info.note && !stops.includes(info.note)) stops.push(info.note);
      // boss: the first round by hand (the screen refuses to start before it); else press the button
      if (bossMode && !bossFirst) { const c = fixedRule(open); await page.locator(".bp-card").nth(c.i).click({ timeout: 4000 }).catch(() => {}); clicks += 1; bossFirst = c.t; picks.push("HAND:" + c.t); await sleep(1500); continue; }
      if (!started || (info.toggle && !info.toggle.d && info.toggle.state === "off" && !info.note)) {
        if (info.toggle && !info.toggle.d && info.toggle.state === "off") { started = true; await page.locator("[data-part1-auto-run]").click(); clicks += 1; picks.push("AUTO-ON"); await sleep(300); continue; }
      }
      // the run has stopped by itself: continue by hand with the fixed rule
      const c = fixedRule(open); await page.locator(".bp-card").nth(c.i).click({ timeout: 4000 }).catch(() => {}); clicks += 1; handRounds += 1; picks.push("HAND:" + c.t); await sleep(1500); continue;
    }
    // manual replay: the card labels in `script` in order (the auto run's record lines, then the hand picks)
    const want = script[picks.length];
    if (want == null && cand !== undefined) {
      const hasRest = (await page.locator(".bp-recovery-card:not([disabled])").count()) > 0;
      handList = open.map((c) => c.t.split(String.fromCharCode(10)).map((x) => x.trim()).find((x) => x.length > 2 && !x.startsWith("잘 듣는다")) ?? c.t); if (hasRest) handList.push("숨 고르기");
      if (cand === -1) break;
      if (cand === "rest") { await page.locator(".bp-recovery-card:not([disabled])").first().click({ timeout: 4000 }).catch(() => {}); } else { await page.locator(".bp-card").nth(open[cand].i).click({ timeout: 4000 }).catch(() => {}); }
      clicks += 1; await sleep(1500); break;
    }
    if (want == null) { const c = fixedRule(open); await page.locator(".bp-card").nth(c.i).click({ timeout: 4000 }).catch(() => {}); clicks += 1; picks.push("EXTRA:" + c.t); await sleep(1500); continue; }
    if (want === "숨 고르기") { const rc = page.locator(".bp-recovery-card:not([disabled])").first(); if (!(await rc.count())) { picks.push("MISSING:" + want); await ctx.close(); return { diverged: true, picks, want, at: picks.length - 1, hand: open.map((c) => c.t.replace(/\s+/g, " ")) }; } await rc.click({ timeout: 4000 }).catch(() => {}); clicks += 1; picks.push("숨 고르기"); await sleep(1500); continue; }
    const pick = open.find((c) => c.t.includes(want));
    if (!pick) { picks.push("MISSING:" + want); await ctx.close(); return { diverged: true, picks, want, at: picks.length - 1, hand: open.map((c) => c.t.replace(/\s+/g, " ")) }; }
    await page.locator(".bp-card").nth(pick.i).click({ timeout: 4000 }).catch(() => {}); clicks += 1; picks.push(pick.t); await sleep(1500);
  }
  // the last auto records may land just as the screen changes
  const final = await page.evaluate(() => { const s = window.__part1Store.getState(); return { autoLinesAll: window.__autoLines, screen: s.currentScreenId, stats: { injury: s.stats.injury, infection: s.stats.infection, stamina: s.stats.stamina, noise: s.stats.noise, contamination: s.stats.contamination }, inventory: s.inventory.map((i) => i.item_id + "x" + i.quantity).sort(), trace: window.__trace, dice: window.__diceCalls, elapsedHours: s.elapsedHours }; });
  await ctx.close();
  return { mode, seed, attempt, clicks, picks, stops, errors, autoFinalLabel, handList, ...final, autoLines: final.autoLinesAll };
}

const out = [];
let identicalAll = true;
for (const seed of seedList.split(",").map(Number)) {
  let done = false;
  for (let attempt = 0; attempt < 6 && !done; attempt += 1) {
    const a = await once("auto", seed, attempt, null, STATS);
    // the auto run's card sequence: the label inside each record line (「N. 라벨 NN% → 결과」) in order, then the hand picks (they come after the run stopped by itself, or before it for a boss)
    const lineLabels = a.autoLines.map((l) => /^\d+\.\s(.+?)\s(?:\d+%\s)?→/.exec(l)?.[1]).filter(Boolean);
    const manualScript = [];
    for (const p of a.picks) { if (p === "AUTO-ON") { manualScript.push(...lineLabels); } else if (p.startsWith("HAND:")) manualScript.push(p.slice(5).replace(/^[^\s]+\s/, "")); }
    let m = await once("manual", seed, attempt, manualScript, STATS);
    let searched = false;
    const sameRun = (x, y) => JSON.stringify([x.trace, x.stats, x.inventory, x.dice, x.elapsedHours]) === JSON.stringify([y.trace, y.stats, y.inventory, y.dice, y.elapsedHours]);
    if (!m.diverged && !sameRun(a, m) ) {
      // r221: rebuild the script by search (one press may add several trace rows, so compare the rows a press produced as a prefix of the auto run's rows)
      const rowKey = (r) => JSON.stringify(r);
      const prefixOk = (x) => x.trace.every((r, idx) => a.trace[idx] && rowKey(r) === rowKey(a.trace[idx]));
      const script2 = [...manualScript]; let cur = await once("manual", seed, attempt, script2, STATS, -1); let failed = null;
      if (!cur.trace) failed = "no-trace";
      while (!failed && cur.trace.length < a.trace.length && script2.length < 60) {
        if (!cur.handList) { failed = "no-hand"; break; }
        let found = null; const cands = cur.handList.map((label, i) => (label === "숨 고르기" ? "rest" : i));
        for (let ci = 0; ci < cands.length && found === null; ci += 1) {
          const t = await once("manual", seed, attempt, script2, STATS, cands[ci]);
          if (!t.diverged && t.trace.length > cur.trace.length && prefixOk(t)) found = cur.handList[ci];
        }
        if (found === null) { failed = `no-match-at-${script2.length + 1}`; break; }
        script2.push(found); cur = await once("manual", seed, attempt, script2, STATS, -1); if (!cur.trace) { failed = "no-trace"; break; }
      }
      if (failed) { console.log(`seed ${seed}: search failed (${failed})`); continue; }
      manualScript.length = 0; manualScript.push(...script2);
      m = await once("manual", seed, attempt, manualScript, STATS); searched = true;
    }
    if (m.diverged) { console.log(`seed ${seed} attempt ${attempt}: manual replay could not find 「${m.want}」 in the hand at press #${m.at + 1} (${m.hand.join(" / ")}) — retry`); continue; }
    done = true;
    const same = JSON.stringify([a.trace, a.stats, a.inventory, a.dice, a.elapsedHours]) === JSON.stringify([m.trace, m.stats, m.inventory, m.dice, m.elapsedHours]);
    identicalAll = identicalAll && same;
    out.push({ seed, attempt, same, searched, auto: { clicks: a.clicks, picks: a.picks, lines: a.autoLines, stops: a.stops, dice: a.dice, rounds: a.trace.length, stats: a.stats, inventory: a.inventory, elapsedHours: a.elapsedHours, errors: a.errors }, manual: { clicks: m.clicks, picks: m.picks, dice: m.dice, rounds: m.trace.length, stats: m.stats, inventory: m.inventory, elapsedHours: m.elapsedHours, errors: m.errors }, manualScript });
    console.log(`SEED ${seed} IDENTICAL=${same} autoClicks=${a.clicks} manualClicks=${m.clicks} rounds=${a.trace.length} dice=${a.dice}/${m.dice} stops=${JSON.stringify(a.stops)} finalStats=${JSON.stringify(a.stats)}`);
    if (!same) { console.log("  auto trace  :", JSON.stringify(a.trace).slice(0, 600)); console.log("  manual trace:", JSON.stringify(m.trace).slice(0, 600)); }
  }
  if (!done) console.log(`SEED ${seed} SKIPPED (no replayable attempt)`);
}
fs.writeFileSync(path.join(outDir, `auto_equiv_r285_${table}${process.env.BOSS === "1" ? "_boss" : ""}${FAST ? "_fast" : ""}${STATS ? "_stats" : ""}${process.env.TAG ?? ""}.json`), JSON.stringify(out, null, 1));
console.log(`ALL_IDENTICAL=${identicalAll} seeds=${out.length}`);
await browser.close();
