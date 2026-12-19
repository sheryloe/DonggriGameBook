// r228 (rubric 33): per element, not per document: every visible element of the battle screen whose getBoundingClientRect().right > viewport width (+0.5) or left < -0.5, over several fights and rounds.
// Usage: node probe_battle_edge_r228.mjs <devUrl> <saveFile> <outFile> [rounds=3] [hands=4]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveFile, outFile, rounds = "3", hands = "4"] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const raw = fs.readFileSync(saveFile, "utf8");
const browser = await chromium.launch({ headless: true });
const out = [];
const EDGE = () => {
  // r228: only CONTENT (a control, or an element with its own text) counts; pictures, particles, aria-hidden decoration and other bleed that the page crops on purpose do not. An overflow:hidden ancestor does NOT excuse content (that is how a clipped column hid from the document-width check); only an overflow-x auto/scroll box that is itself inside the window does.
  const W = innerWidth; const bad = [];
  const CTL = new Set(["BUTTON", "A", "INPUT", "SELECT", "TEXTAREA", "SUMMARY", "LABEL"]);
  for (const e of document.querySelectorAll(".part1-app *")) {
    const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) continue;
    if (!(r.right > W + 0.5 || r.left < -0.5)) continue;
    if (e.closest("svg") || e.closest("[aria-hidden='true']") || ["IMG", "VIDEO", "CANVAS", "PICTURE"].includes(e.tagName)) continue;
    const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!CTL.has(e.tagName) && !own) continue;
    if (e.checkVisibility && !e.checkVisibility({ checkVisibilityCSS: true })) continue;
    let clipped = false; for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) { const cs = getComputedStyle(a); if (cs.overflowX === "auto" || cs.overflowX === "scroll") { const ar = a.getBoundingClientRect(); if (ar.right <= W + 0.5 && ar.left >= -0.5) { clipped = true; break; } } }
    if (clipped) continue;
    const cs = getComputedStyle(e); if (parseFloat(cs.opacity) < 0.02) continue;
    bad.push({ tag: e.tagName, cls: String(e.className?.baseVal ?? e.className ?? "").slice(0, 60), left: Math.round(r.left * 10) / 10, right: Math.round(r.right * 10) / 10, text: (e.textContent || "").trim().slice(0, 20) });
  }
  return { W, n: bad.length, max: bad.reduce((m, b) => Math.max(m, b.right - W, -b.left), 0), sample: bad.slice(0, 6) };
};
const sizes = process.env.SIZES ? JSON.parse(process.env.SIZES) : [[320, 640, 0], [360, 740, 0], [360, 740, 1]];
for (const [w, h, large] of sizes) {
  for (const [label, table] of [["ordinary", "enc_ch03_tower_mid"], ["boss", "enc_ch03_boss_garden"]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    await ctx.addInitScript(({ v, large }) => { if (!sessionStorage.getItem("__seeded")) { localStorage.setItem("donggri-part1-survival-save-v1", v); sessionStorage.setItem("__seeded", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); if (!window.__keepNote) localStorage.removeItem("donggri-part1-battle-note-v1"); localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "normal", fontScale: large ? "large" : "normal", browserTts: false, screenShake: true, highContrast: false, autoAdvance: true, narrationVoice: false })); } }, { v: raw, large });
    const page = await ctx.newPage();
    await page.goto(url, { waitUntil: "networkidle" }); await sleep(1200);
    const dlg = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await dlg.count()) { await dlg.click().catch(() => {}); await sleep(600); }
    for (let k = 0; k < Number(hands); k += 1) {
      await page.evaluate((t) => { const st = window.__part1Store.getState(); st.endBattle(); window.__part1EventRunner.startBattle(t, {}); }, table);
      await sleep(k === 0 ? 2600 : 1500);
      const bossCard = page.locator("[data-part1-boss-card='true'] button, [data-part1-boss-card='true']").first(); if (await bossCard.count()) { await bossCard.click({ timeout: 1500 }).catch(() => {}); await sleep(700); }
      for (let r = 0; r < Number(rounds); r += 1) {
        const e = await page.evaluate(EDGE);
        out.push({ w, large, label, hand: k, round: r, firstNote: await page.evaluate(() => document.querySelector(".encounter-screen")?.getAttribute("data-first-note")), ...e });
        const card = page.locator(".bp-card button, button.bp-card, .bp-card").first(); if (!(await card.count())) break;
        await card.click({ timeout: 1500 }).catch(() => {}); await sleep(1400);
        if (!(await page.locator(".bp-card").count())) break;
      }
    }
    await page.screenshot({ path: outFile.replace(/\.json$/, `_${label}_${w}${large ? "L" : ""}.png`) });
    await ctx.close();
  }
}
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
const bySize = {}; for (const o of out) { const k = `${o.w}${o.large ? "L" : ""}/${o.label}`; (bySize[k] ??= { n: 0, over: 0, max: 0 }); bySize[k].n += 1; if (o.n > 0) { bySize[k].over += 1; bySize[k].max = Math.max(bySize[k].max, ...o.bad.map((b) => b.right - o.W)); } }
console.log(JSON.stringify(bySize));
await browser.close();
