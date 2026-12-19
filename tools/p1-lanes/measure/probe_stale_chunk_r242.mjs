// r242 (USER-20261206-P1-R242-POLISH, r241 report ⑤-ㄴ): an old tab after a new release. The screen it has not fetched yet names a chunk that is gone, and Pages answers that name with index.html (200 text/html).
// Works on the DEV server and on a final build (the record is read from localStorage, never from the DEV store). The chunk of one screen (EventScreen) is answered by the probe, and five cases are played from a
// chapter-start save that stands on the map (「작전 계속」, then map presses until the app asks for the scene screen):
//   fixed   : the chunk cannot be fetched while the tab is idle (aborted, so the quiet prefetch fails), is answered with HTML from the map press on, and with the real file after the page has reloaded (the promotion case).
//             Expected: 1 reload by the app itself, the resume gate says why, 「작전 계속」 opens the scene the press chose, the record is the one that was saved at the reload, a later ordinary reload does not show the line again.
//   early   : the chunk is answered with HTML from the first request (the prefetch meets the new release), real file after the reload. Expected: 1 reload (it may come before any press), then the scene opens, record kept.
//   stays   : as fixed, but the answer stays HTML after the reload (the reload brought the same old index back). Expected: 1 reload, then the 「다음 화면을 받지 못했습니다」 notice with 「새로 열기」, and no further reload while waiting.
//   offline : the request is always aborted (no connection). Expected: 0 reloads, the 「다시 받기」 notice (as before r242).
//   nosave  : as fixed, but the save fails from the map press on (localStorage.setItem throws). Expected: 0 reloads, the notice with the 「마지막 저장이 실패했습니다」 warning.
// Usage: node probe_stale_chunk_r242.mjs <url> <save.json> <outJson> [w=375] [h=812] [chunkPattern=/src/screens/EventScreen\.tsx]      (a build: "/assets/EventScreen-[^/]+\.js")
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveFile, outFile, w = "375", h = "812", chunkPattern = "/src/screens/EventScreen\\.tsx"] = process.argv.slice(2);
const CHUNK = new RegExp(chunkPattern);
const KEY = "donggri-part1-survival-save-v1";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const save = fs.readFileSync(saveFile, "utf8");
const indexHtml = await (await fetch(url)).text();
const browser = await chromium.launch({ headless: true });
const out = { url, saveFile, w: Number(w), h: Number(h), chunkPattern, cases: [] };
const saved = (page) => page.evaluate((k) => { try { const rec = JSON.parse(localStorage.getItem(k)); const s = rec.state ?? rec; return { screen: s.currentScreenId, chapter: s.currentChapterId, node: s.currentNodeId, event: s.currentEventId, completed: (s.completedEvents ?? []).length, flags: Object.keys(s.flags ?? {}).length, items: (s.inventory ?? []).reduce((a, it) => a + Number(it.quantity ?? it.count ?? 1), 0), stats: JSON.stringify(s.stats), hours: s.elapsedHours }; } catch { return null; } }, KEY).catch(() => null);
const seedRecord = (() => { const rec = JSON.parse(save); const st = rec.state ?? rec; return { screen: st.currentScreenId, chapter: st.currentChapterId, node: st.currentNodeId, event: st.currentEventId, completed: (st.completedEvents ?? []).length, flags: Object.keys(st.flags ?? {}).length, items: (st.inventory ?? []).reduce((n, it) => n + Number(it.quantity ?? it.count ?? 1), 0), stats: JSON.stringify(st.stats), hours: st.elapsedHours }; })();
const sameRecord = (a, b) => Boolean(a && b) && a.screen === b.screen && a.event === b.event && a.chapter === b.chapter && a.node === b.node && a.completed === b.completed && a.flags === b.flags && a.items === b.items && a.stats === b.stats && a.hours === b.hours;
const look = (page) => page.evaluate(() => ({ screen: document.querySelector(".part1-app")?.getAttribute("data-screen-id") ?? null, gate: Boolean(document.querySelector('[data-part1-resume-gate="true"]')), gateLine: document.querySelector('[data-part1-reopened-for-release="true"]')?.textContent ?? null, notice: document.querySelector("[data-part1-screen-chunk-failure]")?.getAttribute("data-part1-screen-chunk-failure") ?? null, noticeText: (document.querySelector("[data-part1-screen-chunk-failure]")?.innerText ?? "").replace(/\s+/g, " ").trim(), title: (document.querySelector(".event-title")?.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 40), session: { reload: sessionStorage.getItem("donggri-part1-stale-bundle-reload-v1"), reopened: sessionStorage.getItem("donggri-part1-stale-bundle-reopened-v1") } })).catch(() => null);
for (const mode of ["fixed", "early", "stays", "offline", "nosave"]) {
  const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) }, locale: "ko-KR" });
  const page = await ctx.newPage();
  const row = { mode, loads: 0, htmlAnswers: 0, aborted: 0, passed: 0, pageErrors: [], consoleErrors: 0, presses: [], trail: [] };
  let pressed = false; // true from the first map press on
  page.on("load", () => { row.loads += 1; row.trail.push(`load#${row.loads}`); });
  page.on("pageerror", (e) => row.pageErrors.push(String(e.message).slice(0, 160)));
  page.on("console", (m) => { if (m.type() === "error") row.consoleErrors += 1; });
  await page.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__p")) { sessionStorage.setItem("__p", "1"); localStorage.setItem(k, v); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); localStorage.setItem("donggri-part1-map-note-v1", "seen"); } }, { k: KEY, v: save });
  await page.route(CHUNK, async (route) => {
    const reloaded = row.documents >= 2; // the page document has been asked for a second time: the reload has started
    const html = () => { row.htmlAnswers += 1; return route.fulfill({ status: 200, contentType: "text/html; charset=utf-8", headers: { "cache-control": "public, max-age=31536000, immutable" }, body: indexHtml }); };
    const abort = () => { row.aborted += 1; return route.abort("internetdisconnected"); };
    const pass = () => { row.passed += 1; return route.continue(); };
    if (mode === "offline") return abort();
    if (mode === "early") return reloaded ? pass() : html();
    if (mode === "stays") return pressed || reloaded ? html() : abort();
    /* fixed, nosave */ return reloaded ? pass() : pressed ? html() : abort();
  });
  row.documents = 0;
  page.on("request", (request) => { if (request.isNavigationRequest() && request.frame() === page.mainFrame()) row.documents += 1; });
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".part1-app", { timeout: 30000 });
  const reloads = () => Math.max(0, row.loads - 1);
  // one loop plays whatever is on screen: the resume gate, the map, and stops at the scene or at the notice
  const t0 = Date.now(); let end = null; let gateLines = 0; let savedAtReload = null; let lastLoads = row.loads; let noticeAt = null;
  while (Date.now() - t0 < 75000) {
    await sleep(700);
    if (row.loads !== lastLoads) { lastLoads = row.loads; await sleep(900); savedAtReload = await saved(page); row.reloadBeforePress = !pressed; }
    const now = await look(page); if (!now) continue;
    if (now.gateLine && row.gateLine == null) { row.gateLine = now.gateLine; gateLines += 1; row.sessionAtGate = now.session; await page.screenshot({ path: outFile.replace(/\.json$/, `_${mode}_gate.png`) }); }
    if (now.notice) { if (!noticeAt) { noticeAt = Date.now(); row.notice = now.notice; row.noticeText = now.noticeText; row.reloadsAtNotice = reloads(); row.trail.push(`notice:${now.notice}`); } if (Date.now() - noticeAt > 6000) { end = "notice"; break; } continue; }
    if (now.gate) { const cont = page.getByRole("button", { name: /작전 계속/ }).first(); if (await cont.count()) { await sleep(mode === "early" && reloads() === 0 ? 3500 : 300); if (row.loads !== lastLoads) continue; await cont.click({ timeout: 4000 }).catch(() => {}); row.trail.push("continue"); await sleep(1800); } continue; }
    if (now.screen === "EVENT" && now.title) { row.trail.push("scene"); end = "scene"; row.sceneTitle = now.title; break; }
    if (now.screen === "CHAPTER_MAP" && row.presses.length < 8) {
      if (mode === "nosave" && !pressed) await page.evaluate(() => { const real = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (this === window.localStorage) throw new DOMException("quota", "QuotaExceededError"); return real.call(this, k, v); }; });
      pressed = true;
      const openHere = page.locator('[data-map-open-current="true"]:not([disabled])').first();
      const target = (await openHere.count()) ? openHere : page.locator("button[data-map-node-id].reachable:not(.current):not([disabled])").first();
      row.presses.push((await target.innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 30));
      await target.click({ timeout: 5000 }).catch((e) => { row.clickError = String(e.message).slice(0, 120); });
      row.trail.push("map-press"); await sleep(1500);
    }
  }
  row.end = end; row.ms = Date.now() - t0; row.reloads = reloads(); row.savedAtReload = savedAtReload; row.after = await saved(page);
  if (end === "scene") {
    await sleep(6000); row.reloadsAfterWait = reloads(); // a loop would show here as more loads
    row.recordSame = sameRecord(savedAtReload, row.after);
    await page.screenshot({ path: outFile.replace(/\.json$/, `_${mode}_end.png`) });
    await page.reload({ waitUntil: "domcontentloaded" }); await page.waitForSelector(".part1-app", { timeout: 30000 }); await sleep(1500);
    row.gateLineOnOrdinaryReload = (await look(page))?.gateLine ?? null;
  } else { row.reloadsAfterWait = reloads(); await page.screenshot({ path: outFile.replace(/\.json$/, `_${mode}_end.png`) }); }
  const expect = {
    fixed: end === "scene" && row.reloads === 1 && row.reloadsAfterWait === 1 && Boolean(row.gateLine) && row.recordSame === true && row.gateLineOnOrdinaryReload === null && !row.notice,
    // on a build the prefetch meets the HTML answer while the title is up, so the reload comes before any press: the record read after it must then be the seeded one, untouched
    early: end === "scene" && row.reloads === 1 && row.reloadsAfterWait === 1 && Boolean(row.gateLine) && row.gateLineOnOrdinaryReload === null && !row.notice && (row.reloadBeforePress ? sameRecord(seedRecord, savedAtReload) : row.recordSame === true),
    stays: end === "notice" && row.reloadsAfterWait === 1 && row.notice === "reload",
    offline: end === "notice" && row.reloadsAfterWait === 0 && row.notice === "retry",
    nosave: end === "notice" && row.reloadsAfterWait === 0 && row.notice === "reload" && /마지막 저장이 실패/.test(row.noticeText ?? ""),
  }[mode];
  if (mode === "early" && row.reloadBeforePress) row.recordSame = sameRecord(seedRecord, savedAtReload);
  row.pass = Boolean(expect);
  out.cases.push(row);
  console.log(JSON.stringify({ mode, pass: row.pass, end, reloads: row.reloads, reloadsAfterWait: row.reloadsAfterWait, notice: row.notice ?? null, gateLine: row.gateLine ?? null, scene: row.sceneTitle ?? null, recordSame: row.recordSame ?? null, reloadBeforePress: row.reloadBeforePress ?? null, lineAgain: row.gateLineOnOrdinaryReload ?? null, html: row.htmlAnswers, aborted: row.aborted, passed: row.passed, trail: row.trail.join(">"), pageErrors: row.pageErrors.length, ms: row.ms }));
  await ctx.close();
}
await browser.close();
out.pass = out.cases.every((c) => c.pass);
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
console.log(`${out.pass ? "PASS" : "FAIL"} stale-chunk w=${w} ${out.cases.map((c) => `${c.mode}:${c.pass ? "ok" : "X"}`).join(" ")}`);
process.exit(out.pass ? 0 : 1);
