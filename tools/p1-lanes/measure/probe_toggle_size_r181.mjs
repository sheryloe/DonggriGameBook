// r181 rescore: size of the settings/audio toggles (.audio-mixer-toggle) from the title through the prologue-enter moment and the first briefing.
// The r181 driver run at 1280 listed them as 45x40 / 57x40 at step 2 (prologue-enter), the other three runs did not.
//   node probe_toggle_size_r181.mjs <url> <w> <h> <out.json>
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, w, h, outFile] = [process.argv[2], Number(process.argv[3]), Number(process.argv[4]), process.argv[5]];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const page = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
const snap = (tag) => page.evaluate((tag) => ({ tag, t: Math.round(performance.now()), toggles: [...document.querySelectorAll(".audio-mixer-toggle, [class*=mixer-toggle]")].filter((e) => e.offsetParent !== null || getComputedStyle(e).position === "fixed").map((e) => ({ text: (e.textContent || "").trim().slice(0, 8), w: e.offsetWidth, h: e.offsetHeight, cls: e.className.toString().slice(0, 60), screen: document.querySelector("[data-part1-screen]")?.getAttribute("data-part1-screen") ?? "" })) }), tag);
const out = [];
await page.goto(url, { waitUntil: "networkidle" });
await sleep(800); out.push(await snap("title"));
await page.getByRole("button", { name: /기록 재생/ }).click();
const t0 = Date.now();
let entered = false;
while (Date.now() - t0 < 40000) {
  await sleep(1000);
  out.push(await snap("prologue+" + Math.round((Date.now() - t0) / 1000) + "s"));
  if (await page.locator("button", { hasText: /작전 지역|제1장|진입/ }).first().isVisible().catch(() => false) && !entered) { entered = true; out.push(await snap("enter-visible")); break; }
}
for (let i = 0; i < 6; i++) { await sleep(500); out.push(await snap("after+" + i)); }
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
const sizes = new Set(out.flatMap((s) => s.toggles.map((t) => `${t.text}:${t.w}x${t.h}`)));
console.log("distinct toggle sizes:", [...sizes].join(" | "));
console.log("under 44:", out.flatMap((s) => s.toggles.filter((t) => t.w < 44 || t.h < 44).map((t) => `${s.tag} ${t.text} ${t.w}x${t.h}`)).join("; ") || "none");
await browser.close();
