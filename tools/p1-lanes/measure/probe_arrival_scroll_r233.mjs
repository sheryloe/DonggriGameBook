// r233: the map's natural arrival scroll (no scrollTo): where the board toolbar / fold row / node cards sit against the sticky HUD bottom and the 「다음 행동」 bar, and axe on that state.
// Usage: node probe_arrival_scroll_r233.mjs <url> <saveDir> <outJson> <w> <h> [chapters comma list]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveDir, outFile, wS, hS, chList = "CH02,CH03,CH04,CH05"] = process.argv.slice(2);
const w = Number(wS), h = Number(hS);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const KEY = "donggri-part1-survival-save-v1";
const axeSrc = fs.readFileSync("F:/temp/r230/axe-x/package/axe.min.js", "utf8");
const browser = await chromium.launch({ headless: true });
const out = [];
for (const ch of chList.split(",")) {
  const save = fs.readFileSync(`${saveDir}/save_${ch}.json`, "utf8");
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  await ctx.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__seeded")) { localStorage.setItem(k, v); sessionStorage.setItem("__seeded", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, { k: KEY, v: save });
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: "networkidle" }); await sleep(1200);
  const cont = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await cont.count()) await cont.click().catch(() => {});
  for (let i = 0; i < 40; i += 1) { await sleep(400); if ((await page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id"))) === "CHAPTER_MAP") break; }
  await sleep(2600);
  const m = await page.evaluate(() => {
    const hud = document.querySelector(".hud-container")?.getBoundingClientRect(); const hudB = hud ? Math.round(hud.bottom) : 0;
    const bar = document.querySelector(".map-mobile-next"); const barShown = bar?.dataset.mapMobileNext === "shown"; const barTop = barShown && bar ? Math.round(bar.getBoundingClientRect().top) : innerHeight;
    const r = (e) => { const b = e.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom) }; };
    return { scrollY: Math.round(scrollY), H: innerHeight, hudB, barShown, barTop,
      tools: [...document.querySelectorAll(".map-board-tools button")].map((e) => ({ t: e.innerText.trim(), ...r(e) })),
      fold: document.querySelector("[data-map-locked-fold]") ? r(document.querySelector("[data-map-locked-fold]")) : null,
      nodes: [...document.querySelectorAll("button[data-map-node-id]")].map((e) => ({ id: e.dataset.mapNodeId, cur: e.classList.contains("current"), ...r(e) })) };
  });
  await page.evaluate(axeSrc);
  const ax = await page.evaluate(async () => { const x = await window.axe.run(document, { resultTypes: ["violations"] }); return x.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.slice(0, 3).map((n) => ({ t: n.target, m: (n.any[0]?.message ?? n.all[0]?.message ?? "").slice(0, 160) })) })); });
  out.push({ ch, w, h, ...m, axe: ax });
  await ctx.close();
}
await browser.close();
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
for (const o of out) console.log(`${o.ch} ${o.w}x${o.h} scrollY=${o.scrollY} hudB=${o.hudB} bar=${o.barShown ? o.barTop : "hidden"} tools=${o.tools.map((t) => `${t.t}:${t.top}-${t.bottom}`).join(" | ")} fold=${o.fold ? o.fold.top + "-" + o.fold.bottom : null} nodes=${o.nodes.map((n) => `${n.cur ? "*" : ""}${n.id}:${n.top}-${n.bottom}`).join(" ")} axe=${JSON.stringify(o.axe).slice(0, 400)}`);
