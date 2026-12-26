// r298 (copy of pair_pack_r290.mjs): adds the checks evaluators had to leave as 「미확인」 (missed deadline, lost fight, end of the run and the ways back, a scene whose picture was never loaded with the net cut,
//   axe on six screens, text at 200 %, the real press area of small inputs, the whole text of five endings). The map picture opens a map save without a stopped fight (it showed the fight).
//   Errors made by cutting the net are kept apart (errorsOffline), and the tool's own timer waits for the document. Both sites get the same steps; saves come from the same site's own run.
//   Usage: node pair_pack_r298.mjs <url> <outDir> <trailDir> <oldSave.json> [axe.min.js] [fiveDir]   fiveDir = driver output with one folder per ending, each with trail/.
// r290 (copy of pair_pack_r285.mjs): every release number in the pictures reads r---. Everything else is unchanged.
// r285 pair evaluation: the checks evaluators left as 「미확인」, done the same way on both sites. Usage: node pair_pack_r285.mjs <url> <outDir> <trailDir> <oldSave.json>
// trailDir = driver_r275 cfg.saveTrail output of the SAME site. Writes pack.json and pictures. It records what happened and does not judge.
import { chromium, webkit, devices } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";
const [url, out, trail, oldSave, axeFile, fiveDir] = process.argv.slice(2);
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
// A save on the map with a stopped fight opens that fight, so it is no picture of the map.
const fits = (screen, chapter) => files.filter((f) => inside.get(f).currentScreenId === screen && (!chapter || inside.get(f).currentChapterId === chapter) && !inside.get(f).interruptedFightEventId);
const pick = (screen, chapter) => { if (screen === "BATTLE") return fightAt(chapter, false); const hit = fits(screen, chapter); if (hit.length) return trailSave(hit[Math.floor(hit.length / 2)]); return pickElsewhere(screen, chapter); };
// A run can pass a screen without a save on it (r270 plain: no safehouse); then the same site's five ending runs are looked through, in name order.
const pickElsewhere = (screen, chapter) => { for (const d of fiveDir ? fs.readdirSync(fiveDir).sort() : []) { const dir = path.join(fiveDir, d, "trail"); if (!fs.existsSync(dir)) continue; for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".save.json")).sort()) { const raw = read(path.join(dir, f)), s = JSON.parse(raw).state; if (s.currentScreenId === screen && (!chapter || s.currentChapterId === chapter) && !s.interruptedFightEventId) return { file: d + "/" + f, raw, hand: null }; } } return null; };
const pack = { url, checks: {}, errors: [], errorsOffline: [] };
let now = "";
const chrome = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
async function open({ save = null, w = 390, h = 844, large = false, engine = chrome, ctxExtra = {}, continueRun = true } = {}) {
  const ctx = await engine.newContext({ ...ctxExtra, viewport: { width: w, height: h } });
  const page = await ctx.newPage();
  // cut = the net was cut by this tool: what fails then is not counted as an error of the game.
  const net = { cut: false }; const note = (text) => (net.cut ? pack.errorsOffline : pack.errors).push(`[${now}] ${text.slice(0, 200)}`);
  page.on("console", (m) => { if (m.type() === "error") note(m.text()); });
  page.on("pageerror", (e) => note(`page ${String(e.message)}`));
  await page.addInitScript(({ raw, hand, set, keys }) => {
    setInterval(() => { const root = document.body ?? document.documentElement; if (!root) return; const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const n = w.currentNode; if (/r2\d\d/.test(n.data)) n.data = n.data.replace(/r2\d\d/g, "r---"); } }, 100);
    if (sessionStorage.getItem("__pack")) return; sessionStorage.setItem("__pack", "1");
    localStorage.setItem(keys[2], set); if (raw) localStorage.setItem(keys[0], raw); if (hand) localStorage.setItem(keys[1], hand);
  }, { raw: save?.raw ?? null, hand: save?.hand ?? null, set: settings(large), keys: [KEY, HAND, SET] });
  await page.goto(url, { waitUntil: "domcontentloaded" });
  if (save && continueRun) { await page.getByRole("button", { name: /작전 계속/ }).first().click({ timeout: 45000 }).catch(() => undefined); await page.waitForTimeout(3500); }
  return { ctx, page, net };
}
const words = (page, max = 1500) => page.locator("body").innerText().then((s) => s.replace(/\s+/g, " ").trim().slice(0, max)).catch(() => "");
const snap = async (page, shot, full = false) => { if (full) { await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(400); } await page.screenshot({ path: path.join(out, shot), fullPage: full }).catch(() => undefined); return shot; };
const state = (page) => page.evaluate((key) => {
  const s = JSON.parse(localStorage.getItem(key) ?? "null")?.state;
  const t = (sel) => [...document.querySelectorAll(sel)].filter((e) => e.checkVisibility()).map((e) => e.innerText.replace(/\s+/g, " ").trim());
  return { screen: document.querySelector(".part1-app")?.getAttribute("data-screen-id") ?? null, stats: s?.stats ?? null, hours: s?.elapsedHours ?? null, chapter: s?.currentChapterId ?? null, cards: t(".bp-card"), kind: document.querySelector("[data-encounter-kind]")?.getAttribute("data-encounter-kind") ?? null, fight: s?.interruptedFightProgress ? { round: s.interruptedFightProgress.progress?.rounds, pressure: s.interruptedFightProgress.threatPressure, max: s.interruptedFightProgress.maxThreatPressure, used: s.interruptedFightProgress.progress?.used } : null };
}, KEY);
const layout = (page) => page.evaluate(() => {
  const vis = (el) => el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && el.getBoundingClientRect().width > 1;
  const act = [...document.querySelectorAll('button,a[href],summary,[role="button"],input,select')].filter(vis);
  // A box inside a label is pressed through the label: its press area is the label's.
  const area = (el) => { const all = [el, ...(el.labels ?? [])].map((e) => e.getBoundingClientRect()); return { w: Math.round(Math.max(...all.map((r) => r.width))), h: Math.round(Math.max(...all.map((r) => r.height))) }; };
  const throughLabel = act.filter((el) => el.labels?.length && (el.offsetWidth < 44 || el.offsetHeight < 44)).map((el) => `${el.tagName} ${el.offsetWidth}x${el.offsetHeight} → 누름 영역 ${area(el).w}x${area(el).h}`);
  const small = act.filter((el) => (el.labels?.length ? area(el).w < 44 || area(el).h < 44 : el.offsetWidth < 44 || el.offsetHeight < 44)).map((el) => `${(el.innerText || el.getAttribute("aria-label") || el.tagName).trim().slice(0, 24)} ${el.offsetWidth}x${el.offsetHeight}`);
  const unnamed = act.filter((el) => !(el.innerText || el.getAttribute("aria-label") || el.getAttribute("title") || el.labels?.length)).length;
  return { overflowX: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth, controls: act.length, small, throughLabel, unnamed, pageHeight: document.documentElement.scrollHeight, words: document.body.innerText.replace(/\s/g, "").length };
});
// ONLY=<name> repeats one check and keeps the others already in pack.json.
if (process.env.ONLY) Object.assign(pack, JSON.parse(read(path.join(out, "pack.json"))));
async function check(name, run) { if (process.env.ONLY && process.env.ONLY !== name) return; now = name; pack.errors = pack.errors.filter((e) => !e.startsWith(`[${name}]`)); pack.errorsOffline = (pack.errorsOffline ?? []).filter((e) => !e.startsWith(`[${name}]`)); try { pack.checks[name] = await run(); } catch (e) { pack.checks[name] = { failed: String(e.message).split("\n")[0] }; } fs.writeFileSync(path.join(out, "pack.json"), JSON.stringify(pack, null, 1)); console.log(name, "done"); }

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
      await page.screenshot({ path: path.join(out, shot) }); const seen = (await state(page)).screen; rows.push({ wanted: screen, screen: seen, ...(seen === screen ? {} : { otherScreen: true }), w, large, shot, ...(await layout(page)) }); await ctx.close();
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
    const intro = page.getByText(/누르면 (바로 )?시작/).first(); await page.locator(".bp-card:visible").or(intro).first().waitFor({ state: "visible", timeout: 20000 }).catch(() => undefined); if (await intro.isVisible()) { await intro.click({ timeout: 5000 }).catch(() => undefined); await page.locator(".bp-card").first().waitFor({ state: "visible", timeout: 10000 }).catch(() => undefined); await page.waitForTimeout(1500); }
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
  const save = pick("CHAPTER_MAP", "CH02"); const { ctx, page, net } = await open({ save }); const missed = new Set(); const steps = [];
  page.on("requestfailed", (r) => { if (net.cut && (r.resourceType() === "image" || /\.(webp|png|jpe?g|avif)(\?|$)/.test(r.url()))) missed.add(new URL(r.url()).pathname.split("/").pop()); });
  const before = await state(page); net.cut = true; await ctx.setOffline(true);
  // Moves and scenes, at most twelve presses, until a scene asks for a picture this page never had.
  for (let i = 0; i < 12 && !missed.size; i += 1) {
    const s = (await state(page)).screen; const skip = page.locator(".event-reveal-skip").first(); if (await skip.isVisible().catch(() => false)) await skip.click({ timeout: 2000 }).catch(() => undefined);
    const way = s === "CHAPTER_MAP" ? page.locator("button.map-node.reachable:not(.current)") : s === "BATTLE" ? page.locator(".bp-card:not([disabled])") : page.locator("main button:not([disabled]):visible");
    const label = (await way.first().innerText({ timeout: 3000 }).catch(() => "")).replace(/\s+/g, " ").slice(0, 60); await way.first().click({ timeout: 6000 }).catch(() => undefined); await page.waitForTimeout(4000); steps.push({ screen: s, pressed: label });
  }
  await page.waitForTimeout(2500); const off = await state(page); const text = await words(page, 900); await snap(page, "offline.png");
  const seen = await page.evaluate(() => ({ brokenImages: [...document.images].filter((i) => i.checkVisibility() && i.complete && !i.naturalWidth).length, notice: [...document.querySelectorAll("[role=status],[role=alert],[aria-live]")].filter((e) => e.checkVisibility()).map((e) => e.innerText.replace(/\s+/g, " ").trim()).filter((s) => /연결|오프라인|인터넷|네트워크|그림/.test(s)).slice(0, 5) }));
  await ctx.setOffline(false); await page.reload({ waitUntil: "domcontentloaded" }); await page.getByRole("button", { name: /작전 계속/ }).first().click({ timeout: 45000 }).catch(() => undefined); await page.waitForTimeout(3500); net.cut = false;
  const back = await state(page); await snap(page, "offline_back.png"); await ctx.close();
  return { before: { screen: before.screen, hours: before.hours }, steps, picturesNotLoaded: [...missed].slice(0, 12), offline: { screen: off.screen, hours: off.hours, shot: "offline.png", ...seen, text }, onlineAgain: { screen: back.screen, hours: back.hours, shot: "offline_back.png" } };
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
await check("기한을 놓친 화면", async () => {
  // The clock of a map save is put to one hour before the end of the running deadline; the move is the player's own press.
  const rows = [];
  for (const chapter of ["CH01", "CH02", "CH03", "CH05"]) {
    let hit = null;
    for (const f of fits("CHAPTER_MAP", chapter)) {
      const { ctx, page } = await open({ save: trailSave(f) }); const left = await page.evaluate(() => { const hud = document.querySelector("header")?.innerText ?? ""; const m = hud.replace(/\s+/g, " ").match(/기한 (\d+)시간/); return m ? Number(m[1]) : null; }); await ctx.close();
      if (left !== null && left >= 1) { hit = { f, left }; break; }
    }
    if (!hit) { rows.push({ chapter, missing: "기한이 도는 지도 저장이 없음" }); continue; }
    const whole = JSON.parse(read(path.join(trail, hit.f))); whole.state.elapsedHours += hit.left - 1;
    const { ctx, page } = await open({ save: { raw: JSON.stringify(whole), hand: null } }); const row = { chapter, save: hit.f, hoursPutForward: hit.left - 1, before: await words(page, 260) }; await snap(page, `deadline_${chapter}_0_map.png`);
    for (let i = 0; i < 3; i += 1) { await page.locator("button.map-node.reachable:not(.current)").first().click({ timeout: 6000 }).catch(() => undefined); await page.waitForTimeout(3500); if (!["CHAPTER_MAP"].includes((await state(page)).screen)) break; }
    row.screen = (await state(page)).screen; row.text = await words(page, 1500); row.shot = await snap(page, `deadline_${chapter}_1_missed.png`, true);
    if (await page.locator(".deadline-consequence-screen").count()) { await page.locator(".deadline-consequence-screen button").last().click({ timeout: 5000 }).catch(() => undefined); await page.waitForTimeout(3500); row.next = { screen: (await state(page)).screen, text: await words(page, 700), shot: await snap(page, `deadline_${chapter}_2_next.png`) }; }
    rows.push(row); await ctx.close();
  }
  return rows;
});
// The dice are fixed only while a card is pressed: outcome roll = the worst, fatal roll as given.
const worst = (page, fatal) => page.evaluate((f) => { let n = 0; Math.random = () => [0.9999, 0.5, f][n++ % 3]; }, fatal);
const playOut = async (page) => { await page.locator(".bp-card:not([disabled])").first().waitFor({ state: "visible", timeout: 15000 }).catch(() => undefined); for (let i = 0; i < 30; i += 1) { const card = page.locator(".bp-card:not([disabled])").first(); if (!(await card.isVisible().catch(() => false))) { await page.waitForTimeout(1200); if (!(await card.isVisible().catch(() => false))) return i; } await card.click({ timeout: 4000 }).catch(() => undefined); await page.waitForTimeout(2200); } return 30; };
await check("전투에서 진 화면", async () => {
  const rows = [];
  for (const chapter of ["CH01", "CH04"]) {
    const save = fightAt(chapter, false); if (!save) { rows.push({ chapter, missing: true }); continue; }
    const { ctx, page } = await open({ save }); await worst(page, 0); const presses = await playOut(page);
    const row = { chapter, save: save.file, how: "눈금을 실패와 치명으로 고정", presses, screen: (await state(page)).screen, text: await words(page, 1500), shot: await snap(page, `lost_${chapter}_1.png`, true) };
    for (let i = 0; i < 4 && (await state(page)).screen === "BATTLE"; i += 1) { const on = page.getByRole("button", { name: /^다음으로/ }).first(); if (await on.isVisible().catch(() => false)) await on.click({ timeout: 4000 }).catch(() => undefined); else await page.mouse.click(195, 420); await page.waitForTimeout(2500); }
    row.next = { screen: (await state(page)).screen, text: await words(page, 900), shot: await snap(page, `lost_${chapter}_2_next.png`) }; rows.push(row); await ctx.close();
  }
  return rows;
});
await check("기록이 끝난 화면과 다시 시작", async () => {
  const rows = [];
  for (const [name, chapter, boss, way] of [["보통 싸움 → 이어서", "CH02", false, "back"], ["보스 → 이어서", "CH03", true, "back"], ["보통 싸움 → 새 기록", "CH02", false, "fresh"]]) {
    const save = fightAt(chapter, boss); if (!save) { rows.push({ name, missing: true }); continue; }
    const whole = JSON.parse(save.raw); whole.state.stats.injury = 97; const { ctx, page } = await open({ save: { raw: JSON.stringify(whole), hand: null } });
    const intro = page.getByText(/누르면 (바로 )?시작/).first(); await page.locator(".bp-card:visible").or(intro).first().waitFor({ state: "visible", timeout: 20000 }).catch(() => undefined); if (await intro.isVisible().catch(() => false)) { await intro.click({ timeout: 5000 }).catch(() => undefined); await page.waitForTimeout(2500); }
    await worst(page, 0.9999); await playOut(page); for (let i = 0; i < 5 && (await state(page)).screen === "BATTLE"; i += 1) { await page.mouse.click(195, 420); await page.waitForTimeout(2500); }
    const tag = `end_${rows.length}`; const row = { name, save: save.file, how: "부상 97에서 눈금을 실패로 고정", pages: [] }; const add = async (step) => row.pages.push({ step, screen: (await state(page)).screen, text: await words(page, 1500), shot: await snap(page, `${tag}_${row.pages.length}.png`, true) });
    await add("끝난 직후");
    if ((await state(page)).screen === "FAILURE") {
      await page.locator("main button.primary-action").first().click({ timeout: 5000 }).catch(() => undefined); await page.waitForTimeout(1500); await add("고르기");
      row.buttons = await page.locator("main button:visible").allInnerTexts();
      if (way === "back") { await page.locator("main button.primary-action").first().click({ timeout: 5000 }).catch(() => undefined); await page.waitForTimeout(4000); await add("첫 단추를 누른 뒤"); }
      else { await page.getByRole("button", { name: /새 기록/ }).last().click({ timeout: 5000 }).catch(() => undefined); await page.waitForTimeout(1500); await add("새 기록을 누른 뒤"); const sure = page.locator("[data-failure-wipe-confirm]").first(); if (await sure.isVisible().catch(() => false)) { await sure.click({ timeout: 5000 }).catch(() => undefined); await page.waitForTimeout(4000); await add("한 번 더 누른 뒤"); } }
    }
    rows.push(row); await ctx.close();
  }
  return rows;
});
const SIX = ["TITLE", "CHAPTER_MAP", "EVENT", "BATTLE", "SAFEHOUSE", "RESULT"];
await check("axe 여섯 화면", async () => {
  if (!axeFile) return { skipped: "axe.min.js 를 받지 못함" }; const source = read(axeFile); const rows = [];
  for (const screen of SIX) {
    const save = screen === "TITLE" ? null : pick(screen); if (!save && screen !== "TITLE") { rows.push({ screen, missing: true }); continue; }
    const { ctx, page } = await open({ save }); if (!save) await page.waitForTimeout(3500); await page.evaluate(source);
    const found = await page.evaluate(async () => { const r = await window.axe.run(document, { resultTypes: ["violations", "incomplete"] }); const row = (v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, sample: v.nodes.slice(0, 3).map((x) => x.target.join(" ")) }); return { passes: r.passes.length, violations: r.violations.map(row), incomplete: r.incomplete.map(row) }; });
    rows.push({ screen, seen: (await state(page)).screen, ...found }); await ctx.close();
  }
  return rows;
});
await check("글자 200%", async () => {
  const rows = [];
  for (const screen of SIX) {
    const save = screen === "TITLE" ? null : pick(screen); if (!save && screen !== "TITLE") { rows.push({ screen, missing: true }); continue; }
    const { ctx, page } = await open({ save }); if (!save) await page.waitForTimeout(3500);
    const grown = await page.evaluate(async () => { const all = [...document.querySelectorAll("body *")].filter((e) => e.checkVisibility() && [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim())); const was = all.map((e) => parseFloat(getComputedStyle(e).fontSize)); document.documentElement.style.setProperty("font-size", `${parseFloat(getComputedStyle(document.documentElement).fontSize) * 2}px`, "important"); await new Promise((r) => setTimeout(r, 800)); const is = all.map((e, i) => (e.isConnected ? parseFloat(getComputedStyle(e).fontSize) / was[i] : 2)); return { texts: all.length, grewBy19: is.filter((x) => x >= 1.9).length }; });
    await page.waitForTimeout(800); const cut = await page.evaluate(() => [...document.querySelectorAll("body *")].filter((e) => e.checkVisibility() && [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && /hidden|clip/.test(getComputedStyle(e).overflow) && (e.scrollWidth > e.clientWidth + 2 || e.scrollHeight > e.clientHeight + 2) && e.clientWidth > 2).map((e) => e.innerText.replace(/\s+/g, " ").slice(0, 40)).slice(0, 12));
    rows.push({ screen, seen: (await state(page)).screen, how: "바탕 글자 크기를 두 배로 바꿈", ...grown, cutTexts: cut, ...(await layout(page)), shot: await snap(page, `text200_${screen}.png`, true) }); await ctx.close();
  }
  return rows;
});
await check("작은 대상의 누름 영역", async () => {
  // Opens the two places with small boxes (the path picker, the settings) and presses the far corner of each label, outside the drawn box: does the box change?
  const rows = [];
  for (const [where, save, openIt] of [["지도의 노리는 길 고르기", pick("CHAPTER_MAP", "CH02"), async (page) => page.locator("details.route-goal__fold > summary, .route-goal summary").first().click({ timeout: 6000 })], ["설정", pick("CHAPTER_MAP", "CH02"), async (page) => page.getByRole("button", { name: /^설정/ }).first().click({ timeout: 6000 })]]) {
    if (!save) continue; const { ctx, page } = await open({ save }); const opened = await openIt(page).then(() => true).catch((e) => String(e.message).split("\n")[0]); await page.waitForTimeout(1200);
    const boxes = page.locator("input[type=checkbox]:visible,input[type=radio]:visible"); const n = await boxes.count(); if (!n) rows.push({ where, opened, boxes: 0 });
    for (let i = 0; i < Math.min(n, 6); i += 1) {
      const box = boxes.nth(n - 1 - i); await box.scrollIntoViewIfNeeded().catch(() => undefined);
      const at = await box.evaluate((e) => { const l = e.labels?.[0] ?? e; l.scrollIntoView({ block: "center" }); const r = l.getBoundingClientRect(); return { label: (l.innerText ?? "").replace(/\s+/g, " ").slice(0, 40), drawn: `${e.offsetWidth}x${e.offsetHeight}`, area: `${Math.round(r.width)}x${Math.round(r.height)}`, x: r.right - 5, y: r.bottom - 5, was: e.checked, disabled: e.disabled }; });
      await page.mouse.click(at.x, at.y); await page.waitForTimeout(500); const is = await box.isChecked().catch(() => null); const { x, y, was, ...row } = at; rows.push({ where, ...row, changedByCornerPress: at.disabled ? "닫힌 칸" : is !== null && is !== was });
    }
    await snap(page, `small_${rows.length}.png`); await ctx.close();
  }
  return rows;
});
await check("다섯 결말의 글", async () => {
  if (!fiveDir) return { skipped: "결말 폴더를 받지 못함" }; const rows = []; let all = "# 다섯 결말 화면의 글 (접힌 칸을 모두 편 상태)\n";
  for (const name of fs.readdirSync(fiveDir).filter((d) => fs.existsSync(path.join(fiveDir, d, "trail"))).sort()) {
    const dir = path.join(fiveDir, name, "trail"); const last = fs.readdirSync(dir).filter((f) => /_RESULT_CH05\.save\.json$/.test(f)).sort().pop(); if (!last) { rows.push({ name, missing: true }); all += `\n## ${name}\n(끝까지 간 저장이 없음)\n`; continue; }
    const { ctx, page } = await open({ save: { raw: read(path.join(dir, last)), hand: null } }); await page.waitForTimeout(3000);
    const shot = await snap(page, `ending_${name}.png`, true); await page.evaluate(() => { for (const d of document.querySelectorAll("details")) d.open = true; }); await page.waitForTimeout(1500);
    const text = (await page.locator("main").first().innerText()).replace(/r2\d\d/g, "r---").replace(/\n{3,}/g, "\n\n").trim(); const seen = (await state(page)).screen; await snap(page, `ending_${name}_open.png`, true);
    rows.push({ name, screen: seen, title: (await page.locator("h1").first().innerText().catch(() => "")).trim(), letters: text.replace(/\s/g, "").length, shot }); all += `\n## ${name}\n\n${text}\n`; await ctx.close();
  }
  fs.writeFileSync(path.join(out, "endings.md"), all); return { file: "endings.md", rows };
});
await chrome.close();
console.log("망을 끊은 시험의 오류(게임 오류에 넣지 않음)", pack.errorsOffline.length);
console.log("오류", pack.errors.length); process.exit(0);
