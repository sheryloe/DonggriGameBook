// r218: ending screen of all five endings — where 「목표 회수 · 새 게임」 (the new-game button) sits in px and in screens, first state (coda paragraph 1 only) and with the coda fold opened.
// Usage: node probe_ending_five_r218.mjs <url> <endingSave.json> <w> <h> <outPrefix> [settle=2500]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveFile, w, h, outPrefix, settle = "2500"] = process.argv.slice(2);
const KEY = "donggri-part1-survival-save-v1"; const SEEN = "donggri-part1-endings-seen-v1";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ALL = ["P1_END_MIRROR_WITNESS", "P1_END_SIGNAL_KEEPERS", "P1_END_SMUGGLER_TIDE", "P1_END_CONTROLLED_PASSAGE", "P1_END_ASHEN_ESCAPE"];
const VARIANTS = [
  { tag: "controlled", stats: null, flags: null },
  { tag: "ashen", stats: { "route.control": "bypass", "route.truth": "truth", "route.compassion": "pragmatic", "route.underworld": "clean", "route.strain": 3 }, flags: { ch05_kim_ara_alive: true, part1_hidden_evidence_ch05: false } },
  { tag: "signal_keepers", stats: { "route.control": "lock", "route.truth": "truth", "route.strain": 12 }, flags: { ch05_kim_ara_alive: true } },
  { tag: "smuggler", stats: { "route.underworld": "forge", "route.control": "bypass", "route.truth": "silence", "route.strain": 12 }, flags: { ch05_kim_ara_alive: true } },
  { tag: "mirror_witness", stats: { "route.control": "bypass", "route.truth": "truth", "route.compassion": "rescue", "route.strain": 12 }, flags: { ch05_kim_ara_alive: true, part1_hidden_evidence_ch05: true } },
];
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const out = [];
for (const v of VARIANTS) {
  const obj = JSON.parse(fs.readFileSync(saveFile, "utf8")); const st = obj.state ?? obj;
  if (v.stats) for (const [k, val] of Object.entries(v.stats)) st.stats[k] = val;
  if (v.flags) for (const [k, val] of Object.entries(v.flags)) { if (val === false) delete st.flags[k]; else st.flags[k] = val; }
  const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
  await ctx.addInitScript(({ k, val, seenKey, seen }) => { if (!sessionStorage.getItem("__s")) { sessionStorage.setItem("__s", "1"); if (seen) localStorage.setItem(seenKey, seen); localStorage.setItem(k, val); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "normal", fontScale: window.__large ? "large" : "normal", browserTts: false, screenShake: true, highContrast: false, autoAdvance: false, narrationVoice: false })); } }, { k: KEY, val: JSON.stringify(obj), seenKey: SEEN, seen: v.seen ? JSON.stringify(v.seen) : null });
  const page = await ctx.newPage(); const errs = []; page.on("pageerror", (e) => errs.push(String(e.message).slice(0, 120)));
  await page.goto(url, { waitUntil: "load", timeout: 45000 }); await sleep(2500);
  for (let i = 0; i < 16; i++) { const c = page.getByRole("button", { name: /작전 계속/ }).first(); if (await c.count()) { await c.click().catch(() => {}); break; } await sleep(400); }
  for (let i = 0; i < 40 && !(await page.locator('[data-testid="part1-new-game-from-ending"]').count()); i++) await sleep(500);
  await sleep(Number(settle));
  const layout = () => page.evaluate(() => {
    const H = innerHeight; const top = (e) => e ? Math.round(e.getBoundingClientRect().top + scrollY) : null;
    const ng = document.querySelector('[data-testid="part1-new-game-from-ending"]'); const coda = document.querySelector('[data-testid="part1-ending-coda"]');
    const fold = document.querySelector("[data-ending-coda-fold], .ending-coda-fold");
    const beats = coda ? ([...coda.querySelectorAll(":scope > div")].find((d) => d.style.display === "grid")?.querySelectorAll("p").length ?? null) : null;
    return { H, docH: document.documentElement.scrollHeight, title: top(document.querySelector("main h1")), coda: top(coda), codaH: coda ? Math.round(coda.getBoundingClientRect().height) : null, newGame: top(ng), newGameBottom: ng ? Math.round(ng.getBoundingClientRect().bottom + scrollY) : null, newGameVisible: !!ng && ng.getClientRects().length > 0, foldTop: top(fold), foldOpen: fold ? fold.open ?? null : null, beats, ox: document.documentElement.scrollWidth - innerWidth, ending: document.querySelector(".ending-compass")?.getAttribute("data-part1-ending-compass") ?? null, heading: (document.querySelector("main h1")?.innerText || "").trim(), screens: null };
  });
  const first = await layout(); first.screens = first.newGame != null ? Math.round(first.newGame / first.H * 100) / 100 : null;
  await page.screenshot({ path: `${outPrefix}_${v.tag}_${w}_top.png` });
  await page.screenshot({ path: `${outPrefix}_${v.tag}_${w}_full.png`, fullPage: true });
  const rec = { tag: v.tag, w, h, first, errs, limit: Number(h) * 2 };
  // open the coda fold if present
  const foldSum = page.locator('[data-testid="part1-ending-coda-fold"] > summary, .ending-coda-fold > summary').first();
  if (await foldSum.count()) { await foldSum.click().catch(() => {}); await sleep(900); rec.opened = await layout(); await page.screenshot({ path: `${outPrefix}_${v.tag}_${w}_open_full.png`, fullPage: true }); }
  out.push(rec); console.log(JSON.stringify({ tag: v.tag, w, ending: first.ending, heading: first.heading, newGame: first.newGame, limit: Number(h) * 2, ok: first.newGame != null && first.newGame <= Number(h) * 2, beats: first.beats, docH: first.docH, opened: rec.opened && { newGame: rec.opened.newGame, beats: rec.opened.beats } }));
  await ctx.close();
}
fs.writeFileSync(`${outPrefix}_${w}.json`, JSON.stringify(out, null, 1)); await browser.close();
