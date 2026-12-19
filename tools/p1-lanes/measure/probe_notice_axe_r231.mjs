// r231 (rubric 48/39): axe-core + accessibility tree on a deployed build (no DEV store) for the failure cards: (A) the 「작전 기록 연결 실패」 recovery card (the chapter request is blocked at boot), (B) the image/sound notice banner while an event is on screen
// (every image/audio request aborted; the player opens the current place from the map), (C) the same banner state after going offline for a moment (the 「오프라인」 notice). Banners are read from [data-part1-resource-kind]/[data-part1-resource-status].
// Usage: node probe_notice_axe_r231.mjs <url> <saveCH03.json> <outDir> [w=375] [h=812] [axePath]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveFile, outDir, wArg = "375", hArg = "812", axePath = "F:/temp/r230/axe-x/package/axe.min.js"] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const AXE = fs.readFileSync(axePath, "utf8");
const raw = fs.readFileSync(saveFile, "utf8");
fs.mkdirSync(`${outDir}/a11y`, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const out = [];
async function scan(page, name) {
  await page.waitForFunction(() => !document.querySelector(".autosave-badge"), null, { timeout: 2600 }).catch(() => {});
  if (!(await page.evaluate(() => !!window.axe))) await page.evaluate(AXE);
  const res = await page.evaluate(async () => {
    const r = await window.axe.run(document, { resultTypes: ["violations"], runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] } });
    return r.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, nodes: v.nodes.slice(0, 3).map((n) => ({ target: n.target.join(" > ").slice(0, 140), html: n.html.slice(0, 160), msg: (n.any[0]?.message ?? n.all[0]?.message ?? n.none[0]?.message ?? "").slice(0, 160) })) }));
  });
  const cnt = (imp) => res.filter((v) => v.impact === imp).reduce((a, v) => a + v.n, 0);
  const banners = await page.evaluate(() => [...document.querySelectorAll("[data-part1-resource-kind]")].map((e) => `${e.getAttribute("data-part1-resource-kind")}:${e.getAttribute("data-part1-resource-status")}:${(e.innerText || "").replace(/\s+/g, " ").slice(0, 60)}`));
  const row = { w: wArg, name, screen: await page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id") ?? (document.querySelector(".resource-recovery-card") ? "recovery-card" : "none")), banners, critical: cnt("critical"), serious: cnt("serious"), moderate: cnt("moderate"), minor: cnt("minor"), ids: res.map((v) => `${v.id}:${v.impact}:${v.n}`), all: res };
  out.push(row); console.log(JSON.stringify({ ...row, all: undefined }));
  try { fs.writeFileSync(`${outDir}/a11y/${wArg}_${name}.yml`, await page.locator("body").ariaSnapshot()); } catch (e) { console.log("dump-fail", name); }
}
async function newPage(routeFn) {
  const ctx = await browser.newContext({ viewport: { width: Number(wArg), height: Number(hArg) } });
  await ctx.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__n")) { sessionStorage.setItem("__n", "1"); localStorage.setItem(k, v); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); localStorage.setItem("donggri-part1-map-note-v1", "seen"); localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "instant", fontScale: "normal", browserTts: false, screenShake: true, highContrast: false, autoAdvance: false, narrationVoice: false })); } }, { k: "donggri-part1-survival-save-v1", v: raw });
  const page = await ctx.newPage(); if (routeFn) await routeFn(page);
  return { ctx, page };
}
const isChapterReq = (u) => /ch0?[1-5]|chapter/i.test(u) && /\.(json|js)(\?|$)/i.test(u) && !/\/assets\/(App|index|vendor|react)/i.test(u);
// (A) recovery card
{ const { ctx, page } = await newPage((p) => p.route((u) => isChapterReq(u.toString()), (r) => r.abort("failed")));
  await page.goto(url, { waitUntil: "domcontentloaded" });
  let card = false; for (let i = 0; i < 60 && !card; i += 1) { await sleep(500); card = await page.evaluate(() => !!document.querySelector(".resource-recovery-card")); }
  console.log(JSON.stringify({ recoveryCardShown: card })); if (card) await scan(page, "A_recovery-card"); await ctx.close(); }
// (B)/(C) banners over an event
for (const mode of ["blocked-media", "offline"]) {
  const { ctx, page } = await newPage(mode === "blocked-media" ? (p) => p.route((u) => /\.(webp|png|jpe?g|mp3|ogg|m4a|wav)(\?|$)/i.test(u.toString()), (r) => r.abort("failed")) : null);
  await page.goto(url, { waitUntil: "networkidle" }); await sleep(1500);
  const c = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await c.count()) await c.click().catch(() => {});
  await sleep(2500); const dlg = page.locator('[role="dialog"] button').first(); if (await dlg.count()) { await dlg.click().catch(() => {}); await sleep(600); }
  if (mode === "offline") await ctx.setOffline(true);
  // a reachable place that is not the current one first (the CH03 save's current place is a safehouse), then the current place
  { const idx = await page.evaluate(() => [...document.querySelectorAll("button[data-map-node-id]")].findIndex((b) => !b.disabled && b.classList.contains("reachable") && !b.classList.contains("current") && !/남은 일 없음/.test(b.innerText || ""))); if (idx >= 0) await page.locator("button[data-map-node-id]").nth(idx).click().catch(() => {}); else { const cur = page.locator('button[data-map-open-current="true"].primary-action:not([disabled])').first(); if (await cur.count()) await cur.click().catch(() => {}); } }
  for (let i = 0; i < 12 && (await page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id"))) === "CHAPTER_MAP"; i += 1) { const go = page.locator('button[data-map-open-current="true"].primary-action:not([disabled]), .map-primary-action button.primary-action:not([disabled])').first(); if (await go.count()) await go.click().catch(() => {}); await sleep(700); }
  for (let i = 0; i < 20; i += 1) { await sleep(500); const nb = await page.evaluate(() => document.querySelectorAll("[data-part1-resource-kind]").length); if (nb > 0) break; }
  await sleep(1500);
  { const skip = page.locator(".event-reveal-skip"); if (await skip.count()) { await skip.first().click({ timeout: 1000 }).catch(() => {}); await sleep(700); } }
  await scan(page, `${mode}_screen`);
  await ctx.close();
}
fs.writeFileSync(`${outDir}/notice_axe_r231.json`, JSON.stringify(out, null, 1));
await browser.close();
