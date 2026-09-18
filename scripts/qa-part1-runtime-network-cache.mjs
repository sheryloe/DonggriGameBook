#!/usr/bin/env node

import assert from "node:assert/strict";
import http from "node:http";
import { spawn } from "node:child_process";
import { chromium } from "playwright";

const appPort = Number(process.env.P1_NETWORK_CACHE_PORT ?? 5198);
if (!Number.isInteger(appPort) || appPort < 1 || appPort > 65_535) {
  throw new Error(`invalid_network_cache_port:${process.env.P1_NETWORK_CACHE_PORT ?? ""}`);
}
const appUrl = `http://127.0.0.1:${appPort}/`;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function reachable(url) {
  try { return (await fetch(url, { signal: AbortSignal.timeout(1_000) })).ok; } catch { return false; }
}

async function startApp() {
  if (await reachable(appUrl)) return null;
  const child = spawn(process.execPath, [
    "node_modules/vite/bin/vite.js", "--config", "apps/part1/vite.config.ts",
    "--host", "127.0.0.1", "--port", String(appPort), "--strictPort",
  ], { cwd: process.cwd(), windowsHide: true, stdio: "ignore" });
  for (let attempt = 0; attempt < 60; attempt += 1) {
    if (await reachable(appUrl)) return child;
    if (child.exitCode !== null) throw new Error(`network_cache_app_exited:${child.exitCode}`);
    await wait(250);
  }
  child.kill();
  throw new Error("network_cache_app_timeout");
}

const counts = new Map();
const increment = (key) => counts.set(key, (counts.get(key) ?? 0) + 1);
const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="2" height="2"><rect width="2" height="2" fill="#0f0"/></svg>');
const audioBytes = Buffer.alloc(1_024, 7);
const fixtureServer = http.createServer(async (request, response) => {
  const pathname = new URL(request.url ?? "/", "http://fixture").pathname;
  increment(pathname);
  response.setHeader("Access-Control-Allow-Origin", "*");
  if (pathname === "/slow") {
    await wait(180);
    response.writeHead(200, { "Content-Type": "text/plain", "Cache-Control": "no-store" });
    response.end("slow-ok");
    return;
  }
  if (pathname === "/retry" && counts.get(pathname) === 1) {
    response.writeHead(503, { "Content-Type": "text/plain" }); response.end("retry"); return;
  }
  if (pathname === "/image-fail.svg") {
    response.writeHead(503, { "Content-Type": "text/plain" }); response.end("image-fail"); return;
  }
  if (pathname === "/image-ok.svg") {
    response.writeHead(200, { "Content-Type": "image/svg+xml", "Cache-Control": "public,max-age=31536000,immutable" }); response.end(svg); return;
  }
  if (pathname === "/audio-retry.mp3" && counts.get(pathname) === 1) {
    response.writeHead(503, { "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store" }); response.end(); return;
  }
  if (pathname.endsWith(".mp3")) {
    response.writeHead(206, {
      "Content-Type": "audio/mpeg",
      "Content-Length": String(audioBytes.length),
      "Content-Range": `bytes 0-${audioBytes.length - 1}/${audioBytes.length}`,
      "Accept-Ranges": "bytes",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public,max-age=31536000,immutable",
    });
    response.end(audioBytes);
    return;
  }
  response.writeHead(200, { "Content-Type": "text/plain", "Cache-Control": "public,max-age=31536000,immutable" });
  response.end(`${pathname}:${counts.get(pathname)}`);
});
await new Promise((resolve) => fixtureServer.listen(0, "127.0.0.1", resolve));
const fixturePort = fixtureServer.address().port;
const fixtureBase = `http://127.0.0.1:${fixturePort}`;

const appProcess = await startApp();
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await context.newPage();

try {
  await page.goto(appUrl, { waitUntil: "domcontentloaded", timeout: 60_000 });
  await page.evaluate(async () => {
    window.__p1NetworkPolicy = await import("/src/loaders/runtimeLoadPolicy.ts");
    window.__p1ContentLoader = (await import("/src/loaders/contentLoader.ts")).contentLoader;
    await window.__p1ContentLoader.loadAll();
    window.__p1ResourceEvents = [];
    window.addEventListener("part1-resource-state", (event) => window.__p1ResourceEvents.push(event.detail));
  });

  const loadedSessionBefore = await page.evaluate(() => {
    const chapter = window.__p1ContentLoader.getChapter("CH01");
    return { chapterId: chapter?.chapter_id ?? null, loadedChapterIds: window.__p1ContentLoader.getLoadedChapterIds() };
  });
  assert.equal(loadedSessionBefore.chapterId, "CH01");
  assert.deepEqual(loadedSessionBefore.loadedChapterIds, ["CH01"]);

  const slow = await page.evaluate(async (base) => {
    const started = performance.now();
    const text = await window.__p1NetworkPolicy.fetchPart1Text(`${base}/slow`);
    return { text, elapsed: performance.now() - started };
  }, fixtureBase);
  assert.equal(slow.text, "slow-ok");
  assert.ok(slow.elapsed >= 150, `slow_elapsed:${slow.elapsed}`);

  const retryText = await page.evaluate((base) => window.__p1NetworkPolicy.fetchPart1Text(`${base}/retry`), fixtureBase);
  assert.equal(retryText, "/retry:2");
  assert.equal(counts.get("/retry"), 2);

  await context.setOffline(true);
  const offlinePromise = page.evaluate((base) => window.__p1NetworkPolicy.fetchPart1Text(`${base}/offline`), fixtureBase);
  await wait(180);
  const loadedSessionOffline = await page.evaluate(() => {
    const chapter = window.__p1ContentLoader.getChapter("CH01");
    return { chapterId: chapter?.chapter_id ?? null, loadedChapterIds: window.__p1ContentLoader.getLoadedChapterIds() };
  });
  assert.deepEqual(loadedSessionOffline, loadedSessionBefore, "loaded_session_content_must_remain_available_offline");
  await context.setOffline(false);
  assert.equal(await offlinePromise, "/offline:1");

  const partial = await page.evaluate(async (base) => {
    const results = await Promise.allSettled([
      window.__p1NetworkPolicy.preloadPart1Image(`${base}/image-ok.svg`),
      window.__p1NetworkPolicy.preloadPart1Image(`${base}/image-fail.svg`),
    ]);
    return results.map((result) => result.status);
  }, fixtureBase);
  assert.deepEqual(partial, ["fulfilled", "rejected"]);
  assert.equal(counts.get("/image-fail.svg"), 2);

  await page.evaluate((base) => window.__p1NetworkPolicy.preloadPart1Audio(`${base}/audio-retry.mp3`), fixtureBase);
  assert.equal(counts.get("/audio-retry.mp3"), 2);

  await page.evaluate(async (base) => {
    await window.__p1NetworkPolicy.fetchPart1Text(`${base}/content-cache`);
    await window.__p1NetworkPolicy.fetchPart1Text(`${base}/content-cache`);
    await window.__p1NetworkPolicy.preloadPart1Image(`${base}/image-ok.svg`);
  }, fixtureBase);
  assert.equal(counts.get("/content-cache"), 2, "content_no_store_must_refetch");
  assert.equal(counts.get("/image-ok.svg"), 1, "immutable_image_should_use_browser_cache");

  const events = await page.evaluate((base) => window.__p1ResourceEvents.filter((event) => event.resourceId.startsWith(base)), fixtureBase);
  assert.ok(events.some((event) => event.status === "offline"));
  assert.ok(events.some((event) => event.kind === "image" && event.status === "error"));
  assert.ok(events.some((event) => event.kind === "audio" && event.status === "ready"));

  console.log(JSON.stringify({
    pass: true,
    slow_network_ms: Math.round(slow.elapsed),
    offline_contract: "loaded-session-only",
    unprimed_cold_offline_claimed: false,
    loaded_session_chapters_available_offline: loadedSessionOffline.loadedChapterIds,
    offline_transition: "offline->online->ready",
    retry_requests: counts.get("/retry"),
    partial_cdn: { image_ready: 1, image_error: 1 },
    audio_range_retry_requests: counts.get("/audio-retry.mp3"),
    cache: { content_no_store_requests: counts.get("/content-cache"), immutable_image_requests: counts.get("/image-ok.svg") },
    recovery_events: events.length,
  }, null, 2));
} finally {
  await browser.close();
  await new Promise((resolve) => fixtureServer.close(resolve));
  if (appProcess) appProcess.kill();
}
