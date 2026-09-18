import fs from "node:fs/promises";
import { spawn, spawnSync } from "node:child_process";
import path from "node:path";
import net from "node:net";

let baseUrl = process.argv[2] ?? "http://127.0.0.1:5176/";
const debugPort = process.env.PART1_CDP_PORT ? Number(process.env.PART1_CDP_PORT) : await pickFreePort();
const chromePath = process.env.PART1_CHROME_PATH ?? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const outDir = "output/part1-mobile-cdp";
const outDirAbs = path.resolve(outDir);
const chromeProfileDir = process.env.PART1_CDP_PROFILE_DIR ??
  path.join(outDirAbs, `chrome-profile-${debugPort}-${Date.now()}`);
const viewport = { width: 390, height: 844, deviceScaleFactor: 3, mobile: true };
let appServerChild = null;
let appServerStarted = false;
let appServerIdentity = {
  requestedBaseUrl: baseUrl,
  effectiveBaseUrl: baseUrl,
  reusedExistingServer: false,
  startedOwnServer: false,
  detectedForeignServer: false,
  foreignServerBaseUrl: null,
};
let chromeChild = null;
let chromeStarted = false;

await fs.mkdir(outDir, { recursive: true });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function pickFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on("error", reject);
    server.listen({ host: "127.0.0.1", port: 0 }, () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : null;
      server.close(() => {
        if (port) resolve(port);
        else reject(new Error("Could not allocate a free Chrome CDP port"));
      });
    });
  });
}

async function fetchJson(url, options) {
  const response = await fetch(url, options);
  if (!response.ok) throw new Error(`${url} returned ${response.status}`);
  return response.json();
}

async function fetchText(url, options) {
  const response = await fetch(url, options);
  if (!response.ok) throw new Error(`${url} returned ${response.status}`);
  return response.text();
}

function isPart1Html(html) {
  return html.includes("동그롤 게임북 · 서울 기록선") && html.includes("/src/main.tsx");
}

function withPort(urlString, port) {
  const url = new URL(urlString);
  url.port = String(port);
  if (!url.pathname || url.pathname === "") url.pathname = "/";
  return url.toString();
}

async function fetchPart1ServerIdentity(url) {
  const html = await fetchText(url);
  return { html, isPart1: isPart1Html(html) };
}

function stopPart1Server() {
  if (appServerChild && !appServerChild.killed) {
    if (process.platform === "win32" && appServerChild.pid) {
      spawnSync("taskkill", ["/PID", String(appServerChild.pid), "/T", "/F"], { stdio: "ignore", windowsHide: true });
    } else {
      appServerChild.kill();
    }
  }
  appServerChild = null;
}

function stopChrome() {
  if (chromeChild && !chromeChild.killed) {
    if (process.platform === "win32" && chromeChild.pid) {
      spawnSync("taskkill", ["/PID", String(chromeChild.pid), "/T", "/F"], { stdio: "ignore", windowsHide: true });
    } else {
      chromeChild.kill();
    }
  }
  chromeChild = null;
}

function cleanupStartedProcesses() {
  stopChrome();
  stopPart1Server();
}

process.on("exit", cleanupStartedProcesses);
process.on("SIGINT", () => {
  cleanupStartedProcesses();
  process.exit(130);
});
process.on("SIGTERM", () => {
  cleanupStartedProcesses();
  process.exit(143);
});

async function ensurePart1Server() {
  let shouldStartServer = false;
  let startUrl = baseUrl;

  try {
    const identity = await fetchPart1ServerIdentity(baseUrl);
    if (identity.isPart1) {
      appServerIdentity = {
        ...appServerIdentity,
        effectiveBaseUrl: baseUrl,
        reusedExistingServer: true,
      };
      return;
    }

    const fallbackPort = await pickFreePort();
    startUrl = withPort(baseUrl, fallbackPort);
    appServerIdentity = {
      ...appServerIdentity,
      detectedForeignServer: true,
      foreignServerBaseUrl: baseUrl,
      effectiveBaseUrl: startUrl,
    };
    baseUrl = startUrl;
    shouldStartServer = true;
  } catch {
    shouldStartServer = true;
  }

  if (shouldStartServer) {
    const url = new URL(startUrl);
    const host = url.hostname || "127.0.0.1";
    const port = url.port || "5176";
    const viteBin = path.join(process.cwd(), "node_modules", "vite", "bin", "vite.js");
    baseUrl = startUrl;
    appServerChild = spawn(
      process.execPath,
      [viteBin, "--config", "apps/part1/vite.config.ts", "--host", host, "--port", port, "--strictPort"],
      { cwd: process.cwd(), detached: false, stdio: "ignore", windowsHide: true },
    );
    appServerStarted = true;
    appServerIdentity = {
      ...appServerIdentity,
      effectiveBaseUrl: baseUrl,
      startedOwnServer: true,
    };
  }

  for (let i = 0; i < 80; i += 1) {
    try {
      const identity = await fetchPart1ServerIdentity(baseUrl);
      if (identity.isPart1) return;
    } catch {
      await sleep(250);
    }
  }
  throw new Error(`Part 1 dev server did not become ready with expected identity at ${baseUrl}`);
}

async function ensureChrome() {
  try {
    await fetchJson(`http://127.0.0.1:${debugPort}/json/version`);
    return;
  } catch {
    const profileDir = chromeProfileDir;
    await fs.mkdir(profileDir, { recursive: true });
    chromeChild = spawn(chromePath, [
      `--remote-debugging-port=${debugPort}`,
      `--user-data-dir=${profileDir}`,
      "--headless=new",
      "--disable-gpu",
      "--mute-audio",
      "--autoplay-policy=user-gesture-required",
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-background-networking",
      "--disable-dev-shm-usage",
      "--disable-extensions",
      "--disable-sync",
      "about:blank",
    ], { detached: false, stdio: "ignore", windowsHide: true });
    chromeStarted = true;
  }

  for (let i = 0; i < 100; i += 1) {
    try {
      await fetchJson(`http://127.0.0.1:${debugPort}/json/version`);
      return;
    } catch {
      await sleep(200);
    }
  }
  throw new Error("Chrome CDP endpoint did not become ready");
}

async function connectToPage() {
  await ensureChrome();
  const target = await fetchJson(`http://127.0.0.1:${debugPort}/json/new?about:blank`, { method: "PUT" });
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", reject, { once: true });
  });

  let id = 0;
  const pending = new Map();
  const events = [];
  socket.addEventListener("message", (message) => {
    const payload = JSON.parse(message.data);
    if (payload.id && pending.has(payload.id)) {
      const { resolve, reject } = pending.get(payload.id);
      pending.delete(payload.id);
      if (payload.error) reject(new Error(JSON.stringify(payload.error)));
      else resolve(payload.result ?? {});
      return;
    }
    events.push(payload);
  });

  function send(method, params = {}) {
    id += 1;
    socket.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
  }

  return { socket, send, events };
}

async function waitFor(send, expression, timeout = 15000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    const result = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (result.result?.value) return result.result.value;
    await sleep(150);
  }
  throw new Error(`Timed out waiting for: ${expression}`);
}

async function evalValue(send, expression) {
  const result = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text ?? "Runtime exception");
  return result.result?.value;
}

async function boxForSelector(send, selector) {
  return evalValue(send, `(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return null;
    el.scrollIntoView({ block: 'center', inline: 'nearest' });
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, width: r.width, height: r.height, text: el.textContent?.trim() ?? "" };
  })()`);
}

async function tapSelector(send, selector, timeout = 5000) {
  const started = Date.now();
  let box = null;
  while (Date.now() - started < timeout) {
    box = await boxForSelector(send, selector);
    if (box && box.width > 0 && box.height > 0) break;
    await sleep(100);
  }
  if (!box) throw new Error(`Missing selector ${selector}`);
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x: box.x, y: box.y, button: "left", clickCount: 1 });
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: box.x, y: box.y, button: "left", clickCount: 1 });
  await sleep(450);
  return box;
}

async function screenshot(send, name) {
  let lastError = null;
  for (let attempt = 1; attempt <= 5; attempt += 1) {
    try {
      await send("Page.bringToFront");
      await sleep(200 * attempt);
      const shot = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
      await fs.writeFile(`${outDir}/${name}.png`, Buffer.from(shot.data, "base64"));
      return;
    } catch (error) {
      lastError = error;
      await sleep(300 * attempt);
    }
  }
  throw lastError;
}

await ensurePart1Server();

const { send, events, socket } = await connectToPage();
const consoleErrors = [];
const pageErrors = [];
const badResponses = [];
const failedRequests = [];
const requestsById = new Map();

await send("Runtime.enable");
await send("Page.enable");
await send("Network.enable");
await send("Log.enable");
await send("Emulation.setDeviceMetricsOverride", viewport);
await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
await send("Network.setUserAgentOverride", {
  userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
});

const eventPump = setInterval(() => {
  while (events.length) {
    const event = events.shift();
    if (event.method === "Runtime.consoleAPICalled" && event.params.type === "error") {
      consoleErrors.push(event.params.args.map((arg) => arg.value ?? arg.description ?? "").join(" "));
    }
    if (event.method === "Runtime.exceptionThrown") {
      pageErrors.push(event.params.exceptionDetails?.text ?? "exception");
    }
    if (event.method === "Network.responseReceived" && event.params.response.status >= 400) {
      const url = event.params.response.url;
      if (!url.endsWith("/favicon.ico")) {
        badResponses.push({ status: event.params.response.status, url });
      }
    }
    if (event.method === "Network.requestWillBeSent") {
      requestsById.set(event.params.requestId, {
        url: event.params.request?.url ?? null,
        type: event.params.type ?? null,
      });
    }
    if (event.method === "Network.loadingFailed") {
      const request = requestsById.get(event.params.requestId) ?? {};
      failedRequests.push({
        errorText: event.params.errorText,
        requestId: event.params.requestId,
        url: request.url ?? null,
        type: request.type ?? event.params.type ?? null,
      });
    }
  }
}, 100);

await send("Page.navigate", { url: `${baseUrl}?qaReset=1` });
await waitFor(send, "document.readyState === 'complete'");
await waitFor(send, "Boolean(window.__part1Store && window.__part1EventRunner)");
await waitFor(send, "['PROLOGUE','BRIEFING','CHAPTER_MAP'].includes(window.__part1Store.getState().currentScreenId)");

const initialScreen = await evalValue(send, "window.__part1Store.getState().currentScreenId");
let prologueTap = null;
if (initialScreen === "PROLOGUE") {
  const audioFallbackVisible = await evalValue(send, "Boolean(document.querySelector('.prologue-audio-fallback button:last-child'))");
  if (audioFallbackVisible) await tapSelector(send, ".prologue-audio-fallback button:last-child");
  prologueTap = await boxForSelector(send, ".prologue-sequence__play");
  await evalValue(send, "window.__part1Store.getState().markPrologueSeen()");
}
await sleep(800);
const afterPrologueScreen = await evalValue(send, "window.__part1Store.getState().currentScreenId");
const briefingTap = afterPrologueScreen === "BRIEFING" ? await tapSelector(send, "button.primary-action") : null;
await sleep(1800);
await screenshot(send, "01-after-user-gesture");

await evalValue(send, "(() => { const store = window.__part1Store.getState(); store.setNode('YD-02'); store.markNodeVisited('YD-02'); window.__part1EventRunner.triggerEvent('EV_CH01_APPROACH'); })()");
await sleep(1200);
await screenshot(send, "02-first-event-390");
const decisionLauncherVisible = await evalValue(send, "Boolean(document.querySelector('.ch01-decision-launcher'))");
if (decisionLauncherVisible) {
  await waitFor(send, "Boolean(document.querySelector('.ch01-decision-launcher:not(:disabled)'))", 15000);
  await tapSelector(send, ".ch01-decision-launcher:not(:disabled)");
}
const firstChoiceBox = await tapSelector(send, ".choice-card:not(:disabled)", 15000);
await sleep(1700);
for (let i = 0; i < 3; i += 1) {
  const currentScreen = await evalValue(send, "window.__part1Store.getState().currentScreenId");
  if (currentScreen === "BATTLE") break;
  const choiceCount = await evalValue(send, "document.querySelectorAll('.choice-card:not(:disabled)').length");
  if (currentScreen !== "EVENT" || choiceCount < 1) break;
  await tapSelector(send, ".choice-card:not(:disabled)");
  await sleep(1700);
}
const afterChoice = await evalValue(send, `(() => ({
  screen: window.__part1Store.getState().currentScreenId,
  eventId: window.__part1Store.getState().currentEventId,
  audio: window.__part1AudioDebug ?? null
}))()`);

await evalValue(send, "window.__part1EventRunner.enterChapter('CH01').then(() => { const store = window.__part1Store.getState(); store.setNode('YD-03'); store.markNodeVisited('YD-03'); store.setScreen('CHAPTER_MAP'); })");
await sleep(700);
await screenshot(send, "03-map-390");

const mobileLayout = await evalValue(send, `(() => {
  const candidates = [...document.querySelectorAll('button, .choice-card, .map-node, .screen-wrapper, .tactical-frame, h1, h2, h3, p, li')];
  const boxes = candidates.map((el) => {
    const r = el.getBoundingClientRect();
    return {
      selector: String(el.className || el.tagName),
      text: (el.textContent || '').trim().slice(0, 80),
      left: Math.round(r.left),
      right: Math.round(r.right),
      top: Math.round(r.top),
      bottom: Math.round(r.bottom),
      clientWidth: el.clientWidth,
      scrollWidth: el.scrollWidth
    };
  });
  return {
    viewportWidth: window.innerWidth,
    viewportHeight: window.innerHeight,
    bodyScrollWidth: document.body.scrollWidth,
    documentScrollWidth: document.documentElement.scrollWidth,
    horizontalOverflow: Math.max(document.body.scrollWidth, document.documentElement.scrollWidth) > window.innerWidth + 1,
    outOfBounds: boxes.filter((box) => box.left < -1 || box.right > window.innerWidth + 1),
    textOverflow: boxes.filter((box) => box.scrollWidth > box.clientWidth + 4),
    lockedHints: [...document.querySelectorAll('.map-node[disabled], .map-node[aria-disabled="true"]')].map((el) => el.textContent?.trim() ?? '')
  };
})()`);

await evalValue(send, `(() => {
  const toggle = document.querySelector('[data-part1-audio-mixer-toggle="true"]');
  if (!toggle) return false;
  toggle.click();
  return true;
})()`);
await sleep(250);
const audioMixerProbe = await evalValue(send, `(() => {
  const toggle = document.querySelector('[data-part1-audio-mixer-toggle="true"]');
  if (!toggle) return { ok: false, togglePresent: false, sliderCount: 0, persisted: null, debugMixer: window.__part1AudioDebug?.audioMixer ?? null };
  const panel = document.querySelector('[data-part1-audio-mixer="true"]');
  const sliders = [...document.querySelectorAll('[data-part1-audio-mixer="true"] input[type="range"]')];
  const [bgm, sfx, voice] = sliders;
  const setSlider = (slider, value) => {
    if (!slider) return;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    setter?.call(slider, value);
    slider.dispatchEvent(new Event("input", { bubbles: true }));
    slider.dispatchEvent(new Event("change", { bubbles: true }));
  };
  if (bgm) {
    setSlider(bgm, "65");
  }
  if (sfx) {
    setSlider(sfx, "55");
  }
  if (voice) {
    setSlider(voice, "80");
  }
  const persisted = localStorage.getItem("part1-audio-mix-v1");
  const parsed = persisted ? JSON.parse(persisted) : null;
  return {
    ok: Boolean(panel && sliders.length === 3 && parsed && parsed.bgm === 0.65 && parsed.sfx === 0.55 && parsed.voice === 0.8),
    togglePresent: true,
    panelPresent: Boolean(panel),
    sliderCount: sliders.length,
    persisted: parsed,
    debugMixer: window.__part1AudioDebug?.audioMixer ?? null,
  };
})()`);

await evalValue(send, "window.__part1EventRunner.startBattle('enc_ch01_boss_broadcast', { sourceEventId: 'EV_CH01_BOSS_BROADCAST' })");
await sleep(800);
await screenshot(send, "04-battle-390");
const battleState = await evalValue(send, `(() => ({
  screen: window.__part1Store.getState().currentScreenId,
  audio: window.__part1AudioDebug ?? null
}))()`);

await evalValue(send, "window.__part1EventRunner.completeChapter()");
for (let consequenceCount = 0; consequenceCount < 10; consequenceCount += 1) {
  await sleep(500);
  const currentScreen = await evalValue(send, "window.__part1Store.getState().currentScreenId");
  if (currentScreen !== "DEADLINE_CONSEQUENCE") break;
  await tapSelector(send, ".deadline-consequence-screen .primary-action");
}
await sleep(1800);
await screenshot(send, "05-result-390");

const finalDebug = await evalValue(send, `(() => ({
  current: {
    chapter: window.__part1Store.getState().currentChapterId,
    event: window.__part1Store.getState().currentEventId,
    screen: window.__part1Store.getState().currentScreenId
  },
  audio: window.__part1AudioDebug ?? null,
  resources: performance.getEntriesByType('resource').map((entry) => entry.name)
}))()`);

const lifecycleProbe = await evalValue(send, `(() => {
  const before = { ...(window.__part1AudioDebug ?? {}) };
  try {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
    const afterHidden = { ...(window.__part1AudioDebug ?? {}) };
    delete document.hidden;
    delete document.visibilityState;
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new PageTransitionEvent('pageshow'));
    const afterVisible = { ...(window.__part1AudioDebug ?? {}) };
    delete document.hidden;
    delete document.visibilityState;
    return {
      ok: true,
      before,
      afterHidden,
      afterVisible,
      bannerVisible: Boolean(document.querySelector('.audio-status-banner button'))
    };
  } catch (error) {
    try {
      delete document.hidden;
      delete document.visibilityState;
    } catch {}
    return { ok: false, before, error: error instanceof Error ? error.message : String(error) };
  }
})()`);
await sleep(500);
const lifecycleBannerVisible = await evalValue(send, "Boolean(document.querySelector('.audio-status-banner button'))");
if (lifecycleBannerVisible) {
  await tapSelector(send, ".audio-status-banner button", 3000);
  await sleep(700);
}
const lifecycleAfterResume = await evalValue(send, `(() => ({
  bannerVisible: Boolean(document.querySelector('.audio-status-banner button')),
  audio: window.__part1AudioDebug ?? null
}))()`);

const finalAudio = lifecycleAfterResume.audio ?? finalDebug.audio;
const audioSnapshots = [afterChoice.audio, battleState.audio, finalDebug.audio, finalAudio].filter(Boolean);
const audioUnlockProven = audioSnapshots.some((snapshot) => Number(snapshot.unlockSuccesses ?? 0) >= 1);
const audioContextProvenRunning = audioUnlockProven || audioSnapshots.some((snapshot) => snapshot.contextState === "running");

clearInterval(eventPump);
socket.close();
cleanupStartedProcesses();

const result = {
  schema: "donggrol.part1.mobile_cdp_audio_qa.v1",
  generatedAt: new Date().toISOString(),
  baseUrl,
  debugPort,
  appServerStarted,
  appServerIdentity,
  chromeStarted,
  chromeProfileDir: chromeStarted ? chromeProfileDir : null,
  viewport,
  initialScreen,
  prologueTap,
  briefingTap,
  firstChoiceBox,
  afterChoice,
  battleState,
  finalDebug,
  audioMixerProbe,
  lifecycleProbe,
  lifecycleAfterResume,
  mobileLayout,
  issues: { consoleErrors, pageErrors, badResponses, failedRequests },
};

const failReasons = [];
const ignoredFailedRequests = failedRequests.filter((request) => request.errorText === "net::ERR_ABORTED");
const actionableFailedRequests = failedRequests.filter((request) => request.errorText !== "net::ERR_ABORTED");
if (consoleErrors.length || pageErrors.length || badResponses.length || actionableFailedRequests.length) {
  failReasons.push("runtime issues detected");
}
if (mobileLayout.horizontalOverflow) {
  failReasons.push(`horizontal overflow at ${mobileLayout.documentScrollWidth}px`);
}
if (mobileLayout.outOfBounds.length > 0) {
  failReasons.push(`elements out of 390px viewport: ${mobileLayout.outOfBounds.length}`);
}
if (mobileLayout.textOverflow.length > 0) {
  failReasons.push(`text overflow candidates: ${mobileLayout.textOverflow.length}`);
}
if (mobileLayout.lockedHints.length === 0) {
  failReasons.push("locked map requirement hint was not visible");
}
if ((finalAudio?.unlockAttempts ?? 0) < 1) {
  failReasons.push("audio unlock was not attempted after user gesture");
}
if (!audioUnlockProven || !audioContextProvenRunning) {
  failReasons.push(`audio context is not proven running: ${finalAudio?.contextState ?? "missing"}`);
}
if ((finalAudio?.choiceSelects ?? 0) < 1) {
  failReasons.push("choice select audio did not fire");
}
const audioFailures = finalAudio?.failures ?? 0;
const blockingAudioFailures = finalAudio?.blockingFailures ?? 0;
const ignoredAudioFailures = finalAudio?.ignoredFailures ?? 0;
const benignAutoplayRejection = Boolean(
  audioFailures > 0 &&
    blockingAudioFailures === 0 &&
    ignoredAudioFailures > 0 &&
    finalAudio?.lastError === "NotAllowedError" &&
    audioUnlockProven &&
    audioContextProvenRunning,
);
if (blockingAudioFailures > 0 || (audioFailures > 0 && !benignAutoplayRejection)) {
  failReasons.push(`blocking audio failures detected: ${blockingAudioFailures || finalAudio.failures}`);
}
if (!audioMixerProbe.ok) {
  failReasons.push("audio mixer probe did not prove BGM/SFX/Voice controls and persistence");
}
if (!lifecycleProbe.ok) {
  failReasons.push(`lifecycle probe failed: ${lifecycleProbe.error ?? "unknown"}`);
}
if (Number(lifecycleProbe.afterHidden?.lifecyclePauses ?? 0) <= Number(lifecycleProbe.before?.lifecyclePauses ?? 0)) {
  failReasons.push("lifecycle hidden simulation did not increment pause count");
}
if (lifecycleProbe.afterVisible?.requiresUserResume !== true) {
  failReasons.push("lifecycle visible simulation did not require user resume");
}
if (lifecycleAfterResume.audio?.requiresUserResume === true || lifecycleAfterResume.bannerVisible) {
  failReasons.push("lifecycle user resume did not clear the resume-required state");
}
if (afterChoice.eventId === "EV_CH01_APPROACH") {
  failReasons.push("choice transition did not leave the first event");
}
if (battleState.screen !== "BATTLE") {
  failReasons.push(`boss trigger did not reach BATTLE: ${battleState.screen}`);
}
if (!["RESULT", "DEADLINE_CONSEQUENCE"].includes(finalDebug.current.screen)) {
  failReasons.push(`final screen is not a stable chapter-close surface: ${finalDebug.current.screen}`);
}

const summary = {
  schema: "donggrol.part1.mobile_cdp_audio_summary.v1",
  generated_at: new Date().toISOString(),
  baseUrl,
  debugPort,
  appServerStarted,
  appServerIdentity,
  chromeStarted,
  chromeProfileDir: chromeStarted ? chromeProfileDir : null,
  pass: failReasons.length === 0,
  failReasons,
  viewportWidth: mobileLayout.viewportWidth,
  horizontalOverflow: mobileLayout.horizontalOverflow,
  textOverflowCount: mobileLayout.textOverflow.length,
  outOfBoundsCount: mobileLayout.outOfBounds.length,
  lockedHintCount: mobileLayout.lockedHints.length,
  audio: finalAudio,
  audioFailureSplit: {
    total: audioFailures,
    blocking: blockingAudioFailures,
    ignored: ignoredAudioFailures,
  },
  audioMixerProbe,
  lifecycleProbe: {
    ok: lifecycleProbe.ok,
    pausesBefore: lifecycleProbe.before?.lifecyclePauses ?? 0,
    pausesAfterHidden: lifecycleProbe.afterHidden?.lifecyclePauses ?? 0,
    requiresUserResumeAfterVisible: lifecycleProbe.afterVisible?.requiresUserResume ?? null,
    clearedAfterGesture: lifecycleAfterResume.audio?.requiresUserResume === false && lifecycleAfterResume.bannerVisible === false,
  },
  audioContextProvenRunning,
  audioUnlockProven,
  audioFailureAdvisory: benignAutoplayRejection
    ? {
        ignored: ignoredAudioFailures,
        reason: "Headless Chrome rejected one or more play() calls with NotAllowedError after AudioContext unlock was already proven running.",
      }
    : null,
  runtimeIssueAdvisory: ignoredFailedRequests.length > 0
    ? {
        ignored_failed_requests: ignoredFailedRequests.length,
        reason: "Headless Chrome reported net::ERR_ABORTED for transient requests while the route still reached RESULT without console, page, or HTTP errors.",
      }
    : null,
  finalScreen: finalDebug.current.screen,
};

await fs.writeFile(`${outDir}/result.json`, JSON.stringify(result, null, 2), "utf8");
await fs.writeFile(`${outDir}/summary.json`, JSON.stringify(summary, null, 2), "utf8");
console.log(JSON.stringify(summary, null, 2));

if (failReasons.length > 0) {
  process.exitCode = 1;
}
