// r242 (USER-20261206-P1-R242-POLISH): probe_map_first_r241.mjs for a final build too (no window.__part1Store). The place is written into the saved record itself (currentNodeId, visitedNodes, screen CHAPTER_MAP)
// and every place gets a new browser profile seeded with that record; the page is opened, 「작전 계속」 pressed, and after the arrival scroll settles (2.4 s) the first window is measured the way r241 measured it
// (reachable card counted as seen when 60 % of it is between the HUD's bottom and the fixed bar's top). New in r242: the head fold of 340px and below is read (row height, button size, aria-expanded, the four rows
// not drawn while closed), then 「펼치기」 is pressed once and the four rows are measured again (all drawn, aria-expanded true), and 「접기」 once more.
// A place set this way is a layout sample (the route that leads there in play is not walked).
// Usage: node probe_map_first_r242.mjs <url> <saveDir> <outJson> [w=320] [h=640] [chapters=CH01,CH02,CH03,CH04,CH05]     SHOTS=1 keeps a picture of every place, ONLY=YD-03,MJ-04 limits the places
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveDir, outFile, w = "320", h = "640", chs = "CH01,CH02,CH03,CH04,CH05"] = process.argv.slice(2);
const KEY = "donggri-part1-survival-save-v1";
const ONLY = process.env.ONLY ? process.env.ONLY.split(",") : null;
// MAPNOTE=hidden seeds the first-visit map note counter with a number, so the note (66px above the fold row) is not drawn; the default seeds "seen" as r241 did, which a build reads as 0 visits and draws the note once
// (the DEV server's StrictMode double render never draws it). Both head heights are worth a run on a build.
const MAPNOTE = process.env.MAPNOTE === "hidden" ? "5" : "seen";
// AXE=<path of axe.min.js>: axe-core runs on every arrival (same tags as driver_r240.mjs: wcag2a/aa/21/22 + best-practice), 1 s after the measurement; critical / serious / moderate are counted and the rule ids kept.
const AXE_SRC = process.env.AXE ? fs.readFileSync(process.env.AXE, "utf8") : null;
const runAxe = async (page) => { if (!AXE_SRC) return null; try { await page.evaluate(AXE_SRC); return await page.evaluate(async () => { const r = await window.axe.run(document, { resultTypes: ["violations"], runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] } }); const by = (k) => r.violations.filter((v) => v.impact === k).reduce((n, v) => n + v.nodes.length, 0); return { critical: by("critical"), serious: by("serious"), moderate: by("moderate"), ids: r.violations.filter((v) => ["critical", "serious", "moderate"].includes(v.impact)).map((v) => `${v.id}:${v.impact}:${v.nodes.map((n) => `${n.target.join(" ")} | ${(n.any?.[0]?.message ?? n.all?.[0]?.message ?? "").slice(0, 120)}`).join(" ; ")}`) }; }); } catch (e) { return { error: String(e.message).slice(0, 120) }; } };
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
const FOLD = () => {
  const R = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { top: Math.round(b.top), h: Math.round(b.height), w: Math.round(b.width) }; };
  const headEl = document.querySelector(".map-board-heading"); const row = document.querySelector('[data-map-head-fold-row="true"]'); const btn = document.querySelector('[data-map-head-fold-toggle="true"]');
  const drawn = (sel) => { const el = document.querySelector(sel); return el ? Math.round(el.getBoundingClientRect().height) : null; };
  const line = document.querySelector('[data-map-head-fold-line="true"]');
  return { state: headEl?.getAttribute("data-map-head-fold") ?? null, row: R(row), button: btn ? { ...R(btn), text: btn.textContent, expanded: btn.getAttribute("aria-expanded"), controls: btn.getAttribute("aria-controls"), controlsFound: (btn.getAttribute("aria-controls") ?? "").split(" ").filter(Boolean).map((id) => Boolean(document.getElementById(id))), label: btn.getAttribute("aria-label") } : null,
    line: line ? { text: line.textContent, clipped: line.scrollHeight > line.clientHeight + 1, h: Math.round(line.getBoundingClientRect().height) } : null,
    rows: { help: drawn("#map-route-help"), rules: drawn(".map-help-fold"), next: drawn(".map-primary-action"), axes: drawn(".map-route-axes") }, headH: headEl ? Math.round(headEl.getBoundingClientRect().height) : null, ox: document.documentElement.scrollWidth - innerWidth };
};
const seeded = (saveText, node) => { const rec = JSON.parse(saveText); const st = rec.state ?? rec; if (node) { st.currentNodeId = node; st.currentScreenId = "CHAPTER_MAP"; st.currentEventId = null; st.visitedNodes = [...new Set([...(Array.isArray(st.visitedNodes) ? st.visitedNodes : []), node])]; } return JSON.stringify(rec); };
const open = async (saveText) => {
  const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) }, locale: "ko-KR" });
  const page = await ctx.newPage(); const errors = []; page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 160)));
  await page.addInitScript(({ k, v, note }) => { if (!sessionStorage.getItem("__p")) { sessionStorage.setItem("__p", "1"); localStorage.setItem(k, v); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); localStorage.setItem("donggri-part1-map-note-v1", note); localStorage.setItem("donggri-part1-term-notes-v1", JSON.stringify(["strain", "route", "contamination"])); } }, { k: KEY, v: saveText, note: MAPNOTE });
  await page.goto(url, { waitUntil: "networkidle" }); await sleep(1100);
  const cont = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await cont.count()) await cont.click().catch(() => {});
  await sleep(2400);
  return { ctx, page, errors };
};
const where = (page) => page.evaluate((k) => { let node = null; try { const rec = JSON.parse(localStorage.getItem(k)); node = (rec.state ?? rec).currentNodeId ?? null; } catch {} return { screen: document.querySelector(".part1-app")?.getAttribute("data-screen-id") ?? null, node, domCurrent: document.querySelector("button[data-map-node-id].current")?.getAttribute("data-map-node-id") ?? null }; }, KEY);
for (const ch of chs.split(",")) {
  let base = fs.readFileSync(`${saveDir}/save_${ch}.json`, "utf8");
  // the chapter-1 save of a run is taken on the prologue: put it on the map at the chapter's entry place (YD-01) the way the briefing's 「작전 시작」 leaves it
  { const rec = JSON.parse(base); const st = rec.state ?? rec; if (ch === "CH01" && st.currentScreenId !== "CHAPTER_MAP") { st.prologueSeen = true; st.currentChapterId = "CH01"; st.currentNodeId = "YD-01"; st.currentScreenId = "CHAPTER_MAP"; st.currentEventId = null; st.visitedNodes = ["YD-01"]; base = JSON.stringify(rec); } }
  const first = await open(base);
  const startNode = (await where(first.page)).node;
  const fold = first.page.locator("[data-map-locked-fold='closed']").first(); if (await fold.count()) { await fold.click().catch(() => {}); await sleep(400); }
  const ids = await first.page.evaluate(() => [...document.querySelectorAll("button[data-map-node-id]")].map((el) => el.dataset.mapNodeId));
  await first.ctx.close();
  for (const id of [startNode, ...ids.filter((x) => x !== startNode)]) {
    if (ONLY && !ONLY.includes(id)) continue;
    const { ctx, page, errors } = await open(seeded(base, id === startNode ? null : id));
    const state = await where(page);
    if (state.screen !== "CHAPTER_MAP" || state.node !== id) { out.push({ ch, node: id, skipped: `screen ${state.screen} node ${state.node}` }); await ctx.close(); continue; }
    const m = await page.evaluate(MEASURE);
    const foldClosed = await page.evaluate(FOLD);
    if (id === startNode || process.env.SHOTS === "1") await page.screenshot({ path: `${outFile.replace(/\.json$/, "")}_${ch}_${id}_${w}.png` });
    const axe = await runAxe(page);
    let foldOpen = null; let foldAgain = null;
    const toggle = page.locator('[data-map-head-fold-toggle="true"]').first();
    if (await toggle.count()) {
      await toggle.click().catch(() => {}); await sleep(350); foldOpen = await page.evaluate(FOLD);
      if (process.env.SHOTS === "1") await page.screenshot({ path: `${outFile.replace(/\.json$/, "")}_${ch}_${id}_${w}_open.png` });
      await toggle.click().catch(() => {}); await sleep(350); foldAgain = await page.evaluate(FOLD);
    }
    out.push({ ch, node: id, start: id === startNode, w: Number(w), h: Number(h), errors: errors.length, ...m, foldClosed, foldOpen, foldAgain, axe });
    console.log(JSON.stringify({ ch, node: id, start: id === startNode, scrollY: m.scrollY, hudH: m.hudH, barH: m.barH, free: m.free, headH: m.headH, reach: m.reachable, seen: m.reachableSeen, named: m.reachableNamed, full: m.reachableFull, target: m.hasTarget ? m.targetSeen : null, cur: m.currentShare, ox: m.ox, fold: foldClosed.state, foldRowH: foldClosed.row?.h ?? null, btn: foldClosed.button ? `${foldClosed.button.w}x${foldClosed.button.h}` : null, openRows: foldOpen ? foldOpen.rows : null, axe: axe ? (axe.error ? axe.error : `${axe.critical}/${axe.serious}/${axe.moderate}${axe.ids.length ? " " + axe.ids.join(" || ").slice(0, 260) : ""}`) : null, errors: errors.length }));
    await ctx.close();
  }
}
await browser.close();
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
const rows = out.filter((r) => !r.skipped && r.reachable > 0);
const folds = out.filter((r) => !r.skipped && r.foldClosed?.button);
const foldOk = folds.filter((r) => r.foldClosed.state === "closed" && r.foldClosed.button.expanded === "false" && r.foldClosed.button.h >= 44 && r.foldClosed.button.w >= 44 && r.foldClosed.rows.help === 0 && r.foldClosed.rows.rules === 0 && r.foldClosed.rows.next === 0 && (r.foldClosed.rows.axes ?? 0) === 0 && r.foldClosed.button.controlsFound.every(Boolean)
  && r.foldOpen?.state === "open" && r.foldOpen.button.expanded === "true" && r.foldOpen.rows.help > 0 && r.foldOpen.rows.rules > 0 && r.foldOpen.rows.next > 0 && (r.foldOpen.rows.axes === null || r.foldOpen.rows.axes > 0) && r.foldOpen.ox <= 0 && r.foldAgain?.state === "closed" && r.foldAgain.rows.next === 0).length;
console.log(`SUMMARY w=${w} places=${out.filter((r) => !r.skipped).length} skipped=${out.filter((r) => r.skipped).length} withReachable=${rows.length} zeroSeen=${rows.filter((r) => r.reachableSeen === 0).length} [${rows.filter((r) => r.reachableSeen === 0).map((r) => r.node).join(",")}] zeroNamed=${rows.filter((r) => r.reachableNamed === 0).length} targetSeen=${rows.filter((r) => r.hasTarget && r.targetSeen).length}/${rows.filter((r) => r.hasTarget).length} currentSeen=${out.filter((r) => !r.skipped && r.currentShare >= 0.6).length} meanFree=${Math.round(rows.reduce((a, r) => a + r.free, 0) / Math.max(1, rows.length))} meanHead=${Math.round(rows.reduce((a, r) => a + (r.headH ?? 0), 0) / Math.max(1, rows.length))} foldRows=${folds.length} foldOk=${foldOk} lineClipped=${folds.filter((r) => r.foldClosed.line?.clipped).length} axePlaces=${out.filter((r) => r.axe && !r.axe.error).length} axeSevere=${out.filter((r) => r.axe && !r.axe.error).reduce((n, r) => n + r.axe.critical + r.axe.serious + r.axe.moderate, 0)} [${out.filter((r) => r.axe && !r.axe.error && r.axe.critical + r.axe.serious + r.axe.moderate > 0).map((r) => r.node).join(",")}] pageErrors=${out.reduce((a, r) => a + (r.errors ?? 0), 0)} ox=${out.filter((r) => !r.skipped && r.ox > 0).length}`);
