// r234 (rubric 42): older saves through the real app (DEV build: window.__part1Store). Fixed files: fixtures_r234/*.json (gen_save_fixtures_r234.py).
// Per fixture: seed the save before the app loads, open at 375x812, press 「작전 계속」 if it asks, record where it lands (screen, chapter, completed events, stats equal to the file, items held), whether the stored record is version 8 afterwards,
// then PLAY ON: press the first reachable place on the map (or the first choice of an open event) and reload, and check the played-on state came back. Errors: pageerror + console errors.
// Two-tab cases (v5 and v7 files): two pages of one browser context share the record; both load the old save, page A plays on, page B (a stale tab) must stop writing and must not put its old state back;
// then an old build's write (a version-7 record written from outside while a tab is open) is read by a reload.
// Usage: node probe_save_migration_r234.mjs <url> <fixturesDir> <outJson>
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";
const [url, dir, outFile] = process.argv.slice(2);
const KEY = "donggri-part1-survival-save-v1";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true });
const SETTINGS = JSON.stringify({ textSpeed: "normal", fontScale: "normal", browserTts: false, screenShake: true, highContrast: false, autoAdvance: true, narrationVoice: false });
const seedScript = ({ key, raw, settings }) => {
  if (!localStorage.getItem("__seeded_r234")) {
    localStorage.setItem("__seeded_r234", "1");
    if (raw !== null) localStorage.setItem(key, raw);
    localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); localStorage.setItem("donggri-part1-battle-note-v1", "1");
    localStorage.setItem("donggri-part1-player-settings-v1", settings);
  }
};
const snap = (page) => page.evaluate((key) => {
  const s = window.__part1Store?.getState?.();
  let stored = null; try { const j = JSON.parse(localStorage.getItem(key) || "null"); stored = j ? { version: j.version, chapter: j.state?.currentChapterId, node: j.state?.currentNodeId, event: j.state?.currentEventId, screen: j.state?.currentScreenId, completed: j.state?.completedEvents?.length, pendingTravel: j.state?.pendingTravel ?? null, hasRevision: typeof j.state?.contentRevision === "string" } : null; } catch (e) { stored = { error: String(e) }; }
  return { screen: s?.currentScreenId, chapter: s?.currentChapterId, node: s?.currentNodeId, event: s?.currentEventId, completed: s?.completedEvents?.length, stats: s ? { injury: s.stats.injury, infection: s.stats.infection, contamination: s.stats.contamination, noise: s.stats.noise, stamina: s.stats.stamina } : null, items: s?.inventory?.length, prologueSeen: s?.prologueSeen, pendingTravel: s?.pendingTravel ?? null, stored, body: document.body.innerText.slice(0, 160).replace(/\s+/g, " ") };
}, KEY);
const cont = async (page) => { const c = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await c.count()) { await c.click().catch(() => {}); await sleep(900); return true; } return false; };
const playOn = async (page) => {
  // first reachable place that is not where we stand; else the first choice of an open event
  const moved = await page.evaluate(() => {
    const target = document.querySelector(".map-node.reachable:not(.current):not([disabled])");
    if (!target) return null; target.click(); return target.getAttribute("data-map-node-id");
  });
  await sleep(1800);
  if (!moved) {
    const choice = page.locator("[data-part1-choice], .choice-card, button.event-choice").first();
    if (await choice.count()) { await choice.click({ timeout: 2000 }).catch(() => {}); await sleep(1200); }
  }
  return moved;
};
const results = [];
const files = fs.readdirSync(dir).filter((n) => n.endsWith(".json")).sort();
for (const name of files) {
  const raw = fs.readFileSync(path.join(dir, name), "utf8");
  const env = JSON.parse(raw);
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 } });
  await ctx.addInitScript(seedScript, { key: KEY, raw, settings: SETTINGS });
  const page = await ctx.newPage();
  const errs = []; page.on("pageerror", (e) => errs.push("pageerror " + String(e.message).slice(0, 140))); page.on("console", (m) => { if (m.type() === "error") errs.push("console " + m.text().slice(0, 140)); });
  const row = { fixture: name, fileVersion: env.version ?? null, fileChapter: env.state.currentChapterId, fileCompleted: env.state.completedEvents.length, fileItems: env.state.inventory.length, fileStats: { injury: env.state.stats.injury, infection: env.state.stats.infection, contamination: env.state.stats.contamination } };
  await page.goto(url, { waitUntil: "load", timeout: 45000 }); await sleep(3500);
  row.continued = await cont(page); await sleep(600);
  row.afterLoad = await snap(page);
  row.sameCompleted = row.afterLoad.completed === row.fileCompleted;
  row.sameItems = row.afterLoad.items === row.fileItems;
  row.sameStats = row.afterLoad.stats && row.afterLoad.stats.injury === row.fileStats.injury && row.afterLoad.stats.infection === row.fileStats.infection;
  row.moved = await playOn(page);
  row.afterMove = await snap(page);
  await page.reload({ waitUntil: "load" }); await sleep(3500); row.continued2 = await cont(page);
  row.afterReload = await snap(page);
  row.errors = errs;
  results.push(row);
  console.log(JSON.stringify({ fixture: name, v: row.fileVersion, landed: row.afterLoad.screen, chapter: row.afterLoad.chapter, completed: `${row.afterLoad.completed}/${row.fileCompleted}`, items: `${row.afterLoad.items}/${row.fileItems}`, sameStats: row.sameStats, storedVersion: row.afterLoad.stored?.version, moved: row.moved, afterMove: row.afterMove.screen, afterReload: row.afterReload.screen, reloadSameNode: row.afterReload.node === row.afterMove.node, errors: errs.length }));
  await ctx.close();
}
// two tabs on one old record
const twoTab = [];
for (const name of ["save_v5.json", "save_v7.json", "save_v2.json"]) {
  const raw = fs.readFileSync(path.join(dir, name), "utf8");
  const v7raw = fs.readFileSync(path.join(dir, "save_v7.json"), "utf8");
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 } });
  await ctx.addInitScript(seedScript, { key: KEY, raw, settings: SETTINGS });
  const A = await ctx.newPage(), B = await ctx.newPage();
  const errs = []; for (const p of [A, B]) { p.on("pageerror", (e) => errs.push("pageerror " + String(e.message).slice(0, 140))); }
  await Promise.all([A.goto(url, { waitUntil: "load", timeout: 45000 }), B.goto(url, { waitUntil: "load", timeout: 45000 })]); await sleep(4000);
  await cont(A); await cont(B); await sleep(500);
  const row = { fixture: name, a0: await snap(A), b0: await snap(B) };
  row.movedA = await playOn(A); await sleep(800);
  row.a1 = await snap(A);
  const storedAfterA = row.a1.stored;
  row.bNotice = await B.evaluate(() => document.body.innerText.includes("다른 창에서"));
  row.movedB = await playOn(B); await sleep(800);
  const storedAfterB = (await snap(B)).stored;
  row.storedAfterAeqAfterB = JSON.stringify(storedAfterA) === JSON.stringify(storedAfterB);
  row.storedAfterA = storedAfterA; row.storedAfterB = storedAfterB;
  await B.reload({ waitUntil: "load" }); await sleep(3500); await cont(B);
  row.b2 = await snap(B);
  row.bReloadMatchesA = row.b2.node === row.a1.node && row.b2.completed === row.a1.completed;
  // an old build's write: a version-7 record lands in the shared record while page A is open (the storage event reaches B); a reload reads it
  await A.evaluate(({ key, text }) => localStorage.setItem(key, text), { key: KEY, text: v7raw });
  await sleep(500);
  await A.reload({ waitUntil: "load" }); await sleep(3500); await cont(A);
  row.afterOldWrite = await snap(A);
  row.errors = errs;
  twoTab.push(row);
  console.log(JSON.stringify({ twoTab: name, a0: row.a0.screen, b0: row.b0.screen, movedA: row.movedA, bNotice: row.bNotice, movedB: row.movedB, bStoppedWriting: row.storedAfterAeqAfterB, bReloadMatchesA: row.bReloadMatchesA, afterOldWrite: `${row.afterOldWrite.screen}/${row.afterOldWrite.completed}/v${row.afterOldWrite.stored?.version}`, errors: errs.length }));
  await ctx.close();
}
fs.writeFileSync(outFile, JSON.stringify({ results, twoTab }, null, 1));
await browser.close();
