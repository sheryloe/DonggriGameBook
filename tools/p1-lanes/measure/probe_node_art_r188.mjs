// r188 rescore (rows 48/82/89): opens every chapter map through the DEV hook from a chapter-entry save, lists each node's name, lock state and the
// picture file it shows (img.map-node-thumb), counts distinct files, and screenshots each thumbnail frame (HUD and toasts hidden) for a contact sheet.
// Usage: node probe_node_art_r188.mjs <dev url> <saveDir with save_CH01..05.json> <outDir> [w=375] [h=812]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";
const [url, saveDir, outDir, w = "375", h = "812"] = process.argv.slice(2);
const KEY = "donggri-part1-survival-save-v1";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ headless: true });
const all = [];
for (const ch of ["CH01", "CH02", "CH03", "CH04", "CH05"]) {
  const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
  const page = await ctx.newPage();
  await page.addInitScript(({ k, v }) => { localStorage.setItem(k, v); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); }, { k: KEY, v: fs.readFileSync(path.join(saveDir, `save_${ch}.json`), "utf8") });
  await page.goto(url, { waitUntil: "networkidle" });
  await sleep(1500);
  const cont = page.getByRole("button", { name: /작전 계속/ }).first();
  if (await cont.count()) { await cont.click(); await sleep(2500); }
  await page.evaluate(() => window.__part1Store.getState().setScreen("CHAPTER_MAP"));
  await sleep(2500);
  await page.addStyleTag({ content: ".hud-container, [class*=toast], .autosave-badge, .audio-mixer-shell, .resource-status-stack { visibility: hidden !important; }" });
  const nodes = await page.evaluate(() => [...document.querySelectorAll("button[data-map-node-id]")].map((b) => {
    const img = b.querySelector("img.map-node-thumb");
    return { id: b.getAttribute("data-map-node-id"), name: b.querySelector(".map-node-name")?.textContent?.trim() ?? "", locked: b.disabled || b.getAttribute("aria-disabled") === "true", src: img ? (img.currentSrc || img.src).split("/").pop() : null };
  }));
  for (const n of nodes) {
    const loc = page.locator(`button[data-map-node-id="${n.id}"] .map-node-thumb-frame`).first();
    let shot = false;
    try { await loc.scrollIntoViewIfNeeded(); await sleep(150); await loc.screenshot({ path: path.join(outDir, `${ch}_${n.id}.png`) }); shot = true; } catch { /* no frame */ }
    all.push({ chapter: ch, ...n, shot });
  }
  await ctx.close();
}
await browser.close();
fs.writeFileSync(path.join(outDir, "nodes.json"), JSON.stringify(all, null, 1));
const srcs = all.map((n) => n.src).filter(Boolean);
console.log(JSON.stringify({ nodes: all.length, withImg: srcs.length, distinct: new Set(srcs).size, locked: all.filter((n) => n.locked).length }));
