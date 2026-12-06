// r215 (gap #1, #2): (A) the ending screen's 「다른 선택으로 새 게임」 when the hand-over save fails (the write of donggrol:campaign-handoff:v1 throws): nothing may be erased, the player is told, and
// 「저장 없이 새 게임」 is the only way on without it; with the write working it hands over and starts. (B) a saved record whose copy of a core field is the wrong kind of value opens from the last good copy.
// Usage: node probe_save_safety_r215.mjs <url> <endingSave.json> <goodSave.json> <outDir> <tag> [w=375] [h=812]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";
const [url, endingSaveFile, goodSaveFile, outDir, tag, w = "375", h = "812"] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const KEY = "donggri-part1-survival-save-v1"; const HANDOFF = "donggrol:campaign-handoff:v1";
const endingSave = fs.readFileSync(endingSaveFile, "utf8"); const goodSave = fs.readFileSync(goodSaveFile, "utf8");
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const result = { tag, url, A: {}, B: {} };
const seed = ({ key, value, backup, failHandoff }) => {
  if (!sessionStorage.getItem("__seeded")) { sessionStorage.setItem("__seeded", "1"); localStorage.setItem(key, value); if (backup) localStorage.setItem(key + ":last-valid", backup); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); }
  if (failHandoff) { const orig = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (String(k).includes("campaign-handoff") && window.__failHandoff !== false) { const e = new Error("injected quota"); e.name = "QuotaExceededError"; throw e; } return orig.call(this, k, v); }; }
};
const peek = (page) => page.evaluate(([key, handoff]) => { const raw = localStorage.getItem(key); let st = null; try { st = JSON.parse(raw)?.state ?? null; } catch {} return { screen: document.querySelector(".part1-app")?.getAttribute("data-screen-id") ?? null, saveBytes: raw ? raw.length : 0, completed: st ? st.completedEvents?.length : null, chapter: st?.currentChapterId ?? null, handoff: localStorage.getItem(handoff) ? "present" : "absent", failedPanel: Boolean(document.querySelector("[data-part1-new-game-save-failed]")), failedText: (document.querySelector("[data-part1-new-game-save-failed]")?.innerText ?? "").replace(/\s+/g, " ").trim() }; }, [KEY, HANDOFF]);
async function openEnding(failHandoff) {
  const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
  await ctx.addInitScript(seed, { key: KEY, value: endingSave, backup: null, failHandoff });
  const page = await ctx.newPage(); const errors = []; page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 160)));
  await page.goto(url, { waitUntil: "networkidle" }); await sleep(1200);
  const cont = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await cont.count()) await cont.click().catch(() => {});
  for (let i = 0; i < 60; i += 1) { if (await page.locator('[data-testid="part1-new-game-from-ending"]').count()) break; const sk = page.getByRole("button", { name: /건너뛰기|후일담 전체 보기/ }).first(); if (await sk.count()) await sk.click().catch(() => {}); await sleep(700); }
  return { ctx, page, errors };
}
// ---- A1: the hand-over write fails
{
  const { ctx, page, errors } = await openEnding(true);
  result.A.before = await peek(page);
  await page.locator('[data-testid="part1-new-game-from-ending"]').first().scrollIntoViewIfNeeded().catch(() => {});
  await page.locator('[data-testid="part1-new-game-from-ending"]').first().click().catch(() => {}); await sleep(500);
  await page.locator('[data-testid="part1-new-game-confirm"]').first().click().catch(() => {}); await sleep(900);
  result.A.afterConfirm = await peek(page);
  await page.locator("[data-part1-new-game-save-failed]").first().scrollIntoViewIfNeeded().catch(() => {});
  await page.screenshot({ path: path.join(outDir, `saves_${tag}_A1_failed_panel.png`) });
  await page.locator('[data-testid="part1-new-game-retry"]').first().click().catch(() => {}); await sleep(900);
  result.A.afterRetryStillFailing = await peek(page);
  await page.locator('[data-testid="part1-new-game-without-handoff"]').first().click().catch(() => {}); await sleep(2500);
  result.A.afterWithoutHandoff = await peek(page);
  result.A.errors = errors; await ctx.close();
}
// ---- A2: the write works: it hands over, then starts
{
  const { ctx, page, errors } = await openEnding(false);
  await page.locator('[data-testid="part1-new-game-from-ending"]').first().click().catch(() => {}); await sleep(500);
  await page.locator('[data-testid="part1-new-game-confirm"]').first().click().catch(() => {}); await sleep(2500);
  result.A.control = await peek(page); result.A.controlErrors = errors; await ctx.close();
}
// ---- B: the active record has a wrong-kind core field; the last good copy is there / is not there
for (const [label, backup] of [["with_backup", goodSave], ["no_backup", null]]) {
  const broken = JSON.parse(goodSave); broken.state.completedEvents = "BROKEN";
  const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
  await ctx.addInitScript(seed, { key: KEY, value: JSON.stringify(broken), backup, failHandoff: false });
  const page = await ctx.newPage(); const errors = []; page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 160)));
  await page.goto(url, { waitUntil: "networkidle" }); await sleep(1800);
  const notice = await page.evaluate(() => [...document.querySelectorAll("[role=status],[role=alert],[data-part1-save-state],[data-part1-save-notice]")].map((e) => (e.innerText || "").replace(/\s+/g, " ").trim()).filter(Boolean).slice(0, 4));
  const st = await page.evaluate(() => { const s = window.__part1Store?.getState?.(); return s ? { completedKind: Array.isArray(s.completedEvents) ? "array:" + s.completedEvents.length : typeof s.completedEvents, chapter: s.currentChapterId, screen: s.currentScreenId } : null; });
  const keys = await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)), KEY);
  await page.screenshot({ path: path.join(outDir, `saves_${tag}_B_${label}.png`) });
  result.B[label] = { notice, store: st, keys, errors }; await ctx.close();
}
fs.writeFileSync(path.join(outDir, `saves_${tag}.json`), JSON.stringify(result, null, 1));
console.log(JSON.stringify(result).slice(0, 3000));
await browser.close();
