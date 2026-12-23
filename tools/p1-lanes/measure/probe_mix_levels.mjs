// Rows 74 / 77: how far is BGM ducked while a voice line plays, and is the voice louder than the BGM in the mix?
// Plays the first scene on a deployed build, hooks HTMLMediaElement.play, samples every audio element's volume while a voice line is active,
// reads window.__part1AudioDebug.bgmDuckFactor, then decodes one BGM file and the voice files in the page (decodeAudioData) for their RMS.
// mix level (dBFS) = file RMS + 20*log10(element volume at that moment). Usage: node probe_mix_levels.mjs <url> <out.json> [seconds=40]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";

const [url, outFile = "mix_levels.json", seconds = "40"] = process.argv.slice(2);
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const page = await (await browser.newContext({ viewport: { width: 375, height: 812 } })).newPage();
await page.addInitScript(() => {
  window.__els = [];
  const orig = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () { if (!window.__els.includes(this)) window.__els.push(this); return orig.apply(this, arguments); };
});
await page.goto(url, { waitUntil: "domcontentloaded" });
await page.getByRole("button", { name: "기록 재생", exact: true }).click();
await page.getByRole("button", { name: "건너뛰기", exact: true }).click({ timeout: 15000 });
await page.getByRole("button", { name: "여의도 기록선에 진입", exact: true }).click({ timeout: 30000 });
await page.waitForTimeout(1500);
for (let k = 0; k < 4; k += 1) { const d = page.locator('[role="dialog"] button').first(); if (await d.count()) { await d.click().catch(() => {}); await page.waitForTimeout(400); } }
await page.getByRole("button", { name: /작전 지역 진입/ }).click({ timeout: 30000 });
const samples = [];
const t0 = Date.now();
while (Date.now() - t0 < Number(seconds) * 1000) {
  samples.push(await page.evaluate(() => {
    const els = (window.__els || []).filter((e) => !e.paused && !e.ended);
    const kind = (e) => (/\/tts\//.test(e.currentSrc) ? "voice" : /\/bgm\//.test(e.currentSrc) ? "bgm" : "other");
    return { t: Math.round(performance.now()), duck: window.__part1AudioDebug?.bgmDuckFactor ?? null, reasons: window.__part1AudioDebug?.bgmDuckReasons ?? null, els: els.map((e) => ({ k: kind(e), v: +e.volume.toFixed(4), src: e.currentSrc.split("/").pop() })) };
  }));
  await page.waitForTimeout(150);
}
const both = samples.filter((s) => s.els.some((e) => e.k === "voice") && s.els.some((e) => e.k === "bgm"));
const bgmOnly = samples.filter((s) => !s.els.some((e) => e.k === "voice") && s.els.some((e) => e.k === "bgm"));
const files = await page.evaluate(async () => {
  const urls = [...new Set((window.__els || []).map((e) => e.currentSrc).filter((u) => /\/(tts|bgm)\//.test(u)))].slice(0, 8);
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const out = [];
  for (const u of urls) {
    try {
      const buf = await ctx.decodeAudioData(await (await fetch(u)).arrayBuffer());
      const ch = buf.getChannelData(0); let sum = 0, n = 0, peak = 0;
      for (let i = 0; i < ch.length; i += 1) { const a = ch[i]; if (Math.abs(a) > 1e-3) { sum += a * a; n += 1; } if (Math.abs(a) > peak) peak = Math.abs(a); }
      out.push({ src: u.split("/").pop(), kind: /\/tts\//.test(u) ? "voice" : "bgm", dur: +buf.duration.toFixed(1), rmsDb: +(10 * Math.log10(sum / Math.max(1, n))).toFixed(2), peak: +peak.toFixed(3) });
    } catch (e) { out.push({ src: u, err: String(e).slice(0, 80) }); }
  }
  return out;
});
const res = { samples: samples.length, voiceAndBgm: both.length, bgmOnly: bgmOnly.length, duckWhileVoice: [...new Set(both.map((s) => s.duck))], duckWhileNoVoice: [...new Set(bgmOnly.map((s) => s.duck))], voiceVol: [...new Set(both.flatMap((s) => s.els.filter((e) => e.k === "voice").map((e) => e.v)))], bgmVolWhileVoice: [...new Set(both.flatMap((s) => s.els.filter((e) => e.k === "bgm").map((e) => e.v)))], bgmVolNoVoice: [...new Set(bgmOnly.flatMap((s) => s.els.filter((e) => e.k === "bgm").map((e) => e.v)))], files };
fs.writeFileSync(outFile, JSON.stringify({ res, samples }, null, 1));
console.log(JSON.stringify(res));
await browser.close();
