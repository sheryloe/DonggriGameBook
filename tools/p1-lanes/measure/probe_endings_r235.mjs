// r235 (rubric 29): copy of probe_endings_r234.mjs; also reports the coda line (「♪ 결말 테마 「…」」): how many lines the theme NAME takes (Range client rects of .result-ending-coda-title or, before r235, the text after 「결말 테마」), its font size, whether the name is split.
// r234 (rubric 29): also reports, for the two first-window buttons (목표 확인 ↓ / 다른 선택으로 새 게임), the number of text lines (Range client rects), font size and width; env INJECT_CSS=<file> adds that CSS after load.
// r231 (rubric 29): copy of probe_endings_r230.mjs; also reads the first-window new-game button (data-part1-jump-new-game: rect, inside the first window at scroll 0, touch size), presses it and reports where the confirmation lands (inside the window, focus on its first button, nothing started), then Cancel closes it.
// r230 (rubric 29): the five ending screens (mirror, signal, smuggler, controlled passage, ashen) at 320x640 and 375x812: first window (picture), where the new-game button sits (px, in the first window or not,
// screens down), the ending id/heading, horizontal overflow. The ending is reached the way the game reaches it: a chapter-5 save with the route values/flags that select it, continue, then the DEV store
// opens the result screen (ResultScreen picks the ending with selectPart1Ending from the same state). Save injection only; no rule is touched.
// Usage: node probe_endings_r230.mjs <devUrl> <ch05Save.json> <outPrefix> [widths=320,375,360L] [settleMs=2500]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveFile, outPrefix, widths = "320,375", settle = "2500"] = process.argv.slice(2);
const KEY = "donggri-part1-survival-save-v1";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SIZES = { "375": [375, 812, 0], "360": [360, 740, 0], "320": [320, 640, 0], "360L": [360, 740, 1] };
const VARIANTS = [
  { tag: "controlled", want: "P1_END_CONTROLLED_PASSAGE", stats: null, flags: null },
  { tag: "ashen", want: "P1_END_ASHEN_ESCAPE", stats: { "route.control": "bypass", "route.truth": "truth", "route.compassion": "pragmatic", "route.underworld": "clean", "route.strain": 12 }, flags: { ch05_kim_ara_alive: false, part1_hidden_evidence_ch05: false } },
  { tag: "signal_keepers", want: "P1_END_SIGNAL_KEEPERS", stats: { "route.control": "lock", "route.truth": "truth", "route.strain": 12 }, flags: { ch05_kim_ara_alive: true } },
  { tag: "smuggler", want: "P1_END_SMUGGLER_TIDE", stats: { "route.underworld": "forge", "route.control": "bypass", "route.truth": "silence", "route.strain": 12 }, flags: { ch05_kim_ara_alive: true } },
  { tag: "mirror_witness", want: "P1_END_MIRROR_WITNESS", stats: { "route.control": "bypass", "route.truth": "truth", "route.compassion": "rescue", "route.strain": 12 }, flags: { ch05_kim_ara_alive: true, part1_hidden_evidence_ch05: true } },
];
fs.mkdirSync(outPrefix.replace(/[^/\\]*$/, ""), { recursive: true });
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const out = [];
for (const wk of widths.split(",")) {
  const [w, h, large] = SIZES[wk];
  for (const v of VARIANTS) {
    const obj = JSON.parse(fs.readFileSync(saveFile, "utf8")); const st = obj.state ?? obj;
    if (v.stats) for (const [k, val] of Object.entries(v.stats)) st.stats[k] = val;
    if (v.flags) for (const [k, val] of Object.entries(v.flags)) { if (val === false) delete st.flags[k]; else st.flags[k] = val; }
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    await ctx.addInitScript(({ k, val, large }) => { if (!sessionStorage.getItem("__s")) { sessionStorage.setItem("__s", "1"); localStorage.setItem(k, val); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); localStorage.setItem("donggri-part1-map-note-v1", "seen"); localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "normal", fontScale: large ? "large" : "normal", browserTts: false, screenShake: true, highContrast: false, autoAdvance: false, narrationVoice: false })); } }, { k: KEY, val: JSON.stringify(obj), large });
    const page = await ctx.newPage(); const errs = []; page.on("pageerror", (e) => errs.push(String(e.message).slice(0, 120)));
    await page.goto(url, { waitUntil: "load", timeout: 45000 }); await sleep(2500);
    for (let i = 0; i < 16; i += 1) { const c = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await c.count()) { await c.click().catch(() => {}); break; } await sleep(400); }
    await sleep(2500);
    const dlg = page.locator('[role="dialog"] button').first(); if (await dlg.count()) { await dlg.click().catch(() => {}); await sleep(600); }
    await page.evaluate(() => { const s = window.__part1Store; s.setState({ currentScreenId: "RESULT", battleState: null }); });
    for (let i = 0; i < 40 && !(await page.locator('[data-testid="part1-new-game-from-ending"]').count()); i += 1) await sleep(500);
    await sleep(Number(settle));
    if (process.env.INJECT_CSS) await page.addStyleTag({ content: fs.readFileSync(process.env.INJECT_CSS, "utf8") });
    const m = await page.evaluate(() => {
      const H = innerHeight; const top = (e) => (e ? Math.round(e.getBoundingClientRect().top + scrollY) : null);
      const ng = document.querySelector('[data-testid="part1-new-game-from-ending"]');
      const hits = [...document.querySelectorAll("[data-ending-id]")].map((e) => e.getAttribute("data-ending-id"));
      const ox = document.documentElement.scrollWidth - innerWidth;
      const rb = ng ? ng.getBoundingClientRect() : null;
      return { H, w: innerWidth, docH: document.documentElement.scrollHeight, heading: (document.querySelector("main h1")?.textContent ?? "").trim().slice(0, 40), endingIds: hits.slice(0, 3), newGameTop: top(ng), newGameBottom: rb ? Math.round(rb.bottom + scrollY) : null, newGameH: rb ? Math.round(rb.height) : null, newGameW: rb ? Math.round(rb.width) : null, ox, screen: document.querySelector(".part1-app")?.getAttribute("data-screen-id"), codaFold: !!document.querySelector('[data-testid="part1-ending-coda-fold"]') };
    });
    await page.evaluate(() => window.scrollTo(0, 0)); await sleep(300);
    await page.screenshot({ path: `${outPrefix}_${wk}_${v.tag}_top.png` });
    await page.screenshot({ path: `${outPrefix}_${wk}_${v.tag}_full.png`, fullPage: true });
    // the button as the player meets it: scroll down until it is in the window, report how many window-heights that took
    await page.evaluate(() => window.scrollTo(0, 0)); await sleep(300);
    const jump = await page.evaluate(() => { const H = innerHeight; const b = document.querySelector("[data-part1-jump-new-game]"); const g = document.querySelector("[data-part1-jump-next]"); const r = (e) => { if (!e) return null; const x = e.getBoundingClientRect(); return { top: Math.round(x.top + scrollY), bottom: Math.round(x.bottom + scrollY), left: Math.round(x.left), right: Math.round(x.right), w: Math.round(x.width), h: Math.round(x.height), label: (e.innerText || "").replace(/\s+/g, " ").trim() }; }; const nb = r(b), gb = r(g); return { H, W: innerWidth, newGame: nb, goal: gb, newGameInFirstWindow: !!nb && nb.bottom <= H, goalInFirstWindow: !!gb && gb.bottom <= H }; });
    const lines = await page.evaluate(() => { const f = (sel) => { const b = document.querySelector(sel); if (!b) return null; const r = document.createRange(); r.selectNodeContents(b); const tops = new Set([...r.getClientRects()].map((x) => Math.round(x.top))); const bb = b.getBoundingClientRect(); return { lines: tops.size, font: parseFloat(getComputedStyle(b).fontSize), w: Math.round(bb.width), h: Math.round(bb.height), text: b.textContent.trim() }; }; return { newGame: f("[data-part1-jump-new-game]"), goal: f("[data-part1-jump-next]:not([data-part1-jump-new-game])") }; });
    const coda = await page.evaluate(() => {
      const line = document.querySelector(".result-ending-coda-line"); if (!line) return null;
      const span = line.querySelector("span"); const name = line.querySelector(".result-ending-coda-title");
      const count = (node) => { const r = document.createRange(); r.selectNodeContents(node); return new Set([...r.getClientRects()].filter((x) => x.width > 0).map((x) => Math.round(x.top))).size; };
      // before r235 the title was plain text inside the span: measure the characters after 「결말 테마 」 with a Range over the text node
      let nameLines = null;
      if (name) nameLines = count(name);
      else { const tn = [...span.childNodes].find((n) => n.nodeType === 3); if (tn) { const t = tn.textContent; const from = t.indexOf("「"); const r = document.createRange(); r.setStart(tn, from); r.setEnd(tn, t.length); nameLines = new Set([...r.getClientRects()].filter((x) => x.width > 0).map((x) => Math.round(x.top))).size; } }
      const rb = line.getBoundingClientRect();
      return { text: span.textContent, nameLines, spanLines: count(span), fontPx: parseFloat(getComputedStyle(span).fontSize), lineH: Math.round(rb.height), right: Math.round(rb.right), nameWidth: name ? Math.round(name.getBoundingClientRect().width) : null };
    });
    let confirm = null;
    { const btn = page.locator("[data-part1-jump-new-game]").first(); if (await btn.count()) { await btn.click().catch(() => {}); await sleep(1400); confirm = await page.evaluate(() => { const c = document.getElementById("result-new-game-confirm"); const H = innerHeight; if (!c) return { shown: false }; const x = c.getBoundingClientRect(); const a = document.activeElement; return { shown: true, top: Math.round(x.top), bottom: Math.round(x.bottom), inWindow: x.top >= 0 && x.bottom <= H, focusIn: !!a && c.contains(a), focusText: (a?.textContent || "").trim().slice(0, 20), screen: document.querySelector(".part1-app")?.getAttribute("data-screen-id") }; }); } }
    const rec = { wk, tag: v.tag, want: v.want, coda, jump, lines, confirm, ...m, inFirstWindow: m.newGameTop != null && m.newGameBottom <= m.H, screensDown: m.newGameTop != null ? Math.round((m.newGameTop / m.H) * 100) / 100 : null, errs };
    out.push(rec); console.log(JSON.stringify(rec));
    await ctx.close();
  }
}
fs.writeFileSync(`${outPrefix}.json`, JSON.stringify(out, null, 1)); await browser.close();
