// DEV server only: plays a voice line through utils/audio and stops it before the file has loaded (what leaving a scene fast does), then reports
// the rejection, the audio failure counters and whether the 「브라우저가 오디오 재생을 막았습니다」 banner appeared. Usage: node probe_voice_abort_direct.mjs [url]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
const base = process.argv[2] ?? "http://localhost:5173/";
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const page = await (await browser.newContext({ viewport: { width: 375, height: 812 } })).newPage();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await page.addInitScript(() => {
  window.__rej = [];
  const o = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () { const p = o.apply(this, arguments); p.catch((e) => window.__rej.push(e.name)); return p; };
});
await page.goto(base, { waitUntil: "networkidle" }); await sleep(800);
const clickText = async (t, wait = 800) => { const b = page.getByRole("button", { name: t }).first(); for (let i = 0; i < 40; i++) { if (await b.count() && await b.isEnabled().catch(() => false)) { await b.click().catch(() => {}); await sleep(wait); return; } await sleep(300); } };
await clickText("기록 재생", 1000); await clickText("건너뛰기", 1000); await clickText("기록선에 진입"); await clickText("알겠습니다"); await clickText("작전 지역 진입", 3000);
const r = await page.evaluate(async () => { try {
  const a = await import("/src/utils/audio.ts");
  const src = "/generated/audio/tts/P1/CH01/EV_CH01_BRIEFING_lit_narration_L1.mp3";
  const before = { ...(window.__part1AudioDebug ?? {}) };
  const el = a.playVoiceLine(src, 0.86);
  a.stopActiveVoiceLine("scene-left");
  await new Promise((r) => setTimeout(r, 600));
  const after = window.__part1AudioDebug ?? {};
  return { src: src?.split("/").pop(), got: !!el, rejects: window.__rej, failuresBefore: before.failures ?? 0, failuresAfter: after.failures ?? 0, blocking: after.blockingFailures ?? 0, lastError: after.lastError, banner: !!document.querySelector(".audio-status-banner"), bannerText: document.querySelector(".audio-status-banner span")?.textContent }; } catch (e) { return { error: String(e.message), src: window.__srcDbg }; } });
console.log(JSON.stringify(r));
await browser.close();
