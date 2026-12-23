// r214 (decision 3-2): chapter 5 choice cards. Loads a CH05 chapter-start save, plays with real clicks (first available card / travel target) and, on every EVENT with 2+ choice cards,
// records each card's 「이 선택은 … · 지금 가장 가까운 결말(…)」 line, its height, the event page height and the verdict; screenshots the first card list with a "farther" or "closer" line.
// Usage: node probe_ch5_cards_r214.mjs <url> <saveFile> <outDir> <tag> [w=375] [h=812] [maxSteps=160] [pick=first|last]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";
const [url, saveFile, outDir, tag, w = "375", h = "812", maxSteps = "160", pick = "first"] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const raw = JSON.parse(fs.readFileSync(saveFile, "utf8"));
const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
await ctx.addInitScript((v) => { if (!sessionStorage.getItem("s")) { localStorage.setItem("donggri-part1-survival-save-v1", v); sessionStorage.setItem("s", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, JSON.stringify(raw));
const page = await ctx.newPage();
const errors = []; page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 160)));
await page.goto(url, { waitUntil: "networkidle" }); await sleep(1200);
const d = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await d.count()) await d.click().catch(() => {});
await sleep(600);
const events = []; const seen = new Set(); let shot = 0;
for (let i = 0; i < Number(maxSteps); i += 1) {
  const s = await page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id")); if (process.env.DBG) console.log(i, s);
  if (s === "RESULT" || s === "FAILURE") break;
  if (s === "EVENT") {
    await sleep(500);
    const info = await page.evaluate(() => {
      const cards = [...document.querySelectorAll(".choice-card")].map((c) => { const b = c.getBoundingClientRect(); const sh = c.querySelector("[data-choice-ending-shift]"); return { id: c.getAttribute("data-choice-id"), label: c.querySelector("strong")?.innerText ?? "", enabled: !c.disabled && c.classList.contains("is-available"), h: Math.round(b.height), w: Math.round(b.width), shift: sh ? sh.innerText.replace(/\s+/g, " ") : null, verdict: sh?.getAttribute("data-choice-ending-shift") ?? null, shiftH: sh ? Math.round(sh.getBoundingClientRect().height) : 0, shiftFs: sh ? getComputedStyle(sh).fontSize : null, overflowX: c.scrollWidth - c.clientWidth }; });
      return { title: document.querySelector(".event-screen h1, .event-screen h2")?.innerText ?? "", docH: document.documentElement.scrollHeight, overflowX: document.documentElement.scrollWidth - innerWidth, cards };
    });
    const key = info.cards.map((c) => c.id).join("|");
    if (info.cards.length > 1 && !seen.has(key)) { seen.add(key); events.push(info); if (info.cards.some((c) => c.verdict === "farther" || c.verdict === "closer") && shot < 3) { shot += 1; await page.screenshot({ path: path.join(outDir, `cards_${tag}_${w}_${shot}.png`), fullPage: true }); } }
    const enabled = page.locator(".choice-card:not([disabled]):not(.is-unavailable)");
    const n = await enabled.count();
    if (n) { const c = pick === "last" ? enabled.nth(n - 1) : enabled.first(); await c.click().catch(() => {}); await sleep(250); await c.click().catch(() => {}); }
    else { const o = page.locator('[data-testid="outcome-progression-control"]:not([disabled])').first(); if (await o.count()) await o.click().catch(() => {}); else { const sk = page.locator(".event-reveal-skip").first(); if (await sk.count()) await sk.click().catch(() => {}); } }
    await sleep(500); continue;
  }
  if (s === "BATTLE") { const c = page.locator(".bp-card:not([disabled])").first(); if (await c.count()) await c.click().catch(() => {}); else { const rc = page.locator(".bp-recovery-card:not([disabled])").first(); if (await rc.count()) await rc.click().catch(() => {}); } await sleep(450); continue; }
  const dlg = page.locator('[role="dialog"] button').first(); if (await dlg.count()) { await dlg.click().catch(() => {}); await sleep(300); continue; }
  if (s === "CHAPTER_MAP") { await sleep(400); const cur = page.locator('button[data-map-open-current="true"].primary-action:not([disabled])').first(); if (await cur.count()) { await cur.click().catch(() => {}); await sleep(700); continue; } const nodes = await page.evaluate(() => [...document.querySelectorAll("button[data-map-node-id]")].map((b, i) => ({ i, d: b.disabled, cur: b.classList.contains("current"), vis: b.classList.contains("visited"), reach: b.classList.contains("reachable"), tgt: b.getAttribute("data-travel-target") === "true", t: (b.innerText || "").replace(/\s+/g, " ").slice(0, 80) }))); const opt = nodes.filter((n) => !n.d && n.reach); const pk = opt.find((n) => n.tgt) ?? opt.find((n) => !n.cur && !n.vis && !/남은 일 없음/.test(n.t)) ?? opt.find((n) => !n.cur) ?? opt[0]; if (pk) await page.locator("button[data-map-node-id]").nth(pk.i).click().catch(() => {}); await sleep(800); continue; }
  if (s === "SAFEHOUSE") { await page.getByRole("button", { name: "지도로 나가기", exact: true }).click().catch(() => {}); await sleep(600); continue; }
  const b = page.locator("button.primary-action:not([disabled])").first(); if (await b.count()) await b.click().catch(() => {}); await sleep(600);
}
fs.writeFileSync(path.join(outDir, `cards_${tag}_${w}.json`), JSON.stringify({ errors, events }, null, 1));
const all = events.flatMap((e) => e.cards.map((c) => ({ ...c, ev: e.title, docH: e.docH })));
console.log(tag, w, "events", events.length, "cards", all.length, "withShift", all.filter((c) => c.shift).length, "farther", all.filter((c) => c.verdict === "farther").length, "closer", all.filter((c) => c.verdict === "closer").length, "same", all.filter((c) => c.verdict === "same").length, "maxCardH", Math.max(...all.map((c) => c.h)), "maxDocH", Math.max(...events.map((e) => e.docH)), "overflow", Math.max(...events.map((e) => e.overflowX)), "errors", errors.length);
await browser.close();
