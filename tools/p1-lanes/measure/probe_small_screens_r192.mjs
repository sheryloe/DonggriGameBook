// r192 (row 57 follow-up): visible text under 12px on the screens probe_small_all_r190.mjs does not open, at the given width.
// Screens: title, 설정 window, 오디오 window (title, in game), resume gate, 내 정보 window, 보관함 window, failure screen (needs the DEV hook), every <details> opened on RESULT (ending gallery),
// and /service-info.html. Usage: node probe_small_screens_r192.mjs <url> <saveDir with save_CH01..05.json> <w> <h> <out.json>
// On a deployed build there is no window.__part1Store: the screens that need it (failure, RESULT) are skipped and reported as "no-hook".
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [base, saveDir, w = "375", h = "812", outFile = "small_screens_r192.json"] = process.argv.slice(2);
const KEY = "donggri-part1-survival-save-v1";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const scanFn = () => {
  const out = []; let total = 0;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
  while ((n = walker.nextNode())) {
    const t = n.nodeValue.trim(); if (!t) continue;
    const el = n.parentElement; if (!el || el.closest("script, style, noscript")) continue;
    const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
    if (r.width <= 0 || r.height <= 0 || cs.visibility === "hidden" || cs.display === "none" || parseFloat(cs.opacity) <= 0.05) continue;
    total++;
    const fs = parseFloat(cs.fontSize); if (fs >= 12) continue;
    const chain = []; for (let e = el, i = 0; e && i < 3; e = e.parentElement, i++) chain.push((e.className && typeof e.className === "string" ? e.className.split(/\s+/)[0] : e.tagName.toLowerCase()));
    out.push({ fs: Math.round(fs * 100) / 100, cls: chain.join("<"), t: t.slice(0, 20) });
  }
  // text drawn by ::before / ::after (content: "...") counts too
  for (const el of document.body.querySelectorAll("*")) {
    if (el.closest("script, style, noscript")) continue;
    const r = el.getBoundingClientRect(); if (r.width <= 0 || r.height <= 0) continue;
    for (const ps of ["::before", "::after"]) {
      const cs = getComputedStyle(el, ps); const c = cs.content;
      if (!c || c === "none" || c === "normal" || /^(url|counter|attr)\(/.test(c)) continue;
      const text = c.replace(/^["']|["']$/g, "").trim(); if (!text || cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity) <= 0.05) continue;
      total++;
      const fs = parseFloat(cs.fontSize); if (fs >= 12) continue;
      out.push({ fs: Math.round(fs * 100) / 100, cls: `${(typeof el.className === "string" && el.className.split(/\s+/)[0]) || el.tagName.toLowerCase()}${ps}`, t: text.slice(0, 20) });
    }
  }
  return { total, small: out, overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth };
};
const results = [];
const record = async (page, name, extra = {}) => {
  const r = await page.evaluate(scanFn);
  results.push({ name, total: r.total, smallN: r.small.length, overflowX: r.overflowX, small: r.small, ...extra });
  console.log(name.padEnd(34), "texts", String(r.total).padStart(4), "small", String(r.small.length).padStart(3), "overflowX", r.overflowX, r.small.slice(0, 4).map((x) => `${x.fs}px ${x.cls} "${x.t}"`).join(" | "));
};
const openAllDetails = (page) => page.evaluate(() => { document.querySelectorAll("details").forEach((d) => { d.open = true; }); return document.querySelectorAll("details").length; });
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const newPage = async (saveFile) => {
  const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
  const page = await ctx.newPage();
  await page.addInitScript(({ k, v }) => {
    if (!sessionStorage.getItem("__p")) { if (v) localStorage.setItem(k, v); sessionStorage.setItem("__p", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); }
  }, { k: KEY, v: saveFile ? fs.readFileSync(saveFile, "utf8") : null });
  return { ctx, page };
};
const hasHook = (page) => page.evaluate(() => Boolean(window.__part1Store));

// 1. title with no save: title, 설정, 오디오
{
  const { ctx, page } = await newPage(null);
  await page.goto(base, { waitUntil: "networkidle" }); await sleep(2000);
  await record(page, "title");
  const set = page.getByRole("button", { name: /^설정$/ }).first();
  if (await set.count()) { await set.click(); await sleep(700); await record(page, "title+settings"); const b = await page.evaluate(() => { const p = document.querySelector("#part1-player-settings"); const r = p?.getBoundingClientRect(); return r ? { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), scrollH: p.scrollHeight, clientH: p.clientHeight, vh: innerHeight, vw: innerWidth } : null; }); results.at(-1).box = b; console.log("   settings box", JSON.stringify(b)); await page.screenshot({ path: outFile.replace(/\.json$/, "") + `_settings_${w}.png` }); }
  const aud = page.getByRole("button", { name: /^오디오$/ }).first();
  if (await aud.count()) { await aud.click(); await sleep(700); await record(page, "title+audio"); }
  await ctx.close();
}
// 2. per chapter save: resume gate, then map windows
for (const ch of ["CH01", "CH03", "CH05"]) {
  const f = `${saveDir}/save_${ch}.json`; if (!fs.existsSync(f)) continue;
  const { ctx, page } = await newPage(f);
  await page.goto(base, { waitUntil: "networkidle" }); await sleep(2000);
  await record(page, `${ch} resume-gate`);
  const set = page.getByRole("button", { name: /^설정$/ }).first();
  if (await set.count()) { await set.click(); await sleep(600); await record(page, `${ch} gate+settings`); await set.click().catch(() => {}); await sleep(300); }
  const cont = page.getByRole("button", { name: /작전 계속|이어/ }).first();
  if (await cont.count()) { await cont.click().catch(() => {}); await sleep(2500); }
  await record(page, `${ch} after-resume`, { screen: await page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id")) });
  // in game 설정 / 오디오 (docked in the HUD or the screen dock)
  for (const label of ["설정", "오디오"]) {
    const btn = page.locator(`.audio-mixer-toggle:has-text("${label}")`).first();
    if (await btn.count() && await btn.isVisible().catch(() => false)) { await btn.click().catch(() => {}); await sleep(600); await record(page, `${ch} game+${label}`); await btn.click().catch(() => {}); await sleep(300); }
  }
  // 내 정보
  const info = page.locator('[data-hud-explain="noise"], .hud-btn:has-text("내 정보")').first();
  if (await info.count()) { await info.click().catch(() => {}); await sleep(700); await openAllDetails(page); await sleep(300); await record(page, `${ch} 내 정보 (folds open)`); await page.keyboard.press("Escape"); await sleep(400); }
  // 보관함
  const inv = page.locator('button:has-text("보관함")').first();
  if (await inv.count()) { await inv.click().catch(() => {}); await sleep(700); await openAllDetails(page); await record(page, `${ch} 보관함`); await page.keyboard.press("Escape"); await sleep(400); }
  if (await hasHook(page)) {
    // failure screen (a killed run) and its restart choices
    await page.evaluate(() => { const st = window.__part1Store; st.setState({ stats: { ...st.getState().stats, injury: 100 } }); st.getState().failRun({ kind: "killed", title: "기록 중단", body: "신호가 끊겼다." }); }); await sleep(1500);
    await record(page, `${ch} failure`);
    const ack = page.locator("button.primary-action").first(); if (await ack.count()) { await ack.click().catch(() => {}); await sleep(800); await openAllDetails(page); await record(page, `${ch} failure (acknowledged)`); }
    await page.evaluate(() => { const st = window.__part1Store; st.setState({ stats: { ...st.getState().stats, injury: 20, infection: 100 } }); st.getState().failRun({ kind: "turned", title: "기록 중단", body: "신호가 끊겼다." }); }); await sleep(1200);
    await record(page, `${ch} failure turned`);
    // RESULT with every fold open (ending gallery, evidence archive)
    await page.evaluate(() => { const s = window.__part1Store.getState(); s.setScreen("RESULT"); }); await sleep(1500);
    const n = await openAllDetails(page); await sleep(500);
    await record(page, `${ch} RESULT (folds open ${n})`);
  } else results.push({ name: `${ch} failure/RESULT`, skipped: "no-hook" });
  await ctx.close();
}
// 3. static service info page
{
  const { ctx, page } = await newPage(null);
  await page.goto(new URL("service-info.html", base).toString(), { waitUntil: "networkidle" }); await sleep(800);
  await record(page, "service-info.html");
  await ctx.close();
}
await browser.close();
const all = results.flatMap((r) => (r.small ?? []).map((s) => `${r.name.replace(/^CH0\d /, "")} ${s.fs}px ${s.cls}`));
const agg = new Map(); for (const k of all) agg.set(k, (agg.get(k) ?? 0) + 1);
console.log("--- distinct small groups (screen fontsize classchain): count");
for (const [k, v] of [...agg.entries()].sort((a, b) => b[1] - a[1])) console.log(v, k);
console.log("TOTAL small", all.length);
fs.writeFileSync(outFile, JSON.stringify(results, null, 1));
