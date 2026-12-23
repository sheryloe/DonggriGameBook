// r276: records written while the CH05 relay deadline was 14h, opened in the build where it is 18h. A deadline that had already closed must not open again or close twice; one still running gets the new limit.
// Usage: node resume_ch05_r276.mjs <url> <outDir>
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, outDir] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const TRAIL = "F:/temp/p1-r275/impl/run_last390/trail";
const files = fs.readdirSync(TRAIL).filter((name) => name.endsWith(".save.json"));
const trail = (index) => `${TRAIL}/${files.find((name) => Number(name.slice(0, 4)) === index)}`;
const CASES = [
  ["r270 CH05 start", "F:/temp/p1-r270/production/mirror390/save_CH05.json"],
  ["r275 preview CH05 start", "F:/temp/p1-r275/preview/mirror390/save_CH05.json"],
  ["r275 lobby, running", trail(176)],
  ["r275 garden, running", trail(180)],
  ["r275 loss screen", trail(182)],
  ["r275 closed, cooling", trail(188)],
  ["r275 closed, server hall", trail(195)],
  ["r275 ending", trail(211)],
];
const browser = await chromium.launch({ headless: true });
const rows = [];
for (const [name, file] of CASES) {
  const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
  const save = parsed.state ? parsed : parsed.save ?? parsed;
  const raw = JSON.stringify(save);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  const errors = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 160)); });
  page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 160)));
  await page.addInitScript((value) => {
    if (sessionStorage.getItem("__r276")) return;
    sessionStorage.setItem("__r276", "1");
    localStorage.setItem("donggri-part1-survival-save-v1", value);
    localStorage.setItem("donggri-part1-run-started-v1", "1790000000000");
    localStorage.setItem("part1-audio-mix-v1", JSON.stringify({ bgm: 0, sfx: 0, voice: 0 }));
  }, raw);
  const read = () => page.evaluate(() => { const s = window.__part1Store.getState(); return { screen: s.currentScreenId, spent: s.elapsedHours - s.chapterEnteredAt.CH05, flag: s.deadlineFlags.qt_ch05_relay ?? null, failed: s.failedQuestIds.filter((id) => id === "qt_ch05_relay").length, terminal: s.questTerminalStates.qt_ch05_relay ?? null, stats: { injury: s.stats.injury, noise: s.stats.noise, strain: s.stats["route.strain"], trust: s.stats["trust.npc_kim_ara"] } }; });
  const row = { name, before: { screen: save.state.currentScreenId, flag: save.state.deadlineFlags?.qt_ch05_relay ?? null, failed: (save.state.failedQuestIds ?? []).filter((id) => id === "qt_ch05_relay").length, spent: save.state.elapsedHours - save.state.chapterEnteredAt.CH05, strain: save.state.stats["route.strain"], terminal: save.state.questTerminalStates?.qt_ch05_relay ?? null } };
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => Boolean(window.__part1Store), null, { timeout: 60000 });
  const go = page.getByRole("button", { name: "작전 계속" });
  if (await go.count().catch(() => 0) || row.before.screen !== "RESULT") await go.click({ timeout: 45000 }).catch(() => undefined);
  await page.waitForTimeout(1500);
  row.opened = await read();
  row.text = await page.evaluate(() => [...new Set(document.body.innerText.split(/\n+/).map((line) => line.trim()).filter((line) => /중계|기한/u.test(line)))].slice(0, 12));
  await page.screenshot({ path: `${outDir}/${name.replace(/[^a-z0-9]+/giu, "_")}.png` });
  // Through a loss screen, then one move on: the state must stay the same.
  if (row.opened.screen === "DEADLINE_CONSEQUENCE") { await page.locator("button.primary-action").first().click(); await page.waitForTimeout(800); row.after = await read(); }
  if ((row.after ?? row.opened).screen === "CHAPTER_MAP" && (row.after ?? row.opened).flag === "expired") {
    await page.evaluate(() => { const s = window.__part1Store.getState(); window.__part1EventRunner.enterNode(s.currentNodeId === "PG-04" ? "PG-06" : s.currentNodeId); });
    await page.waitForTimeout(900);
    row.moved = await read();
  }
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => Boolean(window.__part1Store), null, { timeout: 60000 });
  await page.waitForTimeout(600);
  row.reloaded = await read();
  row.errors = errors;
  const states = [row.opened, row.after, row.moved, row.reloaded].filter(Boolean);
  const closedBefore = row.before.flag === "expired" || row.before.failed > 0;
  row.pass = errors.length === 0 && states.every((s) => s.failed <= 1 && (closedBefore ? s.flag === "expired" && s.failed === 1 && s.stats.strain === row.opened.stats.strain && JSON.stringify(s.terminal) === JSON.stringify(row.opened.terminal) : s.flag !== "expired" || s.spent >= 18));
  rows.push(row);
  console.log(JSON.stringify(row));
  await ctx.close();
}
await browser.close();
fs.writeFileSync(`${outDir}/resume.json`, JSON.stringify(rows, null, 1));
console.log(rows.every((row) => row.pass) ? "PASS" : "FAIL", rows.length);
