import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";

const root = process.cwd();
const selfTest = process.argv.includes("--self-test");
const verifyLatest = process.argv.includes("--verify-latest");
const outputRoot = path.join(root, "output", "apr029-p1-toss-readback-mobile");
const attemptId =
  process.env.APR029_ATTEMPT_ID ??
  new Date().toISOString().replace(/[:.]/gu, "-");
const outputDir = path.join(outputRoot, attemptId);
const chromePath =
  process.env.APR029_CHROME_PATH ??
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const viewports = [360, 390, 430];
const viewportHeight = 844;
const evidenceSourcePaths = [
  "apps/part1/src/App.tsx",
  "apps/part1/src/components/AmbientFX.tsx",
  "apps/part1/src/utils/atmosphere.ts",
  "apps/part1/src/index.css",
  "apps/toss/src/TossPageFrame.tsx",
  "apps/toss/src/styles.css",
  "scripts/qa-apr029-p1-toss-readback-mobile.mjs",
];
let viteChild = null;
let chromeChild = null;
let profileDir = null;
const sha256 = (bytes) =>
  crypto.createHash("sha256").update(bytes).digest("hex");

function samplePass(sample) {
  return (
    sample.card_present === true &&
    sample.card_named_consequence === true &&
    sample.card_locked_label === true &&
    sample.horizontal_overflow === false &&
    sample.ad_rail_height >= 95 &&
    sample.card_overlaps_ad_rail === false &&
    sample.audio_control_overlaps_ad_rail === false &&
    sample.atmosphere_readout_present === true &&
    sample.atmosphere_readout_visible === true &&
    sample.atmosphere_readout_in_viewport === true &&
    sample.atmosphere_readout_position === "relative" &&
    typeof sample.atmosphere_environment === "string" &&
    sample.atmosphere_environment.length > 0 &&
    sample.atmosphere_readout_width >=
      Math.min(320, sample.viewport_width - 24) &&
    sample.atmosphere_readout_height >= 44 &&
    sample.atmosphere_readout_overlaps_ad_rail === false &&
    sample.audio_banner_in_viewport === true &&
    sample.audio_banner_overlaps_atmosphere === false &&
    sample.audio_banner_horizontal_overflow === false &&
    sample.audio_banner_vertical_overflow === false &&
    sample.minimum_choice_height >= 44 &&
    sample.minimum_choice_width >= 44
  );
}

async function verifyLatestEvidence() {
  const entries = await fsp.readdir(outputRoot, { withFileTypes: true });
  const latestEntry = entries
    .filter(
      (entry) =>
        entry.isDirectory() &&
        /^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z$/u.test(entry.name),
    )
    .sort((left, right) => right.name.localeCompare(left.name))[0];
  assert.ok(latestEntry, "latest timestamped mobile attempt is missing");
  const attemptDirectory = path.join(outputRoot, latestEntry.name);
  const summaryPath = path.join(attemptDirectory, "summary.json");
  const report = JSON.parse(await fsp.readFile(summaryPath, "utf8"));
  const latest = { attemptDirectory, summaryPath, report };
  assert.equal(latest.report.pass, true, "latest mobile attempt failed");
  const expectedAttemptDir = path
    .relative(root, latest.attemptDirectory)
    .replaceAll("\\", "/");
  assert.equal(latest.report.attempt_dir, expectedAttemptDir);
  assert.equal(
    latest.report.schema,
    "donggrol.apr029.p1_toss_readback_mobile_qa.v1",
  );
  assert.equal(latest.report.automated_browser, true);
  assert.equal(latest.report.physical_device, false);
  assert.equal(latest.report.human_observation, false);
  assert.equal(latest.report.production_ad_rendered, false);
  assert.equal(latest.report.samples?.length, 4);
  assert.equal(
    latest.report.samples.every(
      (sample) => sample.pass === true && samplePass(sample),
    ),
    true,
  );
  assert.deepEqual(
    latest.report.samples
      .map((sample) => `${sample.width}:${sample.branch}`)
      .sort(),
    ["360:salvage", "390:immediate", "390:salvage", "430:salvage"],
  );

  const sourceRows = latest.report.source_fingerprint?.files ?? [];
  assert.equal(sourceRows.length, evidenceSourcePaths.length);
  const sourcePaths = sourceRows.map((row) => row.path);
  assert.equal(new Set(sourcePaths).size, sourceRows.length);
  assert.deepEqual([...sourcePaths].sort(), [...evidenceSourcePaths].sort());
  for (const expected of sourceRows) {
    const bytes = await fsp.readFile(path.join(root, expected.path));
    assert.equal(bytes.length, expected.bytes);
    assert.equal(sha256(bytes), expected.sha256);
  }

  let screenshotCount = 0;
  const screenshotNames = new Set();
  for (const sample of latest.report.samples) {
    for (const prefix of ["screenshot", "atmosphere_screenshot"]) {
      const fileName = String(sample[prefix] ?? "");
      assert.match(fileName, /^[A-Za-z0-9._-]+\.png$/u);
      assert.equal(screenshotNames.has(fileName), false);
      screenshotNames.add(fileName);
      const bytes = await fsp.readFile(
        path.join(latest.attemptDirectory, fileName),
      );
      assert.ok(bytes.length > 0);
      assert.equal(bytes.length, sample[`${prefix}_bytes`]);
      assert.equal(sha256(bytes), sample[`${prefix}_sha256`]);
      screenshotCount += 1;
    }
  }
  assert.equal(screenshotCount, 8);
  assert.equal(screenshotNames.size, 8);
  const actualPngNames = (await fsp.readdir(latest.attemptDirectory))
    .filter((fileName) => fileName.endsWith(".png"))
    .sort();
  assert.deepEqual(actualPngNames, [...screenshotNames].sort());
  return {
    schema: "donggrol.apr029.p1_toss_readback_mobile_read_only.v1",
    pass: true,
    evidence_path: path
      .relative(root, latest.summaryPath)
      .replaceAll("\\", "/"),
    samples: latest.report.samples.length,
    source_files: sourceRows.length,
    screenshots: screenshotCount,
    physical_device: false,
    human_observation: false,
    production_ad_rendered: false,
  };
}

if (verifyLatest) {
  console.log(JSON.stringify(await verifyLatestEvidence()));
  process.exit(0);
}

if (selfTest) {
  const clean = {
    card_present: true,
    card_named_consequence: true,
    card_locked_label: true,
    horizontal_overflow: false,
    ad_rail_height: 96,
    card_overlaps_ad_rail: false,
    audio_control_overlaps_ad_rail: false,
    atmosphere_readout_present: true,
    atmosphere_readout_visible: true,
    atmosphere_readout_in_viewport: true,
    atmosphere_readout_position: "relative",
    atmosphere_environment: "flooded-market-veins",
    atmosphere_readout_width: 336,
    atmosphere_readout_height: 88,
    atmosphere_readout_overlaps_ad_rail: false,
    audio_banner_in_viewport: true,
    audio_banner_overlaps_atmosphere: false,
    audio_banner_horizontal_overflow: false,
    audio_banner_vertical_overflow: false,
    viewport_width: 360,
    minimum_choice_height: 112,
    minimum_choice_width: 320,
  };
  assert.equal(samplePass(clean), true);
  assert.equal(samplePass({ ...clean, card_overlaps_ad_rail: true }), false);
  assert.equal(
    samplePass({ ...clean, audio_control_overlaps_ad_rail: true }),
    false,
  );
  assert.equal(samplePass({ ...clean, horizontal_overflow: true }), false);
  assert.equal(samplePass({ ...clean, minimum_choice_height: 43 }), false);
  assert.equal(
    samplePass({ ...clean, atmosphere_readout_present: false }),
    false,
  );
  assert.equal(
    samplePass({ ...clean, atmosphere_readout_position: "fixed" }),
    false,
  );
  assert.equal(
    samplePass({ ...clean, audio_banner_overlaps_atmosphere: true }),
    false,
  );
  assert.equal(
    samplePass({ ...clean, audio_banner_horizontal_overflow: true }),
    false,
  );
  assert.equal(
    samplePass({ ...clean, audio_banner_vertical_overflow: true }),
    false,
  );
  assert.equal(
    samplePass({ ...clean, atmosphere_readout_in_viewport: false }),
    false,
  );
  assert.equal(samplePass({ ...clean, atmosphere_environment: null }), false);
  console.log(
    "[apr029-p1-toss-readback-mobile] self-test PASS mutations=11/11",
  );
  process.exit(0);
}

if (!fs.existsSync(chromePath))
  throw new Error(`Chrome missing: ${chromePath}`);
await fsp.mkdir(outputDir, { recursive: true });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on("error", reject);
    server.listen({ host: "127.0.0.1", port: 0 }, () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : null;
      server.close(() =>
        port ? resolve(port) : reject(new Error("free port unavailable")),
      );
    });
  });
}

function stopTree(child) {
  if (!child?.pid || child.killed) return;
  if (process.platform === "win32") {
    spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], {
      stdio: "ignore",
      windowsHide: true,
    });
  } else {
    child.kill("SIGTERM");
  }
}

function cleanup() {
  stopTree(chromeChild);
  stopTree(viteChild);
  chromeChild = null;
  viteChild = null;
  if (profileDir) {
    const resolvedProfile = path.resolve(profileDir);
    const safeParent = path.resolve(os.tmpdir());
    const safeName = path
      .basename(resolvedProfile)
      .startsWith("donggrol-apr029-p1-toss-");
    if (path.dirname(resolvedProfile) === safeParent && safeName) {
      fs.rmSync(resolvedProfile, { recursive: true, force: true });
    }
    profileDir = null;
  }
}

process.on("exit", cleanup);
process.on("SIGINT", () => {
  cleanup();
  process.exit(130);
});
process.on("SIGTERM", () => {
  cleanup();
  process.exit(143);
});

async function waitForHttp(url, predicate, attempts = 100) {
  for (let index = 0; index < attempts; index += 1) {
    try {
      const response = await fetch(url);
      if (response.ok) {
        const body = await response.text();
        if (!predicate || predicate(body)) return body;
      }
    } catch {
      // Bounded startup polling.
    }
    await sleep(200);
  }
  throw new Error(`HTTP target did not become ready: ${url}`);
}

async function waitForJson(url, attempts = 100) {
  for (let index = 0; index < attempts; index += 1) {
    try {
      const response = await fetch(url);
      if (response.ok) return response.json();
    } catch {
      // Bounded startup polling.
    }
    await sleep(200);
  }
  throw new Error(`JSON target did not become ready: ${url}`);
}

async function connectCdp(debugPort) {
  const target = await fetch(
    `http://127.0.0.1:${debugPort}/json/new?about:blank`,
    { method: "PUT" },
  ).then((response) => response.json());
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", reject, { once: true });
  });
  let id = 0;
  const pending = new Map();
  socket.addEventListener("message", (message) => {
    const payload = JSON.parse(message.data);
    if (!payload.id || !pending.has(payload.id)) return;
    const handlers = pending.get(payload.id);
    pending.delete(payload.id);
    if (payload.error)
      handlers.reject(new Error(JSON.stringify(payload.error)));
    else handlers.resolve(payload.result ?? {});
  });
  function send(method, params = {}) {
    id += 1;
    socket.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) =>
      pending.set(id, { resolve, reject }),
    );
  }
  return { socket, send };
}

async function evalValue(send, expression) {
  const result = await send("Runtime.evaluate", {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  if (result.exceptionDetails)
    throw new Error(
      result.exceptionDetails.exception?.description ??
        result.exceptionDetails.text ??
        "runtime evaluation failed",
    );
  return result.result?.value;
}

async function waitForExpression(send, expression, timeoutMs = 20_000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (await evalValue(send, expression)) return;
    await sleep(160);
  }
  throw new Error(`Timed out waiting for ${expression}`);
}

function triggerReadbackExpression(sourceFlag) {
  return `(() => {
    const store = window.__part1Store;
    const runner = window.__part1EventRunner;
    if (!store || !runner) return { ready: false };
    const current = store.getState();
    const stats = { ...current.stats };
    delete stats["widget_state.route_summary"];
    store.setState({
      currentChapterId: "CH02",
      currentNodeId: null,
      currentEventId: null,
      currentScreenId: "CHAPTER_MAP",
      prologueSeen: true,
      stats,
      flags: { ${JSON.stringify(sourceFlag)}: true },
      inventory: [],
      visitedNodes: [],
      completedEvents: [],
      failureState: null
    });
    runner.triggerEvent("EV_CH02_ENTRY");
    const next = store.getState();
    return {
      ready: true,
      summary: next.stats["widget_state.route_summary"] ?? null,
      salvage: next.flags.ch01_exit_readback_salvage === true,
      immediate: next.flags.ch01_exit_readback_immediate === true
    };
  })()`;
}

function metricsExpression() {
  return `(() => {
    const frame = document.querySelector(".toss-page-frame");
    const rail = document.querySelector(".toss-ad-rail");
    const slot = document.querySelector(".toss-ad-slot");
    const card = document.querySelector('[data-testid="p1-route-summary"]');
    const mixer = document.querySelector(".audio-mixer-shell");
    const atmosphere = document.querySelector(".part1-atmosphere-readout");
    const audioBanner = document.querySelector(".audio-status-banner");
    const choices = [...document.querySelectorAll(".choice-card")];
    if (!frame || !rail || !slot || !card) return { ready: false };
    frame.style.setProperty("--toss-ad-rail-height", "96px");
    rail.setAttribute("data-toss-ad-visible", "true");
    rail.removeAttribute("aria-hidden");
    slot.textContent = "TOSS TEST BANNER · 96px LAYOUT STRESS";
    Object.assign(slot.style, { display: "grid", placeItems: "center", color: "#a9b8c8", font: "700 11px monospace", borderTop: "1px solid #344457" });
    const cardRect = card.getBoundingClientRect();
    const railRect = rail.getBoundingClientRect();
    const mixerRect = mixer?.getBoundingClientRect() ?? null;
    const atmosphereRect = atmosphere?.getBoundingClientRect() ?? null;
    const audioBannerRect = audioBanner?.getBoundingClientRect() ?? null;
    const audioBannerStyle = audioBanner ? getComputedStyle(audioBanner) : null;
    const overlaps = (left, right) => Boolean(left && right
      && left.left < right.right
      && left.right > right.left
      && left.top < right.bottom
      && left.bottom > right.top);
    const choiceRects = choices.map((choice) => choice.getBoundingClientRect());
    const text = card.textContent ?? "";
    return {
      ready: true,
      viewport_width: window.innerWidth,
      viewport_height: window.innerHeight,
      card_present: true,
      card_named_consequence: text.includes("이전 선택의 후폭풍"),
      card_locked_label: text.includes("되돌릴 수 없음"),
      card_text: text.replace(/\\s+/g, " ").trim(),
      horizontal_overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      document_scroll_width: document.documentElement.scrollWidth,
      card_rect: { top: cardRect.top, right: cardRect.right, bottom: cardRect.bottom, left: cardRect.left, width: cardRect.width, height: cardRect.height },
      ad_rail_rect: { top: railRect.top, right: railRect.right, bottom: railRect.bottom, left: railRect.left, width: railRect.width, height: railRect.height },
      ad_rail_height: railRect.height,
      card_overlaps_ad_rail: cardRect.bottom > railRect.top + 0.5,
      audio_control_rect: mixerRect ? { top: mixerRect.top, right: mixerRect.right, bottom: mixerRect.bottom, left: mixerRect.left, width: mixerRect.width, height: mixerRect.height } : null,
      audio_control_overlaps_ad_rail: mixerRect ? mixerRect.bottom > railRect.top + 0.5 : false,
      atmosphere_readout_present: Boolean(atmosphereRect),
      atmosphere_readout_visible: Boolean(atmosphereRect)
        && getComputedStyle(atmosphere).display !== "none"
        && getComputedStyle(atmosphere).visibility !== "hidden",
      atmosphere_readout_in_viewport: Boolean(atmosphereRect)
        && atmosphereRect.top >= -0.5
        && atmosphereRect.bottom <= Math.min(window.innerHeight, railRect.top) + 0.5,
      atmosphere_readout_position: atmosphere ? getComputedStyle(atmosphere).position : null,
      atmosphere_environment: atmosphere?.getAttribute("data-environment") ?? null,
      atmosphere_stage: atmosphere?.getAttribute("data-stage") ?? null,
      atmosphere_readout_width: atmosphereRect?.width ?? 0,
      atmosphere_readout_height: atmosphereRect?.height ?? 0,
      atmosphere_readout_rect: atmosphereRect ? { top: atmosphereRect.top, right: atmosphereRect.right, bottom: atmosphereRect.bottom, left: atmosphereRect.left, width: atmosphereRect.width, height: atmosphereRect.height } : null,
      atmosphere_readout_overlaps_ad_rail: overlaps(atmosphereRect, railRect),
      audio_banner_rect: audioBannerRect ? { top: audioBannerRect.top, right: audioBannerRect.right, bottom: audioBannerRect.bottom, left: audioBannerRect.left, width: audioBannerRect.width, height: audioBannerRect.height } : null,
      audio_banner_position: audioBanner ? getComputedStyle(audioBanner).position : null,
      audio_banner_in_viewport: !audioBannerRect
        || (audioBannerRect.top >= -0.5
          && audioBannerRect.bottom <= Math.min(window.innerHeight, railRect.top) + 0.5),
      audio_banner_overlaps_atmosphere: overlaps(audioBannerRect, atmosphereRect),
      audio_banner_scroll_width: audioBanner?.scrollWidth ?? 0,
      audio_banner_client_width: audioBanner?.clientWidth ?? 0,
      audio_banner_offset_width: audioBanner?.offsetWidth ?? 0,
      audio_banner_scroll_height: audioBanner?.scrollHeight ?? 0,
      audio_banner_client_height: audioBanner?.clientHeight ?? 0,
      audio_banner_offset_height: audioBanner?.offsetHeight ?? 0,
      audio_banner_overflow_x: audioBannerStyle?.overflowX ?? null,
      audio_banner_overflow_y: audioBannerStyle?.overflowY ?? null,
      audio_banner_horizontal_overflow: Boolean(audioBanner)
        && (audioBanner.scrollWidth > audioBanner.offsetWidth + 1
          || /^(auto|scroll)$/u.test(audioBannerStyle?.overflowX ?? "")),
      audio_banner_vertical_overflow: Boolean(audioBanner)
        && (audioBanner.scrollHeight > audioBanner.offsetHeight + 1
          || /^(auto|scroll)$/u.test(audioBannerStyle?.overflowY ?? "")),
      minimum_choice_height: choiceRects.length ? Math.min(...choiceRects.map((rect) => rect.height)) : 0,
      minimum_choice_width: choiceRects.length ? Math.min(...choiceRects.map((rect) => rect.width)) : 0,
      original_ad_state: frame.getAttribute("data-toss-ad-state"),
      layout_stress_only: true
    };
  })()`;
}

const vitePort = await freePort();
const debugPort = await freePort();
profileDir = await fsp.mkdtemp(
  path.join(os.tmpdir(), "donggrol-apr029-p1-toss-"),
);
const viteBin = path.join(root, "node_modules", "vite", "bin", "vite.js");
viteChild = spawn(
  process.execPath,
  [
    viteBin,
    "--config",
    "apps/toss/vite.config.ts",
    "--host",
    "127.0.0.1",
    "--port",
    String(vitePort),
    "--strictPort",
  ],
  {
    cwd: root,
    env: { ...process.env, TOSS_AD_MODE: "test", TOSS_RELEASE_PARTS: "P1" },
    stdio: "ignore",
    windowsHide: true,
  },
);
const baseUrl = `http://127.0.0.1:${vitePort}/?part=P1`;
await waitForHttp(baseUrl, (html) => html.includes("/src/part1-main.tsx"));

chromeChild = spawn(
  chromePath,
  [
    `--remote-debugging-port=${debugPort}`,
    `--user-data-dir=${profileDir}`,
    "--headless=new",
    "--disable-gpu",
    "--mute-audio",
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-background-networking",
    "--disable-dev-shm-usage",
    "--disable-extensions",
    "--disable-sync",
    "about:blank",
  ],
  { stdio: "ignore", windowsHide: true },
);
await waitForJson(`http://127.0.0.1:${debugPort}/json/version`);

const { socket, send } = await connectCdp(debugPort);
await send("Page.enable");
await send("Runtime.enable");
await send("Page.navigate", { url: baseUrl });
await waitForExpression(
  send,
  "Boolean(window.__part1Store && window.__part1EventRunner && window.__part1Store.getState().currentChapterId && document.querySelector('.part1-app') && document.querySelector('.toss-page-frame[data-toss-part-id=\"P1\"]'))",
);

const topLayoutFields = [
  "atmosphere_readout_present",
  "atmosphere_readout_visible",
  "atmosphere_readout_in_viewport",
  "atmosphere_readout_position",
  "atmosphere_environment",
  "atmosphere_stage",
  "atmosphere_readout_width",
  "atmosphere_readout_height",
  "atmosphere_readout_rect",
  "atmosphere_readout_overlaps_ad_rail",
  "audio_banner_rect",
  "audio_banner_position",
  "audio_banner_in_viewport",
  "audio_banner_overlaps_atmosphere",
  "audio_banner_scroll_width",
  "audio_banner_client_width",
  "audio_banner_offset_width",
  "audio_banner_scroll_height",
  "audio_banner_client_height",
  "audio_banner_offset_height",
  "audio_banner_overflow_x",
  "audio_banner_overflow_y",
  "audio_banner_horizontal_overflow",
  "audio_banner_vertical_overflow",
];

function mergeTopLayout(cardMetrics, topMetrics) {
  const merged = { ...cardMetrics };
  for (const field of topLayoutFields) merged[field] = topMetrics[field];
  return merged;
}

async function captureNamedScreenshot(sendCommand, fileName) {
  const screenshot = await sendCommand("Page.captureScreenshot", {
    format: "png",
    captureBeyondViewport: false,
    fromSurface: true,
  });
  const bytes = Buffer.from(screenshot.data, "base64");
  await fsp.writeFile(path.join(outputDir, fileName), bytes);
  return { fileName, bytes: bytes.length, sha256: sha256(bytes) };
}

async function focusTop(sendCommand) {
  const focused = await evalValue(
    sendCommand,
    `(() => {
      const scroller = document.querySelector(".toss-runtime-mount");
      if (!scroller) return false;
      scroller.scrollTop = 0;
      window.scrollTo(0, 0);
      return scroller.scrollTop === 0;
    })()`,
  );
  assert.equal(focused, true);
  await sleep(220);
}

async function focusRouteCard(sendCommand) {
  const focused = await evalValue(
    sendCommand,
    `(() => {
      const card = document.querySelector('[data-testid="p1-route-summary"]');
      card?.scrollIntoView({ block: "center", inline: "nearest" });
      return Boolean(card);
    })()`,
  );
  assert.equal(focused, true);
  await sleep(220);
}

const samples = [];
for (const width of viewports) {
  await send("Emulation.setDeviceMetricsOverride", {
    width,
    height: viewportHeight,
    deviceScaleFactor: 3,
    mobile: true,
    screenWidth: width,
    screenHeight: viewportHeight,
  });
  const branch = await evalValue(
    send,
    triggerReadbackExpression("ch01_exit_salvage"),
  );
  assert.equal(branch.ready, true);
  assert.equal(branch.salvage, true);
  assert.equal(branch.immediate, false);
  await waitForExpression(
    send,
    "Boolean(document.querySelector('[data-testid=\"p1-route-summary\"]'))",
  );
  await focusTop(send);
  const topMetrics = await evalValue(send, metricsExpression());
  const atmosphereScreenshot = await captureNamedScreenshot(
    send,
    `p1-toss-atmosphere-salvage-${width}x${viewportHeight}.png`,
  );
  await focusRouteCard(send);
  const cardMetrics = await evalValue(send, metricsExpression());
  const metrics = mergeTopLayout(cardMetrics, topMetrics);
  metrics.width = width;
  metrics.branch = "salvage";
  metrics.pass = samplePass(metrics);
  metrics.atmosphere_screenshot = atmosphereScreenshot.fileName;
  metrics.atmosphere_screenshot_bytes = atmosphereScreenshot.bytes;
  metrics.atmosphere_screenshot_sha256 = atmosphereScreenshot.sha256;
  const routeScreenshot = await captureNamedScreenshot(
    send,
    `p1-toss-readback-salvage-${width}x${viewportHeight}.png`,
  );
  metrics.screenshot = routeScreenshot.fileName;
  metrics.screenshot_bytes = routeScreenshot.bytes;
  metrics.screenshot_sha256 = routeScreenshot.sha256;
  samples.push(metrics);
}

await send("Emulation.setDeviceMetricsOverride", {
  width: 390,
  height: viewportHeight,
  deviceScaleFactor: 3,
  mobile: true,
  screenWidth: 390,
  screenHeight: viewportHeight,
});
const immediateBranch = await evalValue(
  send,
  triggerReadbackExpression("ch01_exit_immediate"),
);
await waitForExpression(
  send,
  "document.querySelector('[data-testid=\"p1-route-summary\"]')?.textContent?.includes('소음 +1') === true",
);
await focusTop(send);
const immediateTopMetrics = await evalValue(send, metricsExpression());
const immediateAtmosphereScreenshot = await captureNamedScreenshot(
  send,
  `p1-toss-atmosphere-immediate-390x${viewportHeight}.png`,
);
await focusRouteCard(send);
const immediateCardMetrics = await evalValue(send, metricsExpression());
const immediateMetrics = mergeTopLayout(
  immediateCardMetrics,
  immediateTopMetrics,
);
immediateMetrics.width = 390;
immediateMetrics.branch = "immediate";
immediateMetrics.pass =
  samplePass(immediateMetrics) &&
  immediateBranch.ready === true &&
  immediateBranch.salvage === false &&
  immediateBranch.immediate === true &&
  String(immediateBranch.summary).includes("소음 +1");
immediateMetrics.atmosphere_screenshot = immediateAtmosphereScreenshot.fileName;
immediateMetrics.atmosphere_screenshot_bytes =
  immediateAtmosphereScreenshot.bytes;
immediateMetrics.atmosphere_screenshot_sha256 =
  immediateAtmosphereScreenshot.sha256;
const immediateRouteScreenshot = await captureNamedScreenshot(
  send,
  `p1-toss-readback-immediate-390x${viewportHeight}.png`,
);
immediateMetrics.screenshot = immediateRouteScreenshot.fileName;
immediateMetrics.screenshot_bytes = immediateRouteScreenshot.bytes;
immediateMetrics.screenshot_sha256 = immediateRouteScreenshot.sha256;
samples.push(immediateMetrics);

const report = {
  schema: "donggrol.apr029.p1_toss_readback_mobile_qa.v1",
  attempt_id: attemptId,
  attempt_dir: path.relative(root, outputDir).replaceAll("\\", "/"),
  generated_at: new Date().toISOString(),
  pass: samples.every((sample) => sample.pass),
  automated_browser: true,
  physical_device: false,
  human_observation: false,
  production_ad_rendered: false,
  ad_test:
    "96px forced layout stress only; SDK eligibility remains independently tested",
  source_fingerprint: {
    algorithm: "sha256-path-bytes-content-v1",
    files: await Promise.all(
      evidenceSourcePaths.map(async (relativePath) => {
        const bytes = await fsp.readFile(path.join(root, relativePath));
        return {
          path: relativePath,
          bytes: bytes.length,
          sha256: sha256(bytes),
        };
      }),
    ),
  },
  viewports: viewports.map((width) => ({ width, height: viewportHeight })),
  samples,
};
await fsp.writeFile(
  path.join(outputDir, "summary.json"),
  `${JSON.stringify(report, null, 2)}\n`,
  "utf8",
);
socket.close();
cleanup();

console.log(
  `[apr029-p1-toss-readback-mobile] pass=${report.pass} samples=${samples.filter((sample) => sample.pass).length}/${samples.length} viewports=${viewports.join(",")} attempt=${attemptId} physical=false human=false production-ad=false`,
);
if (!report.pass) process.exitCode = 1;
