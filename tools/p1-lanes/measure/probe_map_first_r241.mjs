// r241 (Codex rubric 33/25): what the first window of the map holds when the map opens at a place. DEV build (window.__part1Store).
// For every chapter-start save and every place of that chapter: the record is put at that place (currentNodeId + visitedNodes through the DEV store), the page is reloaded and 「작전 계속」 pressed,
// and after the arrival scroll settles (2.4 s) the window is measured:
//   reachable = map buttons the player can press to move (`.map-node.reachable`, not the current place), counted as seen when at least 60 % of the card is between the HUD's bottom and the fixed bar's top
//   (or the window's bottom when the bar is hidden); named = its name line is wholly in that band and at least 44 px of the card can be pressed; current = the same for the current place; the HUD's height; the fixed bar's height; what sits above the board (panel rows and their heights); scrollY.
// A place set this way is a layout sample (the route that leads there in play is not walked), so the count is "of the places a player can stand on", not "of the arrivals of a run".
// Usage: node probe_map_first_r241.mjs <devUrl> <saveDir> <outJson> [w=320] [h=640] [chapters=CH01,CH02,CH03,CH04,CH05]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveDir, outFile, w = "320", h = "640", chs = "CH01,CH02,CH03,CH04,CH05"] = process.argv.slice(2);
const KEY = "donggri-part1-survival-save-v1";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true });
const out = [];
const MEASURE = () => {
  const H = innerHeight;
  const R = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height), left: Math.round(b.left), right: Math.round(b.right) }; };
  const hud = R(document.querySelector(".hud-container"));
  const bar = document.querySelector(".map-mobile-next"); const barShown = bar?.dataset.mapMobileNext === "shown"; const barR = R(bar);
  const topEdge = hud?.bottom ?? 0; const bottomEdge = barShown && barR ? barR.top : H;
  const share = (r) => (!r || r.h <= 0 ? 0 : Math.max(0, Math.min(r.bottom, bottomEdge) - Math.max(r.top, topEdge)) / r.h);
  const nodes = [...document.querySelectorAll("button[data-map-node-id]")].map((el) => ({ id: el.dataset.mapNodeId, current: el.classList.contains("current"), reachable: el.classList.contains("reachable") && !el.classList.contains("current") && !el.disabled, target: el.classList.contains("travel-target"), r: R(el), share: Math.round(share(R(el)) * 100) / 100, nameIn: (() => { const n = R(el.querySelector(".map-node-name")); return !!n && n.h > 0 && n.top >= topEdge && n.bottom <= bottomEdge; })(), seenPx: Math.round(share(R(el)) * (R(el)?.h ?? 0)), name: el.querySelector(".map-node-name")?.textContent ?? "" }));
  const reach = nodes.filter((n) => n.reachable);
  const cur = nodes.find((n) => n.current) ?? null;
  const board = document.querySelector("[data-map-layout]");
  const panelRows = [...document.querySelectorAll("main#part1-main > *, main > section > *")].slice(0, 30).map((el) => ({ cls: (el.className?.toString() ?? "").split(" ").slice(0, 3).join("."), ...R(el), t: (el.innerText ?? "").replace(/\s+/g, " ").slice(0, 50) })).filter((row) => row.h > 0);
  const openHere = document.querySelector('[data-map-open-current="true"]');
  // the rows of the board above the place cards (title, help, chips, toolbar): what stands between the HUD and the first card
  const boardEl = board?.closest(".map-board"); const headRows = [];
  if (boardEl) { const walk = (el, depth) => { for (const child of el.children) { if (child === board || child.contains(board)) { if (child !== board && depth < 3) walk(child, depth + 1); continue; } if (child.compareDocumentPosition(board) & Node.DOCUMENT_POSITION_FOLLOWING) { const r = R(child); if (r && r.h > 0) headRows.push({ cls: (child.className?.toString() ?? child.tagName).split(" ").slice(0, 3).join("."), tag: child.tagName, ...r, mt: getComputedStyle(child).marginTop, mb: getComputedStyle(child).marginBottom, t: (child.innerText ?? "").replace(/\s+/g, " ").slice(0, 60) }); } } }; walk(boardEl, 0); }
  const boardPad = boardEl ? getComputedStyle(boardEl).padding : null; const boardR = R(boardEl);
  return { H, scrollY: Math.round(scrollY), docH: document.documentElement.scrollHeight, ox: document.documentElement.scrollWidth - innerWidth, hudH: hud?.h ?? 0, hudBottom: topEdge, barShown, barH: barShown ? barR?.h ?? 0 : 0, barTop: barShown ? barR?.top ?? null : null, free: bottomEdge - topEdge, boardTop: R(board)?.top ?? null, reachable: reach.length, reachableSeen: reach.filter((n) => n.share >= 0.6).length, reachableFull: reach.filter((n) => n.share >= 0.99).length, reachableNamed: reach.filter((n) => n.nameIn && n.seenPx >= 44).length, targetSeen: reach.some((n) => n.target && n.share >= 0.6), hasTarget: reach.some((n) => n.target), currentShare: cur?.share ?? null, currentH: cur?.r.h ?? null, headRows, boardPad, boardR, headH: boardR && R(board) ? R(board).top - boardR.top : null, openHere: openHere ? { share: Math.round(share(R(openHere)) * 100) / 100, state: openHere.dataset.mapOpenCurrentState ?? null, disabled: openHere.disabled } : null, nodes, panelRows };
};
for (const ch of chs.split(",")) {
  const save = fs.readFileSync(`${saveDir}/save_${ch}.json`, "utf8");
  const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
  const page = await ctx.newPage();
  const errors = []; page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 160)));
  await page.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__p")) { sessionStorage.setItem("__p", "1"); localStorage.setItem(k, v); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); localStorage.setItem("donggri-part1-map-note-v1", "seen"); localStorage.setItem("donggri-part1-term-notes-v1", JSON.stringify(["strain", "route", "contamination"])); } }, { k: KEY, v: save });
  const arrive = async () => { await page.goto(url, { waitUntil: "networkidle" }); await sleep(1100); const cont = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await cont.count()) await cont.click().catch(() => {}); await sleep(2400); };
  await arrive();
  // the chapter-1 save of a run is taken on the prologue: put it on the map at the chapter's entry place (YD-01) the way the briefing's 「작전 시작」 leaves it
  if ((await page.evaluate(() => window.__part1Store.getState().currentScreenId)) !== "CHAPTER_MAP" && ch === "CH01") { await page.evaluate(() => window.__part1Store.setState({ prologueSeen: true, currentChapterId: "CH01", currentNodeId: "YD-01", currentScreenId: "CHAPTER_MAP", currentEventId: null, visitedNodes: ["YD-01"] })); await sleep(350); await arrive(); }
  const startNode = await page.evaluate(() => window.__part1Store.getState().currentNodeId);
  const fold = page.locator("[data-map-locked-fold='closed']").first(); if (await fold.count()) { await fold.click().catch(() => {}); await sleep(400); }
  const ids = await page.evaluate(() => [...document.querySelectorAll("button[data-map-node-id]")].map((el) => el.dataset.mapNodeId));
  for (const id of [startNode, ...ids.filter((x) => x !== startNode)]) {
    if (id !== startNode) {
      await page.evaluate((nodeId) => { const st = window.__part1Store; const s = st.getState(); st.setState({ currentNodeId: nodeId, currentScreenId: "CHAPTER_MAP", currentEventId: null, visitedNodes: [...new Set([...(Array.isArray(s.visitedNodes) ? s.visitedNodes : []), nodeId])] }); }, id).catch(() => {});
      await sleep(350);
      await arrive();
    }
    const state = await page.evaluate(() => { const s = window.__part1Store.getState(); return { screen: s.currentScreenId, node: s.currentNodeId }; });
    if (state.screen !== "CHAPTER_MAP" || state.node !== id) { out.push({ ch, node: id, skipped: `screen ${state.screen} node ${state.node}` }); continue; }
    const m = await page.evaluate(MEASURE);
    if (id === startNode || process.env.SHOTS === "1") await page.screenshot({ path: `${outFile.replace(/\.json$/, "")}_${ch}_${id}_${w}.png` });
    out.push({ ch, node: id, start: id === startNode, w: Number(w), h: Number(h), errors: errors.length, ...m });
    console.log(JSON.stringify({ ch, node: id, start: id === startNode, scrollY: m.scrollY, hudH: m.hudH, barH: m.barH, free: m.free, reach: m.reachable, seen: m.reachableSeen, named: m.reachableNamed, full: m.reachableFull, target: m.hasTarget ? m.targetSeen : null, cur: m.currentShare, ox: m.ox }));
  }
  await ctx.close();
}
await browser.close();
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
const rows = out.filter((r) => !r.skipped && r.reachable > 0);
console.log(`SUMMARY w=${w} places=${out.filter((r) => !r.skipped).length} withReachable=${rows.length} zeroSeen=${rows.filter((r) => r.reachableSeen === 0).length} zeroNamed=${rows.filter((r) => r.reachableNamed === 0).length} targetSeen=${rows.filter((r) => r.hasTarget && r.targetSeen).length}/${rows.filter((r) => r.hasTarget).length} currentSeen=${out.filter((r) => !r.skipped && r.currentShare >= 0.6).length} meanFree=${Math.round(rows.reduce((a, r) => a + r.free, 0) / Math.max(1, rows.length))} meanHud=${Math.round(rows.reduce((a, r) => a + r.hudH, 0) / Math.max(1, rows.length))} meanBar=${Math.round(rows.reduce((a, r) => a + r.barH, 0) / Math.max(1, rows.length))}`);
