// r183 (row 39): the encounter settlement card must name what a victory grants. DEV hooks: starts each combat event's encounter, drops the pressure to 0 and reads the card.
// Usage: node probe_r183_settlement.mjs <url> <saveDir> <out.json> <w> <h> [shotDir]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url = "http://localhost:5173/", saveDir = "F:/temp/rescore-r181/runs/scan375", outFile = "F:/temp/r183-runs/settlement.json", w = "375", h = "812", shotDir = ""] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const KEY = "donggri-part1-survival-save-v1";
const events = [];
for (const c of ["ch01", "ch02", "ch03", "ch04", "ch05"]) {
  const j = JSON.parse(fs.readFileSync(`G:/Donggri_DevDrive/repos/DonggrolGameBook/private/content/data/chapters/${c}.json`, "utf8"));
  for (const e of j.events) if (e.combat?.encounter_table_id) events.push({ chapter: j.chapter_id ?? c.toUpperCase(), id: e.event_id, table: e.combat.encounter_table_id, node: e.node_id ?? null });
}
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const out = [];
for (const chapter of ["CH01", "CH02", "CH03", "CH04", "CH05"]) {
  const save = fs.readFileSync(`${saveDir}/save_${chapter}.json`, "utf8");
  const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
  await ctx.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__s")) { localStorage.setItem(k, v); sessionStorage.setItem("__s", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-battle-note-v1", "2"); } }, { k: KEY, v: save });
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: "networkidle" });
  const resume = page.getByRole("button", { name: /작전 계속/ }).first();
  if (await resume.count()) { await resume.click(); await sleep(2500); }
  for (const ev of events.filter((e) => e.chapter === chapter)) {
    await page.evaluate(({ chapterId, ev }) => {
      const st = window.__part1Store; const s = st.getState();
      if (s.battleState) s.endBattle();
      st.setState({ currentChapterId: chapterId, currentEventId: ev.id, currentNodeId: ev.node ?? s.currentNodeId });
      st.getState().startBattle(ev.table, { sourceEventId: ev.id });
      st.getState().setScreen("BATTLE");
    }, { chapterId: chapter, ev });
    await sleep(700);
    const boss = page.locator("[data-part1-boss-card]").first();
    if (await boss.count()) { await boss.click().catch(() => {}); await sleep(250); }
    // pressure to 1 unit, then answer with the first affordable card until the settlement card shows (a failed roll raises it again, so repeat)
    for (let t = 0; t < 8 && !(await page.locator("[data-part1-encounter-settlement]").count()); t += 1) {
      await page.evaluate(() => { const st = window.__part1Store.getState(); st.updateThreatPressure(-9999); st.updateThreatPressure(1); });
      const card = page.locator(".bp-card:not([disabled])").first();
      if (await card.count()) await card.click().catch(() => {});
      await sleep(700);
    }
    await sleep(300);
    const m = await page.evaluate(() => {
      const card = document.querySelector("[data-part1-encounter-settlement]");
      if (!card) return null;
      const r = card.getBoundingClientRect();
      return { top: Math.round(r.top), h: Math.round(r.height), bottom: Math.round(r.bottom), vh: innerHeight, text: (card.innerText ?? "").replace(/\s+/g, " ").trim(), gain: document.querySelector("[data-part1-settlement-gain]")?.innerText?.replace(/\s+/g, " ") ?? null };
    });
    if (m && shotDir) { await page.evaluate(() => window.scrollTo(0, 0)); await sleep(200); }
    if (m && shotDir) await page.screenshot({ path: `${shotDir}/settle_${w}_${ev.id}.png` });
    out.push({ chapter, event: ev.id, ...m });
    await page.evaluate(() => { const s = window.__part1Store.getState(); s.endBattle(); s.setScreen("CHAPTER_MAP"); });
    await sleep(200);
  }
  await ctx.close();
}
await browser.close();
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
const withGain = out.filter((o) => o && o.gain);
console.log(`settlements ${out.filter((o) => o.text).length}/${out.length}, with 획득 line ${withGain.length}, fits viewport ${out.filter((o) => o.text && o.bottom <= o.vh).length}`);
for (const o of out) console.log(o.event, "|", o.gain, "| h", o.h, "bottom", o.bottom);
