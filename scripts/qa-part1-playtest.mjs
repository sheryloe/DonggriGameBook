import fs from "node:fs/promises";
import { runSmokeFallback } from "./part1-no-playwright-qa.mjs";

let chromium = null;
let playwrightLoadError = null;
try {
  ({ chromium } = await import("playwright"));
} catch (error) {
  playwrightLoadError = error;
}

const baseUrl = process.argv[2] ?? "http://127.0.0.1:4175/";
const outDir = "output/part1-fix-qa";
const viewport = { width: 390, height: 844 };

await fs.mkdir(outDir, { recursive: true });

if (!chromium) {
  await runSmokeFallback({ outDir, error: playwrightLoadError });
  process.exit();
}

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport });
const issues = { consoleErrors: [], pageErrors: [], badResponses: [], failedRequests: [] };

page.on("console", (msg) => {
  if (msg.type() === "error") issues.consoleErrors.push(msg.text());
});
page.on("pageerror", (err) => issues.pageErrors.push(err.message));
page.on("requestfailed", (req) => issues.failedRequests.push({ url: req.url(), failure: req.failure()?.errorText }));
page.on("response", (res) => {
  if (res.status() >= 400) issues.badResponses.push({ status: res.status(), url: res.url() });
});

await page.goto(baseUrl, { waitUntil: "networkidle", timeout: 60000 });

for (let step = 0; step < 4; step += 1) {
  const screen = await page.evaluate(() => window.__part1Store?.getState?.().currentScreenId ?? null);
  if (!["PROLOGUE", "BRIEFING"].includes(screen)) break;
  const primary = page.locator("button.primary-action").first();
  if ((await primary.count()) === 0) break;
  await primary.click();
  await page.waitForTimeout(screen === "BRIEFING" ? 1700 : 500);
}
await page.screenshot({ path: `${outDir}/01-briefing-started.png`, fullPage: true });

await page.evaluate(() => window.__part1EventRunner.triggerEvent("EV_CH01_APPROACH"));
await page.waitForTimeout(1300);
await page.screenshot({ path: `${outDir}/02-event-before-choice.png`, fullPage: true });
const firstChoiceBox = await page.locator(".choice-card").first().boundingBox();

await page.locator(".choice-card").first().click();
await page.waitForTimeout(700);
const afterChoice = await page.evaluate(() => ({
  screen: window.__part1Store.getState().currentScreenId,
  eventId: window.__part1Store.getState().currentEventId,
  scrollY: window.scrollY,
  audio: window.__part1AudioDebug ?? null,
}));

await page.evaluate(async () => {
  await window.__part1EventRunner.enterChapter("CH01");
  window.__part1Store.getState().setScreen("CHAPTER_MAP");
});
await page.waitForTimeout(700);
await page.screenshot({ path: `${outDir}/03-map-mobile.png`, fullPage: true });
const mapBoxes = await page.locator(".map-node").evaluateAll((nodes) =>
  nodes.map((node) => {
    const r = node.getBoundingClientRect();
    return { text: node.textContent?.trim(), left: r.left, right: r.right, top: r.top, bottom: r.bottom };
  })
);

await page.evaluate(() => window.__part1EventRunner.triggerEvent("EV_CH01_BOSS_BROADCAST"));
await page.waitForTimeout(700);
await page.screenshot({ path: `${outDir}/04-battle-mobile.png`, fullPage: true });
const battleState = await page.evaluate(() => ({
  screen: window.__part1Store.getState().currentScreenId,
  scrollY: window.scrollY,
}));

await page.evaluate(() => window.__part1EventRunner.completeChapter());
await page.waitForTimeout(1900);
await page.screenshot({ path: `${outDir}/05-result-mobile.png`, fullPage: true });

const finalDebug = await page.evaluate(() => ({
  audio: window.__part1AudioDebug ?? null,
  narration: window.__part1NarrationDebug ?? null,
  voiceLine: window.__part1VoiceLineDebug ?? null,
  current: {
    currentChapterId: window.__part1Store.getState().currentChapterId,
    currentEventId: window.__part1Store.getState().currentEventId,
    currentScreenId: window.__part1Store.getState().currentScreenId,
  },
  resources: performance
    .getEntriesByType("resource")
    .map((entry) => entry.name)
    .filter((name) => /generated\/(audio|images)|\.mp4|video/i.test(name)),
}));

const summary = {
  issues,
  firstChoiceBox,
  afterChoice,
  battleState,
  mapOutOfBounds: mapBoxes.filter((box) => box.left < 0 || box.right > viewport.width),
  finalDebug,
};

await fs.writeFile(`${outDir}/result.json`, JSON.stringify(summary, null, 2), "utf8");

const result = {
  consoleErrors: issues.consoleErrors.length,
  pageErrors: issues.pageErrors.length,
  badResponses: issues.badResponses.length,
  failedRequests: issues.failedRequests.length,
  firstChoiceBottom: Math.round((firstChoiceBox?.y ?? 0) + (firstChoiceBox?.height ?? 0)),
  choiceSelects: finalDebug.audio?.choiceSelects ?? 0,
  ttsRequests: finalDebug.resources.filter((x) => x.includes("/generated/audio/tts/")).length,
  authoredVoiceStarts: finalDebug.narration?.authoredVoice ?? 0,
  browserTtsRequests: finalDebug.narration?.browserTts ?? 0,
  imageRequests: finalDebug.resources.filter((x) => x.includes("/generated/images/")).length,
  videoRequests: finalDebug.resources.filter((x) => /\.mp4|video/i.test(x)).length,
  mapOutOfBounds: summary.mapOutOfBounds.length,
  afterChoice,
  battleState,
  current: finalDebug.current,
};

const failReasons = [];
if (result.consoleErrors || result.pageErrors || result.badResponses || result.failedRequests) {
  failReasons.push("runtime issues detected");
}
if (!firstChoiceBox) {
  failReasons.push("first choice button was not rendered");
} else if (result.firstChoiceBottom > viewport.height) {
  failReasons.push(`first choice bottom ${result.firstChoiceBottom}px exceeds ${viewport.height}px viewport`);
}
if (result.mapOutOfBounds > 0) {
  failReasons.push(`map nodes out of ${viewport.width}px viewport: ${result.mapOutOfBounds}`);
}
if (afterChoice.screen !== "BATTLE") {
  failReasons.push(`choice did not transition to BATTLE: ${afterChoice.screen}`);
}
if (battleState.screen !== "BATTLE") {
  failReasons.push(`boss trigger did not transition to BATTLE: ${battleState.screen}`);
}
if ((finalDebug.audio?.choiceSelects ?? 0) < 1) {
  failReasons.push("choice select audio did not fire");
}
if ((finalDebug.audio?.failures ?? 0) > 0) {
  failReasons.push(`audio playback failures detected: ${finalDebug.audio.failures}`);
}
if (result.browserTtsRequests > 0) {
  failReasons.push(`browser speechSynthesis fallback must stay disabled, got ${result.browserTtsRequests}`);
}
if (result.imageRequests < 1) {
  failReasons.push("expected at least 1 generated image request");
}
if (finalDebug.current.currentScreenId !== "RESULT") {
  failReasons.push(`final screen is not RESULT: ${finalDebug.current.currentScreenId}`);
}

console.log(JSON.stringify({ ...result, pass: failReasons.length === 0, failReasons }, null, 2));

await browser.close();
if (failReasons.length > 0) {
  process.exitCode = 1;
}
