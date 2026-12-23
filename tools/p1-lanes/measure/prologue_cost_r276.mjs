// r276: the last prologue beat on small screens and large text. Is the copy whole on the screen, and how long does the full text stand before the beat ends?
// Usage: node prologue_cost_r276.mjs <url> <outDir>
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, outDir] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ headless: true });
for (const [w, h, font] of [[320, 640, "large"], [320, 640, "normal"], [390, 844, "normal"], [390, 844, "large"], [1280, 800, "normal"]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const page = await ctx.newPage();
  await page.addInitScript((fontScale) => {
    localStorage.setItem("part1-audio-mix-v1", JSON.stringify({ bgm: 0, sfx: 0, voice: 0 }));
    localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "normal", fontScale, browserTts: false, screenShake: true, highContrast: false, autoAdvance: true, narrationVoice: false }));
  }, font);
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "기록 재생", exact: true }).click({ timeout: 60000 });
  const title = "방송동 편집실 쪽에 사람이 남아 있다.";
  const body = "찾아올 방송 로그는 물이 차오르는 자료실에 있다. 두 곳은 로비에서 길이 갈린다.";
  const watch = await page.evaluate(({ title, body }) => new Promise((resolve) => {
    let started = null, full = null, shot = null;
    const tick = () => {
      const beat = document.querySelector(".prologue-sequence__beat-content");
      const text = beat?.innerText.replace(/\s+/gu, " ") ?? "";
      const now = performance.now();
      if (started === null && text.includes(title)) started = now;
      if (started !== null && full === null && text.includes(body)) {
        full = now;
        const cut = [...beat.querySelectorAll("h1,h2,p")].filter((el) => !el.classList.contains("sr-only")).map((el) => ({ el, r: el.getBoundingClientRect() })).filter(({ el, r }) => r.height > 2 && (r.left < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight || r.top < 0 || el.scrollHeight > el.clientHeight + 2 && getComputedStyle(el).overflow !== "visible")).map(({ el }) => el.className || el.tagName);
        shot = { cut, overflow: document.scrollingElement.scrollWidth - innerWidth };
        window.__full = true;
      }
      if (started !== null && !text.includes(title)) { resolve({ beatMs: Math.round(now - started), revealMs: full && Math.round(full - started), fullMs: full && Math.round(now - full), ...shot }); return; }
      requestAnimationFrame(tick);
    };
    tick();
    setTimeout(() => resolve({ timeout: true, started, full }), 40000);
  }), { title, body }).catch((error) => ({ error: String(error) }));
  console.log(w, font, JSON.stringify(watch));
  await ctx.close();
  // A second pass for the picture: a slower page would move on before the capture.
  const shotCtx = await browser.newContext({ viewport: { width: w, height: h } });
  const shot = await shotCtx.newPage();
  await shot.addInitScript((fontScale) => {
    localStorage.setItem("part1-audio-mix-v1", JSON.stringify({ bgm: 0, sfx: 0, voice: 0 }));
    localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "instant", fontScale, browserTts: false, screenShake: true, highContrast: false, autoAdvance: false, narrationVoice: false }));
  }, font);
  await shot.goto(url, { waitUntil: "domcontentloaded" });
  await shot.getByRole("button", { name: "기록 재생", exact: true }).click({ timeout: 60000 });
  for (let i = 0; i < 60; i += 1) {
    if ((await shot.locator(".prologue-sequence__beat-content").innerText().catch(() => "")).includes(title)) break;
    await shot.locator(".prologue-sequence__advance-surface").click({ timeout: 1500 }).catch(() => undefined);
    await shot.waitForTimeout(300);
  }
  await shot.waitForTimeout(700);
  await shot.screenshot({ path: `${outDir}/prologue_cost_${w}_${font}.png` });
  await shotCtx.close();
}
await browser.close();
