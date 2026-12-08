// r239 (USER-20261204-P1-R239-RELEASE-STEP1, rubric 20/22): one run to the end of the record and out of it again, in the DEV app.
//   node probe_record_end_r239.mjs <devUrl> <saveFile> <outDir> [injury=93] [w=375] [h=812] [table=enc_ch03_boss_garden]
// The save is opened with injury set high, a key fight is started and the LOWEST-odds card is pressed each round (the reckless way to play) until the record ends.
// Before every press the probe reads what the screen says about the card it is about to press: the 「치명 N%」 token on its face, the line under the hand (head, visible rows, 「기록이 끝납니다」, the count of record-ending cards).
// On the failure screen: the cause line, the rule sentence, the advice, what the chapter restart keeps, then 「손실 내용을 확인했습니다」 -> 「제N장 시작 지점에서 다시」, and after it the screen, the gauges
// and whether the game can be played on (briefing -> map, a reachable node or an openable event is there, one more step taken). Screenshots at each stage.
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";
const [url, saveFile, outDir, injury = "93", w = "375", h = "812", table = "enc_ch03_boss_garden"] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(outDir, { recursive: true });
const KEY = "donggri-part1-survival-save-v1";
const raw = JSON.parse(fs.readFileSync(saveFile, "utf8")); const st = raw.state ?? raw; st.stats.injury = Number(injury);
const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
await ctx.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__seeded")) { localStorage.setItem(k, v); sessionStorage.setItem("__seeded", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, { k: KEY, v: JSON.stringify(raw) });
const page = await ctx.newPage(); const errors = []; page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 200))); page.on("console", (m) => { if (m.type() === "error") errors.push(`console: ${m.text().slice(0, 200)}`); });
await page.goto(url, { waitUntil: "networkidle" }); await sleep(1200);
const dlg = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await dlg.count()) { try { await dlg.click({ timeout: 2000 }); } catch {} await sleep(600); }
const screen = () => page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id") ?? document.querySelector("[data-screen-id]")?.getAttribute("data-screen-id") ?? null);
const stats = () => page.evaluate(() => { const s = window.__part1Store.getState().stats; return { stamina: s.stamina, injury: s.injury, infection: s.infection, noise: s.noise }; });
const out = { injuryStart: Number(injury), w: Number(w), h: Number(h), table, presses: [], fights: 0, errors };
let ended = false;
for (let fight = 0; fight < 6 && !ended; fight += 1) {
  out.fights += 1;
  await page.evaluate((t) => window.__part1EventRunner.startBattle(t, {}), table); await sleep(2200);
  const boss = page.locator(".encounter-boss-card"); if (await boss.count()) { await boss.click().catch(() => {}); await sleep(400); }
  for (let round = 0; round < 30; round += 1) {
    if ((await screen()) !== "BATTLE") break;
    const settled = await page.evaluate(() => Boolean(document.querySelector(".encounter-settlement")));
    if (settled) { await page.locator(".encounter-settlement").click().catch(() => {}); await sleep(1800); break; }
    const hand = await page.evaluate(() => {
      const cards = [...document.querySelectorAll(".bp-card")].map((b, i) => ({ i, disabled: b.disabled, title: (b.querySelector(".bp-card-title")?.childNodes[1]?.textContent ?? b.querySelector(".bp-card-title")?.innerText ?? "").trim(), chance: Number((b.querySelector(".bp-chance")?.innerText ?? "").match(/성공 (\d+)%/)?.[1] ?? -1), costs: b.querySelector(".bp-card-costs")?.innerText ?? "" }));
      const line = document.querySelector("[data-part1-fatal-lose]");
      return { cards, lineHead: line?.querySelector(".encounter-fatal-lose-head")?.innerText ?? null, lineRows: line ? [...line.querySelectorAll(".encounter-fatal-lose-row")].map((r) => r.innerText) : [], lineH: line ? Math.round(line.getBoundingClientRect().height) : null, details: line ? JSON.parse(line.getAttribute("data-part1-fatal-detail") ?? "[]") : [], stats: (() => { const s = window.__part1Store.getState().stats; return { injury: s.injury, infection: s.infection, stamina: s.stamina }; })(), critical: document.querySelector(".encounter-screen")?.classList.contains("encounter-critical") ?? false };
    });
    const open = hand.cards.filter((c) => !c.disabled && c.chance >= 0);
    if (open.length === 0) { const rec = page.locator(".bp-recovery-card:not([disabled])"); if (await rec.count()) await rec.first().click().catch(() => {}); await sleep(900); continue; }
    const pick = open.reduce((a, b) => (b.chance < a.chance ? b : a), open[0]);
    const press = { fight, round, statsBefore: hand.stats, critical: hand.critical, card: pick.title, chance: pick.chance, face: pick.costs, faceSaysFatal: /치명/.test(pick.costs), lineHead: hand.lineHead, lineRows: hand.lineRows, lineSaysRecordEnds: hand.lineRows.some((r) => /기록이 끝납니다/.test(r)), lineNamesCard: hand.lineRows.some((r) => r.includes(`「${pick.title}」`)), endingCardsInHand: new Set(hand.details.filter((d) => d.ended).map((d) => d.id)).size, lineH: hand.lineH };
    if (out.presses.length === 0) await page.screenshot({ path: path.join(outDir, "01_hand_before_first_press.png") });
    await page.locator(".bp-card").nth(pick.i).click().catch(() => {}); await sleep(1300);
    press.screenAfter = await screen(); press.statsAfter = await stats();
    out.presses.push(press);
    if (press.screenAfter === "FAILURE" || press.statsAfter.injury >= 100 || press.statsAfter.infection >= 100) { ended = true; break; }
  }
  // a lost fight shows its settlement first; move on and see where the game goes
  for (let k = 0; k < 4 && !ended; k += 1) { const s = await screen(); if (s === "FAILURE") { ended = true; break; } if (await page.evaluate(() => Boolean(document.querySelector(".encounter-settlement")))) { await page.locator(".encounter-settlement").click().catch(() => {}); await sleep(1800); } else break; }
  if ((await screen()) === "FAILURE") ended = true;
}
await sleep(1500);
out.screenAtEnd = await screen();
await page.screenshot({ path: path.join(outDir, "02_failure_screen.png"), fullPage: true });
out.failure = await page.evaluate(() => ({
  cause: document.querySelector("[data-testid='failure-exact-cause']")?.innerText ?? null,
  rule: document.querySelector(".failure-rule")?.innerText ?? null,
  advice: document.querySelector("[data-failure-advice]")?.innerText ?? null,
  restartStats: document.querySelector("[data-failure-checkpoint-stats]")?.innerText ?? null,
  restartRecovery: document.querySelector("[data-failure-restart-recovery]")?.innerText ?? null,
  chapterLoss: document.querySelector("[data-failure-chapter-loss]")?.innerText ?? null,
  buttons: [...document.querySelectorAll("main button")].filter((b) => b.getBoundingClientRect().height > 0).map((b) => ({ text: b.innerText.trim().slice(0, 60), h: Math.round(b.getBoundingClientRect().height), disabled: b.disabled })),
}));
const ack = page.getByRole("button", { name: /손실 내용을 확인했습니다/ }).first();
out.ackShown = (await ack.count()) > 0;
if (out.ackShown) { await ack.click().catch(() => {}); await sleep(700); }
out.afterAckButtons = await page.evaluate(() => [...document.querySelectorAll(".failure-actions button")].map((b) => ({ text: b.innerText.trim().slice(0, 60), h: Math.round(b.getBoundingClientRect().height), inWindow: b.getBoundingClientRect().top >= 0 && b.getBoundingClientRect().bottom <= innerHeight })));
await page.screenshot({ path: path.join(outDir, "03_failure_actions.png") });
const resume = page.locator("[data-failure-resume-chapter]").first();
out.resumeShown = (await resume.count()) > 0;
if (out.resumeShown) { await resume.click().catch(() => {}); await sleep(2500); }
out.afterResume = { screen: await screen(), stats: await stats(), chapter: await page.evaluate(() => window.__part1Store.getState().currentChapterId), failure: await page.evaluate(() => Boolean(window.__part1Store.getState().failureState ?? window.__part1Store.getState().failure)) };
await page.screenshot({ path: path.join(outDir, "04_after_resume.png") });
// play on: press the primary way forward until the map shows something to do (briefing -> map), then take one step
const steps = [];
for (let k = 0; k < 8; k += 1) {
  const s = await screen();
  const info = await page.evaluate(() => ({ nodes: document.querySelectorAll("[data-map-node-id]:not([disabled])").length, reachable: [...document.querySelectorAll("[data-map-node-id]")].filter((b) => !b.disabled && /이동/.test(b.innerText)).length, primary: [...document.querySelectorAll("main button.primary-action, main .primary-action")].filter((b) => b.getBoundingClientRect().height > 0 && !b.disabled).map((b) => b.innerText.trim().slice(0, 40)).slice(0, 3), choices: document.querySelectorAll(".novel-choice-card:not([disabled])").length }));
  steps.push({ k, screen: s, ...info });
  if (s === "CHAPTER_MAP" && (info.reachable > 0 || info.nodes > 0)) break;
  const primary = page.locator("main button.primary-action:not([disabled])").first();
  if (await primary.count()) { await primary.click().catch(() => {}); await sleep(1500); continue; }
  const choice = page.locator(".novel-choice-card:not([disabled])").first();
  if (await choice.count()) { await choice.click().catch(() => {}); await sleep(1500); continue; }
  await page.mouse.click(Number(w) / 2, Number(h) / 2).catch(() => {}); await sleep(1200);
}
out.playOn = steps;
out.playable = steps.some((s) => s.screen === "CHAPTER_MAP" && (s.reachable > 0 || s.nodes > 0)) || steps.some((s) => s.choices > 0);
await page.screenshot({ path: path.join(outDir, "05_play_on.png") });
out.finalStats = await stats();
fs.writeFileSync(path.join(outDir, "record_end.json"), JSON.stringify(out, null, 1));
console.log(JSON.stringify({ presses: out.presses.length, fights: out.fights, screenAtEnd: out.screenAtEnd, lastPress: out.presses[out.presses.length - 1], failure: out.failure, ackShown: out.ackShown, afterAckButtons: out.afterAckButtons, resumeShown: out.resumeShown, afterResume: out.afterResume, playOn: out.playOn, playable: out.playable, errors: errors.length }, null, 1));
await browser.close();
