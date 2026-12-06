// r191 rescore (rows 49/50/64/89): per chapter save, opens the map on a deployed build and reports the thumbnail frame size, node card heights, canvas/document height,
// and for every locked-key sentence (.map-node-key-why) its line count, whether it is cut (scrollHeight > clientHeight), and whether the text overflows its box sideways.
// Usage: node probe_map_r191.mjs <savesDir with save_CH01..05.json> <w> <h> <url> <out.json>
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [dir, w = "375", h = "812", base, outFile = "map_r191.json"] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true });
const out = [];
for (const ch of ["CH01", "CH02", "CH03", "CH04", "CH05"]) {
  const f = `${dir}/save_${ch}.json`; if (!fs.existsSync(f)) continue;
  const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
  const page = await ctx.newPage();
  await page.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__p")) { localStorage.setItem(k, v); sessionStorage.setItem("__p", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, { k: "donggri-part1-survival-save-v1", v: fs.readFileSync(f, "utf8") });
  await page.goto(base, { waitUntil: "networkidle" }); await sleep(1500);
  const b = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await b.count()) { await b.click().catch(() => {}); await sleep(2500); }
  const r = await page.evaluate(() => {
    const rect = (e) => { const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; };
    const frames = [...document.querySelectorAll(".map-canvas .map-node .map-node-thumb-frame")].map(rect);
    const cards = [...document.querySelectorAll(".map-canvas .map-node")].map(rect);
    const why = [...document.querySelectorAll(".map-canvas .map-node .map-node-key-why")].map((e) => {
      const cs = getComputedStyle(e); const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.3;
      return { lines: Math.round(e.getBoundingClientRect().height / lh), cutV: e.scrollHeight > e.clientHeight + 1, cutH: e.scrollWidth - e.clientWidth, fs: cs.fontSize, padL: cs.paddingLeft, w: Math.round(e.getBoundingClientRect().width) };
    });
    return {
      screen: document.querySelector(".part1-app")?.getAttribute("data-screen-id"),
      frameMinH: Math.min(...frames.map((x) => x[1])), frameMaxH: Math.max(...frames.map((x) => x[1])), frameW: frames[0]?.[0],
      cardMinH: Math.min(...cards.map((x) => x[1])), cardMaxH: Math.max(...cards.map((x) => x[1])), cardMinW: Math.min(...cards.map((x) => x[0])),
      canvasH: Math.round(document.querySelector(".map-canvas")?.getBoundingClientRect().height ?? 0), docH: document.documentElement.scrollHeight,
      why,
    };
  });
  out.push({ ch, ...r });
  console.log(ch, JSON.stringify({ ...r, why: undefined }), "why", r.why.length, "cutH>0:", r.why.filter((x) => x.cutH > 0).length, "lines", JSON.stringify(r.why.map((x) => x.lines)), "pad", [...new Set(r.why.map((x) => x.padL))].join("/"));
  await ctx.close();
}
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
await browser.close();
