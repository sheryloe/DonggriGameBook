// r245 (USER-20261206-P1-R245-LARGE-TEXT-TERMS; postdeploy_check_r244.mjs with the r245 build folder and label as defaults): the five-minute check after a promotion. One address in, one line out (exit 0 = PASS, 1 = FAIL).
//   1. bundle  : the served index.html and every file of <buildDir>/assets are byte-identical to the build folder (sha256), and no asset is answered with text/html
//   2. label   : 설정 → 「만든 것 · 버전」 shows 「릴리스 <label>」
//   3. errors  : console errors, page errors, HTTP >= 400 and failed requests are 0 over the whole visit (a cancelled media request is counted apart, as 취소)
//   4. play    : a new browser goes title → prologue → briefing → the first scene (its title is read)
//   5. resume  : a reload shows the resume gate, 「작전 계속」 returns to the same scene
// It uses a new, empty browser profile every time, so it does not touch anybody's saved record. Chromium, 375x812.
// Usage: node tools/p1-lanes/measure/postdeploy_check_r245.mjs <url> [buildDir] [label] [outJson]
//   e.g. node tools/p1-lanes/measure/postdeploy_check_r245.mjs https://donggrolgamebook.pages.dev
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
const DEFAULT_BUILD_DIR = "F:/DonggriPlatform_Asset/staging/DonggrolGameBook/p1-production-builds/20261206-1413-lane-voice-b2/p1/2e9a8ab065a";
const [urlArg, buildDir = DEFAULT_BUILD_DIR, label = "r245", outJson = ""] = process.argv.slice(2);
if (!urlArg) { console.log("FAIL postdeploy: no address given (node postdeploy_check_r245.mjs <url> [buildDir] [label] [outJson])"); process.exit(1); }
const url = urlArg.endsWith("/") ? urlArg : `${urlArg}/`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sha = (buf) => createHash("sha256").update(buf).digest("hex");
const result = { url, buildDir, label, startedAt: new Date().toISOString(), bundle: null, version: null, errors: null, play: null, resume: null, problems: [] };
const problem = (text) => { result.problems.push(text); };

// 1. bundle
try {
  if (!fs.existsSync(path.join(buildDir, "index.html"))) throw new Error(`build folder has no index.html: ${buildDir}`);
  const get = async (rel) => { const res = await fetch(`${url}${rel}`, { cache: "no-store", headers: { "cache-control": "no-cache" } }); return { status: res.status, type: res.headers.get("content-type") ?? "", cache: res.headers.get("cache-control") ?? "", body: Buffer.from(await res.arrayBuffer()) }; };
  const index = await get("");
  const localIndex = fs.readFileSync(path.join(buildDir, "index.html"));
  const indexSame = index.status === 200 && sha(index.body) === sha(localIndex);
  const names = fs.readdirSync(path.join(buildDir, "assets")).filter((name) => fs.statSync(path.join(buildDir, "assets", name)).isFile()).sort();
  const referenced = [...index.body.toString("utf8").matchAll(/\/assets\/([A-Za-z0-9._-]+)/g)].map((m) => m[1]);
  const missingReferenced = referenced.filter((name) => !names.includes(name));
  const different = [];
  for (const name of names) {
    const served = await get(`assets/${name}`);
    if (served.status !== 200 || /text\/html/i.test(served.type) || sha(served.body) !== sha(fs.readFileSync(path.join(buildDir, "assets", name)))) different.push(`${name} (${served.status} ${served.type.split(";")[0]})`);
  }
  result.bundle = { indexSame, indexSha: sha(index.body).slice(0, 12), localIndexSha: sha(localIndex).slice(0, 12), indexCache: index.cache, assets: names.length, same: names.length - different.length, different, referenced: referenced.length, missingReferenced };
  if (!indexSame) problem(`index.html differs from the build folder (served ${result.bundle.indexSha}, build ${result.bundle.localIndexSha})`);
  if (different.length) problem(`assets differ: ${different.slice(0, 4).join(", ")}`);
  if (missingReferenced.length) problem(`index.html names assets the build folder does not have: ${missingReferenced.join(", ")}`);
} catch (error) { result.bundle = { error: String(error.message ?? error) }; problem(`bundle check failed: ${result.bundle.error}`); }

// 2-5. the page itself
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 375, height: 812 }, locale: "ko-KR" });
const page = await context.newPage();
const seen = { console: [], page: [], http: [], failed: [], cancelled: [] };
page.on("console", (m) => { if (m.type() === "error") seen.console.push(m.text().slice(0, 200)); });
page.on("pageerror", (e) => seen.page.push(String(e.message).slice(0, 200)));
page.on("response", (r) => { if (r.status() >= 400) seen.http.push(`${r.status()} ${r.url().slice(0, 140)}`); });
page.on("requestfailed", (r) => { const why = r.failure()?.errorText ?? ""; (/ERR_ABORTED/.test(why) && /\.(mp3|ogg|wav|m4a|webm)(\?|$)/i.test(r.url()) ? seen.cancelled : seen.failed).push(`${why} ${r.url().slice(0, 140)}`); });
const screenId = () => page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id") ?? null).catch(() => null);
const sceneTitle = () => page.evaluate(() => { const el = document.querySelector(".event-title"); if (!el) return ""; const clone = el.cloneNode(true); clone.querySelectorAll(".sr-only").forEach((x) => x.remove()); const text = (clone.textContent ?? "").replace(/\s+/g, " ").trim(); const half = text.slice(0, Math.floor(text.length / 2)).trim(); return half && text === `${half} ${half}` ? half : text; }).catch(() => "");
const press = async (locator) => { try { if ((await locator.count()) && (await locator.first().isVisible()) && (await locator.first().isEnabled())) { await locator.first().click({ timeout: 3000 }); return true; } } catch { /* the next tick tries again */ } return false; };
try {
  const t0 = Date.now();
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.waitForSelector(".part1-app", { timeout: 45000 });
  await sleep(1500);
  // 2. label (the settings button is on the title screen)
  try {
    await page.locator('[data-part1-settings-toggle="true"]').first().click({ timeout: 8000 });
    await page.locator('details[data-part1-credits="true"] > summary').first().click({ timeout: 8000 });
    await page.waitForSelector('[data-part1-version="true"]', { timeout: 8000 });
    const text = (await page.locator('[data-part1-version="true"]').first().innerText()).replace(/\s+/g, " ").trim();
    result.version = { text, ok: text.includes(`릴리스 ${label}`) };
    if (!result.version.ok) problem(`version line is 「${text}」, expected 「릴리스 ${label}」`);
    await page.keyboard.press("Escape").catch(() => {});
    if (await page.locator('[data-part1-player-settings="true"]').count()) await page.locator('[data-part1-settings-toggle="true"]').first().click({ timeout: 3000 }).catch(() => {});
    await sleep(400);
  } catch (error) { result.version = { error: String(error.message ?? error).slice(0, 160), ok: false }; problem("version line not found (설정 → 만든 것 · 버전)"); }
  // 4. to the first scene
  let title = ""; const trail = []; const deadline = Date.now() + 120000;
  while (Date.now() < deadline) {
    const screen = await screenId();
    if (trail.at(-1) !== screen) trail.push(screen);
    if (screen === "EVENT") { title = await sceneTitle(); if (title) break; }
    if (await press(page.locator('[role="dialog"] button'))) { await sleep(500); continue; }
    if (screen === "PROLOGUE" || screen === null) { if (await press(page.locator(".prologue-sequence__enter")) || await press(page.locator(".prologue-sequence__skip")) || await press(page.locator(".prologue-sequence__play"))) { await sleep(900); continue; } }
    if (screen === "BRIEFING") { if (await press(page.locator("button.primary-action:not([disabled])"))) { await sleep(900); continue; } }
    if (screen === "CHAPTER_MAP") { if (await press(page.locator('[data-map-open-current="true"]:not([disabled])'))) { await sleep(900); continue; } }
    await sleep(600);
  }
  result.play = { title, trail, seconds: Math.round((Date.now() - t0) / 100) / 10, ok: Boolean(title) };
  if (!title) problem(`the first scene did not open within 120 s (screens seen: ${trail.join(" > ")})`);
  // 5. resume
  if (title) {
    await sleep(1500);
    await page.reload({ waitUntil: "domcontentloaded", timeout: 45000 });
    await page.waitForSelector(".part1-app", { timeout: 45000 });
    let gate = false; let back = ""; let backScreen = null;
    for (let i = 0; i < 40; i += 1) {
      if (!gate && (await page.locator('[data-part1-resume-gate="true"]').count())) { gate = await press(page.getByRole("button", { name: /작전 계속/ })); }
      backScreen = await screenId();
      if (gate && backScreen === "EVENT") { back = await sceneTitle(); if (back) break; }
      await sleep(500);
    }
    result.resume = { gate, screen: backScreen, title: back, ok: gate && back === title };
    if (!result.resume.ok) problem(`resume: gate ${gate ? "shown" : "not shown"}, screen ${backScreen}, scene 「${back}」 (was 「${title}」)`);
  } else { result.resume = { ok: false, skipped: true }; }
  await sleep(800);
} catch (error) { problem(`page check failed: ${String(error.message ?? error).slice(0, 200)}`); }
await page.screenshot({ path: outJson ? outJson.replace(/\.json$/, ".png") : path.join(process.env.TEMP ?? ".", "postdeploy_check_r245.png") }).catch(() => {});
await browser.close();
result.errors = { console: seen.console.length, page: seen.page.length, http: seen.http.length, failed: seen.failed.length, cancelled: seen.cancelled.length, list: [...seen.console, ...seen.page, ...seen.http, ...seen.failed].slice(0, 10), cancelledList: seen.cancelled.slice(0, 5) };
if (seen.console.length + seen.page.length + seen.http.length + seen.failed.length > 0) problem(`errors: ${result.errors.list.slice(0, 3).join(" | ")}`);
result.pass = result.problems.length === 0;
if (outJson) fs.writeFileSync(outJson, JSON.stringify(result, null, 1));
const b = result.bundle ?? {};
console.log(`${result.pass ? "PASS" : "FAIL"} postdeploy ${label} ${url} | 번들 ${b.error ? "확인 실패" : `index ${b.indexSame ? "같음" : "다름"} · assets ${b.same}/${b.assets} 같음`} | 표기 「${result.version?.text ?? "-"}」 | 오류 console ${result.errors.console} · page ${result.errors.page} · http ${result.errors.http} · failed ${result.errors.failed} (취소 ${result.errors.cancelled}) | 첫 사건 「${result.play?.title ?? ""}」 ${result.play?.seconds ?? "-"}초 | 이어하기 ${result.resume?.ok ? "같은 사건으로 복귀" : "실패"}${result.pass ? "" : ` | 문제: ${result.problems.join(" ; ")}`}`);
process.exit(result.pass ? 0 : 1);
