import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const baseUrl = process.env.P1_STEP06_BASE_URL ?? "http://127.0.0.1:5182/";
const outputDir = process.env.P1_STEP06_OUTPUT_DIR
  ?? "F:/DonggriPlatform_Asset/staging/DonggrolGameBook/p1-step06-vertical-slice/20260901T103000KST";
mkdirSync(outputDir, { recursive: true });

const browser = await chromium.launch({ headless: true });
const rows = [];
const failures = [];

async function openCh01Event(viewport, id) {
  const context = await browser.newContext({ viewport, reducedMotion: "reduce" });
  await context.addInitScript(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await page.waitForFunction(() => Boolean(window.__part1Store && window.__part1EventRunner));
  await page.evaluate(async () => {
    await window.__part1EventRunner.enterChapter("CH01");
    const state = window.__part1Store.getState();
    state.setEvent("EV_CH01_BRIEFING");
    state.setScreen("EVENT");
  });
  await page.locator('[data-vertical-slice="ch01"]').waitFor();
  await page.waitForTimeout(900);
  return { context, page, pageErrors, id };
}

try {
  {
    const { context, page, pageErrors, id } = await openCh01Event({ width: 390, height: 844 }, "mobile-390x844");
    const launcher = page.getByRole("button", { name: "선택지 열기" });
    await launcher.waitFor();
    const before = await page.evaluate(() => {
      const launcherNode = document.querySelector(".ch01-decision-launcher");
      const launcherBox = launcherNode?.getBoundingClientRect();
      const audioNode = document.querySelector(".audio-control-dock, .audio-mixer-dock, [data-audio-controls]");
      const audioBox = audioNode?.getBoundingClientRect();
      const overlap = launcherBox && audioBox
        ? !(launcherBox.right <= audioBox.left || launcherBox.left >= audioBox.right || launcherBox.bottom <= audioBox.top || launcherBox.top >= audioBox.bottom)
        : false;
      return {
        title: document.querySelector(".event-title")?.textContent?.trim() ?? "",
        keyLineCount: document.querySelectorAll(".ch01-key-lines p").length,
        activeSpeaker: document.querySelector(".ch01-active-speaker")?.textContent?.trim() ?? "",
        fullRecordClosed: !document.querySelector(".ch01-full-record")?.hasAttribute("open"),
        launcherInFirstViewport: Boolean(launcherBox && launcherBox.top >= 0 && launcherBox.bottom <= window.innerHeight),
        launcherAudioOverlap: overlap,
        choicesHidden: getComputedStyle(document.querySelector(".ch01-choice-list")).display === "none",
        horizontalOverflow: document.documentElement.scrollWidth - window.innerWidth,
      };
    });
    await page.screenshot({ path: path.join(outputDir, `${id}-before.png`), fullPage: true });
    await launcher.click();
    const after = await page.evaluate(() => ({
      launcherPresent: Boolean(document.querySelector(".ch01-decision-launcher")),
      choiceDisplay: getComputedStyle(document.querySelector(".ch01-choice-list")).display,
      choiceCount: document.querySelectorAll(".ch01-choice-list .novel-choice-card").length,
      semanticChipLabels: [...document.querySelectorAll(".ch01-choice-list .choice-chip em")].map((node) => node.textContent?.trim()).filter(Boolean),
    }));
    await page.screenshot({ path: path.join(outputDir, `${id}-choices.png`), fullPage: true });
    const local = [];
    if (!before.title || before.keyLineCount < 2 || before.keyLineCount > 3 || !before.activeSpeaker) local.push("mobile-first-viewport-content");
    if (!before.fullRecordClosed || !before.launcherInFirstViewport || before.launcherAudioOverlap) local.push("mobile-launcher-contract");
    if (!before.choicesHidden || after.launcherPresent || after.choiceDisplay === "none" || after.choiceCount < 1) local.push("mobile-choice-reveal");
    if (before.horizontalOverflow > 0) local.push("mobile-horizontal-overflow");
    if (pageErrors.length) local.push("mobile-page-error");
    failures.push(...local);
    rows.push({ id, pass: local.length === 0, before, after, pageErrors, failures: local });
    await context.close();
  }

  {
    const { context, page, pageErrors, id } = await openCh01Event({ width: 1440, height: 1000 }, "desktop-1440x1000");
    const state = await page.evaluate(() => {
      const layout = document.querySelector('[data-vertical-slice="ch01"]');
      const copy = layout?.querySelector(".event-copy")?.getBoundingClientRect();
      const rail = layout?.querySelector(".novel-choice-rail")?.getBoundingClientRect();
      return {
        ratio: copy && rail ? copy.width / (copy.width + rail.width) : 0,
        choicesVisible: getComputedStyle(document.querySelector(".ch01-choice-list")).display !== "none",
        launcherVisible: document.querySelector(".ch01-decision-launcher") ? getComputedStyle(document.querySelector(".ch01-decision-launcher")).display !== "none" : false,
        fullRecordClosed: !document.querySelector(".ch01-full-record")?.hasAttribute("open"),
        horizontalOverflow: document.documentElement.scrollWidth - window.innerWidth,
      };
    });
    await page.screenshot({ path: path.join(outputDir, `${id}.png`), fullPage: true });
    const local = [];
    if (state.ratio < 0.4 || state.ratio > 0.48) local.push(`desktop-ratio:${state.ratio}`);
    if (!state.choicesVisible || state.launcherVisible || !state.fullRecordClosed) local.push("desktop-choice-record-contract");
    if (state.horizontalOverflow > 0) local.push("desktop-horizontal-overflow");
    if (pageErrors.length) local.push("desktop-page-error");
    failures.push(...local);
    rows.push({ id, pass: local.length === 0, state, pageErrors, failures: local });
    await context.close();
  }
} finally {
  await browser.close();
}

const report = {
  schema: "donggrol.p1_step06_vertical_slice.v1",
  pass: failures.length === 0,
  base_url: baseUrl,
  output_dir: outputDir,
  rows,
  failures,
};
writeFileSync(path.join(outputDir, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
if (!report.pass) process.exitCode = 1;
