import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const require = createRequire(path.join(root, "package.json"));
const { chromium } = require("playwright");
const baseUrl = process.argv.find((value) => /^https?:/u.test(value)) ?? "http://127.0.0.1:5194/";
const outDir = process.env.P1_UI_ONLY_OUT_DIR ?? path.join(root, "output", "part1-ui-only-closure");
const minimums = Object.freeze({ completions: 3, choicesPerCompletion: 20, battlesPerCompletion: 8, mapClicksPerCompletion: 10, mapReloadClicks: 3, chapterResults: 4, offlineClicks: 1 });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const norm = (value) => String(value ?? "").replace(/\s+/gu, " ").trim();
const shown = async (locator) => (await locator.count()) > 0 && locator.first().isVisible().catch(() => false);

async function sourceFingerprint() {
  const roots = ["apps/part1/src", "packages/app-runtime/src", "private/content"];
  const files = [];
  async function walk(relative) {
    const entries = await readdir(path.join(root, relative), { withFileTypes: true });
    for (const entry of entries) {
      const child = path.posix.join(relative.replaceAll("\\", "/"), entry.name);
      if (entry.isDirectory()) await walk(child);
      else if (entry.isFile()) files.push(child);
    }
  }
  for (const relative of roots) await walk(relative);
  files.sort();
  const digest = createHash("sha256");
  for (const relative of files) {
    digest.update(relative, "utf8");
    digest.update("\0");
    digest.update(await readFile(path.join(root, relative)));
    digest.update("\0");
  }
  return { roots, files: files.length, sha256: digest.digest("hex") };
}

async function server() {
  try { if ((await fetch(baseUrl, { signal: AbortSignal.timeout(1200) })).ok) return null; } catch {}
  const url = new URL(baseUrl);
  if (!["127.0.0.1", "localhost"].includes(url.hostname)) throw new Error(`nonlocal_server_refused:${baseUrl}`);
  const child = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "--config", "apps/part1/vite.config.ts", "--host", url.hostname, "--port", url.port, "--strictPort"], { cwd: root, windowsHide: true, stdio: "ignore" });
  for (let i = 0; i < 120; i += 1) { try { if ((await fetch(baseUrl)).ok) return child; } catch {} await sleep(250); }
  throw new Error("vite_start_timeout");
}

async function click(locator, timeout = 15000) {
  const until = Date.now() + timeout;
  let last;
  while (Date.now() < until) {
    try { await locator.first().click({ timeout: Math.min(1500, until - Date.now()) }); return true; }
    catch (error) { last = error; await sleep(50); }
  }
  throw last ?? new Error("click_timeout");
}

async function start(page) {
  await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 60000 });
  if (await shown(page.getByRole("button", { name: "처음부터 다시", exact: true }))) {
    await click(page.getByRole("button", { name: "처음부터 다시", exact: true }));
    // r89: the reset asks once before wiping the record.
    await click(page.getByRole("button", { name: "기록 지우고 처음부터", exact: true }));
  }
  await click(page.getByRole("button", { name: "기록 재생", exact: true }), 60000);
  if (await shown(page.getByRole("button", { name: "소리 없이 계속", exact: true }))) await click(page.getByRole("button", { name: "소리 없이 계속", exact: true }), 2000).catch(() => false);
  const skip = page.locator(".prologue-sequence__skip");
  const enter = page.getByRole("button", { name: "여의도 기록선에 진입", exact: true });
  for (let i = 0; i < 200 && !await shown(skip) && !await shown(enter); i += 1) await sleep(100);
  if (await shown(skip)) await click(skip);
  await click(page.getByRole("button", { name: "여의도 기록선에 진입", exact: true }));
  await click(page.getByRole("button", { name: "작전 지역 진입", exact: true }));
}

async function eventClick(page, result, mode) {
  const outcome = page.locator('[data-testid="outcome-progression-control"]');
  const choices = page.locator("nav[aria-label='현장 선택'] button.choice-card:not([disabled])");
  for (let i = 0; i < 150; i += 1) { if (!await shown(page.locator(".event-screen"))) return; if (await shown(outcome) || await shown(choices)) break; await sleep(100); }
  if (await shown(outcome)) { if (await click(outcome, 12000).catch(() => false)) result.outcomes += 1; return; }
  const texts = await choices.allTextContents();
  if (!texts.length) {
    const heading = norm(await page.locator(".event-screen h1, .event-screen h2").first().innerText().catch(() => ""));
    throw new Error(`event_has_no_visible_progression:${result.id}:heading=${heading}`);
  }
  const index = mode === "last" || (mode === "alternating" && result.choices % 2 === 1) ? texts.length - 1 : 0;
  if (await choices.nth(index).click({ timeout: 2000 }).then(() => true).catch(() => false)) result.choices += 1;
}

async function battleClick(page, result) {
  const buttons = page.locator(".encounter-buttons button:not([disabled])");
  for (let i = 0; i < 100 && await buttons.count() === 0; i += 1) { if (!await shown(page.locator(".battle-screen"))) return; await sleep(100); }
  const texts = await buttons.allTextContents();
  let best = 0; let chance = -1;
  texts.forEach((text, index) => { const value = Number(text.match(/성공\s*(\d+)%/u)?.[1] ?? 0); if (value > chance) { chance = value; best = index; } });
  if (texts.length && await buttons.nth(best).click({ timeout: 2000 }).then(() => true).catch(() => false)) result.battles += 1;
}

async function snapshot(page) {
  await click(page.getByRole("button", { name: "보관함", exact: true }));
  const inventory = page.getByRole("dialog", { name: "회수 물자" });
  const names = await inventory.locator(".inventory-item-card .item-name").allTextContents();
  const quantities = await inventory.locator(".inventory-item-card .item-qty").allTextContents();
  const inventoryState = { summary: norm(await inventory.locator(".result-stats").innerText()), items: names.map((name, index) => `${norm(name)}:${norm(quantities[index])}`).sort() };
  await click(inventory.getByRole("button", { name: "닫기", exact: true }));
  await click(page.getByRole("button", { name: "내 정보", exact: true }));
  const stats = page.getByRole("dialog", { name: "내 정보" });
  const state = { heading: norm(await page.locator("main h1").first().innerText()), inventory: inventoryState, stats: norm(await stats.innerText()) };
  if (!/퀘스트/u.test(state.stats) || !/관계망/u.test(state.stats)) throw new Error("quest_or_relationship_ui_missing");
  await click(stats.getByRole("button", { name: "닫기", exact: true }));
  return state;
}

async function run(browser, id, mode, stopAfterMap = false) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const page = await context.newPage();
  const result = { id, mode, rng: "browser-native", choices: 0, outcomes: 0, battles: 0, mapClicks: 0, currentExitClicks: 0, mapVisits: {}, chapterResults: 0, reload: null, ending: null, pageErrors: [] };
  page.on("pageerror", (error) => result.pageErrors.push(String(error)));
  try {
    await start(page);
    for (let step = 0; step < 800; step += 1) {
      if (step > 0 && step % 25 === 0) console.log(JSON.stringify({ heartbeat: { id, step, choices: result.choices, outcomes: result.outcomes, battles: result.battles, mapClicks: result.mapClicks, chapterResults: result.chapterResults } }));
      if (await shown(page.locator(".failure-screen"))) throw new Error(`failure_screen:${id}`);
      if (await shown(page.locator(".battle-screen"))) await battleClick(page, result);
      else if (await shown(page.locator(".event-screen"))) await eventClick(page, result, mode);
      else if (await shown(page.locator(".result-screen"))) {
        await sleep(1300);
        if (await shown(page.locator('[data-testid="part1-ending-closing-scene"]'))) { result.ending = norm(await page.locator(".result-screen h1").first().innerText()); break; }
        const repair = page.getByRole("button", { name: "지도에서 보완", exact: true });
        if (stopAfterMap && await shown(repair)) await click(repair); else { result.chapterResults += 1; await click(page.locator(".result-cta-row button.primary-action")); }
      } else if (await shown(page.locator(".map-screen"))) {
        if (!result.reload && result.mapClicks >= 3) { const before = await snapshot(page); await page.reload({ waitUntil: "domcontentloaded" }); await click(page.getByRole("button", { name: "작전 계속", exact: true }), 30000); const after = await snapshot(page); result.reload = { before, after, exact: JSON.stringify(before) === JSON.stringify(after) }; }
        const nodes = page.locator("button.map-node:not([disabled]):not(.current)");
        if (await nodes.count()) {
          const labels = [];
          for (let index = 0; index < await nodes.count(); index += 1) labels.push(await nodes.nth(index).getAttribute("title") ?? await nodes.nth(index).innerText());
          const ranked = labels.map((label, index) => ({ label: norm(label), index, visits: result.mapVisits[norm(label)] ?? 0 })).sort((a, b) => a.visits - b.visits || (mode === "last" ? b.index - a.index : a.index - b.index));
          const selected = ranked[0];
          await nodes.nth(selected.index).click(); result.mapVisits[selected.label] = selected.visits + 1; result.mapClicks += 1; await sleep(450);
        }
        else {
          if (stopAfterMap && result.mapClicks >= minimums.mapReloadClicks && result.reload?.exact) break;
          else {
            const heading = norm(await page.locator(".map-screen h1").first().innerText().catch(() => ""));
            const status = norm(await page.locator(".map-screen .status-chip").allInnerTexts().catch(() => []));
            const current = page.locator("button.map-node.current:not([disabled])");
            if (await shown(current) && /탈출 경로 준비 완료/u.test(status)) {
              await current.first().click();
              result.currentExitClicks += 1;
              await sleep(450);
            } else throw new Error(`map_has_no_forward_node:${id}:heading=${heading}:status=${status}`);
          }
        }
      } else if (await shown(page.getByRole("button", { name: "작전 지역 진입", exact: true }))) await click(page.getByRole("button", { name: "작전 지역 진입", exact: true }), 2000).catch(() => false);
      else if (await shown(page.getByRole("button", { name: "기록을 묶고 계속 이동", exact: true }))) await click(page.getByRole("button", { name: "기록을 묶고 계속 이동", exact: true }), 2000).catch(() => false);
      else if (await shown(page.locator(".safehouse-screen"))) await click(page.getByRole("button", { name: "지도로 나가기", exact: true }));
      else await sleep(100);
      if (stopAfterMap && result.mapClicks >= minimums.mapReloadClicks && result.reload?.exact) break;
      await sleep(40);
    }
    result.pass = stopAfterMap
      ? result.mapClicks >= minimums.mapReloadClicks && result.reload?.exact === true && result.pageErrors.length === 0
      : Boolean(result.ending) && result.choices >= minimums.choicesPerCompletion && result.battles >= minimums.battlesPerCompletion && result.mapClicks >= minimums.mapClicksPerCompletion && result.chapterResults >= minimums.chapterResults && result.reload?.exact === true && result.pageErrors.length === 0;
    return result;
  } finally { await context.close(); }
}

async function network(browser) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  let mediaAborts = 0;
  await context.route("**/*", async (route) => { const request = route.request(); if (["image", "media"].includes(request.resourceType()) || /\.(?:png|jpe?g|webp|gif|svg|mp3|wav|ogg)(?:[?#]|$)/iu.test(request.url())) { mediaAborts += 1; await route.abort(); } else await route.continue(); });
  const page = await context.newPage(); let offlineClicks = 0; const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(String(error)));
  try { await start(page); await context.setOffline(true); const choice = page.locator("nav[aria-label='현장 선택'] button.choice-card:not([disabled])").first(); for (let i = 0; i < 100 && !await shown(choice); i += 1) await sleep(100); if (await shown(choice)) { await choice.click(); offlineClicks += 1; } const playableOffline = await shown(page.locator(".event-screen, .battle-screen, .map-screen, .result-screen")); await context.setOffline(false); await context.unroute("**/*"); await page.reload({ waitUntil: "domcontentloaded" }); await click(page.getByRole("button", { name: "작전 계속", exact: true }), 30000); const reconnected = await shown(page.getByRole("button", { name: "보관함", exact: true })); return { mediaAborts, offlineClicks, playableOffline, reconnected, pageErrors, pass: mediaAborts > 0 && offlineClicks >= minimums.offlineClicks && playableOffline && reconnected && pageErrors.length === 0 }; }
  finally { await context.close(); }
}

const startedAt = new Date();
const attemptId = `step18-ui-only-${startedAt.toISOString().replace(/[-:.TZ]/gu, "")}`;
const child = await server(); const browser = await chromium.launch({ headless: true });
try {
  await mkdir(outDir, { recursive: true });
  const completions = [];
  const policies = ["first", "last", "alternating"];
  for (let index = 0; index < minimums.completions; index += 1) {
    completions.push(await run(browser, `completion-${index + 1}`, policies[index]));
    console.log(JSON.stringify({ progress: completions.at(-1) }));
  }
  const mapReload = await run(browser, "map-reload", "last", true);
  const mediaOfflineReconnect = await network(browser);
  const source = await readFile(new URL(import.meta.url), "utf8");
  const forbidden = ["window." + "__part1", "page." + "evaluate(", "locator." + "evaluate(", ".addInit" + "Script(", ".expose" + "Function(", ".evaluate" + "Handle(", ".$" + "eval(", ".$$" + "eval("];
  const sourceContract = { forbidden, matches: forbidden.filter((token) => source.includes(token)), allowedInstrumentation: ["context.route: media blackout lane only"] };
  const runnerSha256 = createHash("sha256").update(source).digest("hex");
  const report = { schema: "donggrol.p1_step18_ui_only_closure.v3", attemptId, generatedAt: new Date().toISOString(), durationMs: Date.now() - startedAt.getTime(), baseUrl, runnerSha256, sourceFingerprint: await sourceFingerprint(), minimums, routePolicies: policies, completions, mapReload, mediaOfflineReconnect, sourceContract, pass: completions.length === minimums.completions && completions.every((item) => item.pass) && mapReload.pass && mediaOfflineReconnect.pass && sourceContract.matches.length === 0 };
  await writeFile(path.join(outDir, "report.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
  console.log(JSON.stringify({ pass: report.pass, completions: completions.map(({ id, choices, battles, chapterResults, ending, pass }) => ({ id, choices, battles, chapterResults, ending, pass })), mapReload: { mapClicks: mapReload.mapClicks, reloadExact: mapReload.reload?.exact, pass: mapReload.pass }, mediaOfflineReconnect, sourceContract }, null, 2));
  if (!report.pass) process.exitCode = 1;
} finally { await browser.close(); child?.kill(); }
