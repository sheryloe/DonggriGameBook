// r244: is the first-fight note (and the map's first-visit note) drawn at the first fight / first map of a new browser, and not at the second?
// Every run is a new browser context (empty storage; an optional save is written before the app starts). The two counters' localStorage reads and writes are logged with the time and a short stack,
// so a counter raised twice before the first paint (the r243 defect: the note is never drawn) shows as two writes at the first fight.
// Usage: node probe_first_note_r244.mjs <url> <saveFile|new> <outFile.json> [runs=6] [w=375] [h=812] [maxSteps=140] [fights=2] [browser=chromium|webkit]
import pw from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveFile, outFile, runs = "6", w = "375", h = "812", maxSteps = "140", fights = "2", browserName = "chromium"] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const raw = saveFile && saveFile !== "new" ? fs.readFileSync(saveFile, "utf8") : null;
const browser = await pw[browserName].launch({ headless: true });
const out = [];
for (let run = 0; run < Number(runs); run += 1) {
  const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
  await ctx.addInitScript((v) => {
    const KEYS = ["donggri-part1-battle-note-v1", "donggri-part1-map-note-v1"];
    window.__noteLog = [];
    const g = Storage.prototype.getItem; const s = Storage.prototype.setItem;
    Storage.prototype.getItem = function (k) { const r = g.call(this, k); if (KEYS.includes(k)) window.__noteLog.push({ t: Math.round(performance.now()), op: "get", k: k.slice(14, 24), v: r }); return r; };
    Storage.prototype.setItem = function (k, val) { if (KEYS.includes(k)) window.__noteLog.push({ t: Math.round(performance.now()), op: "set", k: k.slice(14, 24), v: String(val), st: (new Error().stack || "").split("\n").slice(2, 5).map((x) => x.trim().slice(0, 70)).join(" < ") }); return s.call(this, k, val); };
    if (!sessionStorage.getItem("s")) { sessionStorage.setItem("s", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); if (v) localStorage.setItem("donggri-part1-survival-save-v1", v); }
  }, raw);
  const page = await ctx.newPage();
  const errors = []; page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 160)));
  await page.goto(url, { waitUntil: "networkidle" }); await sleep(1200);
  const d = page.getByRole("button", { name: raw ? /작전 계속|이어/ : /새 게임|새 기록|시작/ }).first(); if (await d.count()) await d.click().catch(() => {});
  await sleep(900);
  const screenId = () => page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id"));
  const battles = []; const maps = []; let prev = null; let inBattle = false; let steps = 0;
  for (let i = 0; i < Number(maxSteps) && battles.length <= Number(fights); i += 1) {
    steps = i;
    const s = await screenId();
    if (s === "BATTLE" && !inBattle) {
      await sleep(700);
      const b = await page.evaluate(() => { const root = document.querySelector(".encounter-screen"); const tg = [...document.querySelectorAll("button")].find((x) => /첫 교전 안내/.test(x.innerText || "")); return { attr: root?.getAttribute("data-first-note") ?? null, toggle: !!tg, toggleH: tg ? Math.round(tg.getBoundingClientRect().height) : 0, stored: localStorage.getItem("donggri-part1-battle-note-v1"), log: window.__noteLog.filter((x) => x.k.startsWith("battle")) }; });
      battles.push({ step: i, ...b }); inBattle = true;
      if (battles.length > Number(fights) - 1 && battles.length >= Number(fights)) break;
    }
    if (s !== "BATTLE") inBattle = false;
    if (s === "CHAPTER_MAP" && prev !== "CHAPTER_MAP") { await sleep(600); maps.push({ step: i, ...(await page.evaluate(() => ({ note: !!document.querySelector('[data-part1-map-note="true"]'), stored: localStorage.getItem("donggri-part1-map-note-v1"), log: window.__noteLog.filter((x) => x.k.startsWith("map")) }))) }); }
    prev = s;
    if (s === "RESULT" || s === "FAILURE") { const b = page.locator("button.primary-action:not([disabled])").first(); if (await b.count()) { await b.click().catch(() => {}); await sleep(700); continue; } break; }
    if (s === "EVENT") {
      const enabled = page.locator(".choice-card:not([disabled]):not(.is-unavailable)");
      if (await enabled.count()) { const c = enabled.first(); await c.click().catch(() => {}); await sleep(250); if ((await screenId()) === "EVENT") await c.click({ timeout: 1500 }).catch(() => {}); }
      else { const o = page.locator('[data-testid="outcome-progression-control"]:not([disabled])').first(); if (await o.count()) await o.click().catch(() => {}); else { const sk = page.locator(".event-reveal-skip").first(); if (await sk.count()) await sk.click().catch(() => {}); else { const bd = page.locator(".event-choice-band button").first(); if (await bd.count()) await bd.click().catch(() => {}); } } }
      await sleep(450); continue;
    }
    if (s === "BATTLE") { const c = page.locator(".bp-card:not([disabled])").first(); if (await c.count()) await c.click().catch(() => {}); else { const rc = page.locator(".bp-recovery-card:not([disabled])").first(); if (await rc.count()) await rc.click().catch(() => {}); else { const pb = page.locator("button.primary-action:not([disabled])").first(); if (await pb.count()) await pb.click().catch(() => {}); } } await sleep(450); continue; }
    const dlg = page.locator('[role="dialog"] button').first(); if (await dlg.count()) { await dlg.click().catch(() => {}); await sleep(300); continue; }
    if (s === "CHAPTER_MAP") {
      await sleep(400);
      const cur = page.locator('button[data-map-open-current="true"].primary-action:not([disabled])').first(); if (await cur.count()) { await cur.click().catch(() => {}); await sleep(700); continue; }
      const nodes = await page.evaluate(() => [...document.querySelectorAll("button[data-map-node-id]")].map((b, i) => ({ i, d: b.disabled, cur: b.classList.contains("current"), vis: b.classList.contains("visited"), reach: b.classList.contains("reachable"), tgt: b.getAttribute("data-travel-target") === "true", t: (b.innerText || "").replace(/\s+/g, " ").slice(0, 80) })));
      const opt = nodes.filter((n) => !n.d && n.reach); const pk = opt.find((n) => n.tgt) ?? opt.find((n) => !n.cur && !n.vis && !/남은 일 없음/.test(n.t)) ?? opt.find((n) => !n.cur) ?? opt[0]; if (pk) await page.locator("button[data-map-node-id]").nth(pk.i).click().catch(() => {}); await sleep(800); continue;
    }
    if (s === "SAFEHOUSE") { const pb = page.locator("button.primary-action:not([disabled])").first(); if (await pb.count()) await pb.click().catch(() => {}); else await page.getByRole("button", { name: "지도로 나가기", exact: true }).click().catch(() => {}); await sleep(600); continue; }
    const b = page.locator("button.primary-action:not([disabled])").first(); if (await b.count()) await b.click().catch(() => {}); await sleep(600);
  }
  const row = { run, steps, errors, lastScreen: await screenId().catch(() => null), battles, maps };
  out.push(row);
  console.log(`run ${run} steps ${steps} fights ${battles.length} first=${battles[0]?.attr ?? "-"}/${battles[0]?.toggle ?? "-"} sets@first=${battles[0]?.log.filter((x) => x.op === "set").length ?? "-"} second=${battles[1]?.attr ?? "-"}/${battles[1]?.toggle ?? "-"} | map first=${maps[0]?.note ?? "-"} sets=${maps[0]?.log.filter((x) => x.op === "set").length ?? "-"} second=${maps[1]?.note ?? "-"} errors ${errors.length}`);
  await ctx.close();
}
fs.writeFileSync(outFile, JSON.stringify({ url, saveFile, w, h, browserName, rows: out }, null, 1));
const first = out.filter((r) => r.battles[0]); const second = out.filter((r) => r.battles[1]);
console.log(`SUMMARY first fight note ${first.filter((r) => r.battles[0].attr === "true" && r.battles[0].toggle).length}/${first.length} | second fight note ${second.filter((r) => r.battles[1].attr === "true" || r.battles[1].toggle).length}/${second.length} | first map note ${out.filter((r) => r.maps[0]?.note).length}/${out.filter((r) => r.maps[0]).length} | second map note ${out.filter((r) => r.maps[1]?.note).length}/${out.filter((r) => r.maps[1]).length}`);
await browser.close();
