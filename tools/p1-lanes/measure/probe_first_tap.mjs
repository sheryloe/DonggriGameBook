// r165 check: a first tap on a choice card DURING the text reveal finishes the text without choosing; the second tap chooses.
// Usage: node probe_first_tap.mjs <url> <w> <h> <out.json>   (works on a deployed build; no DEV hooks)
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";

const [url, w = "375", h = "812", outFile = "first_tap.json"] = process.argv.slice(2);
const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) }, hasTouch: Number(w) < 700, isMobile: Number(w) < 700 });
const page = await ctx.newPage();
const res = { url, w, h, samples: [], errors: [] };
page.on("pageerror", (e) => res.errors.push(String(e.message).slice(0, 200)));
const tap = async (loc) => { try { await (Number(w) < 700 ? loc.tap({ timeout: 4000, force: true }) : loc.click({ timeout: 4000 })); return true; } catch { res.errors.push("tap-timeout"); return false; } };
const snap = () => page.evaluate(() => {
  const cards = [...document.querySelectorAll(".choice-card")];
  return {
    title: (document.querySelector("h1,h2")?.textContent ?? "").trim().slice(0, 50),
    n: cards.length,
    locked: cards.filter((c) => c.classList.contains("is-locked")).length,
    kinds: cards.map((c) => c.getAttribute("data-choice-kind")),
    ids: cards.map((c) => c.getAttribute("data-choice-id")),
    domDisabled: cards.filter((c) => c.disabled).length,
    ariaDisabled: cards.filter((c) => c.getAttribute("aria-disabled") === "true").length,
    textLen: (document.querySelector("main")?.innerText ?? document.body.innerText).length,
    cont: !!document.querySelector("[data-part1-outcome-progression],.outcome-progression"),
  };
});
await page.goto(url, { waitUntil: "domcontentloaded" });
await page.getByRole("button", { name: "기록 재생", exact: true }).click();
await page.getByRole("button", { name: "건너뛰기", exact: true }).click({ timeout: 15000 });
await page.getByRole("button", { name: "여의도 기록선에 진입", exact: true }).click({ timeout: 30000 });
await page.waitForTimeout(1500);
for (let k = 0; k < 4; k += 1) { const d = page.locator('[role="dialog"] button').first(); if (await d.count()) { await d.click().catch(() => {}); await page.waitForTimeout(500); } }
await page.getByRole("button", { name: /작전 지역 진입/ }).click({ timeout: 30000 });
let done = 0;
for (let i = 0; i < 500 && done < 2; i += 1) {
  await page.waitForTimeout(250);
  const s = await snap();
  if (s.n === 0 || s.locked === 0) { // nothing to test yet: advance a locked-free single card if present
    if (s.n > 0 && s.locked === 0) {
      const t0 = await snap();
      await tap(page.locator(".choice-card:not([disabled])").first());
      await page.waitForTimeout(500);
      res.samples.push({ kind: "unlocked-tap", before: t0, after: await snap() });
    }
    continue;
  }
  const before = s;
  const isBranch = s.kinds.includes("branch");
  const card = page.locator(isBranch ? '.choice-card[data-choice-kind="branch"]' : ".choice-card").first();
  if (!isBranch) { const t1 = await tap(card); await page.waitForTimeout(150); const a150 = await snap(); await page.waitForTimeout(700); const a850 = await snap(); const same = a850.title === before.title && JSON.stringify(a850.ids) === JSON.stringify(before.ids); const t2 = same ? await tap(page.locator(".choice-card:not([disabled])").first()) : false; await page.waitForTimeout(900); const a2 = await snap(); res.samples.push({ kind: "single-path", before, firstTapOk: t1, after150: a150, after850: a850, firstTapDidNotAdvance: same, unlockedAfterFirstTap: a150.locked === 0, secondTapOk: t2, afterSecond: a2, advancedAfterSecond: a2.title !== before.title || JSON.stringify(a2.ids) !== JSON.stringify(before.ids) }); done += 1; if (res.samples.length >= 1 && done >= 1) break; continue; }
  await tap(card);
  await page.waitForTimeout(120);
  const afterFirst = await snap();
  await page.waitForTimeout(400);
  const afterFirstSettled = await snap();
  const firstChose = afterFirstSettled.title !== before.title || JSON.stringify(afterFirstSettled.ids) !== JSON.stringify(before.ids);
  await tap(page.locator('.choice-card[data-choice-kind="branch"]:not([disabled])').first());
  await page.waitForTimeout(900);
  const afterSecond = await snap();
  res.samples.push({ kind: before.kinds[0] ?? "?", before, afterFirst, afterFirstSettled, firstTapChose: firstChose, textFinishedAfterFirst: afterFirst.locked === 0, secondTapAdvanced: afterSecond.title !== before.title || JSON.stringify(afterSecond.ids) !== JSON.stringify(before.ids), afterSecond });
  done += 1;
}
fs.writeFileSync(outFile, JSON.stringify(res, null, 1));
console.log(JSON.stringify(res.samples.map((s) => ({ kind: s.kind, firstTapChose: s.firstTapChose, textFinishedAfterFirst: s.textFinishedAfterFirst, secondTapAdvanced: s.secondTapAdvanced, lockedBefore: s.before?.locked })), null, 0));
await browser.close();
