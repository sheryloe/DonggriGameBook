// r241 (rubric 43), built deployment (no window.__part1Store): a reload in the middle of a fight brings back the same four cards, and a card played after it draws a new hand that the next reload keeps.
// The DEV twin is probe_hand_reload_r241.mjs. This one reads only the page and localStorage, so it runs on a preview or on production.
// It starts from a save taken inside a fight (driver_r241.mjs cfg.saveTrail writes them: trail/NNNN_BATTLE_<chapter>.save.json). The stored hand is NOT seeded, so the first hand is drawn by this build.
//   s0 fight reopened from the save            -> hand record written (ids, rounds)
//   s1 reload                                  -> same ids, same titles, same odds, same distance, same HUD numbers
//   s2 one card pressed (fight must go on)     -> record.rounds = s1 + 1 (a new hand was drawn and written; idsChanged says whether the four ids differ)
//   s3 reload                                  -> the hand of s2 (not the hand of s1)
// A press that ends the fight leaves nothing to compare: the case is started again in a new browser profile (up to 6 times).
// Usage: node probe_hand_reload_preview_r241.mjs <url> <battleSave.json> <outJson> [w=375] [h=812] [tag=case]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveFile, outFile, w = "375", h = "812", tag = "case"] = process.argv.slice(2);
const KEY = "donggri-part1-survival-save-v1";
const HAND = "donggri-part1-battle-hand-v1";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const raw = fs.readFileSync(saveFile, "utf8");
const seed = (() => { try { const v = JSON.parse(raw); const s = v.state ?? v; return { screen: s.currentScreenId, chapter: s.currentChapterId, event: s.currentEventId, fight: s.interruptedFightEventId ?? null, version: v.version ?? null }; } catch { return null; } })();
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const snap = (page) => page.evaluate((handKey) => {
  const text = (el) => (el?.innerText ?? "").replace(/\s+/g, " ").trim();
  let record = null; try { record = JSON.parse(localStorage.getItem(handKey) ?? "null"); } catch { record = "unreadable"; }
  const app = document.querySelector(".part1-app");
  return {
    screen: app?.getAttribute("data-screen-id") ?? null,
    titles: [...document.querySelectorAll(".bp-card .bp-card-title")].map(text),
    chances: [...document.querySelectorAll(".bp-card .bp-chance")].map(text),
    enabled: document.querySelectorAll(".bp-card:not([disabled])").length,
    pressure: text(document.querySelector(".encounter-pressure strong")).replace(/\s+/g, ""),
    hud: ((text(app).match(/부상 누적 \d+ 감염 위험 \d+.{0,12}소음 \d+ 기력 \d+\/100/) ?? [""])[0]),
    boss: !!document.querySelector("[data-part1-boss-card], .boss-encounter, [data-boss='true']"),
    record,
  };
}, HAND);
async function toBattle(page) {
  const cont = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await cont.count()) await cont.click().catch(() => {});
  let back = false;
  for (let i = 0; i < 30; i += 1) { await sleep(400); if ((await page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id"))) === "BATTLE") { back = true; break; } }
  // a boss fight opens on its rule card first; the hand stands behind it
  for (let i = 0; i < 10; i += 1) {
    if (await page.evaluate(() => document.querySelectorAll(".bp-card").length > 0)) break;
    const bc = page.locator("[data-part1-boss-card='true']").first(); if (await bc.count()) await bc.click({ timeout: 1500 }).catch(() => {});
    await sleep(500);
  }
  await sleep(1800);
  return back;
}
async function attempt(n) {
  const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
  const page = await ctx.newPage();
  const errors = []; page.on("pageerror", (e) => errors.push("page:" + String(e.message).slice(0, 200))); page.on("console", (m) => { if (m.type() === "error") errors.push("console:" + m.text().slice(0, 200)); });
  await page.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__seed_hand_probe")) { sessionStorage.setItem("__seed_hand_probe", "1"); localStorage.setItem(k, v); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); localStorage.setItem("donggri-part1-term-notes-v1", JSON.stringify(["strain", "route", "contamination"])); localStorage.setItem("donggri-part1-battle-note-v1", "1"); } }, { k: KEY, v: raw });
  await page.goto(url, { waitUntil: "networkidle" }); await sleep(1300);
  const back0 = await toBattle(page); const s0 = await snap(page);
  await page.reload({ waitUntil: "networkidle" }); await sleep(1500);
  const back1 = await toBattle(page); const s1 = await snap(page);
  await page.screenshot({ path: `${outFile.replace(/\.json$/, "")}_${tag}_${w}_a${n}_s1.png` });
  // one card: the first one that can be pressed
  const card = page.locator(".bp-card:not([disabled])").first(); let pressed = null;
  if (await card.count()) { pressed = (await card.locator(".bp-card-title").innerText().catch(() => "")).replace(/\s+/g, " ").trim(); await card.click({ timeout: 3000 }).catch(() => {}); }
  // the next hand is written when it reaches the screen: wait for the record's round to move (or for the fight to end)
  let s2 = null;
  for (let i = 0; i < 24; i += 1) { await sleep(500); s2 = await snap(page); if (s2.screen !== "BATTLE") break; if (s2.record && s1.record && s2.record.rounds !== s1.record.rounds && s2.enabled > 0) break; }
  await sleep(1200); s2 = await snap(page);
  const goesOn = s2.screen === "BATTLE" && s2.titles.length > 0 && !!s2.record && !!s1.record && s2.record.rounds === s1.record.rounds + 1;
  let s3 = null; let back3 = null;
  if (goesOn) { await page.reload({ waitUntil: "networkidle" }); await sleep(1500); back3 = await toBattle(page); s3 = await snap(page); await page.screenshot({ path: `${outFile.replace(/\.json$/, "")}_${tag}_${w}_a${n}_s3.png` }); }
  await ctx.close();
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const row = {
    attempt: n, back0, back1, back3, pressed, goesOn, errors, s0, s1, s2, s3,
    reloadSameIds: !!s0.record && !!s1.record && s0.record.ids?.length >= 1 && eq(s0.record.ids, s1.record.ids),
    reloadSameRecord: eq(s0.record, s1.record),
    reloadSameTitles: s0.titles.length >= 1 && eq(s0.titles, s1.titles), reloadSameChances: eq(s0.chances, s1.chances), reloadSamePressure: s0.pressure === s1.pressure, reloadSameHud: s0.hud === s1.hud,
    cards: s1.titles.length,
    afterPressRoundsMoved: goesOn, afterPressIdsChanged: goesOn ? !eq(s1.record.ids, s2.record.ids) : null,
    secondReloadSameIds: goesOn ? eq(s2.record.ids, s3.record?.ids) : null, secondReloadSameTitles: goesOn ? eq(s2.titles, s3.titles) : null, secondReloadSamePressure: goesOn ? s2.pressure === s3.pressure : null, secondReloadSameHud: goesOn ? s2.hud === s3.hud : null,
    secondReloadNotOldHand: goesOn ? !eq(s3.record?.rounds, s1.record.rounds) : null,
  };
  return row;
}
const attempts = []; let final = null;
for (let n = 1; n <= 6; n += 1) {
  const row = await attempt(n); attempts.push(row);
  console.log(tag, w, `attempt ${n}`, JSON.stringify({ ids0: row.s0.record?.ids, ids1: row.s1.record?.ids, rounds: [row.s0.record?.rounds, row.s1.record?.rounds, row.s2?.record?.rounds, row.s3?.record?.rounds], ids2: row.s2?.record?.ids, ids3: row.s3?.record?.ids, pressed: row.pressed, goesOn: row.goesOn, screenAfterPress: row.s2?.screen, pressure: [row.s0.pressure, row.s1.pressure, row.s2?.pressure, row.s3?.pressure], errors: row.errors.length }));
  if (row.goesOn) { final = row; break; }
}
await browser.close();
const last = final ?? attempts.at(-1);
const hudRead = attempts.every((r) => r.s0.hud.length > 0 && r.s1.hud.length > 0); // false = the stat line was not found on this build's fight screen, so "same HUD" below says nothing
const firstReloadOk = attempts.every((r) => r.back0 && r.back1 && r.reloadSameIds && r.reloadSameTitles && r.reloadSameChances && r.reloadSamePressure && r.reloadSameHud && r.cards >= 1);
const secondOk = !!final && final.secondReloadSameIds && final.secondReloadSameTitles && final.secondReloadSamePressure && final.secondReloadNotOldHand;
const noErrors = attempts.every((r) => r.errors.length === 0);
const pass = firstReloadOk && secondOk && noErrors;
const out = { url, saveFile, seed, w: Number(w), h: Number(h), tag, pass, firstReloadOk, secondOk, noErrors, hudRead, attemptsUsed: attempts.length, summary: { cards: last.cards, idsBefore: last.s0.record?.ids ?? null, idsAfterReload: last.s1.record?.ids ?? null, roundsBefore: last.s0.record?.rounds ?? null, pressed: last.pressed, idsAfterPress: last.s2?.record?.ids ?? null, roundsAfterPress: last.s2?.record?.rounds ?? null, idsChangedByPress: last.afterPressIdsChanged, idsAfterSecondReload: last.s3?.record?.ids ?? null, pressure: [last.s0.pressure, last.s1.pressure, last.s2?.pressure ?? null, last.s3?.pressure ?? null], hud: [last.s0.hud, last.s1.hud, last.s2?.hud ?? null, last.s3?.hud ?? null] }, attempts };
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
console.log(pass ? "PASS" : "FAIL", "hand reload (built)", tag, `${w}x${h}`, JSON.stringify({ firstReloadOk, secondOk, noErrors, hudRead, attempts: attempts.length, idsChangedByPress: last.afterPressIdsChanged }));
process.exit(pass ? 0 : 1);
