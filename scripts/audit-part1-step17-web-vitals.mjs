import fs from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";

const root = path.resolve(import.meta.dirname, "..");
const valueArg = (key) => process.argv.find(value => value.startsWith(key + "="))?.slice(key.length + 1);
const explicitOutput = valueArg("--output");
const outputPath = explicitOutput ? path.resolve(explicitOutput) : path.join(root, "docs", "ops", "PART1_STEP17_WEB_VITALS.json");
const diagnostic = process.argv.includes("--diagnostic");
const traceDir = valueArg("--trace-dir");
if (traceDir && !diagnostic) throw new Error("trace_requires_diagnostic_separate_from_gate_runs");
if (diagnostic && !explicitOutput) throw new Error("diagnostic_requires_separate_output");
if (explicitOutput) { try { await fs.access(outputPath); throw new Error("output_exists"); } catch(error) { if (error.code !== "ENOENT") throw error; } }
async function saveTrace(cdp, ordinal) {
  const done = new Promise(resolve => cdp.once("Tracing.tracingComplete", resolve));
  await cdp.send("Tracing.end"); const {stream} = await done;
  const chunks = []; let eof = false;
  while(!eof) { const chunk = await cdp.send("IO.read", {handle:stream}); chunks.push(chunk.data); eof=chunk.eof; }
  await cdp.send("IO.close", {handle:stream});
  const file=path.resolve(traceDir, "first-click-"+ordinal+".json");
  await fs.mkdir(path.dirname(file), {recursive:true}); await fs.writeFile(file,chunks.join(""),{flag:"wx"});
  return file;
}
const baseUrlArg = process.argv.find((value) => value.startsWith("--base-url="));
const baseUrl = baseUrlArg?.slice("--base-url=".length) ?? "http://127.0.0.1:5181/";

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
};

async function measure(browser, profile, ordinal) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  if (profile === "slow3g_cpu4x") {
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 400,
      downloadThroughput: 50 * 1024,
      uploadThroughput: 50 * 1024,
      connectionType: "cellular3g",
    });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  }
  await page.addInitScript(() => {
    window.__part1Vitals = { lcp: 0, cls: 0, inp: 0, events: [], long_tasks: [], clicked_cta: null };
    // Read the actual clicked button before React removes it, not a racing locator snapshot.
    document.addEventListener("click", event => {
      const button=event.target?.closest?.(".prologue-sequence__play");
      if(button){const box=button.getBoundingClientRect();window.__part1Vitals.clicked_cta={width:box.width,height:box.height};}
    },true);
    new PerformanceObserver((list) => {
      const entries = list.getEntries();
      const last = entries.at(-1);
      if (last) window.__part1Vitals.lcp = last.startTime;
    }).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (!entry.hadRecentInput) window.__part1Vitals.cls += entry.value;
      }
    }).observe({ type: "layout-shift", buffered: true });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        window.__part1Vitals.inp = Math.max(window.__part1Vitals.inp, entry.duration ?? 0);
        window.__part1Vitals.events.push({name:entry.name, interaction_id:entry.interactionId, start:entry.startTime, duration:entry.duration, input_delay:entry.processingStart-entry.startTime, processing:entry.processingEnd-entry.processingStart, presentation_delay:Math.max(0,entry.startTime+entry.duration-entry.processingEnd)});
      }
    }).observe({ type: "event", buffered: true, durationThreshold: 16 });
    new PerformanceObserver(list => { for(const entry of list.getEntries()) window.__part1Vitals.long_tasks.push({start:entry.startTime,duration:entry.duration}); }).observe({type:"longtask",buffered:true});
  });
  const started = performance.now();
  const response = await page.goto(`${baseUrl}?qaReset=1&step17Run=${profile}-${ordinal}`, {
    waitUntil: "domcontentloaded",
    timeout: profile === "slow3g_cpu4x" ? 60000 : 30000,
  });
  const cta = page.locator(".prologue-sequence__play");
  await cta.waitFor({ state: "visible", timeout: profile === "slow3g_cpu4x" ? 60000 : 15000 });
  await page.waitForFunction(() => {
    const element = document.querySelector(".prologue-sequence__play");
    const box = element?.getBoundingClientRect();
    return Boolean(box && box.width >= 48 && box.height >= 48);
  }, null, { timeout: profile === "slow3g_cpu4x" ? 60000 : 15000 });
  const ctaVisibleMs = performance.now() - started;
  const ctaBox = await cta.boundingBox();
  if(traceDir) await cdp.send("Tracing.start", {categories:"devtools.timeline,v8,blink.user_timing,disabled-by-default-devtools.timeline", transferMode:"ReturnAsStream"});
  await cta.click();
  await page.waitForTimeout(2500);
  const metrics = await page.evaluate(() => {
    const resources = performance.getEntriesByType("resource");
    return {
      ...window.__part1Vitals,
      transfer_bytes: resources.reduce((sum, entry) => sum + Number(entry.transferSize || 0), 0),
      decoded_body_bytes: resources.reduce((sum, entry) => sum + Number(entry.decodedBodySize || 0), 0),
      resource_count: resources.length,
      horizontal_overflow: Math.max(document.body.scrollWidth, document.documentElement.scrollWidth) > window.innerWidth + 1,
    };
  });
  const tracePath = traceDir ? await saveTrace(cdp, ordinal) : null;
  await context.close();
  return {
    profile,
    ordinal,
    http_status: response?.status() ?? null,
    cta_visible_ms: Math.round(ctaVisibleMs),
    cta_width: Math.round(metrics.clicked_cta?.width ?? 0),
    pre_click_cta_width: Math.round(ctaBox?.width ?? 0),
    cta_height: Math.round(metrics.clicked_cta?.height ?? 0),
    pre_click_cta_height: Math.round(ctaBox?.height ?? 0),
    lcp_ms: Math.round(metrics.lcp),
    cls: Number(metrics.cls.toFixed(4)),
    inp_ms: Math.round(metrics.inp),
    event_timing: metrics.events,
    long_tasks: metrics.long_tasks,
    trace_path: tracePath,
    transfer_bytes: metrics.transfer_bytes,
    decoded_body_bytes: metrics.decoded_body_bytes,
    resource_count: metrics.resource_count,
    horizontal_overflow: metrics.horizontal_overflow,
  };
}

const browser = await chromium.launch({ headless: true });
try {
  const normal = [];
  const slow = [];
  for (let ordinal = 1; ordinal <= (diagnostic ? 1 : 3); ordinal += 1) normal.push(await measure(browser, "normal", ordinal));
  for (let ordinal = 1; ordinal <= (diagnostic ? 0 : 3); ordinal += 1) slow.push(await measure(browser, "slow3g_cpu4x", ordinal));
  const slowCta = slow.map((run) => run.cta_visible_ms);
  const gates = {
    normal_lcp_2500_three_runs: normal.every((run) => run.lcp_ms > 0 && run.lcp_ms <= 2500),
    normal_cls_0_1_three_runs: normal.every((run) => run.cls <= 0.1),
    normal_inp_200_three_runs: normal.every((run) => run.inp_ms <= 200),
    slow3g_cpu4x_cta_median_8000: median(slowCta) <= 8000,
    slow3g_cpu4x_cta_worst_10000: Math.max(...slowCta) <= 10000,
    primary_cta_48px: [...normal, ...slow].every((run) => run.cta_width >= 48 && run.cta_height >= 48),
    horizontal_overflow_zero: [...normal, ...slow].every((run) => !run.horizontal_overflow),
  };
  const report = {
    schema: "donggrol.part1.step17_web_vitals.v1",
    generated_at: new Date().toISOString(),
    base_url: baseUrl,
    methodology: {
      browser: "playwright-chromium-headless",
      viewport: "390x844",
      normal_runs: normal.length,
      slow_runs: slow.length,
      slow_profile: "400ms latency, 400kbps down/up, CPU 4x",
      limitation: "Synthetic maximum Event Timing duration after one click, not field INP; physical-device evidence remains separate",
      diagnostic_trace: diagnostic,
    },
    normal,
    slow3g_cpu4x: slow,
    slow_cta_median_ms: median(slowCta),
    slow_cta_worst_ms: Math.max(...slowCta),
    gates,
    pass: diagnostic ? null : Object.values(gates).every(Boolean),
  };
  await fs.mkdir(path.dirname(outputPath), {recursive:true});
  await fs.writeFile(outputPath, `${JSON.stringify(report, null, 2)}\n`, {encoding:"utf8", flag:explicitOutput ? "wx" : "w"});
  console.log(JSON.stringify(report, null, 2));
  if (!diagnostic && !report.pass) process.exitCode = 1;
} finally {
  await browser.close();
}
