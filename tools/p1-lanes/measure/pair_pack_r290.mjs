// r290 (copy of pair_pack_r285.mjs): every release number in the pictures reads r---. Everything else is unchanged.
// r285 pair evaluation: the checks evaluators left as 「미확인」, done the same way on both sites. Usage: node pair_pack_r285.mjs <url> <outDir> <trailDir> <oldSave.json>
// trailDir = driver_r275 cfg.saveTrail output of the SAME site. Writes pack.json and pictures. It records what happened and does not judge.
import { chromium, webkit, devices } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";
const [url, out, trail, oldSave] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const KEY = "donggri-part1-survival-save-v1", HAND = "donggri-part1-battle-hand-v1", SET = "donggri-part1-player-settings-v1";
const settings = (large) => JSON.stringify({ textSpeed: "fast", fontScale: large ? "large" : "normal", browserTts: false, screenShake: true, highContrast: false, autoAdvance: false, narrationVoice: false });
const read = (f) => fs.readFileSync(f, "utf8");
const files = fs.readdirSync(trail).filter((f) => f.endsWith(".save.json")).sort();
const trailSave = (f) => ({ file: f, raw: read(path.join(trail, f)), hand: fs.existsSync(path.join(trail, f.replace(".save.", ".hand."))) ? read(path.join(trail, f.replace(".save.", ".hand."))) : null });
const inside = new Map(files.map((f) => [f, JSON.parse(read(path.join(trail, f))).state]));
// A fight is saved as an interrupted one on the map. The same fight is put back to its first round, so both sites open it at full pressure with an unused hand.
const fightAt = (chapter, boss) => {
  const rows = files.map((f) => [f, inside.get(f)]).filter(([, s]) => s.interruptedFightEventId && s.interruptedFightProgress && (!chapter || s.currentChapterId === chapter))
    .sort((a, b) => b[1].interruptedFightProgress.maxThreatPressure - a[1].interruptedFightProgress.maxThreatPressure);
  const f = (boss ? rows[0] : rows[rows.length - 1])?.[0]; if (!f) return null;
  const whole = JSON.parse(read(path.join(trail, f))); const p = whole.state.interruptedFightProgress; const st = whole.state.stats;
  Object.assign(p, { turn: 1, threatPressure: p.maxThreatPressure, log: p.log.slice(0, 1), progress: { used: {}, read: false, recovery: false, rounds: 0, tally: { success: 0, partial: 0, failure: 0 }, start: { injury: st.injury, infection: st.infection, noise: st.noise, stamina: st.stamina } } });
  return { file: f, raw: JSON.stringify(whole), hand: null };
};
const pick = (screen, chapter) => { if (screen === "BATTLE") return fightAt(chapter, false); const hit = files.filter((f) => inside.get(f).currentScreenId === screen && (!chapter || inside.get(f).currentChapterId === chapter)); return hit.length ? trailSave(hit[Math.floor(hit.length / 2)]) : null; };
const pack = { url, checks: {}, errors: [] };
const chrome = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
async function open({ save = null, w = 390, h = 844, large = false, engine = chrome, ctxExtra = {}, continueRun = true } = {}) {
  const ctx = await engine.newContext({ ...ctxExtra, viewport: { width: w, height: h } });
  const page = await ctx.newPage();
  page.on("console", (m) => { if (m.type() === "error") pack.errors.push(m.text().slice(0, 200)); });
  page.on("pageerror", (e) => pack.errors.push(`page ${String(e.message).slice(0, 200)}`));
  await page.addInitScript(({ raw, hand, set, keys }) => {
    setInterval(() => { const w = document.createTreeWalker(document.body ?? document.documentElement, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const n = w.currentNode; if (/r2\d\d/.test(n.data)) n.data = n.data.replace(/r2\d\d/g, "r---"); } }, 100);
    if (sessionStorage.getItem("__pack")) return; sessionStorage.setItem("__pack", "1");
    localStorage.setItem(keys[2], set); if (raw) localStorage.setItem(keys[0], raw); if (hand) localStorage.setItem(keys[1], hand);
  }, { raw: save?.raw ?? null, hand: save?.hand ?? null, set: settings(large), keys: [KEY, HAND, SET] });
  await page.goto(url, { waitUntil: "domcontentloaded" });
  if (save && continueRun) { await page.getByRole("button", { name: /작전 계속/ }).first().click({ timeout: 45000 }).catch(() => undefined); await page.waitForTimeout(3500); }
  return { ctx, page };
}
const state = (page) => page.evaluate((key) => {
  const s = JSON.parse(localStorage.getItem(key) ?? "null")?.state;
  const t = (sel) => [...document.querySelectorAll(sel)].filter((e) => e.checkVisibility()).map((e) => e.innerText.replace(/\s+/g, " ").trim());
  return { screen: document.querySelector(".part1-app")?.getAttribute("data-screen-id") ?? null, stats: s?.stats ?? null, hours: s?.elapsedHours ?? null, chapter: s?.currentChapterId ?? null, cards: t(".bp-card"), kind: document.querySelector("[data-encounter-kind]")?.getAttribute("data-encounter-kind") ?? null, fight: s?.interruptedFightProgress ? { round: s.interruptedFightProgress.progress?.rounds, pressure: s.interruptedFightProgress.threatPressure, max: s.interruptedFightProgress.maxThreatPressure, used: s.interruptedFightProgress.progress?.used } : null };
}, KEY);
const layout = (page) => page.evaluate(() => {
  const vis = (el) => el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && el.getBoundingClientRect().width > 1;
  const act = [...document.querySelectorAll('button,a[href],summary,[role="button"],input,select')].filter(vis);
  const small = act.filter((el) => el.offsetWidth < 44 || el.offsetHeight < 44).map((el) => `${(el.innerText || el.getAttribute("aria-label") || el.tagName).trim().slice(0, 24)} ${el.offsetWidth}x${el.offsetHeight}`);
  const unnamed = act.filter((el) => !(el.innerText || el.getAttribute("aria-label") || el.getAttribute("title") || el.labels?.length)).length;
  return { overflowX: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth, controls: act.length, small, unnamed, pageHeight: document.documentElement.scrollHeight, words: document.body.innerText.replace(/\s/g, "").length };
});
// ONLY=<name> repeats one check and keeps the others already in pack.json.
if (process.env.ONLY) Object.assign(pack, JSON.parse(read(path.join(out, "pack.json"))));
async function check(name, run) { if (process.env.ONLY && process.env.ONLY !== name) return; try { pack.checks[name] = await run(); } catch (e) { pack.checks[name] = { failed: String(e.message).split("\n")[0] }; } fs.writeFileSync(path.join(out, "pack.json"), JSON.stringify(pack, null, 1)); console.log(name, "done"); }

await check("첫 로드", async () => {
  const ctx = await chrome.newContext({ viewport: { width: 390, height: 844 } }); const page = await ctx.newPage(); let bytes = 0, n = 0;
  page.on("response", async (r) => { n += 1; bytes += Number(r.headers()["content-length"] ?? 0); });
  const t = Date.now(); await page.goto(url, { waitUntil: "networkidle" }); const idle = Date.now() - t;
  const paint = await page.evaluate(() => performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? null);
  await ctx.close(); return { networkIdleMs: idle, firstPaintMs: Math.round(paint), requests: n, contentLengthKB: Math.round(bytes / 1024) };
});
await check("화면별 폭과 큰 글자", async () => {
  const rows = [];
  for (const screen of ["BRIEFING", "CHAPTER_MAP", "EVENT", "BATTLE", "RESULT"]) {
    const save = pick(screen); if (!save) { rows.push({ screen, missing: true }); continue; }
    for (const [w, h, large] of [[390, 844, false], [320, 640, false], [320, 640, true]]) {
      const { ctx, page } = await open({ save, w, h, large }); const shot = `${screen}_${w}${large ? "_large" : ""}.png`;
      await page.screenshot({ path: path.join(out, shot) }); rows.push({ screen: (await state(page)).screen, w, large, shot, ...(await layout(page)) }); await ctx.close();
    }
  }
  return rows;
});
await check("전투 중 새로고침", async () => {
  const rows = [];
  for (const chapter of ["CH01", "CH03", "CH05"]) {
    const save = pick("BATTLE", chapter); if (!save) continue;
    const { ctx, page } = await open({ save }); const row = { save: save.file, before: await state(page) };
    await page.locator(".bp-card:not([disabled])").first().click({ timeout: 5000 }).catch(() => undefined); await page.waitForTimeout(3000);
    row.afterCard = await state(page); await page.screenshot({ path: path.join(out, `reload_${chapter}_before.png`) });
    await page.reload({ waitUntil: "domcontentloaded" }); await page.getByRole("button", { name: /작전 계속/ }).first().click({ timeout: 45000 }).catch(() => undefined); await page.waitForTimeout(3500);
    row.afterReload = await state(page); await page.screenshot({ path: path.join(out, `reload_${chapter}_after.png`) }); rows.push(row); await ctx.close();
  }
  return rows;
});
await check("자동 진행", async () => {
  const rows = [];
  for (const chapter of ["CH01", "CH02", "CH04"]) {
    const save = pick("BATTLE", chapter); if (!save) continue;
    const { ctx, page } = await open({ save }); const row = { save: save.file, before: (await state(page)).stats };
    const button = page.locator("[data-part1-auto-run]").first(); row.button = (await button.innerText().catch(() => "없음")).trim(); await button.click({ timeout: 5000 }).catch(() => { row.notPressed = true; });
    for (let i = 0; i < 40; i += 1) { await page.waitForTimeout(1000); if (await page.locator(".bp-card").count() === 0) break; }
    row.after = await state(page); row.text = (await page.locator("main").first().innerText()).replace(/\s+/g, " ").slice(0, 900); await page.screenshot({ path: path.join(out, `auto_${chapter}.png`) }); rows.push(row); await ctx.close();
  }
  return rows;
});
await check("보스 첫 화면", async () => {
  const rows = [];
  for (const chapter of ["CH01", "CH02", "CH03", "CH04", "CH05"]) {
    const save = fightAt(chapter, true); if (!save) continue;
    const { ctx, page } = await open({ save: save }); const shot = `boss_${chapter}.png`;
    await page.screenshot({ path: path.join(out, `boss_${chapter}_intro.png`) });
    const intro = page.getByText("누르면 바로 시작").first(); if (await intro.isVisible()) { await intro.click({ timeout: 5000 }).catch(() => undefined); await page.locator(".bp-card").first().waitFor({ state: "visible", timeout: 10000 }).catch(() => undefined); await page.waitForTimeout(1500); }
    await page.screenshot({ path: path.join(out, shot), fullPage: true });
    rows.push({ chapter, shot, text: (await page.locator("main").first().innerText()).replace(/\s+/g, " ").slice(0, 1200) }); await ctx.close();
  }
  return rows;
});
await check("깨진 저장", async () => {
  const rows = [];
  for (const [name, raw] of [["글자 깨짐", "{\"state\":{\"curr"], ["빈 상태", "{\"state\":{},\"version\":8}"]]) {
    const { ctx, page } = await open({ save: { raw, hand: null }, continueRun: false }); await page.waitForTimeout(3500); const shot = `broken_${rows.length}.png`; await page.screenshot({ path: path.join(out, shot) });
    rows.push({ name, shot, text: (await page.locator("body").innerText()).replace(/\s+/g, " ").slice(0, 500) }); await ctx.close();
  }
  return rows;
});
await check("오래된 저장 이어하기", async () => {
  const { ctx, page } = await open({ save: { raw: read(oldSave), hand: null } }); await page.screenshot({ path: path.join(out, "old_save.png") }); const row = await state(page); await ctx.close(); return { file: path.basename(path.dirname(path.dirname(oldSave))), ...row };
});
await check("망이 끊긴 채 진행", async () => {
  const save = pick("CHAPTER_MAP", "CH02"); const { ctx, page } = await open({ save }); await ctx.setOffline(true);
  await page.locator("button.map-node.reachable:not(.current)").first().click({ timeout: 6000 }).catch(() => undefined); await page.waitForTimeout(5000);
  const off = await state(page); const text = (await page.locator("body").innerText()).replace(/\s+/g, " ").slice(0, 600); await page.screenshot({ path: path.join(out, "offline.png") });
  await ctx.setOffline(false); await page.reload({ waitUntil: "domcontentloaded" }); await page.getByRole("button", { name: /작전 계속/ }).first().click({ timeout: 45000 }).catch(() => undefined); await page.waitForTimeout(3500);
  const back = await state(page); await ctx.close(); return { offline: { screen: off.screen, hours: off.hours, text }, onlineAgain: { screen: back.screen, hours: back.hours } };
});
await check("키보드", async () => {
  const save = pick("CHAPTER_MAP", "CH01"); const { ctx, page } = await open({ save }); const rows = [];
  for (let i = 0; i < 14; i += 1) { await page.keyboard.press("Tab"); rows.push(await page.evaluate(() => { const e = document.activeElement; const s = getComputedStyle(e); return `${(e.innerText || e.getAttribute("aria-label") || e.tagName).replace(/\s+/g, " ").trim().slice(0, 40)} | 테두리 ${s.outlineStyle !== "none" || s.boxShadow !== "none" ? "있음" : "없음"}`; })); }
  await ctx.close(); return rows;
});
await check("WebKit 아이폰 화면", async () => {
  const wk = await webkit.launch({ headless: true }); const rows = [];
  for (const screen of ["CHAPTER_MAP", "EVENT", "BATTLE", "RESULT"]) {
    const save = pick(screen); if (!save) continue;
    const { ctx, page } = await open({ save, engine: wk, ctxExtra: devices["iPhone 13"] }); const shot = `webkit_${screen}.png`; await page.screenshot({ path: path.join(out, shot) }); rows.push({ screen, shot, ...(await layout(page)) }); await ctx.close();
  }
  await wk.close(); return rows;
});
await chrome.close();
console.log("오류", pack.errors.length); process.exit(0);
