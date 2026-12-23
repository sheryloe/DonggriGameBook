// r195 (row 22): per choice card of the given events, the height of each child (class, height, margins, line-height, font size) at a phone width.
//   node probe_choice_parts_r195.mjs <saveDir> <chapter CH01..> <eventId> [w] [base]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [dir, ch, ev, w = "375", base = "http://127.0.0.1:5181/"] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: Number(w), height: 812 } });
await ctx.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__s")) { localStorage.setItem(k, v); sessionStorage.setItem("__s", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, { k: "donggri-part1-survival-save-v1", v: fs.readFileSync(`${dir}/save_${ch}.json`, "utf8") });
const page = await ctx.newPage();
await page.goto(base, { waitUntil: "networkidle" });
const b = page.getByRole("button", { name: /작전 계속/ }).first(); if (await b.count()) { await b.click(); await sleep(2500); }
await page.evaluate(({ ch, ev }) => window.__part1Store.setState({ currentChapterId: ch, currentEventId: ev, currentScreenId: "EVENT" }), { ch, ev });
await sleep(800);
const r = await page.evaluate(() => [...document.querySelectorAll(".choice-card")].map((c) => {
  const cs = getComputedStyle(c);
  const walk = (el, d) => [...el.children].flatMap((k) => { const s = getComputedStyle(k); const b = k.getBoundingClientRect(); const line = `${"  ".repeat(d)}${(k.className.toString().split(/\s+/)[0] || k.tagName)}:${Math.round(b.height)} w${Math.round(b.width)} (mt${s.marginTop} mb${s.marginBottom} pt${s.paddingTop} pb${s.paddingBottom} lh${s.lineHeight} fs${s.fontSize} ${s.display}${s.position === "absolute" ? " abs" : ""}) "${(k.children.length ? "" : k.innerText).slice(0, 24)}"`; return d < 2 ? [line, ...walk(k, d + 1)] : [line]; });
  return { id: c.getAttribute("data-choice-id"), h: Math.round(c.getBoundingClientRect().height), pad: `${cs.paddingTop}/${cs.paddingBottom}`, gap: cs.rowGap, display: cs.display, kids: walk(c, 1) };
}));
for (const x of r) console.log(x.id, x.h, "pad", x.pad, x.display, "gap", x.gap, "\n" + x.kids.join("\n"));
await browser.close();
