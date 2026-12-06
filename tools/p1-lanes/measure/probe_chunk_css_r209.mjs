// r209 item 4: a screen chunk's .js and .css fail together (CSS held in flight, then aborted; JS aborted for the first N requests).
// Usage: node probe_chunk_css_r209.mjs <url> <outDir> [chunkRegexSource=EventScreen] ; env JS_BLOCKS=2 CSS_HOLD_MS=60000 CSS_MODE=hold|abort|none JS_MODE=count|none
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";
const [url, outDir, chunk = "EventScreen"] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const JS_BLOCKS = Number(process.env.JS_BLOCKS ?? 2);
const CSS_HOLD_MS = Number(process.env.CSS_HOLD_MS ?? 60000);
const CSS_MODE = process.env.CSS_MODE ?? "hold";
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const ctx = await browser.newContext({ viewport: { width: 375, height: 812 } });
const page = await ctx.newPage();
const res = { url, chunk, JS_BLOCKS, CSS_HOLD_MS, CSS_MODE, events: [] };
const t0 = Date.now(); const ev = (e) => res.events.push({ t: Date.now() - t0, ...e });
let jsSeen = 0; let cssSeen = 0; let release = false;
await page.route((u) => new RegExp(chunk + "[^/]*\.js").test(u.toString()), (r) => { jsSeen++; ev({ js: jsSeen, url: r.request().url().split("/").pop() }); if (process.env.JS_UNTIL_RELEASE ? !release : jsSeen <= JS_BLOCKS) return r.abort(); return r.continue(); });
await page.route((u) => new RegExp(chunk + "[^/]*\.css").test(u.toString()), async (r) => {
  cssSeen++; ev({ css: cssSeen, mode: CSS_MODE });
  if (CSS_MODE === "none" || release) return r.continue();
  if (CSS_MODE === "abort") return r.abort();
  const until = Date.now() + CSS_HOLD_MS; while (Date.now() < until && !(release && !process.env.ABORT_AFTER_HOLD)) await sleep(200);
  return (release && !process.env.ABORT_AFTER_HOLD) ? r.continue() : r.abort();
});
await page.addInitScript(() => { window.__timers = []; const st = window.setTimeout; window.setTimeout = function (fn, d, ...a) { if (d === 12000) window.__timers.push({ at: Math.round(performance.now()), d }); return st.call(this, fn, d, ...a); }; window.__linkEv = []; for (const t of ["load", "error"]) document.addEventListener(t, (e) => { if (e.target instanceof HTMLLinkElement) window.__linkEv.push({ t: Math.round(performance.now()), type: t, rel: e.target.rel, href: (e.target.getAttribute("href") ?? "").split("/").pop() }); }, true); });
page.on("console", (m) => { if (m.text().startsWith("DBG")) ev({ dbg: m.text() }); });
page.on("pageerror", (e) => ev({ pageerror: String(e.message).slice(0, 160) }));
const screenOf = () => page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id") ?? null).catch(() => null);
await page.goto(url, { waitUntil: "load" }); await sleep(1500);
// play: prologue skip/enter, briefing, until the map (or the failure notice)
const click = async (loc) => { try { await loc.click({ timeout: 2500 }); return true; } catch { return false; } };
const sections = async () => page.evaluate(() => ({ notice: document.querySelector("[data-part1-screen-chunk-failure]")?.getAttribute("data-part1-screen-chunk-failure") ?? null, crash: /작전 오류/.test(document.body.innerText) }));
let lastScreen = null;
for (let i = 0; i < 40; i++) {
  const s = await screenOf(); const n = await sections();
  if (s !== lastScreen) { lastScreen = s; ev({ screen: s }); }
  if (n.notice || n.crash || s === "EVENT") break;
  if (await page.locator('[role="dialog"] button').count()) { const c = page.getByRole("button", { name: /작전 계속/ }).first(); if (await c.count()) await click(c); else await click(page.locator('[role="dialog"] button').first()); }
  else if (s === "PROLOGUE") { for (const c of ["enter", "skip", "play"]) { const l = page.locator(`.prologue-sequence__${c}`); if (await l.count()) { await click(l); break; } } }
  else { const b = page.locator("button.primary-action:not([disabled])").first(); if (await b.count()) await click(b); }
  await sleep(600);
}
await sleep(1500);
res.first = { screen: await screenOf(), ...(await sections()) };
// press retry while the stylesheet is still held (JS allowed from now on), if the notice is up
const btn = page.locator("[data-part1-screen-chunk-retry]");
if (res.first.notice === "retry" && await btn.count()) { if (process.env.JS_UNTIL_RELEASE) release = true; await click(btn); await sleep(2500); res.afterPress = { screen: await screenOf(), ...(await sections()) }; }
const measure = () => page.evaluate(() => {
  const links = [...document.querySelectorAll('link[rel="stylesheet"]')].map((l) => ({ href: l.href.split("/").pop(), failed: l.dataset.part1StylesheetFailed === "true", sheetRules: l.sheet ? (() => { try { return l.sheet.cssRules.length; } catch { return -1; } })() : null }));
  // EventScreen's own stylesheet starts with `.screen-container.event-screen{background-size:cover}`: "auto" means the screen is up without it.
  const screen = document.querySelector(".screen-container.event-screen");
  return { links, eventScreenBackgroundSize: screen ? getComputedStyle(screen).backgroundSize : null, bodyWidth: document.documentElement.scrollWidth };
});
res.state = await measure(); res.linkEvents = await page.evaluate(() => window.__linkEv); res.timers = await page.evaluate(() => window.__timers);
await page.screenshot({ path: path.join(outDir, `chunkcss_${process.env.TAG ?? "run"}.png`) }).catch(() => {});
// let the stylesheet finally resolve, then look again
release = true; await sleep(Number(process.env.AFTER_RELEASE_MS ?? 2500));
res.afterRelease = { screen: await screenOf(), ...(await measure()) };
res.linkEventsFinal = await page.evaluate(() => window.__linkEv.filter((e) => e.rel === "stylesheet" || e.type === "error"));
fs.writeFileSync(path.join(outDir, `chunkcss_${process.env.TAG ?? "run"}.json`), JSON.stringify(res, null, 1));
await browser.close();
console.log(JSON.stringify(res, null, 1).slice(0, 4000));
