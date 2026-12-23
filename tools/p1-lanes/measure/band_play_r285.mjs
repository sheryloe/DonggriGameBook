// r281: plays a new game in the browser and presses only the map's 「다음 행동」 bar. Scenes: the first open card. Fights: the card with the best shown chance. The safehouse: the lead scene on top, else out to the map.
// Every map visit is logged: what the bar said, the gold place, the clock, whether the press did anything. When a press does nothing (r280) the driver does what the bar names: the gold place, or 「이곳 사건 열기」.
// Usage: node band_play_r285.mjs <url> <outDir> [w=390] [h=844] [font=normal|large] [chapters=2] [steps=700] [save=<file>]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";

const [url, out, ...rest] = process.argv.slice(2);
const opt = Object.fromEntries(rest.map((entry) => entry.split("=")));
const w = Number(opt.w ?? 390), h = Number(opt.h ?? 844), chapters = Number(opt.chapters ?? 2), maxSteps = Number(opt.steps ?? 700);
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: "reduce" });
const page = await ctx.newPage();
const errors = [];
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 200)); });
page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 200)));
await page.addInitScript(({ font, raw }) => {
  if (sessionStorage.getItem("__b285")) return;
  sessionStorage.setItem("__b285", "1");
  localStorage.setItem("part1-audio-mix-v1", JSON.stringify({ bgm: 0, sfx: 0, voice: 0 }));
  localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "fast", fontScale: font, browserTts: false, screenShake: true, highContrast: false, autoAdvance: false, narrationVoice: false }));
  if (raw) localStorage.setItem("donggri-part1-survival-save-v1", raw);
}, { font: opt.font ?? "normal", raw: opt.save ? fs.readFileSync(opt.save, "utf8") : null });

const LOOK = `(() => {
  const shown = (el) => { if (!el || !el.getClientRects().length) return false; for (let e = el; e; e = e.parentElement) { const s = getComputedStyle(e); if (s.display === "none" || s.visibility === "hidden" || Number(s.opacity) === 0) return false; } return true; };
  const tx = (el) => (el?.innerText ?? "").replace(/\\s+/g, " ").trim();
  const q = (sel) => [...document.querySelectorAll(sel)].filter(shown);
  let save = null; try { const s = JSON.parse(localStorage.getItem("donggri-part1-survival-save-v1")).state; save = { chapter: s.currentChapterId, node: s.currentNodeId, hours: s.elapsedHours, entered: s.chapterEnteredAt?.[s.currentChapterId], injury: s.stats.injury, infection: s.stats.infection, noise: s.stats.noise, stamina: s.stats.stamina, flags: s.deadlineFlags, target: s.pendingTravel?.targetNodeId ?? null, done: s.completedEvents.length }; } catch {}
  const root = document.scrollingElement;
  return { screen: document.querySelector(".part1-app")?.getAttribute("data-screen-id") ?? null, save, dialog: q('[role="dialog"]').length, over: root.scrollWidth - innerWidth,
    bar: { shown: document.querySelector(".map-screen-mobile-next")?.dataset.mapMobileNext ?? null, title: tx(document.querySelector(".map-screen-mobile-next strong")) || (document.querySelector(".map-screen-mobile-next strong")?.textContent ?? ""), text: (document.querySelector(".map-screen-mobile-next")?.textContent ?? "").replace(/\\s+/g, " ").slice(0, 220) },
    panel: (document.querySelector(".map-primary-action strong")?.textContent ?? ""),
    gold: q('[data-travel-target="true"]').map((e) => e.dataset.mapNodeId)[0] ?? null,
    top: q("button[data-map-node-id], [data-map-open-current], [data-map-do-next]").map((e) => ({ id: e.dataset.mapNodeId ?? (e.dataset.mapDoNext ? "NEXT" : "OPEN"), y: Math.round(e.getBoundingClientRect().top) })).sort((a, b) => a.y - b.y).map((e) => e.id + "@" + e.y).join(" "),
    open: tx(document.querySelector("[data-map-open-current]")), cards: [...document.querySelectorAll(".choice-card")].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== "hidden" && !e.disabled && !e.classList.contains("is-unavailable")).length, hand: q(".bp-card").filter((e) => !e.disabled).length };
})()`;
// cover=on: every shown, enabled control is scrolled to the middle of the window; whatever else lies on its centre, a size under 44px, or an edge outside the window is written down. The scroll place is put back.
const COVER = `(() => {
  const y = scrollY, bad = [];
  const shown = (el) => { if (!el.getClientRects().length) return false; for (let e = el; e; e = e.parentElement) { const s = getComputedStyle(e); if (s.display === "none" || s.visibility === "hidden" || Number(s.opacity) === 0 || s.pointerEvents === "none") return false; } return true; };
  const top = [...document.querySelectorAll('[role="dialog"]')].filter(shown).at(-1) ?? document; // a modal makes the page behind it out of reach on purpose
  for (const el of top.querySelectorAll("button:not([disabled]), summary, a[href], [role=button], input, select")) {
    if (!shown(el) || !el.checkVisibility() || el.closest(".sr-only, .skip-link") || /sr-only|skip/.test(el.className)) continue;
    const label = el.tagName === "INPUT" && el.closest("label") ? el.closest("label") : el;
    label.scrollIntoView({ block: "center", behavior: "instant" });
    const r = label.getBoundingClientRect(); const name = (el.getAttribute("aria-label") || el.innerText || el.className).replace(/\\s+/g, " ").slice(0, 50);
    if (r.width < 2) continue;
    if (r.left < -1 || r.right > innerWidth + 1) bad.push({ name, why: "outside" });
    if (label.offsetHeight < 44 || label.offsetWidth < 44) bad.push({ name, why: "small", size: [label.offsetWidth, label.offsetHeight] });
    const hit = document.elementFromPoint(r.left + r.width / 2, Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2)));
    if (hit && !label.contains(hit) && !hit.contains(label)) bad.push({ name, why: "covered", by: String(hit.className).slice(0, 60), html: el.outerHTML.slice(0, 160) });
  }
  scrollTo({ top: y, behavior: "instant" }); return bad;
})()`;
const covered = []; let looked = 0; const seenStates = new Set();
const sleep = (ms) => page.waitForTimeout(ms);
const tap = async (selector, name) => { const item = page.locator(selector).first(); try { await item.click({ timeout: 2500 }); return name; } catch { return null; } };
const mark = (s) => JSON.stringify([s.screen, s.save?.node, s.save?.done, s.save?.hours, s.dialog, s.cards]);

await page.goto(url, { waitUntil: "domcontentloaded" });
const maps = [], deadlines = {}, ends = [], trips = {};
const bagUses = []; let steps = 0, still = 0, last = "", over = 0, inert = 0, pressed = 0, lastChapter = null, confirmed = 0, goingToRest = false, rests = 0;
for (; steps < maxSteps; steps += 1) {
  await sleep(350);
  const s = await page.evaluate(LOOK).catch(() => null);
  if (!s) continue;
  over = Math.max(over, s.over);
  const m = mark(s); still = m === last ? still + 1 : 0; last = m;
  if (still > 25) { fs.writeFileSync(path.join(out, "stuck.json"), await page.evaluate(() => JSON.stringify({ buttons: [...document.querySelectorAll("button, [role=button]")].filter((e) => e.getClientRects().length).map((e) => `${e.className} | ${e.innerText.slice(0, 60)} | ${e.disabled ?? ""} ${getComputedStyle(e).visibility} ${getComputedStyle(e).opacity}`), save: localStorage.getItem("donggri-part1-survival-save-v1") }))); await page.screenshot({ path: path.join(out, "stuck.png"), fullPage: true }); break; }
  const stateKey = JSON.stringify([s.screen, s.save?.node, s.save?.done, s.dialog, s.cards > 0, s.hand > 0]);
  if (opt.cover === "on" && !seenStates.has(stateKey) && s.screen !== "PROLOGUE") { seenStates.add(stateKey); await sleep(900); const rows = await page.evaluate(COVER).catch(() => []); looked += 1; for (const row of rows) if (!covered.some((e) => e.name === row.name && e.why === row.why)) covered.push({ screen: s.screen, node: s.save?.node, ...row }); }
  if (s.save?.flags) for (const [id, state] of Object.entries(s.save.flags)) deadlines[id] ??= { state, hour: s.save.hours - (s.save.entered ?? 0) };
  if (s.dialog && await page.locator("#inventory-title").count()) { const word = s.save.injury >= 80 ? /사용 · .*부상 [-−]/ : s.save.infection >= 80 ? /사용 · .*감염.*[-−]/ : null; const use = word ? page.locator(".inventory-item-card button:not([disabled])").filter({ hasText: word }).first() : null; if (use && await use.count()) { bagUses.push(`${s.save.chapter} ${s.save.node} ${await use.innerText()}`); await use.click({ timeout: 2000 }).catch(() => undefined); } else await page.locator('[role="dialog"] .close-btn').click({ timeout: 2000 }).catch(() => undefined); continue; }
  if (s.dialog) { const button = page.locator('[role="dialog"] button.primary-action, [role="dialog"] button').first(); await button.click({ timeout: 1500 }).catch(() => undefined); continue; }
  if (s.screen === "PROLOGUE" || s.screen === null || s.screen === "TITLE") { if (await tap(".prologue-sequence__enter", "enter")) continue; if (await tap(".prologue-sequence__skip", "skip")) continue; if (await tap(".prologue-sequence__play", "play")) continue; await page.getByRole("button", { name: /작전 계속/ }).first().click({ timeout: 1500 }).catch(() => undefined); continue; }
  if (s.screen === "BRIEFING" || s.screen === "DEADLINE_CONSEQUENCE") { await tap("button.primary-action:not([disabled])", "go"); continue; }
  if (s.screen === "EVENT") {
    if (s.cards) { await page.locator(".choice-card:not([disabled]):not(.is-unavailable)").first().click({ timeout: 2500 }).catch(() => undefined); continue; }
    if (await page.locator(".event-reveal-skip:visible").count()) { await tap(".event-reveal-skip", "skip"); continue; }
    if (await page.locator('[data-testid="outcome-progression-control"]:visible').count()) { await tap('[data-testid="outcome-progression-control"]', "next"); continue; }
    if (await page.locator(".ch01-decision-launcher:visible").count()) { await tap(".ch01-decision-launcher", "launcher"); continue; }
    await tap("button.primary-action:not([disabled])", "primary"); continue;
  }
  if (s.screen === "BATTLE") {
    if (await page.locator(".encounter-boss-card:visible").count()) { await tap(".encounter-boss-card", "boss"); continue; }
    if (s.hand) { await page.evaluate(() => { const rows = [...document.querySelectorAll(".bp-card")].filter((e) => !e.disabled).map((e) => ({ e, c: Number(/(\d+)%/.exec(e.textContent)?.[1] ?? 0) })); rows.sort((a, b) => b.c - a.c); rows[0]?.e.click(); }); await sleep(500); continue; }
    if (await page.locator("[data-part1-settlement-next]:visible").count()) { await tap("[data-part1-settlement-next]", "settled"); continue; }
    if (await page.locator(".bp-recovery-card:not([disabled]):visible").count()) { await tap(".bp-recovery-card", "breath"); continue; }
    if (await page.locator(".encounter-settlement-skip:visible").count()) { await tap(".encounter-settlement-skip", "settled"); continue; }
    await tap("button.primary-action:not([disabled])", "primary"); continue;
  }
  if (s.screen === "SAFEHOUSE") {
    if (goingToRest) { goingToRest = false; const card = page.locator(".choice-card.is-available:has([data-rest-effect]):not(:has(.is-over))").last(); if (await card.count()) { await card.click({ timeout: 2000 }).catch(() => undefined); rests += 1; continue; } }
    if (await page.locator("[data-safehouse-deadline-actions] button:visible").count()) { await tap("[data-safehouse-deadline-actions] button", "lead"); continue; }
    const target = page.locator("[data-safehouse-event-id][data-pending-travel-target]:visible");
    if (await target.count()) { await target.first().click({ timeout: 2000 }).catch(() => undefined); continue; }
    await page.getByRole("button", { name: "지도로 나가기" }).click({ timeout: 2000 }).catch(() => undefined); continue;
  }
  if (s.screen === "RESULT") {
    ends.push({ chapter: s.save?.chapter, hours: s.save?.hours, stats: s.save }); await sleep(1800);
    await page.screenshot({ path: path.join(out, `result_${s.save?.chapter}.png`), fullPage: true });
    fs.writeFileSync(path.join(out, `result_${s.save?.chapter}.txt`), await page.evaluate(() => document.body.innerText));
    if (Number(String(s.save?.chapter).slice(-1)) >= chapters) break;
    await page.evaluate(() => { [...document.querySelectorAll("button.primary-action")].find((e) => !e.disabled && !/최종 기록 전체 보기|저장 다시 시도/.test(e.innerText))?.click(); });
    await sleep(1500); continue;
  }
  if (s.screen === "FAILURE") { ends.push({ chapter: s.save?.chapter, failure: true }); await page.screenshot({ path: path.join(out, "failure.png") }); break; }
  if (s.screen === "CHAPTER_MAP") {
    await sleep(900);
    const now = await page.evaluate(LOOK); if (now.screen !== "CHAPTER_MAP" || now.dialog) continue;
    if (now.save.chapter !== lastChapter) { lastChapter = now.save.chapter; }
    const row = { step: steps, chapter: now.save.chapter, node: now.save.node, hour: now.save.hours - (now.save.entered ?? 0), barShown: now.bar.shown, bar: now.bar.title, barText: now.bar.text, gold: now.gold, open: now.open, target: now.save.target, order: now.top };
    if (maps.length < 30 || /기한|주의/.test(now.bar.title)) await page.screenshot({ path: path.join(out, `map_${String(steps).padStart(3, "0")}_${now.save.chapter}_${now.save.node ?? "START"}.png`) });
    const before = mark(now);
    // A bar that is not up yet is scrolled into being, as a player would.
    if (now.bar.shown !== "shown") { await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await sleep(500); }
    const button = page.locator("[data-map-do-next]:visible, .map-mobile-next-summary:visible").first();
    let did = false;
    if (await button.count()) { pressed += 1; goingToRest = (await button.getAttribute("data-map-do-next")) === "rest"; await button.click({ timeout: 2500 }).catch(() => undefined); await sleep(900); const after = await page.evaluate(LOOK); did = mark(after) !== before;
      if (!did && await page.locator("[data-map-confirm-move]").count()) { row.confirm = await page.locator("[data-map-confirm-move]").first().innerText().catch(() => ""); confirmed += 1; const again = page.locator("[data-map-do-next]:visible, .map-mobile-next-summary:visible, [data-map-confirm-move]").first(); await again.click({ timeout: 2500 }).catch(() => undefined); await sleep(900); did = mark(await page.evaluate(LOOK)) !== before; } }
    row.did = did;
    if (!did) {
      inert += 1;
      const gold = now.gold && now.gold !== now.save.node ? `[data-map-node-id="${now.gold}"]:not([disabled])` : "[data-map-open-current]:not([disabled])";
      const fallback = (await page.locator(gold).count()) ? gold : "button[data-map-node-id].reachable:not(.current):not([disabled])";
      for (let k = 0; k < 2; k += 1) { await page.locator(fallback).first().click({ timeout: 2500 }).catch(() => undefined); await sleep(700); if (mark(await page.evaluate(LOOK)) !== before) break; }
      row.fallback = fallback;
    }
    const to = await page.evaluate(LOOK);
    if (to.save?.node && now.save.node && to.save.node !== now.save.node) { const key = [now.save.chapter, ...[now.save.node, to.save.node].sort()].join(" "); trips[key] = (trips[key] ?? 0) + 1; row.went = to.save.node; }
    maps.push(row); continue;
  }
}
const summary = { w, h, font: opt.font ?? "normal", steps, pressed, rests, bagUses, inert, confirmed, deadlines, ends, over, trips: Object.fromEntries(Object.entries(trips).filter(([, n]) => n > 1)), looked, covered, errors };
fs.writeFileSync(path.join(out, "maps.json"), JSON.stringify(maps, null, 1));
fs.writeFileSync(path.join(out, "summary.json"), JSON.stringify(summary, null, 1));
for (const row of maps) console.log(`${row.chapter} ${row.node} ${row.hour}h | ${row.bar} | gold ${row.gold} open ${row.open} target ${row.target} | ${row.did ? "눌림" : "무반응"}${row.confirm ? " 확인" : ""} -> ${row.went ?? "(열림)"}`);
console.log(JSON.stringify({ ...summary, ends: ends.map((e) => ({ chapter: e.chapter, failure: e.failure, hours: e.hours })) }));
await browser.close();
