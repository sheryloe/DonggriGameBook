// r195m copy of probe_bgm_voice_render_r194.mjs (original untouched). Adds per-window voice RMS so the lowest voice-minus-BGM window can be classified as a pause between words or active speech.
// Row 77 (and 74): offline render of BGM + voice with the game's real gains. Nothing in the app is changed; this is read-only.
// The game plays BGM and voice as HTMLMediaElements and sets element.volume (linear gain, no compressor: apps/part1/src/utils/audio.ts),
// so a linear offline mix is the same signal chain. Steps:
//   1. play the first scene on the deployed build, sample every media element's volume (voice playing / not playing) and capture voice + bgm URLs
//   2. decodeAudioData for the captured voice cues and ALL 8 BGM files (same folder as the captured BGM URL)
//   3. OfflineAudioContext: render voice alone, BGM alone (ducked gain, mid-track window), and the mix; per 500 ms window inside the voice
//      active region report voice dBFS, BGM dBFS, difference, and the mix peak (clipping above 1.0 would be a defect)
// Usage: node probe_bgm_voice_render_r195m.mjs <url> <out.json> [captureSeconds=30]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";

const [url, outFile = "bgm_voice_render.json", seconds = "30"] = process.argv.slice(2);
const BGM_NAMES = [
  "P1_BGM_01_BENEATH_THE_CONCRETE", "P1_BGM_02_TERMINAL_ROOM", "P1_BGM_03_UNDER_OBSERVATION", "P1_BGM_04_HYDRAULIC_STALKING",
  "P1_BGM_05_QUIET_AT_THIRTY_STORIES", "P1_BGM_06_BENEATH_THE_SURFACE", "P1_BGM_07_ONE_QUIET_ROOM", "P1_BGM_08_THE_MIDNIGHT_BROADCAST",
];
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
    return { els: els.map((e) => ({ k: kind(e), v: +e.volume.toFixed(4) })) };
  }));
  await page.waitForTimeout(150);
}
const withVoice = samples.filter((s) => s.els.some((e) => e.k === "voice") && s.els.some((e) => e.k === "bgm"));
const noVoice = samples.filter((s) => !s.els.some((e) => e.k === "voice") && s.els.some((e) => e.k === "bgm"));
const uniq = (a) => [...new Set(a)];
const gains = {
  voice: uniq(withVoice.flatMap((s) => s.els.filter((e) => e.k === "voice").map((e) => e.v))),
  bgmDucked: uniq(withVoice.flatMap((s) => s.els.filter((e) => e.k === "bgm").map((e) => e.v))),
  bgmFree: uniq(noVoice.flatMap((s) => s.els.filter((e) => e.k === "bgm").map((e) => e.v))),
  samplesWithVoiceAndBgm: withVoice.length, samplesBgmOnly: noVoice.length,
};
const voiceGain = Math.max(...(gains.voice.length ? gains.voice : [0.86]));
const duckedGain = Math.max(...(gains.bgmDucked.length ? gains.bgmDucked : [0.0748]));
const freeGain = Math.max(...(gains.bgmFree.length ? gains.bgmFree : [0.22]));
const result = await page.evaluate(async ({ names, voiceGain, duckedGain, freeGain }) => {
  const els = window.__els || [];
  const voiceUrls = [...new Set(els.map((e) => e.currentSrc).filter((u) => /\/tts\//.test(u)))].slice(0, 5);
  const bgmUrl = els.map((e) => e.currentSrc).find((u) => /\/bgm\//.test(u));
  if (!bgmUrl) return { err: "no bgm url captured" };
  const base = bgmUrl.slice(0, bgmUrl.lastIndexOf("/") + 1);
  const SR = 44100;
  const ac = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: SR });
  const dec = async (u) => ac.decodeAudioData(await (await fetch(u)).arrayBuffer());
  const db = (x) => 20 * Math.log10(Math.max(x, 1e-9));
  const rms = (arr, a, b) => { let s = 0; for (let i = a; i < b; i += 1) s += arr[i] * arr[i]; return Math.sqrt(s / Math.max(1, b - a)); };
  const render = async (len, build) => {
    const oc = new OfflineAudioContext(2, len, SR);
    build(oc);
    const out = await oc.startRendering();
    return [out.getChannelData(0), out.getChannelData(1)];
  };
  const voices = [];
  for (const u of voiceUrls) { try { voices.push({ url: u.split("/").pop(), buf: await dec(u) }); } catch (e) { voices.push({ url: u, err: String(e).slice(0, 80) }); } }
  const rows = [];
  for (const nm of names) {
    let bgm;
    try { bgm = await dec(`${base}${nm}.mp3`); } catch (e) { rows.push({ bgm: nm, err: String(e).slice(0, 80) }); continue; }
    const bgmCh = bgm.getChannelData(0);
    // whole-track loudness (non-silent samples) and loudest 1 s window, at the free (un-ducked) gain
    let sum = 0, n = 0, peak = 0;
    for (let i = 0; i < bgmCh.length; i += 1) { const a = Math.abs(bgmCh[i]); if (a > 1e-3) { sum += a * a; n += 1; } if (a > peak) peak = a; }
    let loud = 0;
    for (let i = 0; i + SR <= bgmCh.length; i += SR) { const r = rms(bgmCh, i, i + SR); if (r > loud) loud = r; }
    const row = { bgm: nm, dur: +bgm.duration.toFixed(1), fileRmsDb: +db(Math.sqrt(sum / Math.max(1, n))).toFixed(2), filePeak: +peak.toFixed(3), loudest1sDb: +db(loud).toFixed(2), mixes: [] };
    for (const v of voices) {
      if (!v.buf) continue;
      const vLen = v.buf.length;
      const total = vLen + SR * 2;
      const startAt = SR; // voice starts at 1.0 s
      const offsetSec = Math.min(bgm.duration * 0.4, Math.max(0, bgm.duration - total / SR - 1));
      const mk = (withV, withB, bg) => render(total, (oc) => {
        if (withB) { const s = oc.createBufferSource(); s.buffer = bgm; const g = oc.createGain(); g.gain.value = bg; s.connect(g).connect(oc.destination); s.start(0, offsetSec); }
        if (withV) { const s = oc.createBufferSource(); s.buffer = v.buf; const g = oc.createGain(); g.gain.value = voiceGain; s.connect(g).connect(oc.destination); s.start(startAt / SR); }
      });
      const [vo] = await mk(true, false, 0);
      const [bo] = await mk(false, true, duckedGain);
      const [bfree] = await mk(false, true, freeGain);
      const [mx] = await mk(true, true, duckedGain);
      const W = SR / 2; const wins = []; let mixPeak = 0;
      for (let i = 0; i < mx.length; i += 1) { const a = Math.abs(mx[i]); if (a > mixPeak) mixPeak = a; }
      // r195m: EVERY 500 ms window inside the cue (no -45 dB skip); voice RMS recorded per window.
      for (let i = startAt; i + W <= startAt + vLen; i += W) {
        const vr = db(rms(vo, i, i + W)); const br = db(rms(bo, i, i + W)); const bf = db(rms(bfree, i, i + W));
        wins.push({ t: +((i - startAt) / SR).toFixed(2), v: +vr.toFixed(2), b: +br.toFixed(2), d: +(vr - br).toFixed(2), dFree: +(vr - bf).toFixed(2), active: vr > -40 });
      }
      const act = wins.filter((x) => x.active); const old45 = wins.filter((x) => x.v >= -45);
      const mean = (arr, k) => arr.length ? +(arr.reduce((s, x) => s + x[k], 0) / arr.length).toFixed(2) : null;
      const minW = (arr, k) => arr.length ? arr.reduce((m, x) => (x[k] < m[k] ? x : m), arr[0]) : null;
      const lowAll = minW(wins, "d"); const lowAct = minW(act, "d");
      row.mixes.push({
        voice: v.url, voiceDur: +v.buf.duration.toFixed(2), windowsAll: wins.length, windowsActive: act.length, windowsOrig45: old45.length,
        meanDAll: mean(wins, "d"), meanDActive: mean(act, "d"), minDAll: lowAll?.d ?? null, minDActive: lowAct?.d ?? null, minDOrig45: minW(old45, "d")?.d ?? null,
        lowestAllWindow: lowAll, lowestActiveWindow: lowAct,
        minDFreeAll: minW(wins, "dFree")?.dFree ?? null, minDFreeActive: minW(act, "dFree")?.dFree ?? null,
        activeBelowZero: act.filter((x) => x.d < 0).length, allBelowZero: wins.filter((x) => x.d < 0).length, silentBelowZero: wins.filter((x) => !x.active && x.d < 0).length,
        mixPeak: +mixPeak.toFixed(3), clipped: mixPeak > 1, wins,
      });
    }
    rows.push(row);
  }
  return { base, voiceUrls: voiceUrls.map((u) => u.split("/").pop()), voices: voices.map((v) => v.err ? v : { url: v.url, dur: +v.buf.duration.toFixed(2) }), rows };
}, { names: BGM_NAMES, voiceGain, duckedGain, freeGain });
const out = { gains, used: { voiceGain, duckedGain, freeGain }, result };
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
const rows = result.rows ?? [];
console.log(JSON.stringify({ gains, used: out.used, voices: result.voices, err: result.err }));
for (const r of rows) {
  const m = r.mixes ?? [];
  const mn = (k) => m.length ? Math.min(...m.map((x) => x[k] ?? 99)) : null;
  console.log(r.bgm, r.err ?? `dur ${r.dur}s fileRms ${r.fileRmsDb} loudest1s ${r.loudest1sDb} mixes ${m.length} minD(all) ${mn("minDAll")} minD(active>-40) ${mn("minDActive")} minD(orig -45) ${mn("minDOrig45")} activeBelow0 ${m.reduce((s, x) => s + x.activeBelowZero, 0)} silentBelow0 ${m.reduce((s, x) => s + x.silentBelowZero, 0)} clipped ${m.some((x) => x.clipped)}`);
}
await browser.close();
