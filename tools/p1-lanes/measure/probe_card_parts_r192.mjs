// r192: per map node card, the height of each child (and margins), to see where a card's pixels go. Usage: node probe_card_parts_r192.mjs <save.json> <w> <h> <url>
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [file, w = "375", h = "812", base] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true });
const page = await (await browser.newContext({ viewport: { width: Number(w), height: Number(h) } })).newPage();
await page.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__p")) { localStorage.setItem(k, v); sessionStorage.setItem("__p", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, { k: "donggri-part1-survival-save-v1", v: fs.readFileSync(file, "utf8") });
await page.goto(base, { waitUntil: "networkidle" }); await sleep(1500);
const b = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await b.count()) { await b.click().catch(() => {}); await sleep(2500); }
const r = await page.evaluate(() => [...document.querySelectorAll(".map-canvas .map-node")].map((n) => {
  const cs = getComputedStyle(n);
  return { id: n.dataset.mapNodeId, h: Math.round(n.getBoundingClientRect().height), pad: `${cs.paddingTop}/${cs.paddingBottom}`, gap: cs.rowGap, display: cs.display,
    kids: [...n.children].map((c) => { const k = getComputedStyle(c); return `${c.className.toString().split(/\s+/)[0] || c.tagName}:${Math.round(c.getBoundingClientRect().height)}(mt${k.marginTop} mb${k.marginBottom} lh${k.lineHeight} fs${k.fontSize})`; }) };
}));
for (const x of r) console.log(x.id, x.h, "pad", x.pad, x.display, "gap", x.gap, "\n   ", x.kids.join("\n    "));
await browser.close();
