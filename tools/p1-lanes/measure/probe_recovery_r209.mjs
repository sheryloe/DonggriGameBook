// r209 items 2 and 3: the error screens after a failed save, and what the wipe button removes.
// Usage: node probe_recovery_r209.mjs <url> <part: quota|reset> <outDir>
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";
const [url, part, outDir] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SAVE = "donggri-part1-survival-save-v1";
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const ctx = await browser.newContext({ viewport: { width: 375, height: 812 } });
const page = await ctx.newPage();
const res = { part, url, steps: [] };
const log = (s) => res.steps.push({ ...s });
const screenOf = () => page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id") ?? null).catch(() => null);
const click = async (loc) => { try { await loc.click({ timeout: 2500 }); return true; } catch { return false; } };
const keys = () => page.evaluate(() => Object.keys(localStorage).sort());
const shot = (name) => page.screenshot({ path: path.join(outDir, `${part}_${name}.png`) }).catch(() => {});
let loads = 0; page.on("load", () => { loads++; });

if (part === "quota") {
  // Storage that refuses the save record once window.__failSave is set (what a full disk or a blocked-storage mode does).
  await page.addInitScript((save) => {
    window.__failSave = false;
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (window.__failSave && String(k).startsWith(save)) throw new DOMException("quota", "QuotaExceededError"); return set.call(this, k, v); };
  }, SAVE);
  // Stale event chunk: Pages answers the old name with index.html (200 text/html), so the notice asks for a reload.
  let stale = true;
  await page.route(/EventScreen[^/]*\.js/, (r) => stale ? r.fulfill({ status: 200, contentType: "text/html; charset=utf-8", body: "<!doctype html><html><body><div id=root></div></body></html>" }) : r.continue());
  await page.goto(url, { waitUntil: "load" }); await sleep(1500);
  for (let i = 0; i < 30; i++) {
    const s = await screenOf();
    if (s === "BRIEFING") break;
    if (s === "PROLOGUE") { for (const c of ["enter", "skip", "play"]) { const l = page.locator(`.prologue-sequence__${c}`); if (await l.count()) { await click(l); break; } } }
    else { const b = page.locator("button.primary-action:not([disabled])").first(); if (await b.count()) await click(b); }
    await sleep(600);
  }
  res.atBriefing = await screenOf();
  if (!process.env.NO_FAIL) await page.evaluate(() => { window.__failSave = true; });
  // enter the chapter: the store saves (and fails), then the stale event chunk raises the notice
  for (let i = 0; i < 30; i++) {
    if (await page.locator("[data-part1-screen-chunk-failure]").count()) break;
    if (await page.locator('[role="dialog"] button').count()) { const c = page.getByRole("button", { name: /작전 계속/ }).first(); if (await c.count()) await click(c); else await click(page.locator('[role="dialog"] button').first()); }
    else { const b = page.locator("button.primary-action:not([disabled])").first(); if (await b.count()) await click(b); }
    await sleep(700);
  }
  await sleep(500);
  res.screenAfterEnter = await screenOf();
  const notice = () => page.evaluate(() => { const n = document.querySelector("[data-part1-screen-chunk-failure]"); return n ? { kind: n.getAttribute("data-part1-screen-chunk-failure"), text: n.innerText.replace(/\s+/g, " ").trim() } : null; });
  res.notice = await notice();
  res.saveStored = await page.evaluate((k) => { const s = localStorage.getItem(k); try { const o = JSON.parse(s); return { screen: (o.state ?? o).currentScreenId, node: (o.state ?? o).currentNodeId }; } catch { return s === null ? null : "ERR"; } }, SAVE);
  await shot("1_notice");
  const btn = page.locator("[data-part1-screen-chunk-retry]");
  if (await btn.count()) {
    const before = loads;
    res.firstPress = { label: (await btn.innerText()).trim() };
    await click(btn); await sleep(1200);
    res.firstPress.loadsAfter = loads - before; res.firstPress.afterNotice = await notice();
    await shot("2_after_first_press");
    if (res.firstPress.afterNotice) { const b2 = page.locator("[data-part1-screen-chunk-retry]"); const b2l = (await b2.innerText()).trim(); res.secondPress = { label: b2l }; const b = loads; await click(b2); await sleep(2500); res.secondPress.loadsAfter = loads - b; }
  }
}

if (part === "reset") {
  // keys of other parts and the campaign hand-off record must survive; every key this game writes must go
  await page.addInitScript(() => { if (!sessionStorage.getItem("__seeded")) { sessionStorage.setItem("__seeded", "1"); const seed = { "donggrol:campaign-handoff:v1": '{"seed":true}', "donggri-part2-survival-save-v1": '{"p2":true}', "part2-audio-mix-v1": "x", "donggrol:p2:runtime-audio-v1": "x", "unrelated-key": "keep", "donggri-part1-endings-seen-v1": '["P1_END_SIGNAL_KEEPERS"]', "part1-audio-mix-v1": "{}" }; for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, v); } });
  await page.route(/(BriefingScreen|ChapterMapScreen)[^/]*\.js(\?|$)/, (r) => r.fulfill({ status: 200, contentType: "application/javascript", body: "export const BriefingScreen = () => { throw new Error('probe'); }; export const ChapterMapScreen = BriefingScreen;" }));
  await page.goto(url, { waitUntil: "load" }); await sleep(1500);
  for (let i = 0; i < 30; i++) {
    if (await page.evaluate(() => /작전 오류/.test(document.body.innerText))) break;
    const s = await screenOf();
    if (s === "PROLOGUE") { for (const c of ["enter", "skip", "play"]) { const l = page.locator(`.prologue-sequence__${c}`); if (await l.count()) { await click(l); break; } } }
    else { const b = page.locator("button.primary-action:not([disabled])").first(); if (await b.count()) await click(b); }
    await sleep(600);
  }
  res.crash = await page.evaluate(() => /작전 오류/.test(document.body.innerText));
  const gotIt = page.getByRole("button", { name: /알겠습니다/ }).first(); if (await gotIt.count()) { await click(gotIt); await sleep(500); }
  res.keysBefore = await keys();
  await shot("1_crash");
  res.firstClick = await page.getByRole("button", { name: "기록 초기화 후 재시작" }).click({ timeout: 4000, force: true }).then(() => true, (e) => String(e.message).slice(0, 200)); await sleep(500);
  res.confirmText = await page.evaluate(() => document.querySelector("[data-part1-error-reset-confirm]")?.innerText.replace(/\s+/g, " ").trim() ?? null);
  res.confirmButton = await page.evaluate(() => document.querySelector("[data-part1-error-reset-confirm-button]")?.innerText.trim() ?? null);
  await shot("2_confirm");
  const second = page.locator("[data-part1-error-reset-confirm-button]");
  if (await second.count()) { await Promise.all([page.waitForLoadState("load").catch(() => {}), second.click()]); await sleep(2500); }
  res.keysAfter = await keys();
}

fs.writeFileSync(path.join(outDir, `recovery_${part}.json`), JSON.stringify(res, null, 1));
await browser.close();
console.log(JSON.stringify(res, null, 1).slice(0, 3000));
