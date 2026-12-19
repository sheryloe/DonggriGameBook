// r188: opens the chapter 3 boss fight through the DEV hooks and checks the boss figure (which file, decoded, size on screen) at 375 and 1280.
// Usage: node probe_boss_art_r188.mjs <dev url> <outDir> [encounterId=enc_ch03_boss_garden] [chapterId=CH03]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";

const [url, outDir, enc = "enc_ch03_boss_garden", ch = "CH03"] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ headless: true });
const result = [];
for (const [w, h] of [[375, 812], [1280, 800]]) {
  const page = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
  const bad = [];
  page.on("response", (r) => { if (r.status() >= 400) bad.push(r.status() + " " + r.url()); });
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.__part1Store, null, { timeout: 30000 });
  await page.evaluate(([enc, ch]) => {
    const s = window.__part1Store.getState();
    s.setChapter(ch);
    s.startBattle(enc, { isBoss: true });
    s.setScreen("BATTLE");
  }, [enc, ch]);
  await page.waitForTimeout(2500);
  const m = await page.evaluate(() => {
    const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
    const imgs = [...document.images].filter(vis).map((i) => { const r = i.getBoundingClientRect(); return { src: i.currentSrc || i.src, nat: [i.naturalWidth, i.naturalHeight], complete: i.complete, box: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] }; });
    const bgs = [...document.querySelectorAll("*")].map((el) => ({ el, bg: getComputedStyle(el).backgroundImage })).filter((x) => x.bg && x.bg !== "none" && /boss|glassgarden|generated/.test(x.bg)).map((x) => x.bg.slice(0, 160));
    return { screen: document.querySelector(".part1-app")?.getAttribute("data-screen-id"), imgs, bgs, broken: imgs.filter((i) => i.complete && i.nat[0] === 0).length };
  });
  await page.screenshot({ path: path.join(outDir, `boss_${w}.png`) });
  result.push({ w, h, ...m, bad: bad.slice(0, 10) });
  await page.close();
}
await browser.close();
fs.writeFileSync(path.join(outDir, "boss_art.json"), JSON.stringify(result, null, 1));
console.log(JSON.stringify(result.map((r) => ({ w: r.w, screen: r.screen, broken: r.broken, imgs: r.imgs.map((i) => i.src.split("/").pop() + " " + i.nat.join("x") + " @" + i.box.join(",")), bgs: r.bgs, bad: r.bad })), null, 1));
