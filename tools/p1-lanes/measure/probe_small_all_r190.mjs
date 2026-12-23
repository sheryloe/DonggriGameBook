// r190 rescore (row 57): every visible text node under 12px (default font floor for 375px) across the screens a player reaches, using the DEV hooks.
// For each chapter save (save_CH01..05.json in <saveDir>) at the given width: BRIEFING, CHAPTER_MAP, the 「내 정보」 window, SAFEHOUSE, RESULT, and every event id in <idsDir>/ids_0N.txt.
// Output: grouped by "<screen> <fontsize>px <class chain>" with counts and one example text. Usage: node probe_small_all_r190.mjs <url> <saveDir> <idsDir> <w> <h> <out.json>
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [base, saveDir, idsDir, w, h, outFile] = process.argv.slice(2);
const KEY = "donggri-part1-survival-save-v1";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const scanFn = () => {
  const out = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
  while ((n = walker.nextNode())) {
    const t = n.nodeValue.trim(); if (!t) continue;
    const el = n.parentElement; if (!el || el.closest("script, style")) continue;
    const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
    if (r.width <= 0 || r.height <= 0 || cs.visibility === "hidden" || cs.display === "none" || parseFloat(cs.opacity) <= 0.05) continue;
    const fs = parseFloat(cs.fontSize); if (fs >= 12) continue;
    const chain = []; for (let e = el, i = 0; e && i < 3; e = e.parentElement, i++) chain.push((e.className && typeof e.className === "string" ? e.className.split(/\s+/)[0] : e.tagName.toLowerCase()));
    out.push({ fs: Math.round(fs * 100) / 100, cls: chain.join("<"), t: t.slice(0, 18) });
  }
  return out;
};
const agg = new Map(); let samples = 0; let minFs = 99;
const add = (screen, rows) => { samples++; for (const r of rows) { minFs = Math.min(minFs, r.fs); const k = `${screen} ${r.fs}px ${r.cls}`; const o = agg.get(k) ?? { n: 0, ex: r.t }; o.n++; agg.set(k, o); } };
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
for (const c of ["01", "02", "03", "04", "05"]) {
  const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
  const page = await ctx.newPage();
  await page.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__p")) { localStorage.setItem(k, v); sessionStorage.setItem("__p", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, { k: KEY, v: fs.readFileSync(`${saveDir}/save_CH${c}.json`, "utf8") });
  await page.goto(base, { waitUntil: "networkidle" }); await sleep(1500);
  const cont = page.getByRole("button", { name: /작전 계속|이어/ }).first();
  if (await cont.count()) { await cont.click().catch(() => {}); await sleep(1500); }
  const setScreen = (s) => page.evaluate((x) => { try { window.__part1Store.getState().setScreen(x); return true; } catch (e) { return String(e); } }, s);
  for (const s of ["BRIEFING", "CHAPTER_MAP", "SAFEHOUSE", "RESULT"]) { await setScreen(s); await sleep(1200); add(`CH${c} ${s}`, await page.evaluate(scanFn)); }
  await setScreen("CHAPTER_MAP"); await sleep(1000);
  const btn = page.locator('[data-hud-explain="noise"], .hud-btn:has-text("내 정보")').first();
  if (await btn.count()) { await btn.click().catch(() => {}); await sleep(700); add(`CH${c} STATS_WINDOW`, await page.evaluate(scanFn)); }
  const ids = fs.readFileSync(`${idsDir}/ids_${c}.txt`, "utf8").trim().split(",");
  await page.reload({ waitUntil: "networkidle" }); await sleep(1200);
  const cont2 = page.getByRole("button", { name: /작전 계속|이어/ }).first();
  if (await cont2.count()) { await cont2.click().catch(() => {}); await sleep(1200); }
  for (const id of ids) {
    await page.evaluate((eid) => { try { const st = window.__part1Store.getState(); st.setScreen("EVENT"); st.setEvent(eid); } catch (e) {} }, id);
    await sleep(700);
    add("EVENT", await page.evaluate(scanFn));
  }
  await ctx.close();
}
await browser.close();
const rows = [...agg.entries()].sort((a, b) => b[1].n - a[1].n).map(([k, v]) => ({ k, ...v }));
console.log(`samples=${samples} groups=${rows.length} minFs=${minFs === 99 ? "none" : minFs}`);
for (const r of rows.slice(0, 40)) console.log(r.n, r.k, JSON.stringify(r.ex));
fs.writeFileSync(outFile, JSON.stringify({ samples, minFs, rows }, null, 1));
