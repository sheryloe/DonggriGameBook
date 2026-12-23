#!/usr/bin/env node
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const argValue = (name, fallback) => {
  const prefix = `--${name}=`;
  return process.argv.find((value) => value.startsWith(prefix))?.slice(prefix.length) ?? fallback;
};
const baseUrl = argValue("base-url", "http://127.0.0.1:5181/");
const outDir = resolve(
  ROOT,
  argValue(
    "out-dir",
    "../../storage/codex-control/reports/DonggrolGameBook/2026-08-14/t009-video-free-cinematic/browser",
  ),
);
mkdirSync(outDir, { recursive: true });

const failures = [];
const captures = [];
const browserErrors = [];

function assert(condition, label) {
  if (!condition) failures.push(label);
}

async function openPrologue(browser, options) {
  const context = await browser.newContext({
    viewport: options.viewport,
    reducedMotion: options.reducedMotion ?? "no-preference",
    deviceScaleFactor: 1,
  });
  await context.addInitScript(() => {
    localStorage.clear();
    sessionStorage.clear();
    window.__part1VoiceEvents = [];
    window.addEventListener("part1-audio-state", (event) => {
      const detail = event instanceof CustomEvent ? event.detail : null;
      if (detail?.kind) window.__part1VoiceEvents.push(detail);
    });
  });
  const page = await context.newPage();
  page.on("console", (message) => {
    if (message.type() === "error" && !message.text().startsWith("Failed to load resource:")) {
      browserErrors.push(`console:${options.name}:${message.text()}`);
    }
  });
  page.on("pageerror", (error) => browserErrors.push(`page:${options.name}:${error.message}`));
  page.on("response", (response) => {
    if (response.status() >= 400) browserErrors.push(`http:${options.name}:${response.status()}:${response.url()}`);
  });
  page.on("requestfailed", (request) => {
    const errorText = request.failure()?.errorText ?? "unknown";
    const sameOrigin = request.url().startsWith(new URL(baseUrl).origin);
    if (sameOrigin || errorText !== "net::ERR_ABORTED") {
      browserErrors.push(`request:${options.name}:${request.url()}:${errorText}`);
    }
  });
  await page.goto(baseUrl, { waitUntil: "networkidle", timeout: 30000 });
  await page.locator('[data-prologue-state="ready"]').waitFor({ timeout: 15000 });
  return { context, page };
}

async function snapshot(page, name) {
  const target = resolve(outDir, `${name}.png`);
  await page.screenshot({ path: target, fullPage: false });
  captures.push(target);
}

async function measureViewport(page) {
  return page.evaluate(() => ({
    viewportWidth: window.innerWidth,
    viewportHeight: window.innerHeight,
    scrollWidth: document.documentElement.scrollWidth,
    scrollHeight: document.documentElement.scrollHeight,
    videoCount: document.querySelectorAll("video").length,
    mediaRequests: performance.getEntriesByType("resource")
      .map((entry) => entry.name)
      .filter((url) => /\.(?:mp4|webm|mov|mkv|gif)(?:$|\?)/iu.test(url)),
    hudCount: document.querySelectorAll(".hud-container").length,
    mixerCount: document.querySelectorAll("[data-part1-audio-mixer-shell]").length,
  }));
}

async function setSyntheticVisibility(page, hidden) {
  await page.evaluate((nextHidden) => {
    Object.defineProperty(document, "hidden", { configurable: true, value: nextHidden });
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      value: nextHidden ? "hidden" : "visible",
    });
    document.dispatchEvent(new Event("visibilitychange"));
  }, hidden);
}

const browser = await chromium.launch({ headless: true });
try {
  {
    const { context, page } = await openPrologue(browser, {
      name: "desktop",
      viewport: { width: 1440, height: 900 },
    });
    await snapshot(page, "desktop-ready");
    const readyMeasure = await measureViewport(page);
    assert(readyMeasure.scrollWidth <= readyMeasure.viewportWidth, "desktop_horizontal_overflow");
    assert(readyMeasure.videoCount === 0 && readyMeasure.mediaRequests.length === 0, "desktop_motion_media_requested");
    assert(readyMeasure.hudCount === 0 && readyMeasure.mixerCount === 0, "desktop_app_chrome_visible");

    await page.getByRole("button", { name: "기록 재생" }).click();
    await page.locator('[data-prologue-state="playing"]').waitFor();
    await page.waitForFunction(
      () => (window.__part1VoiceEvents ?? []).some((event) => event.kind === "voice-playback-started"),
      undefined,
      { timeout: 5000 },
    );
    const voiceStarted = await page.evaluate(() => ({
      debug: window.__part1AudioDebug ?? null,
      events: window.__part1VoiceEvents ?? [],
    }));
    assert(
      voiceStarted.events.filter((event) => event.kind === "voice-playback-started").length === 1,
      "approved_voice_not_requested_once",
    );
    assert(voiceStarted.events.some((event) => event.kind === "voice-playback-started" && String(event.src ?? "").endsWith("/generated/audio/tts/P1/CH01/FIRST_SCREEN_CH01.mp3")), "approved_voice_start_event_missing");
    const pauseButton = page.getByRole("button", { name: "일시정지" });
    const skipButton = page.getByRole("button", { name: "건너뛰기" });
    const controlBoxes = await Promise.all([pauseButton.boundingBox(), skipButton.boundingBox()]);
    assert(controlBoxes.every((box) => box && box.height >= 44 && box.width >= 44), "desktop_control_touch_target");

    await pauseButton.click();
    const pausedBefore = await page.locator('[role="progressbar"]').getAttribute("aria-valuenow");
    const pausedCopyBefore = await page.locator(".prologue-sequence__copy p").textContent();
    await page.waitForTimeout(850);
    const pausedAfter = await page.locator('[role="progressbar"]').getAttribute("aria-valuenow");
    const pausedCopyAfter = await page.locator(".prologue-sequence__copy p").textContent();
    assert(pausedBefore === pausedAfter && pausedCopyBefore === pausedCopyAfter, "pause_did_not_hold_timeline");
    const pausedAudio = await page.evaluate(() => ({ debug: window.__part1AudioDebug ?? null, events: window.__part1VoiceEvents ?? [] }));
    if (pausedAudio.debug) {
      assert(pausedAudio.debug.requiresUserResume === true, "pause_did_not_require_audio_resume");
    }
    assert(pausedAudio.events.some((event) => event.kind === "lifecycle-paused" && event.reason === "prologue-user-pause"), "pause_audio_event_missing");

    await page.getByRole("button", { name: "계속 재생" }).click();
    await page.waitForTimeout(500);
    const resumedProgress = await page.locator('[role="progressbar"]').getAttribute("aria-valuenow");
    assert(Number(resumedProgress) > Number(pausedAfter), "resume_did_not_continue_timeline");
    const resumedAudio = await page.evaluate(() => ({ debug: window.__part1AudioDebug ?? null, events: window.__part1VoiceEvents ?? [] }));
    if (resumedAudio.debug) {
      assert(resumedAudio.debug.requiresUserResume === false, "resume_did_not_restore_audio");
    }
    assert(resumedAudio.events.some((event) => event.kind === "lifecycle-resumed"), "resume_audio_event_missing");

    await setSyntheticVisibility(page, true);
    const hiddenBefore = await page.locator('[role="progressbar"]').getAttribute("aria-valuenow");
    await page.waitForTimeout(700);
    const hiddenAfter = await page.locator('[role="progressbar"]').getAttribute("aria-valuenow");
    assert(hiddenBefore === hiddenAfter, "hidden_document_advanced_timeline");
    await setSyntheticVisibility(page, false);
    await page.waitForTimeout(350);
    const visibleBeforeGesture = await page.locator('[role="progressbar"]').getAttribute("aria-valuenow");
    assert(visibleBeforeGesture === hiddenAfter, "visible_document_resumed_without_gesture");
    await page.getByRole("button", { name: "계속 재생" }).click();
    await page.waitForTimeout(350);
    const visibleAfter = await page.locator('[role="progressbar"]').getAttribute("aria-valuenow");
    assert(Number(visibleAfter) > Number(hiddenAfter), "visible_document_did_not_resume_after_gesture");

    await snapshot(page, "desktop-playing");
    await skipButton.click();
    await page.locator('[data-prologue-state="mission"]').waitFor();
    const voiceStopped = await page.evaluate(() => window.__part1VoiceEvents ?? []);
    assert(voiceStopped.some((event) => event.kind === "voice-playback-stopped" && event.reason === "prologue-mission"), "skip_did_not_stop_approved_voice");
    await page.waitForTimeout(760);
    await snapshot(page, "desktop-mission");
    await page.getByRole("button", { name: "기록 다시 재생" }).click();
    await page.locator('[data-prologue-state="playing"][data-prologue-beat="city"]').waitFor();
    assert(await page.locator("video").count() === 0, "desktop_video_dom_after_replay");
    await page.evaluate(() => document.fonts.ready);
    await context.close();
  }

  {
    const { context, page } = await openPrologue(browser, {
      name: "mobile",
      viewport: { width: 390, height: 844 },
      reducedMotion: "reduce",
    });
    await snapshot(page, "mobile-ready");
    await page.getByRole("button", { name: "기록 재생" }).click();
    await page.locator('[data-prologue-state="playing"]').waitFor();
    const fullBody = await page.locator(".prologue-sequence__copy p").textContent();
    assert((fullBody?.length ?? 0) >= 20, "reduced_motion_copy_not_immediate");
    const railDisplay = await page.locator(".prologue-sequence__desktop-rail").evaluate((node) => getComputedStyle(node).display);
    assert(railDisplay === "none", "mobile_desktop_rail_visible");
    const mobileMeasure = await measureViewport(page);
    assert(mobileMeasure.scrollWidth <= mobileMeasure.viewportWidth, "mobile_horizontal_overflow");
    assert(mobileMeasure.videoCount === 0 && mobileMeasure.mediaRequests.length === 0, "mobile_motion_media_requested");
    assert(mobileMeasure.hudCount === 0 && mobileMeasure.mixerCount === 0, "mobile_app_chrome_visible");
    await snapshot(page, "mobile-playing");
    await page.getByRole("button", { name: "건너뛰기" }).click();
    await page.locator('[data-prologue-state="mission"]').waitFor();
    const missionEntry = page.getByRole("button", { name: "여의도 기록선에 진입" });
    await missionEntry.scrollIntoViewIfNeeded();
    const entryBox = await missionEntry.boundingBox();
    assert(Boolean(entryBox && entryBox.height >= 44), "mobile_mission_cta_unusable");
    await snapshot(page, "mobile-mission");
    await page.evaluate(() => document.fonts.ready);
    await context.close();
  }

  {
    const { context, page } = await openPrologue(browser, {
      name: "landscape",
      viewport: { width: 844, height: 390 },
    });
    await page.getByRole("button", { name: "기록 재생" }).click();
    await page.getByRole("button", { name: "건너뛰기" }).click();
    await page.locator('[data-prologue-state="mission"]').waitFor();
    const missionScroll = page.locator(".prologue-sequence__mission-scroll");
    const overflowY = await missionScroll.evaluate((node) => getComputedStyle(node).overflowY);
    assert(overflowY === "visible", "landscape_mission_not_body_scroll_owned");
    const bodyScrollable = await page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight);
    assert(bodyScrollable, "landscape_body_scroll_missing");
    await page.waitForTimeout(760);
    await snapshot(page, "landscape-mission");
    await page.evaluate(() => document.fonts.ready);
    await context.close();
  }
} finally {
  await browser.close();
}

failures.push(...browserErrors);
const report = {
  schema: "donggrol.p1_video_free_cinematic_browser.v1",
  pass: failures.length === 0,
  baseUrl,
  captures,
  scenarios: ["desktop-1440x900", "mobile-390x844-reduced-motion", "landscape-844x390"],
  dataFallbackAccepted: false,
  failures,
};
const reportPath = resolve(outDir, "report.json");
writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
console.log(JSON.stringify({ ...report, reportPath }, null, 2));
if (!report.pass) process.exit(1);
