// r280: the first hand of the first fight, drawn several times: how many cards stand in the first window with name and chance whole, and do the weak point and the next move stay on screen?
// Usage: node tools/p1-lanes/measure/first_hand_r280.mjs <url> [tries=10] [w=320] [h=640] [font=large] [shot=<file>]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, ...rest] = process.argv.slice(2);
const opt = Object.fromEntries(rest.map((entry) => entry.split("=")));
const w = Number(opt.w ?? 320), h = Number(opt.h ?? 640), font = opt.font ?? "large";
const TRAIL = "F:/temp/p1-r275/impl/run_last390/trail";
const files = fs.readdirSync(TRAIL).filter((name) => name.endsWith(".save.json"));
const raw = fs.readFileSync(`${TRAIL}/${files.find((name) => Number(name.slice(0, 4)) === 10)}`, "utf8");
const browser = await chromium.launch({ headless: true });
const seen = [];
for (let index = 0; index < Number(opt.tries ?? 10); index += 1) {
  const page = await (await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: "reduce" })).newPage();
  await page.addInitScript(({ raw, font }) => {
    localStorage.setItem("donggri-part1-survival-save-v1", raw); localStorage.setItem("donggri-part1-run-started-v1", "1790000000000");
    localStorage.setItem("part1-audio-mix-v1", JSON.stringify({ bgm: 0, sfx: 0, voice: 0 }));
    localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "instant", fontScale: font, browserTts: false, screenShake: true, highContrast: false, autoAdvance: false, narrationVoice: false }));
  }, { raw, font });
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "작전 계속" }).click({ timeout: 45000 });
  await page.waitForTimeout(1200);
  for (let i = 0; i < 12; i += 1) { const skip = page.locator(".event-reveal-skip").first(); if (!(await skip.count()) || !(await skip.isVisible().catch(() => false))) break; await skip.click({ timeout: 2000 }).catch(() => undefined); await page.waitForTimeout(300); }
  await page.waitForTimeout(600);
  await page.evaluate(() => { const list = [...document.querySelectorAll(".choice-card")].filter((e) => !e.disabled && !e.classList.contains("is-unavailable")); (list.find((e) => e.dataset.resolutionMode !== "bypass") ?? list[0])?.click(); });
  await page.waitForSelector(".bp-card", { timeout: 15000 });
  await page.waitForTimeout(1800);
  const row = await page.evaluate(() => {
    const inside = (el) => { const r = el?.getBoundingClientRect(); return Boolean(r && r.height > 0 && r.top >= 0 && r.bottom <= innerHeight + 0.5); };
    const cards = [...document.querySelectorAll(".bp-card")];
    return { whole: cards.filter((card) => inside(card.querySelector(".bp-card-name")) && inside(card.querySelector(".bp-chance"))).length, third: Math.round(cards[2]?.querySelector(".bp-chance")?.getBoundingClientRect().bottom ?? 0), weak: inside(document.querySelector(".encounter-kind-rule")), move: inside(document.querySelector("[data-part1-threat-move-line]")), overflow: document.scrollingElement.scrollWidth - innerWidth,
      clash: cards.filter((card) => { const tag = card.querySelector(".bp-card-move")?.getBoundingClientRect(); if (!tag) return false; const range = document.createRange(); return [...card.querySelectorAll(".bp-card-name, .bp-line > *")].some((el) => { range.selectNodeContents(el); return [...range.getClientRects()].some((r) => r.left < tag.right - 1 && r.right > tag.left + 1 && r.top < tag.bottom - 2 && r.bottom > tag.top + 2); }); }).length };
  });
  seen.push(row);
  if (opt.shot && index === 0) await page.screenshot({ path: opt.shot });
  await page.context().close();
}
const count = (n) => seen.filter((row) => row.whole >= n).length;
console.log(`${w}x${h} ${font}: hands ${seen.length} | 3 cards whole ${count(3)} | 2 cards whole ${count(2)} | third chance bottom ${seen.map((row) => row.third).join(",")} | weak point ${seen.filter((row) => row.weak).length} | next move ${seen.filter((row) => row.move).length} | tag over text ${seen.reduce((sum, row) => sum + row.clash, 0)} | overflow ${Math.max(...seen.map((row) => row.overflow))}`);
await browser.close();
