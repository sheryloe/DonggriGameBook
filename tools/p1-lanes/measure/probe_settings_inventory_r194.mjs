// Row 98 / 99 / 100 inventory on a deployed build (no DEV hook): what the 설정 window and 오디오 window contain, whether they open from the title and in game,
// and which texts the title / service-info page show (예상 시간, 연락처, AI 표기, 저장 방식).
// Usage: node probe_settings_inventory_r194.mjs <url> <w> <h> <out.json> [saveFile]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";

const [url, w = "375", h = "812", outFile = "settings_inventory.json", saveFile] = process.argv.slice(2);
const KEY = "donggri-part1-survival-save-v1";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const newPage = async (save) => {
  const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
  const page = await ctx.newPage();
  await page.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__p")) { if (v) localStorage.setItem(k, v); sessionStorage.setItem("__p", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, { k: KEY, v: save ? fs.readFileSync(save, "utf8") : null });
  return { ctx, page };
};
const controls = (page, rootSel) => page.evaluate((sel) => {
  const root = sel ? document.querySelector(sel) : document.body;
  if (!root) return null;
  const vis = (e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none"; };
  const label = (e) => (e.getAttribute("aria-label") || e.closest("label")?.innerText || document.querySelector(`label[for="${e.id}"]`)?.innerText || e.parentElement?.innerText || "").replace(/\s+/g, " ").trim().slice(0, 70);
  const out = [];
  for (const e of root.querySelectorAll("input, select, textarea, button, [role=slider], [role=switch], [role=checkbox], [role=radio], [role=tab]")) {
    if (!vis(e)) continue;
    const r = e.getBoundingClientRect();
    out.push({ tag: e.tagName.toLowerCase(), type: e.getAttribute("type") || e.getAttribute("role") || "", label: label(e), w: Math.round(r.width), h: Math.round(r.height), checked: e.checked ?? e.getAttribute("aria-pressed") ?? e.getAttribute("aria-checked") ?? null });
  }
  return { text: (root.innerText || "").replace(/\s+/g, " ").trim().slice(0, 900), n: out.length, controls: out };
}, rootSel);
const res = { w: Number(w), h: Number(h) };
{ // title
  const { ctx, page } = await newPage(null);
  await page.goto(url, { waitUntil: "networkidle" }); await sleep(2000);
  res.titleText = (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, " ").slice(0, 700);
  res.titleEstimate = (res.titleText.match(/[^.。]*(예상 시간|약 \d+시간|\d+분)[^.。]*/g) ?? []).slice(0, 4);
  const before = await controls(page, null);
  const set = page.getByRole("button", { name: /^설정$/ }).first();
  if (await set.count()) {
    await set.click(); await sleep(700);
    res.settingsPanel = await controls(page, "#part1-player-settings");
    res.settingsPanelOpenFromTitle = Boolean(res.settingsPanel);
    await page.screenshot({ path: outFile.replace(/\.json$/, "") + `_settings_${w}.png` });
    await set.click().catch(() => {}); await sleep(300);
  } else res.settingsPanelOpenFromTitle = false;
  const aud = page.getByRole("button", { name: /^오디오$/ }).first();
  if (await aud.count()) {
    await aud.click(); await sleep(700);
    const after = await controls(page, null);
    const seen = new Set(before.controls.map((c) => `${c.tag}|${c.type}|${c.label}`));
    res.audioNewControls = after.controls.filter((c) => !seen.has(`${c.tag}|${c.type}|${c.label}`));
    res.audioSliders = after.controls.filter((c) => c.type === "range" || c.type === "slider").length;
    res.audioOpenFromTitle = true;
    await page.screenshot({ path: outFile.replace(/\.json$/, "") + `_audio_${w}.png` });
  } else res.audioOpenFromTitle = false;
  await ctx.close();
}
if (saveFile && fs.existsSync(saveFile)) { // in game, through the resume gate
  const { ctx, page } = await newPage(saveFile);
  await page.goto(url, { waitUntil: "networkidle" }); await sleep(2000);
  const cont = page.getByRole("button", { name: /작전 계속|이어/ }).first();
  if (await cont.count()) { await cont.click().catch(() => {}); await sleep(2500); }
  res.inGame = {};
  for (const label of ["설정", "오디오"]) {
    const btn = page.locator(`.audio-mixer-toggle:has-text("${label}")`).first();
    if (await btn.count() && await btn.isVisible().catch(() => false)) {
      await btn.click().catch(() => {}); await sleep(600);
      res.inGame[label] = await controls(page, label === "설정" ? "#part1-player-settings" : null).then((c) => c && { n: c.n, sliders: c.controls.filter((x) => x.type === "range" || x.type === "slider").length });
      await btn.click().catch(() => {}); await sleep(300);
    } else res.inGame[label] = "button-not-found";
  }
  await ctx.close();
}
{ // service info page
  const { ctx, page } = await newPage(null);
  const r = await page.goto(new URL("service-info.html", url).href, { waitUntil: "networkidle" });
  res.serviceInfoStatus = r?.status();
  const t = (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, " ");
  res.serviceInfoLen = t.length;
  const has = (re) => (t.match(re) ?? []).slice(0, 3);
  res.serviceInfo = { ai그림: has(/[^.]{0,30}AI[^.]{0,40}(그림|이미지)[^.]{0,20}/), 음성합성: has(/[^.]{0,30}(음성 합성|합성 음성|TTS)[^.]{0,30}/), 출처: has(/[^.]{0,20}(출처|저작권|라이선스)[^.]{0,30}/), 연락처: has(/[^.]{0,20}(연락처|문의|이메일|메일|@)[^.]{0,40}/), 저장방식: has(/[^.]{0,20}(저장 방식|브라우저에 저장|localStorage|로컬 저장|이 기기)[^.]{0,40}/) };
  res.serviceInfoHead = t.slice(0, 1200);
  await ctx.close();
}
fs.writeFileSync(outFile, JSON.stringify(res, null, 1));
console.log(JSON.stringify({ settingsOpen: res.settingsPanelOpenFromTitle, settingsN: res.settingsPanel?.n, audioOpen: res.audioOpenFromTitle, audioSliders: res.audioSliders, audioNew: res.audioNewControls?.length, inGame: res.inGame, titleEstimate: res.titleEstimate, serviceInfoStatus: res.serviceInfoStatus, serviceInfo: Object.fromEntries(Object.entries(res.serviceInfo ?? {}).map(([k, v]) => [k, v.length])) }));
await browser.close();
