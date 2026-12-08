// r225 (copy of probe_battle_resume_r224.mjs): an ordinary fight now takes two cards at least (the first card is capped), so the ordinary cases press ONE card before the reload; the line also prints the threat move shown under 「대응」 and the first card's chance before and after the reload (same move, same odds expected).
// r224 (rubric 43): a reload in the middle of a fight reopens it at its round. DEV build (window.__part1Store).
// Cases: A direct fight (EV_CH03_SERVICE_AMBUSH), B fight started by a choice (EV_CH03_SHOWROOM_AMBUSH, ch03_showroom_clear), C boss (EV_CH03_BOSS_GARDEN, ch03_boss_clear),
// D old save (the saved fight snapshot removed) -> the fight reopens from its first state, E tampered snapshot (bad numbers / another event's group) -> dropped, same as D, F finish the resumed fight.
// Per case: store snapshot before the reload, after it (pressure, cards used, rounds, read, stats), the saved JSON's field, errors.
// Usage: node probe_battle_resume_r224.mjs <devUrl> <saveCH03.json> <outJson> [w=375] [h=812]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveFile, outFile, w = "375", h = "812"] = process.argv.slice(2);
const KEY = "donggri-part1-survival-save-v1";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const raw = fs.readFileSync(saveFile, "utf8");
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const results = {};
const snap = (page) => page.evaluate(() => {
  const s = window.__part1Store.getState(); const b = s.battleState;
  return { screen: s.currentScreenId, eventId: s.currentEventId, battle: b ? { pressure: b.threatPressure, max: b.maxThreatPressure, group: b.enemyGroupId, pendingChoiceId: b.pendingChoiceId ?? null, pendingEffects: (b.pendingChoiceEffects ?? []).length, progress: b.progress ? { used: b.progress.used, read: b.progress.read, recovery: b.progress.recovery, rounds: b.progress.rounds, tally: b.progress.tally } : null, logTail: b.log.slice(-2) } : null, stats: { noise: s.stats.noise, stamina: s.stats.stamina, injury: s.stats.injury, infection: s.stats.infection }, completed: s.completedEvents.includes(s.currentEventId), interruptedId: s.interruptedFightEventId, interruptedProgress: !!s.interruptedFightProgress };
});
const saved = (page) => page.evaluate((k) => { const v = JSON.parse(localStorage.getItem(k) ?? "null"); const st = v?.state ?? v; return st ? { screen: st.currentScreenId, interruptedFightEventId: st.interruptedFightEventId ?? null, snapshot: st.interruptedFightProgress ? { sourceEventId: st.interruptedFightProgress.sourceEventId, enemyGroupId: st.interruptedFightProgress.enemyGroupId, pressure: st.interruptedFightProgress.threatPressure, used: st.interruptedFightProgress.progress?.used, rounds: st.interruptedFightProgress.progress?.rounds, pendingChoiceId: st.interruptedFightProgress.pendingChoiceId ?? null } : null, bytes: JSON.stringify(v).length } : null; }, KEY);
async function open(ctxTag, init) {
  const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
  const page = await ctx.newPage();
  const errors = []; page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 200))); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 200)); });
  await page.addInitScript(({ k, v, tag }) => { if (!sessionStorage.getItem("__seed_" + tag)) { sessionStorage.setItem("__seed_" + tag, "1"); localStorage.setItem(k, v); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); localStorage.setItem("donggri-part1-term-notes-v1", JSON.stringify(["strain", "route", "contamination"])); localStorage.setItem("donggri-part1-battle-note-v1", "1"); } }, { k: KEY, v: init ?? raw, tag: ctxTag });
  await page.goto(url, { waitUntil: "networkidle" }); await sleep(1300);
  const cont = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await cont.count()) { await cont.click().catch(() => {}); await sleep(1300); }
  return { ctx, page, errors };
}
async function startFight(page, eventId, choiceId) {
  await page.evaluate((eid) => { const st = window.__part1Store.getState(); st.setScreen("EVENT"); st.setEvent(eid); }, eventId);
  if (choiceId) {
    await page.waitForSelector(`[data-choice-id="${choiceId}"]`, { timeout: 8000 });
    for (let i = 0; i < 20; i += 1) { const done = await page.evaluate(() => !document.querySelector(".event-reveal-skip")); if (done) break; await sleep(250); }
    await sleep(500);
    await page.locator(`[data-choice-id="${choiceId}"]`).click({ timeout: 4000 }).catch(() => {});
  } else {
    // a direct fight (no choice starts it): the runner's own startBattle with the event's encounter table, as triggerEvent does for a combat event without choices
    await page.evaluate((eid) => { const st = window.__part1Store.getState(); const ch = window.__part1EventRunner.getCurrentEvent(eid); st.setScreen("EVENT"); window.__part1EventRunner.startBattle(ch?.combat?.encounter_table_id ?? "default_enemy", { sourceEventId: eid }); }, eventId);
  }
  for (let i = 0; i < 30; i += 1) { if ((await page.evaluate(() => window.__part1Store.getState().currentScreenId)) === "BATTLE") break; await sleep(300); }
  await sleep(2200);
}
async function pressCards(page, n) {
  for (let i = 0; i < n; i += 1) {
    const c = page.locator(".bp-card:not([disabled])").first(); if (!(await c.count())) { const bc = page.locator("[data-part1-boss-card='true']").first(); if (await bc.count()) await bc.click({ timeout: 1500 }).catch(() => {}); await sleep(900); continue; }
    await c.click({ timeout: 3000 }).catch(() => {}); await sleep(2600);
    if ((await page.evaluate(() => window.__part1Store.getState().currentScreenId)) !== "BATTLE") break;
  }
}
async function reloadAndContinue(page) {
  await page.reload({ waitUntil: "networkidle" }); await sleep(1500);
  const cont = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await cont.count()) { await cont.click().catch(() => {}); }
  for (let i = 0; i < 20; i += 1) { await sleep(300); if ((await page.evaluate(() => window.__part1Store.getState().currentScreenId)) === "BATTLE") break; }
  await sleep(1800);
}
async function runCase(tag, eventId, choiceId, presses, mutate) {
  const { ctx, page, errors } = await open(tag);
  await startFight(page, eventId, choiceId);
  await pressCards(page, presses);
  await sleep(600);
  const moveOf = () => page.evaluate(() => ({ move: document.querySelector("[data-part1-threat-move]")?.getAttribute("data-part1-threat-move") ?? null, line: document.querySelector("[data-part1-threat-move-line]")?.textContent ?? null, chances: [...document.querySelectorAll(".bp-card .bp-chance")].map((e) => e.textContent.replace(/\s+/g, " ").trim()), marked: document.querySelectorAll(".bp-card[data-bp-move]").length }));
  const moveBefore = await moveOf();
  const before = await snap(page); const savedBefore = await saved(page);
  if (mutate) { await page.evaluate(({ k, code }) => { const v = JSON.parse(localStorage.getItem(k)); const st = v.state ?? v; new Function("st", code)(st); localStorage.setItem(k, JSON.stringify(v)); }, { k: KEY, code: mutate }); }
  // keep the page from rewriting the save on unload: reload straight away
  await reloadAndContinue(page);
  const after = await snap(page); const savedAfter = await saved(page); const moveAfter = await moveOf();
  const shot = `${outFile.replace(/\.json$/, "")}_${tag}_${w}.png`; await page.screenshot({ path: shot });
  results[tag] = { moveBefore, moveAfter, eventId, choiceId, presses, mutate: mutate ?? null, before, savedBefore, after, savedAfter, errors };
  console.log(tag, JSON.stringify({ beforePressure: before.battle?.pressure, afterPressure: after.battle?.pressure, beforeUsed: before.battle?.progress?.used, afterUsed: after.battle?.progress?.used, rounds: [before.battle?.progress?.rounds, after.battle?.progress?.rounds], noise: [before.stats.noise, after.stats.noise], moveLine: [moveBefore.line, moveAfter.line], marked: [moveBefore.marked, moveAfter.marked], screen: after.screen, pending: [before.battle?.pendingChoiceId, after.battle?.pendingChoiceId], errors: errors.length }));
  return { ctx, page, errors };
}
const A = await runCase("A_direct", "EV_CH03_SERVICE_AMBUSH", null, 1); await A.ctx.close();
const B = await runCase("B_choice", "EV_CH03_SHOWROOM_AMBUSH", "ch03_showroom_clear", 1);
// F: finish the resumed fight and see the event close once
{
  const page = B.page; const before = await snap(page);
  for (let i = 0; i < 14; i += 1) { if ((await page.evaluate(() => window.__part1Store.getState().currentScreenId)) !== "BATTLE") break; await pressCards(page, 1); }
  await sleep(4500);
  const after = await snap(page);
  results.F_finish_B = { before, after, errors: B.errors };
  console.log("F_finish_B", JSON.stringify({ screenAfter: after.screen, completed: after.completed, noise: [before.stats.noise, after.stats.noise], errors: B.errors.length }));
}
await B.ctx.close();
const C = await runCase("C_boss", "EV_CH03_BOSS_GARDEN", "ch03_boss_clear", 2); await C.ctx.close();
const D = await runCase("D_old_save", "EV_CH03_SERVICE_AMBUSH", null, 1, "delete st.interruptedFightProgress;"); await D.ctx.close();
const E1 = await runCase("E1_bad_numbers", "EV_CH03_SERVICE_AMBUSH", null, 1, "st.interruptedFightProgress.threatPressure = 'abc';"); await E1.ctx.close();
const E2 = await runCase("E2_other_group", "EV_CH03_SERVICE_AMBUSH", null, 1, "st.interruptedFightProgress.enemyGroupId = 'enc_ch03_boss_garden';"); await E2.ctx.close();
const E3 = await runCase("E3_unknown_choice", "EV_CH03_SHOWROOM_AMBUSH", "ch03_showroom_clear", 1, "st.interruptedFightProgress.pendingChoiceId = 'no_such_choice';"); await E3.ctx.close();
fs.writeFileSync(outFile, JSON.stringify(results, null, 1));
await browser.close();
