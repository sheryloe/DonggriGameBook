// r197 (row 47): copy of probe_kind_rule_r196 plus the key-fight rule line (data-part1-key-rule): presence, font, cut, height, and header/document/card heights with and without it.
// (orig) r196 (row 31): ordinary fights in CH01~05 mounted through the DEV hook; reports the one-line kind rule (data-part1-kind-rule), its height, the header height and any 12px-floor miss.
// Usage: node probe_kind_rule_r196.mjs <dev url> <outJson> [width=375] [height=812]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, outFile, wArg = "375", hArg = "812", saveDir = "F:/temp/r197-runs/r197_m375_dev"] = process.argv.slice(2);
const SAVE_KEY = "donggri-part1-survival-save-v1";
const W = Number(wArg), H = Number(hArg);
const ROOT = "G:/Donggri_DevDrive/repos/DonggrolGameBook";
const battles = [];
for (let c = 1; c <= 5; c += 1) {
  const ch = JSON.parse(fs.readFileSync(`${ROOT}/private/content/data/chapters/ch0${c}.json`, "utf8"));
  for (const ev of ch.events) if (ev.combat?.encounter_table_id) battles.push({ chapterId: `CH0${c}`, eventId: ev.event_id, nodeId: ev.node_id, table: ev.combat.encounter_table_id });
}
const DUMP = () => {
  const tx = (el) => (el?.innerText || "").replace(/\s+/g, " ").trim();
  const k = document.querySelector('[data-part1-key-rule="true"]');
  const hd = document.querySelector(".encounter-header");
  const cardsH = () => [...document.querySelectorAll(".encounter-action-card")].map((c) => Math.round(c.getBoundingClientRect().height));
  const m = () => ({ headerH: hd ? Math.round(hd.getBoundingClientRect().height) : 0, docH: document.documentElement.scrollHeight, cardMax: Math.max(0, ...cardsH()), cardsN: cardsH().length });
  const withRule = m();
  let without = null;
  if (k) { const d = k.style.display; k.style.display = "none"; without = m(); k.style.display = d; }
  const cs = k ? getComputedStyle(k) : null;
  return {
    kind: document.querySelector(".encounter-screen")?.getAttribute("data-encounter-kind") ?? null,
    keyRule: k ? tx(k) : null, keyRuleH: k ? Math.round(k.getBoundingClientRect().height) : 0, keyRuleFont: cs ? parseFloat(cs.fontSize) : null,
    keyRuleCut: k ? k.scrollHeight > k.clientHeight + 1 : false, keyRuleOverflowX: k ? k.scrollWidth - k.clientWidth : 0,
    withRule, without, bossCard: !!document.querySelector('[data-part1-boss-card="true"]'),
    kindRule: tx(document.querySelector('[data-part1-kind-rule]')) || null,
  };
};
const browser = await chromium.launch({ headless: true });
const errors = [];
const out = [];
for (let c = 1; c <= 5; c += 1) {
  // chapters load lazily; resuming a chapter save makes contentLoader.getChapter(CHxx) available, as in real play.
  const ctx = await browser.newContext({ viewport: { width: W, height: H } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 200)));
  await page.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__p")) { localStorage.setItem(k, v); sessionStorage.setItem("__p", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, { k: SAVE_KEY, v: fs.readFileSync(`${saveDir}/save_CH0${c}.json`, "utf8") });
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.__part1Store, null, { timeout: 45000 });
  await page.waitForTimeout(1500);
  const btn = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await btn.count()) { await btn.click().catch(() => {}); await page.waitForTimeout(2500); }
  for (const b of battles.filter((x) => x.chapterId === `CH0${c}`)) {
    await page.evaluate(({ b }) => {
      const s = window.__part1Store.getState();
      s.endBattle?.(); s.setScreen("CHAPTER_MAP");
      s.setChapter(b.chapterId); s.setNode(b.nodeId); s.setEvent(b.eventId);
      window.__part1Store.getState().startBattle(b.table, { sourceEventId: b.eventId });
      window.__part1Store.getState().setScreen("BATTLE");
    }, { b });
    await page.waitForSelector(".encounter-screen", { timeout: 15000 });
    await page.waitForTimeout(600);
    out.push({ ...b, w: W, ...(await page.evaluate(DUMP)) });
  }
  if (c === 2) await page.screenshot({ path: outFile.replace(/\.json$/, `_${W}.png`) });
  await ctx.close();
}
const keyed = out.filter((r) => r.keyRule);
const summary = { w: W, battles: out.length, withKeyRule: keyed.length, bossWithKeyRule: keyed.filter((r) => r.kind === "boss").length, keyRuleCut: keyed.filter((r) => r.keyRuleCut || r.keyRuleOverflowX > 0).length, minFont: Math.min(...keyed.map((r) => r.keyRuleFont)), maxKeyRuleH: Math.max(0, ...keyed.map((r) => r.keyRuleH)), maxHeaderWith: Math.max(...out.map((r) => r.withRule.headerH)), maxHeaderWithout: Math.max(...keyed.map((r) => r.without.headerH)), maxDocWith: Math.max(...out.map((r) => r.withRule.docH)), maxCardWith: Math.max(...out.map((r) => r.withRule.cardMax)), maxCardWithout: Math.max(0, ...keyed.map((r) => r.without.cardMax)), cardsOver160With: out.filter((r) => r.withRule.cardMax > 160).length, errors };
fs.writeFileSync(outFile, JSON.stringify({ summary, out }, null, 1));
console.log(JSON.stringify(summary, null, 1));
await browser.close();
