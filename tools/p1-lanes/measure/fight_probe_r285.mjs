// r284/r285 browser checks around a fight.
// mode=lost   : a boss is lost (fixed dice) at a healthy and at a hurt body; the first screen must hold the reason, the next answer and the button, and the button must lead back to the fight or to the rest.
// mode=reload : the page is reloaded (or closed and opened) after every round; round, pressure, numbers, bag and the hand must be the ones before it, and playing on must not charge twice.
// mode=cross  : the settlement of a chapter with injury 85 / infection 84; the warning, no unseen place name, back to the map and to the settlement again.
// Usage: node fight_probe_r285.mjs <url> <outDir> mode=lost|reload|cross [w=390] [h=844] [font=normal|large] save=<file>
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";

const [url, out, ...rest] = process.argv.slice(2);
const opt = Object.fromEntries(rest.map((entry) => { const at = entry.indexOf("="); return [entry.slice(0, at), entry.slice(at + 1)]; }));
const w = Number(opt.w ?? 390), h = Number(opt.h ?? 844);
fs.mkdirSync(out, { recursive: true });
const KEY = "donggri-part1-survival-save-v1";
const raw = fs.readFileSync(opt.save, "utf8");
const browser = await chromium.launch({ headless: true });
let bad = 0;
const check = (name, ok, more = "") => { if (!ok) bad += 1; console.log(`${ok ? "ok  " : "FAIL"} ${name}${more ? ` | ${more}` : ""}`); };

async function open(storageState, edit) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: "reduce", ...(storageState ? { storageState } : {}) });
  const page = await ctx.newPage();
  page.errors = [];
  page.on("console", (m) => { if (m.type() === "error") page.errors.push(m.text().slice(0, 160)); });
  page.on("pageerror", (e) => page.errors.push(String(e.message).slice(0, 160)));
  if (!storageState) {
    const save = JSON.parse(raw); edit?.(save.state ?? save);
    await page.addInitScript(({ raw, KEY, font }) => {
      if (sessionStorage.getItem("__f285")) return; sessionStorage.setItem("__f285", "1");
      localStorage.setItem(KEY, raw); localStorage.setItem("donggri-part1-run-started-v1", "1790000000000");
      localStorage.setItem("part1-audio-mix-v1", JSON.stringify({ bgm: 0, sfx: 0, voice: 0 }));
      localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "fast", fontScale: font, browserTts: false, screenShake: true, highContrast: false, autoAdvance: false, narrationVoice: false }));
    }, { raw: JSON.stringify(save), KEY, font: opt.font ?? "normal" });
  }
  await enter(page);
  return page;
}
async function enter(page) {
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.__part1Store && document.querySelector(".part1-app"), null, { timeout: 45000 });
  await page.getByRole("button", { name: "작전 계속" }).click({ timeout: opt.mode === "cross" ? 6000 : 45000 }).catch((error) => { if (opt.mode !== "cross") throw error; });
  await page.waitForTimeout(1500);
}
const screenOf = (page) => page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id"));
const state = (page) => page.evaluate(() => { const s = window.__part1Store.getState(); const b = s.battleState; const { injury, infection, contamination, noise, stamina, mental } = s.stats; return { screen: s.currentScreenId, node: s.currentNodeId, event: s.currentEventId, bagOpen: Boolean(s.isInventoryOpen), stats: { injury, infection, contamination, noise, stamina, mental }, bag: s.inventory.map((e) => `${e.item_id}x${e.quantity}`).sort(), hours: s.elapsedHours, pressure: b?.threatPressure ?? null, used: b?.progress?.used ?? null, hand: [...document.querySelectorAll(".bp-card .bp-card-name")].map((e) => e.textContent) }; });
const dice = (page, outcome, fatal) => page.evaluate(([outcome, fatal]) => { let n = 0; window.__roll ??= Math.random; Math.random = () => { n += 1; return n % 3 === 1 ? outcome : n % 3 === 2 ? 0.01 : fatal; }; }, [outcome, fatal]);
const startBoss = async (page) => {
  await page.evaluate(() => {
    const store = window.__part1Store.getState(), runner = window.__part1EventRunner;
    const event = runner.getCurrentEvent ? null : null; void event;
    runner.triggerEvent(window.__bossEvent ?? store.currentEventId);
  });
};
const closeBossCard = async (page) => { const card = page.locator(".encounter-boss-card"); if (await card.count()) { await card.click().catch(() => undefined); await page.waitForTimeout(300); } };
const inView = (page, selector) => page.evaluate((selector) => { const el = document.querySelector(selector); if (!el) return null; const r = el.getBoundingClientRect(); const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), seen: r.top >= 0 && r.bottom <= innerHeight, covered: !(top && (el.contains(top) || top.contains(el))) }; }, selector);

if (opt.mode === "lost") {
  const bosses = { CH01: ["YD-06", "EV_CH01_BOSS_BROADCAST"], CH02: ["NR-06", "EV_CH02_SLUICE_BOSS"], CH03: ["JS-08", "EV_CH03_BOSS_GARDEN"], CH04: ["MJ-05", "EV_CH04_BOSS_PICKER"], CH05: ["PG-07", "EV_CH05_BOSS_LINES"] };
  const chapter = (JSON.parse(raw).state ?? JSON.parse(raw)).currentChapterId;
  const [node, eventId] = bosses[chapter];
  for (const hurt of [0, 1]) {
    const page = await open(null, (s) => { s.currentScreenId = "CHAPTER_MAP"; s.currentNodeId = node; s.currentEventId = null; s.completedEvents = s.completedEvents.filter((id) => id !== eventId); s.stats = { ...s.stats, injury: hurt ? 30 : 5, infection: 5, contamination: 5, stamina: 80, noise: 20 }; });
    await page.evaluate((eventId) => { const s = window.__part1Store.getState(); s.setCurrentEvent?.(eventId); window.__part1Store.setState({ currentEventId: eventId }); const event = window.__part1EventRunner.getCurrentEvent(eventId); const choice = event.choices?.[0]; window.__part1EventRunner.startBattle(event.combat.encounter_table_id, { sourceEventId: eventId, pendingChoiceId: choice?.choice_id, pendingChoiceEffects: choice?.effects ?? [], pendingNextEventId: choice?.next_event_id ?? null }); }, eventId);
    await page.waitForSelector(".bp-card", { timeout: 15000, state: "attached" }); await page.waitForTimeout(900); await closeBossCard(page);
    await dice(page, 0.999, 0); // every card misses and the fatal roll lands
    for (let i = 0; i < 6 && !(await page.locator("[data-part1-encounter-settlement]").count()); i += 1) { await page.evaluate(() => [...document.querySelectorAll(".bp-card")].find((e) => !e.disabled)?.click()); await page.waitForTimeout(900); }
    await page.evaluate(() => { Math.random = window.__roll; });
    const text = await page.locator("[data-part1-encounter-settlement]").innerText().catch(() => "");
    const button = await inView(page, "[data-part1-settlement-next]");
    await page.screenshot({ path: path.join(out, `lost_${chapter}_${hurt ? "hurt" : "fit"}_${w}_${opt.font ?? "normal"}.png`) });
    console.log(text.replace(/\n+/g, " / "));
    check(`${chapter} ${hurt ? "hurt" : "fit"} reason, answer, button on the first screen`, Boolean(await page.locator("[data-part1-settlement-cause]").count()) && Boolean(await page.locator("[data-part1-settlement-answer]").count()) && Boolean(button?.seen) && !button.covered && button.h >= 44, JSON.stringify(button));
    const before = await state(page);
    await page.locator("[data-part1-settlement-next]").click(); await page.waitForTimeout(1600);
    const after = await state(page);
    const doNext = await page.locator("[data-map-do-next]").first().innerText().catch(() => "");
    await page.screenshot({ path: path.join(out, `lost_${chapter}_${hurt ? "hurt" : "fit"}_after_${w}.png`) });
    check(`${chapter} ${hurt ? "hurt" : "fit"} button leads on`, hurt ? after.bagOpen || after.screen === "SAFEHOUSE" || /회복|쉬/u.test(doNext) || after.screen === "FAILURE" : after.bagOpen || after.screen === "EVENT" || /회복|쉬/u.test(doNext), `${before.screen} -> ${after.screen} ${after.event ?? ""} next「${doNext.replace(/\s+/g, " ")}」 부상 ${after.stats.injury} 보관함 ${after.bagOpen}`);
    check(`${chapter} console errors 0`, page.errors.length === 0, page.errors.join(" | "));
    await page.context().close();
  }
}

if (opt.mode === "reload") {
  for (const how of ["reload", "close"]) for (const table of (opt.tables ?? "").split(",").filter(Boolean)) {
    const [eventId, node] = table.split("@");
    let page = await open(null, (s) => { s.currentScreenId = "CHAPTER_MAP"; s.currentNodeId = node; s.completedEvents = s.completedEvents.filter((id) => id !== eventId); s.stats = { ...s.stats, injury: 10, infection: 10, contamination: 10, stamina: 90, noise: 20 }; });
    await page.evaluate((eventId) => { window.__part1Store.setState({ currentEventId: eventId }); const event = window.__part1EventRunner.getCurrentEvent(eventId); const choice = event.choices?.[0]; window.__part1EventRunner.startBattle(event.combat.encounter_table_id, { sourceEventId: eventId, pendingChoiceId: choice?.choice_id, pendingChoiceEffects: choice?.effects ?? [], pendingNextEventId: choice?.next_event_id ?? null }); }, eventId);
    await page.waitForSelector(".bp-card", { timeout: 15000, state: "attached" }); await page.waitForTimeout(900);
    let rounds = 0, same = 0;
    for (; rounds < 8; rounds += 1) {
      await closeBossCard(page);
      if (await page.locator("[data-part1-encounter-settlement]").count()) break;
      // Alternating partial and missed cards keep the fight open and charge something every round.
      await dice(page, rounds % 2 ? 0.999 : 0.78, 0.999);
      await page.evaluate(() => [...document.querySelectorAll(".bp-card")].filter((e) => !e.disabled).pop()?.click());
      await page.evaluate(() => { Math.random = window.__roll; });
      await page.waitForTimeout(1500);
      if (await page.locator("[data-part1-encounter-settlement]").count()) { rounds += 1; break; }
      const before = await state(page);
      if (how === "reload") { await page.reload({ waitUntil: "domcontentloaded" }); await page.getByRole("button", { name: "작전 계속" }).click({ timeout: 45000 }); await page.waitForTimeout(1500); }
      else { const kept = await page.context().storageState(); const errors = page.errors; await page.context().close(); page = await open(kept); page.errors.push(...errors); }
      await closeBossCard(page);
      const after = await state(page);
      const equal = JSON.stringify(before) === JSON.stringify(after);
      if (equal) same += 1; else for (const key of Object.keys(before)) if (JSON.stringify(before[key]) !== JSON.stringify(after[key])) console.log(`   round ${rounds + 1} ${key}: ${JSON.stringify(before[key])} -> ${JSON.stringify(after[key])}`);
      if (!equal) bad += 1;
    }
    console.log(`${how} ${eventId}: rounds ${rounds}, same after reopening ${same}, errors ${page.errors.length}`);
    if (page.errors.length) { bad += 1; console.log(page.errors.join(" | ")); }
    await page.screenshot({ path: path.join(out, `reload_${how}_${eventId}.png`) });
    await page.context().close();
  }
}

if (opt.mode === "cross") {
  const names = {}; for (let n = 1; n <= 5; n += 1) { const chapter = JSON.parse(fs.readFileSync(`G:/Donggri_DevDrive/repos/DonggrolGameBook/private/content/data/chapters/ch0${n}.json`, "utf8")); names[`CH0${n}`] = chapter.nodes.map((node) => node.name); }
  for (const kind of ["injury", "infection"]) {
    const page = await open(null, (s) => { s.currentScreenId = "RESULT"; if (s.currentEventId && !s.completedEvents.includes(s.currentEventId)) s.completedEvents.push(s.currentEventId); s.stats = { ...s.stats, injury: kind === "injury" ? 85 : 20, infection: kind === "infection" ? 84 : 20, contamination: kind === "infection" ? 84 : 20 }; });
    await page.waitForTimeout(1800);
    const chapter = await page.evaluate(() => window.__part1Store.getState().currentChapterId);
    const text = await page.locator("[data-part1-crossing-warning]").innerText().catch(() => "");
    console.log(chapter, kind, text.replace(/\n+/g, " / "));
    check("warning shown", text.length > 0);
    const nextNames = names[`CH0${Number(chapter.slice(-1)) + 1}`] ?? [];
    check("no unseen place name", !nextNames.some((name) => text.includes(name)));
    await page.screenshot({ path: path.join(out, `cross_${chapter}_${kind}_${w}.png`), fullPage: true });
    const back = page.locator("[data-part1-crossing-back]");
    if (await back.count()) {
      await back.click(); await page.waitForTimeout(1500);
      await page.screenshot({ path: path.join(out, `cross_${chapter}_${kind}_map_${w}.png`) });
      const trail = [];
      for (let i = 0; i < 14; i += 1) {
        const s = await state(page); trail.push(`${s.screen}@${s.node}${s.screen === "CHAPTER_MAP" ? `「${(await page.locator("[data-map-do-next]").first().innerText().catch(() => "")).replace(/\s+/g, " ")}」` : ""}`);
        if (s.screen === "RESULT") break;
        if (s.screen === "SAFEHOUSE") { const card = page.locator(".choice-card.is-available:has([data-rest-effect])").last(); if (await card.count() && !trail.includes("rested")) { await card.click().catch(() => undefined); trail.push("rested"); } else await page.getByRole("button", { name: "지도로 나가기" }).click().catch(() => undefined); }
        else if (s.screen === "CHAPTER_MAP" && trail.includes("rested") && await page.getByTestId("return-to-chapter-result").count()) await page.getByTestId("return-to-chapter-result").click();
        else if (s.screen === "CHAPTER_MAP") await page.locator("[data-map-do-next]:visible, [data-map-open-current]:visible").first().click({ timeout: 2500 }).catch(() => undefined);
        else await page.evaluate(() => (document.querySelector(".choice-card:not([disabled])") ?? document.querySelector("button.primary-action:not([disabled])"))?.click());
        await page.waitForTimeout(1200);
      }
      check("back to the settlement again", trail[trail.length - 1].startsWith("RESULT"), trail.join(" > "));
    }
    check("console errors 0", page.errors.length === 0, page.errors.join(" | "));
    await page.context().close();
  }
}
void startBoss; void screenOf;
await browser.close();
console.log(bad ? `fight_probe_r285 ${opt.mode} FAIL ${bad}` : `fight_probe_r285 ${opt.mode} PASS`);
process.exit(bad ? 1 : 0);
