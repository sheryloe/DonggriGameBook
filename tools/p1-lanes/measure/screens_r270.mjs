// r270: opens fixed records on fixed screens and measures the first window: visible characters, horizontal overflow, controls under 44px, console errors. One picture per state.
// Usage: node screens_r270.mjs <url> <outDir> [only=<stateRegex>] [sizes=320,390,1280] [fonts=normal,large] [goal=<endingId>]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";

const [url, outDir, ...rest] = process.argv.slice(2);
const opt = Object.fromEntries(rest.map((entry) => entry.split("=")));
const only = new RegExp(opt.only ?? ".", "u");
const sizes = (opt.sizes ?? "320,390,1280").split(",").map(Number);
const fonts = (opt.fonts ?? "normal,large").split(",");
const goal = opt.goal ?? null;
fs.mkdirSync(outDir, { recursive: true });
const SAVES = "F:/temp/p1-r269/preview/run_preview390";
const load = (n) => JSON.parse(fs.readFileSync(`${SAVES}/save_CH0${n}.json`, "utf8"));
const clone = (value) => JSON.parse(JSON.stringify(value));
const NOWHERE = { pendingTravel: null, currentEventId: null, lastChoiceReceipt: null, interruptedFightEventId: null, interruptedFightProgress: null };

function chapterStart(n) {
  const save = load(n);
  Object.assign(save.state, clone(save.state.chapterCheckpoint?.state ?? {}), { prologueSeen: true, currentChapterId: `CH0${n}` });
  return save;
}
function at(n, screen, patch = {}) {
  const save = load(n);
  Object.assign(save.state, NOWHERE, { prologueSeen: true, currentScreenId: screen }, patch);
  if (patch.stats) save.state.stats = { ...load(n).state.stats, ...patch.stats };
  return save;
}
/** The settlement of chapter n: the record that opened chapter n+1, put back on chapter n's result screen with chapter n's own start as its checkpoint. */
function resultOf(n) {
  const save = chapterStart(n + 1);
  const own = load(n).state.chapterCheckpoint;
  Object.assign(save.state, NOWHERE, { currentChapterId: `CH0${n}`, currentScreenId: "RESULT", currentNodeId: null, chapterCheckpoint: own });
  return save;
}
const ch1 = { currentChapterId: "CH01", chapterEnteredAt: { CH01: 0 } };
const STATES = {
  EVENT_CH01: { save: () => at(1, "EVENT", { ...ch1, currentNodeId: "YD-01", currentEventId: "EV_CH01_BRIEFING", visitedNodes: ["YD-01"] }), kind: "event" },
  MAP_CH01: { save: () => at(1, "CHAPTER_MAP", { ...ch1, currentNodeId: "YD-02", visitedNodes: ["YD-01", "YD-02"], completedEvents: ["EV_CH01_BRIEFING"] }), kind: "map" },
  RESULT_CH01: { save: () => resultOf(1), kind: "result" },
  RESULT_CH03: { save: () => resultOf(3), kind: "result" },
  BRIEFING_CH03: { save: () => at(3, "BRIEFING"), kind: "briefing" },
  MAP_CH03: { save: () => at(3, "CHAPTER_MAP"), kind: "map" },
  MAPHURT_CH03: { save: () => at(3, "CHAPTER_MAP", { stats: { injury: 84, stamina: 22 } }), kind: "map" },
  EVENT_CH03: { save: () => at(3, "EVENT", { currentNodeId: "JS-07", currentEventId: "EV_CH03_SKYBRIDGE", visitedNodes: ["JS-01", "JS-06", "JS-07"], lastChoiceReceipt: load(3).state.lastChoiceReceipt }), kind: "event" },
  EVENT_CH05: { save: () => at(5, "EVENT", { currentNodeId: "PG-06", currentEventId: "EV_CH05_KIM_ARA", visitedNodes: ["PG-01", "PG-02", "PG-06"], lastChoiceReceipt: load(5).state.lastChoiceReceipt }), kind: "event" },
  BATTLE_CH01: { save: () => at(1, "EVENT", { ...ch1, currentNodeId: "YD-02", currentEventId: "EV_CH01_CONCOURSE_SKIRMISH", visitedNodes: ["YD-01", "YD-02"], completedEvents: ["EV_CH01_BRIEFING"], inventory: load(2).state.inventory }), kind: "battle" },
  BATTLE_CH03: { save: () => at(3, "EVENT", { currentNodeId: "JS-03", currentEventId: "EV_CH03_STAIR_AMBUSH", visitedNodes: ["JS-01", "JS-03"], stats: { injury: 70, stamina: 45, infection: 50 } }), kind: "battle" },
};

const PROBE = `(() => {
  const W = innerWidth, H = innerHeight;
  const shown = (el) => { for (let e = el; e; e = e.parentElement) { const s = getComputedStyle(e); if (s.display === "none" || s.visibility === "hidden" || Number(s.opacity) === 0) return false; if (e.tagName === "DETAILS" && !e.open && !e.querySelector(":scope > summary")?.contains(el)) return false; } return true; };
  const clippedSr = (el) => { for (let e = el; e; e = e.parentElement) { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); if (r.width <= 2 && r.height <= 2 && s.overflow !== "visible") return true; } return false; };
  let first = 0, all = 0; const range = document.createRange();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const t = n.nodeValue.replace(/\\s+/g, ""); if (!t || !n.parentElement || /^(SCRIPT|STYLE)$/.test(n.parentElement.tagName)) continue;
    if (!shown(n.parentElement) || clippedSr(n.parentElement)) continue;
    range.selectNodeContents(n); const rects = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0); if (!rects.length) continue;
    all += t.length;
    const inside = rects.filter((r) => r.top < H && r.bottom > 0 && r.left < W && r.right > 0).length;
    first += Math.round(t.length * inside / rects.length);
  }
  const root = document.scrollingElement;
  const small = [...document.querySelectorAll("button, summary, a[href], input, label[data-goal-option]")].filter((el) => shown(el) && !clippedSr(el) && el.getClientRects().length).map((el) => ({ el, r: el.getBoundingClientRect() })).filter(({ el, r }) => r.width > 1 && (r.height < 43.5 || r.width < 43.5) && !(el.tagName === "INPUT" && el.closest("label"))).map(({ el, r }) => (el.innerText || el.className).replace(/\\s+/g, " ").slice(0, 26) + " " + Math.round(r.width) + "x" + Math.round(r.height));
  return { screen: document.querySelector(".part1-app")?.getAttribute("data-screen-id"), first, all, overflow: root.scrollWidth - W, pageH: root.scrollHeight, small };
})()`;

const browser = await chromium.launch({ headless: true });
const rows = [];
for (const [name, state] of Object.entries(STATES)) {
  if (!only.test(name)) continue;
  for (const w of sizes) for (const font of fonts) {
    const ctx = await browser.newContext({ viewport: { width: w, height: w > 1000 ? 800 : w === 320 ? 640 : 844 }, reducedMotion: "reduce" });
    const page = await ctx.newPage();
    const errors = [];
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 160)); });
    page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 160)));
    await page.addInitScript(({ raw, font, goal }) => {
      if (sessionStorage.getItem("__s270")) return;
      sessionStorage.setItem("__s270", "1");
      localStorage.setItem("donggri-part1-survival-save-v1", raw);
      localStorage.setItem("donggri-part1-run-started-v1", "1790000000000");
      localStorage.setItem("part1-audio-mix-v1", JSON.stringify({ bgm: 0, sfx: 0, voice: 0 }));
      localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "normal", fontScale: font, browserTts: false, screenShake: true, highContrast: false, autoAdvance: false, narrationVoice: false }));
      if (goal) localStorage.setItem("donggri-part1-route-goal-v1", JSON.stringify({ run: "1790000000000", id: goal }));
    }, { raw: JSON.stringify(state.save()), font, goal });
    const row = { name, w, font };
    try {
      await page.goto(url, { waitUntil: "domcontentloaded" });
      // A record on a settlement opens straight on that screen; the others show the 「작전 계속」 gate first.
      if (state.kind === "result") await page.waitForSelector('[data-screen-id="RESULT"]', { timeout: 45000 });
      else await page.getByRole("button", { name: "작전 계속" }).click({ timeout: 45000 });
      await page.waitForTimeout(1500);
      const snap = async (tag) => {
        const probe = await page.evaluate(PROBE);
        await page.screenshot({ path: path.join(outDir, `${name}_${tag}_${w}_${font}.png`) });
        return probe;
      };
      if (state.kind === "event" || state.kind === "battle") {
        row.read = await snap("read");
        for (let i = 0; i < 12; i += 1) {
          const skip = page.locator(".event-reveal-skip").first();
          if (!(await skip.count()) || !(await skip.isVisible().catch(() => false))) break;
          await skip.click({ timeout: 2000 }).catch(() => undefined);
          await page.waitForTimeout(400);
        }
        await page.waitForTimeout(900);
        if (state.kind === "event") {
          row.choose = await snap("choose");
          await page.screenshot({ path: path.join(outDir, `${name}_full_${w}_${font}.png`), fullPage: true });
        } else {
          await page.evaluate(() => { const open = [...document.querySelectorAll(".choice-card")].filter((e) => !e.disabled && !e.classList.contains("is-unavailable")); (open.find((e) => e.dataset.resolutionMode !== "bypass") ?? open[0])?.click(); });
          await page.waitForSelector(".bp-card", { timeout: 15000 });
          await page.waitForTimeout(2200);
          row.battle = await snap("hand");
          await page.screenshot({ path: path.join(outDir, `${name}_handfull_${w}_${font}.png`), fullPage: true });
          await page.evaluate(() => { const b = [...document.querySelectorAll(".bp-card")].find((e) => !e.disabled); b?.click(); });
          await page.waitForTimeout(1300);
          row.after = await snap("after");
        }
      } else {
        await page.waitForTimeout(state.kind === "result" ? 1500 : 500);
        row.view = await snap("view");
        await page.screenshot({ path: path.join(outDir, `${name}_full_${w}_${font}.png`), fullPage: true });
        const fold = page.locator(".route-goal__fold > summary").first();
        if (await fold.count()) {
          await fold.click();
          await page.waitForTimeout(400);
          row.open = await page.evaluate(PROBE);
          await page.screenshot({ path: path.join(outDir, `${name}_goalopen_${w}_${font}.png`) });
        }
      }
    } catch (error) {
      row.error = String(error.message).slice(0, 200);
      await page.screenshot({ path: path.join(outDir, `${name}_ERR_${w}_${font}.png`) }).catch(() => undefined);
    }
    row.console = errors;
    rows.push(row);
    const brief = ["read", "choose", "battle", "after", "view", "open"].filter((key) => row[key]).map((key) => `${key}:${row[key].first}/${row[key].all}${row[key].overflow > 0 ? ` OVER${row[key].overflow}` : ""}${row[key].small.length ? ` small${row[key].small.length}` : ""}`).join("  ");
    console.log(name, w, font, brief, row.error ?? "", errors.length ? `ERR${errors.length}` : "");
    await ctx.close();
  }
}
await browser.close();
fs.writeFileSync(path.join(outDir, "screens.json"), JSON.stringify(rows, null, 1));
