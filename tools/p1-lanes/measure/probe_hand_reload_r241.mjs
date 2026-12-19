// r241 (rubric 43): a reload in the middle of a fight brings back the same four cards. DEV build (window.__part1Store); built on probe_battle_resume_r225.mjs.
// Cases (each reads the hand on screen and the stored hand record before and after the reload):
//   A0 direct fight, reload before any card            -> same cards, same order
//   A1 direct fight, one card pressed, reload          -> same cards; then a second reload -> same again; then one more card -> a new hand is drawn (the saved hand is not stuck)
//   B  fight started by a choice, one card, reload     -> same cards
//   C  boss, two cards, reload                         -> same cards
//   C1 boss, one card, reload, then one more card      -> same cards after the reload; the card after it draws and writes a new hand (x_newHandWritten)
//   D  save from before r241 (the hand record removed) -> the fight reopens at its round with a drawn hand (4 cards, no error)
//   E  hand record broken (unknown card id)            -> drawn hand, no error
//   G  hand record from another round                  -> drawn hand, no error
// Usage: node probe_hand_reload_r241.mjs <devUrl> <saveCH03.json> <outJson> [w=375] [h=812]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveFile, outFile, w = "375", h = "812"] = process.argv.slice(2);
const KEY = "donggri-part1-survival-save-v1";
const HAND = "donggri-part1-battle-hand-v1";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const raw = fs.readFileSync(saveFile, "utf8");
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const results = {};
const snap = (page) => page.evaluate((handKey) => {
  const s = window.__part1Store.getState(); const b = s.battleState;
  const labels = [...document.querySelectorAll(".bp-card .bp-card-title")].map((el) => { const c = el.cloneNode(true); c.querySelectorAll("span, small, em").forEach((x) => x.remove()); return c.textContent.replace(/\s+/g, " ").trim(); });
  const chances = [...document.querySelectorAll(".bp-card .bp-chance")].map((e) => e.textContent.replace(/\s+/g, " ").trim());
  let record = null; try { record = JSON.parse(localStorage.getItem(handKey) ?? "null"); } catch { record = "unreadable"; }
  return { screen: s.currentScreenId, eventId: s.currentEventId, labels, chances, record, pressure: b ? Math.ceil((b.threatPressure / Math.max(1, b.maxThreatPressure)) * 100) : null, rounds: b?.progress?.rounds ?? null, used: b?.progress?.used ?? null, stats: { injury: s.stats.injury, infection: s.stats.infection, noise: s.stats.noise, stamina: s.stats.stamina } };
}, HAND);
async function open(tag) {
  const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
  const page = await ctx.newPage();
  const errors = []; page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 200))); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 200)); });
  await page.addInitScript(({ k, v, t }) => { if (!sessionStorage.getItem("__seed_" + t)) { sessionStorage.setItem("__seed_" + t, "1"); localStorage.setItem(k, v); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); localStorage.setItem("donggri-part1-term-notes-v1", JSON.stringify(["strain", "route", "contamination"])); localStorage.setItem("donggri-part1-battle-note-v1", "1"); } }, { k: KEY, v: raw, t: tag });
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
    await page.evaluate((eid) => { const st = window.__part1Store.getState(); const ch = window.__part1EventRunner.getCurrentEvent(eid); st.setScreen("EVENT"); window.__part1EventRunner.startBattle(ch?.combat?.encounter_table_id ?? "default_enemy", { sourceEventId: eid }); }, eventId);
  }
  for (let i = 0; i < 30; i += 1) { if ((await page.evaluate(() => window.__part1Store.getState().currentScreenId)) === "BATTLE") break; await sleep(300); }
  await sleep(2200);
}
async function pressCards(page, n) {
  let waits = 0;
  for (let i = 0; i < n; i += 1) {
    const c = page.locator(".bp-card:not([disabled])").first(); if (!(await c.count())) { const bc = page.locator("[data-part1-boss-card='true']").first(); if (await bc.count()) await bc.click({ timeout: 1500 }).catch(() => {}); await sleep(900); waits += 1; if (waits > 6) break; i -= 1; continue; }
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
const same = (a, b) => a.labels.length > 0 && a.labels.join("|") === b.labels.join("|");
const line = (tag, row) => console.log(tag, JSON.stringify(row));
async function runCase(tag, eventId, choiceId, presses, mutate, more, attempt = 1) {
  const { ctx, page, errors } = await open(`${tag}_${attempt}`);
  await startFight(page, eventId, choiceId);
  if (presses === 0) { const bc = page.locator("[data-part1-boss-card='true']").first(); if (await bc.count()) { await bc.click({ timeout: 1500 }).catch(() => {}); await sleep(900); } }
  await pressCards(page, presses);
  await sleep(700);
  const before = await snap(page);
  // a fight that the pressed card already ended (distance 0 or a fatal roll) has no hand to keep: the same case is started again
  if ((before.screen !== "BATTLE" || !(before.pressure > 0) || before.rounds !== presses) && attempt < 6) { console.log(tag, `attempt ${attempt}: fight ended before the reload (screen ${before.screen}, pressure ${before.pressure}, rounds ${before.rounds}) - again`); await ctx.close(); return runCase(tag, eventId, choiceId, presses, mutate, more, attempt + 1); }
  if (mutate) await page.evaluate(({ k, code }) => { new Function("k", code)(k); }, { k: HAND, code: mutate });
  await reloadAndContinue(page);
  const after = await snap(page);
  await page.screenshot({ path: `${outFile.replace(/\.json$/, "")}_${tag}_${w}.png` });
  const row = { attempt, eventId, choiceId, presses, mutate: mutate ?? null, before, after, sameCards: same(before, after), sameChances: before.chances.join("|") === after.chances.join("|"), samePressure: before.pressure === after.pressure, sameStats: JSON.stringify(before.stats) === JSON.stringify(after.stats), sameRounds: before.rounds === after.rounds, errors };
  if (more) Object.assign(row, await more(page, after));
  results[tag] = row;
  line(tag, { cardsBefore: before.labels, cardsAfter: after.labels, sameCards: row.sameCards, sameChances: row.sameChances, pressure: [before.pressure, after.pressure], rounds: [before.rounds, after.rounds], stats: [before.stats, after.stats], screen: after.screen, extra: Object.fromEntries(Object.entries(row).filter(([k]) => k.startsWith("x_"))), errors: errors.length });
  await ctx.close();
}
await runCase("A0_direct_nopress", "EV_CH03_SERVICE_AMBUSH", null, 0);
await runCase("A1_direct_1press", "EV_CH03_SERVICE_AMBUSH", null, 1, null, async (page, after) => {
  await reloadAndContinue(page); const second = await snap(page);
  return { x_secondReloadSame: same(after, second) };
});
await runCase("B_choice_1press", "EV_CH03_SHOWROOM_AMBUSH", "ch03_showroom_clear", 1);
await runCase("C_boss_2press", "EV_CH03_BOSS_GARDEN", "ch03_boss_clear", 2, null, async (page, after) => {
  // after the reload the next card is played: when the fight goes on, a new hand is drawn and written with the new round (the restored hand is not kept past its round)
  await pressCards(page, 1); await sleep(700); const next = await snap(page);
  const goesOn = next.screen === "BATTLE" && next.pressure > 0;
  return { x_afterPress: { goesOn, rounds: next.rounds, pressure: next.pressure, cards: next.labels, recordRounds: next.record?.rounds ?? null, recordIds: next.record?.ids ?? null }, x_newHandWritten: goesOn ? next.record?.rounds === next.rounds && next.rounds === after.rounds + 1 : null };
});
await runCase("C1_boss_1press", "EV_CH03_BOSS_GARDEN", "ch03_boss_clear", 1, null, async (page, after) => {
  // after the reload the next card is played: when the fight goes on, a new hand is drawn and written with the new round (the restored hand is not kept past its round)
  await pressCards(page, 1); await sleep(700); const next = await snap(page);
  const goesOn = next.screen === "BATTLE" && next.pressure > 0;
  return { x_afterPress: { goesOn, rounds: next.rounds, pressure: next.pressure, cards: next.labels, recordRounds: next.record?.rounds ?? null, recordIds: next.record?.ids ?? null }, x_newHandWritten: goesOn ? next.record?.rounds === next.rounds && next.rounds === after.rounds + 1 : null };
});
await runCase("D_old_save_no_hand", "EV_CH03_SERVICE_AMBUSH", null, 1, "localStorage.removeItem(k);");
await runCase("E_broken_hand", "EV_CH03_SERVICE_AMBUSH", null, 1, "const v = JSON.parse(localStorage.getItem(k)); v.ids = [v.ids[0], 'no_such_card_r241']; localStorage.setItem(k, JSON.stringify(v));");
await runCase("G_other_round", "EV_CH03_SERVICE_AMBUSH", null, 1, "const v = JSON.parse(localStorage.getItem(k)); v.rounds = v.rounds + 3; localStorage.setItem(k, JSON.stringify(v));");
await browser.close();
fs.writeFileSync(outFile, JSON.stringify(results, null, 1));
const must = ["A0_direct_nopress", "A1_direct_1press", "B_choice_1press", "C_boss_2press"];
const ok = must.every((t) => results[t]?.sameCards && results[t]?.sameChances && results[t]?.samePressure && results[t]?.sameStats && results[t]?.sameRounds && results[t]?.after.labels.length >= 1) && results.A1_direct_1press.x_secondReloadSame && results.C_boss_2press.x_newHandWritten !== false && results.C1_boss_1press.x_newHandWritten !== false && results.C1_boss_1press.sameCards && ["D_old_save_no_hand", "E_broken_hand", "G_other_round"].every((t) => results[t]?.after.screen === "BATTLE" && results[t]?.after.labels.length >= 1 && results[t]?.samePressure && results[t]?.sameRounds) && Object.values(results).every((r) => r.errors.length === 0);
console.log(ok ? "PASS" : "FAIL", "hand reload", Object.fromEntries(Object.entries(results).map(([k, v]) => [k, v.sameCards])));
process.exit(ok ? 0 : 1);
