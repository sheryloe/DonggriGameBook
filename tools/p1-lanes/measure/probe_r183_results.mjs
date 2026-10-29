// r183 (plan step 3): result and ending screens. For each width, loads the chapter-entry saves (DEV hook setScreen("RESULT")) and reports
//  - chapter results: document height, every stat tile's height (stats injected so the delta and peak lines show), buttons that move to the next zone (advance) above and below
//  - ending (CH05): visible buttons in #part1-main after 「최종 기록 보기」, and for each button whether a click changes the screen (same signature as driver_scan's cta.json), document height
// Usage: node probe_r183_results.mjs <url> <saveDir with save_CH01..05.json> <out.json> <w1,w2,...>
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";

const [url = "http://localhost:5173/", saveDir = "F:/temp/rescore-r181/runs/scan375", outFile = "F:/temp/r183-runs/results.json", widthsArg = "375,360,1280"] = process.argv.slice(2);
const widths = widthsArg.split(",").map(Number);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const KEY = "donggri-part1-survival-save-v1";
const out = { chapters: [], ending: [] };
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });

async function openResult(w, chapter) {
  const save = fs.readFileSync(`${saveDir}/save_${chapter}.json`, "utf8");
  const ctx = await browser.newContext({ viewport: { width: w, height: w < 500 ? 812 : 900 } });
  await ctx.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__seeded")) { localStorage.setItem(k, v); sessionStorage.setItem("__seeded", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, { k: KEY, v: save });
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: "networkidle" });
  const resume = page.getByRole("button", { name: /작전 계속/ }).first();
  if (await resume.count()) { await resume.click(); await sleep(2500); }
  await page.evaluate(() => {
    const st = window.__part1Store;
    const s = st.getState();
    st.setState({ stats: { ...s.stats, injury: 37, infection: 12, mental: 60, stamina: 55 }, chapterPeakStats: { injury: 52, infection: 20 }, failedQuestIds: ["q_probe_fake"] });
    s.setScreen("RESULT");
  });
  await sleep(7000);
  return { ctx, page };
}

const sigOf = (page) => page.evaluate(() => JSON.stringify([document.querySelector(".part1-app")?.getAttribute("data-screen-id"), (document.querySelector("#part1-main")?.innerText ?? "").length, (document.querySelector("#part1-main")?.innerText ?? "").slice(0, 120), document.querySelectorAll("[role=dialog]").length, location.href, document.querySelectorAll("details[open]").length, document.documentElement.scrollHeight]));

for (const w of widths) {
  for (const chapter of ["CH01", "CH02", "CH03", "CH04"]) {
    const { ctx, page } = await openResult(w, chapter);
    const m = await page.evaluate(() => {
      const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
      const tiles = [...document.querySelectorAll(".result-stats > div")].filter(vis).map((t) => Math.round(t.getBoundingClientRect().height));
      const advance = [...document.querySelectorAll("#part1-main button.primary-action")].filter(vis).map((b) => ({ t: (b.innerText ?? "").trim(), y: Math.round(b.getBoundingClientRect().top + scrollY) }));
      const rows = [...document.querySelectorAll("#part1-main .result-cta-row")].filter(vis).map((r) => ({ y: Math.round(r.getBoundingClientRect().top + scrollY), btns: [...r.querySelectorAll("button")].map((b) => (b.innerText ?? "").trim()) }));
      return { screen: document.querySelector(".part1-app")?.getAttribute("data-screen-id"), docH: document.documentElement.scrollHeight, tiles, tileMax: Math.max(0, ...tiles), advance, rows };
    });
    out.chapters.push({ w, chapter, ...m });
    await ctx.close();
  }
  // ending
  {
    const { ctx, page } = await openResult(w, "CH05");
    const rec = { w, screen: await page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id")) };
    const list = () => page.evaluate(() => {
      const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
      return [...document.querySelectorAll("#part1-main button, #part1-main a[href]")].filter(vis).map((b) => ({ t: (b.innerText ?? b.getAttribute("aria-label") ?? "").replace(/\s+/g, " ").trim().slice(0, 40), d: b.disabled || b.getAttribute("aria-disabled") === "true", cls: (b.className?.toString() ?? "").split(" ").slice(0, 2).join("."), h: Math.round(b.getBoundingClientRect().height) }));
    });
    rec.docH0 = await page.evaluate(() => document.documentElement.scrollHeight);
    rec.buttonsBeforeSave = (await list()).filter((b) => b.t && !/설정|오디오|본문으로/.test(b.t));
    const adv = page.locator("#part1-main button.primary-action").first();
    if (await adv.count()) { await adv.scrollIntoViewIfNeeded().catch(() => {}); await adv.click().catch(() => {}); await sleep(900); }
    rec.docHSaved = await page.evaluate(() => document.documentElement.scrollHeight);
    const buttons = (await list()).filter((b) => b.t && !b.d && !/설정|오디오|본문으로/.test(b.t));
    rec.buttons = buttons;
    rec.clicks = [];
    for (const b of buttons.slice(0, 8)) {
      const before = await sigOf(page);
      const loc = page.locator("#part1-main button, #part1-main a[href]").filter({ hasText: b.t.slice(0, 20) }).first();
      let ok = false; try { await loc.scrollIntoViewIfNeeded({ timeout: 1500 }); await loc.click({ timeout: 2500 }); ok = true; } catch { /* ignore */ }
      await sleep(1400);
      const after = await sigOf(page);
      rec.clicks.push({ t: b.t, clicked: ok, changed: before !== after, screenAfter: JSON.parse(after)[0] });
      const dlg = page.locator('[role="dialog"] button').first();
      if (await dlg.count()) { await dlg.click({ timeout: 1500 }).catch(() => {}); await sleep(400); }
      if (JSON.parse(after)[0] !== "RESULT") break;
    }
    rec.docHFinal = await page.evaluate(() => document.documentElement.scrollHeight);
    out.ending.push(rec);
    await ctx.close();
  }
}
await browser.close();
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
for (const c of out.chapters) console.log(`${c.w} ${c.chapter} ${c.screen} docH=${c.docH} tiles=${c.tiles.join("/")} advance=${c.advance.map((a) => a.t + "@" + a.y).join(" | ")} rows=${c.rows.length}`);
for (const e of out.ending) console.log(`${e.w} ending docH0=${e.docH0} saved=${e.docHSaved} final=${e.docHFinal} before=[${e.buttonsBeforeSave.map((b) => b.t).join(" | ")}] after=[${e.buttons.map((b) => b.t).join(" | ")}] clicks=${e.clicks.map((c) => c.t + ":" + (c.changed ? "Y" : "N")).join(", ")}`);
