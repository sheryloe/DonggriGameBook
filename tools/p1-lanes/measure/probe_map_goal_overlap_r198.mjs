// r198 (rescore r197 row 41): the 1280 last-strategy map samples that overlapped were all states with a travel goal set (a far node's card grows to 241-245px with its goal/deadline lines).
// Loads a save, opens the map, then sets/clears pendingTravel through the DEV hook (and clicks a far reachable node) while sampling every animation frame for node-card pairs that overlap > 1px.
//   node probe_map_goal_overlap_r198.mjs <base> <save.json> <width> <currentNode> <targetNode> <eventId> [height=900]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [base, savePath, wArg, curNode, targetNode, eventId, hArg = "900"] = process.argv.slice(2);
const SAVE_KEY = "donggri-part1-survival-save-v1";
const save = fs.readFileSync(savePath, "utf8");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const ctx = await browser.newContext({ viewport: { width: Number(wArg), height: Number(hArg) } });
await ctx.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__seeded")) { localStorage.setItem(k, v); sessionStorage.setItem("__seeded", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, { k: SAVE_KEY, v: save });
const page = await ctx.newPage();
await page.goto(base, { waitUntil: "networkidle" });
for (let i = 0; i < 20; i++) { const b = page.getByRole("button", { name: /작전 계속|이어서|계속/ }).first(); if (await b.count() && await b.isEnabled().catch(() => false)) { await b.click().catch(() => {}); break; } await sleep(500); }
await sleep(2500);
await page.evaluate(({ curNode }) => { const s = window.__part1Store.getState(); s.setNode(curNode); s.setScreen("CHAPTER_MAP"); }, { curNode });
for (let i = 0; i < 20 && !(await page.locator(".map-canvas .map-node").count()); i++) await sleep(600);
await sleep(1500);
// per-frame sampler
await page.evaluate(() => {
  window.__ov = { frames: 0, hits: new Map() };
  const tick = () => {
    window.__ov.frames++;
    const nodes = [...document.querySelectorAll(".map-canvas .map-node")].map((el) => { const r = el.getBoundingClientRect(); return { id: el.getAttribute("data-map-node-id"), x: r.x, y: r.y, w: r.width, h: r.height }; });
    for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i], b = nodes[j]; const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
      if (ox > 2 && oy > 2) { const k = `${a.id}|${b.id}`; const e = window.__ov.hits.get(k) ?? { n: 0, ox: 0, oy: 0, ha: a.h, hb: b.h }; e.n++; e.ox = Math.max(e.ox, Math.round(ox)); e.oy = Math.max(e.oy, Math.round(oy)); window.__ov.hits.set(k, e); }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
});
const snap = async (label) => { const r = await page.evaluate(() => { const nodes = [...document.querySelectorAll(".map-canvas .map-node")].map((el) => { const r = el.getBoundingClientRect(); return { id: el.getAttribute("data-map-node-id"), x: r.x, y: r.y, w: r.width, h: r.height }; }); const pairs = []; for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) { const a = nodes[i], b = nodes[j]; const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); if (ox > 1 && oy > 1) pairs.push(`${a.id}|${b.id}`); } return { n: nodes.length, tall: nodes.filter((n) => n.h > 200).map((n) => `${n.id}:${Math.round(n.h)}`), pairs, frames: window.__ov.frames, hits: [...window.__ov.hits.entries()] }; }); console.log(label, JSON.stringify(r)); };
await snap("baseline");
for (let k = 0; k < 3; k++) {
  await page.evaluate(({ eventId, targetNode }) => { const s = window.__part1Store.getState(); s.setPendingTravel({ chapterId: s.currentChapterId, eventId, targetNodeId: targetNode, sourceEventId: null }); }, { eventId, targetNode });
  await sleep(120); await snap(`goal set #${k} +120ms`);
  await sleep(1500); await snap(`goal set #${k} +1.6s`);
  await page.evaluate(() => window.__part1Store.getState().setPendingTravel(null));
  await sleep(120); await snap(`goal cleared #${k} +120ms`);
  await sleep(1200);
}
// real clicks: the far node's button (sets the goal in the real UI path)
const far = page.locator(`button[data-map-node-id="${targetNode}"]`).first();
if (await far.count()) { await far.click().catch(() => {}); await sleep(200); await snap("click far node +200ms"); await sleep(1500); await snap("click far node +1.7s"); }
await page.screenshot({ path: `F:/temp/r198-probes/goal_overlap_${wArg}.png` });
await browser.close();
