// r290 (copy of pair_browser_r285.mjs): every release number in the page text reads r---; the first screen of r285 still showed it, because it stands in a link.
// r285 pair evaluation: keeps one headless browser open per seat so an evaluator can play by hand with pair_step_r285.mjs. Usage: node pair_browser_r285.mjs <seats.json>  ([{name, port, url, w, h, profile}]); ends when <profile>/../STOP exists.
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";
const seats = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const stop = path.join(path.dirname(process.argv[2]), "STOP");
const open = [];
for (const s of seats) {
  const ctx = await chromium.launchPersistentContext(s.profile, { headless: true, viewport: { width: s.w, height: s.h }, args: [`--remote-debugging-port=${s.port}`, "--autoplay-policy=no-user-gesture-required", "--mute-audio"] });
  const page = ctx.pages()[0] ?? await ctx.newPage();
  const errors = path.join(path.dirname(s.profile), `${s.name}.errors.txt`);
  page.on("console", (m) => { if (m.type() === "error") fs.appendFileSync(errors, `console ${m.text().slice(0, 300)}\n`); });
  page.on("pageerror", (e) => fs.appendFileSync(errors, `page ${String(e.message).slice(0, 300)}\n`));
  // The release label would tell the evaluator which site is the newer one.
  await page.addInitScript(() => setInterval(() => { const w = document.createTreeWalker(document.body ?? document.documentElement, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const n = w.currentNode; if (/r2\d\d/.test(n.data)) n.data = n.data.replace(/r2\d\d/g, "r---"); } }, 100));
  await page.goto(s.url, { waitUntil: "domcontentloaded" });
  open.push(ctx); console.log("ready", s.name, s.port);
}
while (!fs.existsSync(stop)) await new Promise((r) => setTimeout(r, 3000));
for (const ctx of open) await ctx.close();
console.log("closed");
