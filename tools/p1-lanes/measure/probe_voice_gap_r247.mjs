// r247 (USER-20261206-P1-R247-SHORTCUT-BOSS, r246 report ⑥-7): the time table of one scene's recordings around a press of 「선택으로 ↓」. DEV server only (window.__part1Store opens the scene).
// Every tts clip's play / ended / pause is logged with its time since the scene opened; when the shortcut is shown it is pressed, and the number of recordings playing is read every 50 ms for WATCH ms.
// Printed: the clips in order (start, end, length), the pauses between two clips, the press time, the windows with 0 recordings playing after the press, and whether the reading 0.9 s after the press falls into one.
// Usage: node probe_voice_gap_r247.mjs <devUrl> <saveFile> <out.json> [eventId=EV_CH04_SECURITY_BADGES]   env W=375 H=812 WATCH=16000 PRESS=1
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveFile, outFile, eventId = "EV_CH04_SECURITY_BADGES"] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const raw = fs.readFileSync(saveFile, "utf8");
const W = Number(process.env.W || 375), H = Number(process.env.H || 812), WATCH = Number(process.env.WATCH || 16000), PRESS = process.env.PRESS !== "0";
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const ctx = await browser.newContext({ viewport: { width: W, height: H } });
await ctx.addInitScript(({ v }) => {
  if (!sessionStorage.getItem("__seeded")) { localStorage.setItem("donggri-part1-survival-save-v1", v); sessionStorage.setItem("__seeded", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); }
  window.__vg = { log: [], aud: [] };
  const op = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function (...a) {
    const src = (this.currentSrc || this.src || "");
    if (/\/audio\/tts\//.test(src) && !window.__vg.aud.includes(this)) { window.__vg.aud.push(this); const name = src.split("/").pop(); for (const kind of ["playing", "ended", "pause", "error"]) this.addEventListener(kind, () => window.__vg.log.push({ t: Date.now(), kind, name, at: Math.round(this.currentTime * 1000) })); window.__vg.log.push({ t: Date.now(), kind: "play()", name }); }
    return op.apply(this, a);
  };
  window.__vgPlaying = () => window.__vg.aud.filter((x) => !x.paused && !x.ended).length;
}, { v: raw });
const page = await ctx.newPage(); const errors = []; page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 200)));
await page.goto(url, { waitUntil: "networkidle" }); await sleep(1200);
const dlg = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await dlg.count()) { await dlg.click().catch(() => {}); await sleep(900); }
const t0 = await page.evaluate((id) => { const st = window.__part1Store.getState(); st.setEvent(id); st.setScreen("EVENT"); return Date.now(); }, eventId);
const out = { url, eventId, W, H, t0, press: null, samples: [], errors };
let pressed = !PRESS; const start = Date.now();
while (Date.now() - start < WATCH) {
  const s = await page.evaluate(() => { const band = document.querySelector(".event-choice-band"); const m = document.querySelector("main.event-screen"); return { t: Date.now(), ev: m?.dataset.eventId ?? null, playing: window.__vgPlaying(), shown: band?.dataset.eventChoiceBand === "shown" && band?.dataset.eventChoiceBandMode === "voice", kind: band?.dataset.eventChoiceBandLift ? (band.dataset.eventChoiceBandRow ?? "box") : "edge", scrollY: Math.round(scrollY) }; });
  out.samples.push(s);
  if (!pressed && s.shown) { await page.locator(".event-choice-band [data-event-voice-shortcut='shown']").first().click({ timeout: 2000 }).catch((e) => errors.push("press: " + String(e.message).slice(0, 80))); out.press = { t: await page.evaluate(() => Date.now()), kind: s.kind, playingBefore: s.playing }; pressed = true; }
  await sleep(50);
}
out.log = await page.evaluate(() => window.__vg.log);
await page.screenshot({ path: outFile.replace(/\.json$/, ".png") });
await browser.close();
const rel = (t) => ((t - t0) / 1000).toFixed(2);
const clips = []; for (const e of out.log) { if (e.kind === "playing" && !clips.find((c) => c.name === e.name)) clips.push({ name: e.name, start: e.t }); if (e.kind === "ended") { const c = clips.find((x) => x.name === e.name); if (c) c.end = e.t; } }
out.clips = clips.map((c, i) => ({ name: c.name, start: rel(c.start), end: c.end ? rel(c.end) : null, length: c.end ? ((c.end - c.start) / 1000).toFixed(2) : null, pauseBefore: i > 0 && clips[i - 1].end ? ((c.start - clips[i - 1].end) / 1000).toFixed(2) : null }));
const zero = []; let open = null; for (const s of out.samples) { if (out.press && s.t >= out.press.t) { if (s.playing === 0 && open === null) open = s.t; if (s.playing > 0 && open !== null) { zero.push([open, s.t]); open = null; } } } if (open !== null) zero.push([open, null]);
out.zeroAfterPress = zero.map(([a, b]) => ({ from: rel(a), to: b ? rel(b) : null, afterPressMs: out.press ? a - out.press.t : null, lengthMs: b ? b - a : null }));
const at900 = out.press ? out.samples.find((s) => s.t >= out.press.t + 900) : null;
out.at900 = at900 ? { playing: at900.playing, t: rel(at900.t) } : null;
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
console.log(`scene ${eventId} ${W}x${H} | press ${out.press ? rel(out.press.t) + " s (" + out.press.kind + ", playing " + out.press.playingBefore + ")" : "none"} | 0.9 s after the press: playing ${out.at900?.playing ?? "-"}`);
for (const c of out.clips) console.log(`  ${c.name.replace(eventId + "_", "")} ${c.start} -> ${c.end ?? "…"} s (${c.length ?? "?"} s)${c.pauseBefore !== null ? " pause before " + c.pauseBefore + " s" : ""}`);
console.log("  0 recordings after the press:", JSON.stringify(out.zeroAfterPress), "errors", JSON.stringify(errors));
