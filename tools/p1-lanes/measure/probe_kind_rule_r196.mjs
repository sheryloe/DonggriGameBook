// r196 (row 31): ordinary fights in CH01~05 mounted through the DEV hook; reports the one-line kind rule (data-part1-kind-rule), its height, the header height and any 12px-floor miss.
// Usage: node probe_kind_rule_r196.mjs <dev url> <outJson> [width=375] [height=812]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, outFile, wArg = "375", hArg = "812"] = process.argv.slice(2);
const W = Number(wArg), H = Number(hArg);
const ROOT = "G:/Donggri_DevDrive/repos/DonggrolGameBook";
const battles = [];
for (let c = 1; c <= 5; c += 1) {
  const ch = JSON.parse(fs.readFileSync(`${ROOT}/private/content/data/chapters/ch0${c}.json`, "utf8"));
  for (const ev of ch.events) if (ev.combat?.encounter_table_id) battles.push({ chapterId: `CH0${c}`, eventId: ev.event_id, nodeId: ev.node_id, table: ev.combat.encounter_table_id });
}
const DUMP = () => {
  const tx = (el) => (el?.innerText || "").replace(/\s+/g, " ").trim();
  const k = document.querySelector('[data-part1-kind-rule="true"]');
  const hd = document.querySelector(".encounter-header");
  const lh = k ? parseFloat(getComputedStyle(k).lineHeight) : 0;
  return {
    kind: document.querySelector(".encounter-screen")?.getAttribute("data-encounter-kind") ?? null,
    h1: tx(document.querySelector(".encounter-header h1")),
    hint: tx(document.querySelector(".encounter-hint")),
    kindRule: k ? tx(k) : null,
    kindRuleH: k ? Math.round(k.getBoundingClientRect().height) : 0,
    kindRuleLines: k && lh ? Math.round(k.getBoundingClientRect().height / lh) : 0,
    kindRuleFont: k ? parseFloat(getComputedStyle(k).fontSize) : null,
    kindRuleCut: k ? k.scrollHeight > k.clientHeight + 1 : false,
    headerH: hd ? Math.round(hd.getBoundingClientRect().height) : 0,
    bossRule: tx(document.querySelector("[data-part1-boss-rule]")) || null,
    bossCard: !!document.querySelector('[data-part1-boss-card="true"]'),
    docH: document.documentElement.scrollHeight,
    cards: document.querySelectorAll(".encounter-action-card").length,
  };
};
const browser = await chromium.launch({ headless: true });
const page = await (await browser.newContext({ viewport: { width: W, height: H } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 200)));
await page.goto(url, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => window.__part1Store, null, { timeout: 45000 });
const out = [];
for (const b of battles) {
  await page.evaluate(({ b }) => {
    const s = window.__part1Store.getState();
    s.endBattle?.(); s.setScreen("CHAPTER_MAP");
    s.setChapter(b.chapterId); s.setNode(b.nodeId); s.setEvent(b.eventId);
    window.__part1Store.getState().startBattle(b.table, { sourceEventId: b.eventId });
    window.__part1Store.getState().setScreen("BATTLE");
  }, { b });
  await page.waitForSelector(".encounter-screen", { timeout: 15000 });
  await page.waitForTimeout(500);
  out.push({ ...b, w: W, ...(await page.evaluate(DUMP)) });
}
await page.screenshot({ path: outFile.replace(/\.json$/, `_${W}.png`) });
const kindCount = out.filter((r) => r.kind !== "boss" && r.kindRule).length;
const summary = { w: W, battles: out.length, ordinary: out.filter((r) => r.kind !== "boss").length, ordinaryWithKindRule: kindCount, bosses: out.filter((r) => r.kind === "boss").length, bossWithRule: out.filter((r) => r.kind === "boss" && (r.bossRule || r.bossCard)).length, kindRuleCut: out.filter((r) => r.kindRuleCut).length, maxLines: Math.max(...out.map((r) => r.kindRuleLines)), maxHeaderH: Math.max(...out.map((r) => r.headerH)), distinctRules: [...new Set(out.filter((r) => r.kindRule).map((r) => r.kindRule))], errors };
fs.writeFileSync(outFile, JSON.stringify({ summary, out }, null, 1));
console.log(JSON.stringify(summary, null, 1));
await browser.close();
