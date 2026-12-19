// r205: probe_first_battle_rects plus the battle header boxes (place line, kind rule, gap, clamp). Usage: P1_PICK=0 node probe_battle_head_r205.mjs <url> <w> <h> <out.json> [fights]
// Plays a fresh browser from the title to the first BATTLE screen with real clicks (no DEV hook, works on a deployed build) and measures the card boxes.
// P1_PICK=<n> chooses the n-th available card at every event on the way (0 = first, like driver strategy first; 1 = second). Usage: node probe_first_battle.mjs <url> <w> <h> <out.json> [fights=2]   (second fight is measured too: the note shows on the first two fights only)
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";

const [url, w = "375", h = "812", outFile = "first_battle.json", fights = "3"] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const page = await (await browser.newContext({ viewport: { width: Number(w), height: Number(h) } })).newPage();
await page.goto(url, { waitUntil: "domcontentloaded" });
await page.getByRole("button", { name: "기록 재생", exact: true }).click();
await page.getByRole("button", { name: "건너뛰기", exact: true }).click({ timeout: 15000 });
await page.getByRole("button", { name: "여의도 기록선에 진입", exact: true }).click({ timeout: 30000 });
const screenId = () => page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id"));
const measure = () => page.evaluate(() => {
  const vh = innerHeight;
  const cards = [...document.querySelectorAll(".bp-card")].map((c) => { const r = c.getBoundingClientRect(); return { top: Math.round(r.top + scrollY), bottom: Math.round(r.bottom + scrollY), h: Math.round(r.height) }; });
  const note = document.querySelector("[data-part1-battle-note]");
  return { vh, scrollY: Math.round(scrollY), note: !!note, noteH: note ? Math.round(note.getBoundingClientRect().height) : 0, cards, cardsTopVisible: cards.filter((c) => c.top < vh).length, cardsFullyVisible: cards.filter((c) => c.bottom <= vh).length, docH: document.documentElement.scrollHeight, head: (() => { const q = (sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return { top: Math.round(r.top + scrollY), bottom: Math.round(r.bottom + scrollY), h: Math.round(r.height), clientH: e.clientHeight, scrollH: e.scrollHeight, cut: e.scrollHeight > e.clientHeight + 1, text: e.innerText.slice(0, 80) }; }; const o = { h1: q('.encounter-header h1'), ambush: q('.encounter-ambush-line'), hint: q('.encounter-hint'), kind: q('.encounter-kind-rule'), key: q('.encounter-key-rule'), header: q('.encounter-header') }; o.gapHintKind = o.hint && o.kind ? o.kind.top - o.hint.bottom : null; return o; })() };
});
const out = { w, h, fights: [], screens: [] };
let seenBattle = false, lastScreen = "";
let firstAt = null;
for (let i = 0; i < 400 && out.fights.length < Number(fights) && !(firstAt !== null && i > firstAt + 25); i += 1) {
  const s = await screenId();
  if (out.screens.at(-1) !== s) out.screens.push(s);
  if (s === "BATTLE") {
    if (!seenBattle) { await sleep(900); out.fights.push(await measure()); await page.screenshot({ path: outFile.replace(/\.json$/, `_fight${out.fights.length}.png`) }); seenBattle = true; if (firstAt === null) firstAt = i; }
    const cards = await page.evaluate(() => [...document.querySelectorAll(".bp-card")].map((c, k) => ({ k, d: c.disabled, t: c.innerText.replace(/\s+/g, " ") })));
    const pick = cards.filter((c) => !c.d && !/상처를 묶고|숨 고르기/.test(c.t)).sort((a, b) => (Number(/성공\s*(\d+)\s*%/.exec(b.t)?.[1] ?? 0)) - (Number(/성공\s*(\d+)\s*%/.exec(a.t)?.[1] ?? 0)))[0];
    if (pick) await page.locator(".bp-card").nth(pick.k).click().catch(() => {}); else { const b = page.locator("button.primary-action:not([disabled])").first(); if (await b.count()) await b.click().catch(() => {}); }
    await sleep(450);
    continue;
  }
  seenBattle = false;
  const dlg = page.locator('[role="dialog"] button').first();
  const resume = page.getByRole("button", { name: /작전 계속/ }).first();
  if (await dlg.count()) { await dlg.click().catch(() => {}); await sleep(300); continue; }
  if (await resume.count()) { await resume.click().catch(() => {}); await sleep(900); continue; }
  if (s === "EVENT") {
    const pickIdx = Number(process.env.P1_PICK ?? 0); const avail = page.locator(".choice-card.is-available"); const c = avail.nth(Math.min(pickIdx, Math.max(0, (await avail.count()) - 1)));
    if (await c.count()) { await c.click().catch(() => {}); await sleep(250); await c.click().catch(() => {}); } else { const o = page.locator('[data-testid="outcome-progression-control"]:not([disabled])').first(); if (await o.count()) await o.click().catch(() => {}); }
    await sleep(600);
  } else if (s === "CHAPTER_MAP") {
    // r173 rescore: probe_first_battle only pressed the map's primary action, which led to the safehouse and back forever; click the encounter node (YD-02) like driver.mjs does.
    const target = page.locator('button[data-map-node-id="YD-02"]:not([disabled])').first();
    if (await target.count()) await target.click().catch(() => {}); else { const n = page.locator("button[data-map-node-id].reachable:not([disabled])").first(); if (await n.count()) await n.click().catch(() => {}); }
    await sleep(800);
  } else if (s === "SAFEHOUSE") {
    await page.getByRole("button", { name: "지도로 나가기", exact: true }).click().catch(() => {}); await sleep(600);
  } else { const b = page.locator("button.primary-action:not([disabled])").first(); if (await b.count()) await b.click().catch(() => {}); await sleep(600); }
  if (s !== lastScreen) lastScreen = s;
}
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
console.log(out.screens.join(">"));
console.log(JSON.stringify(out.fights.map((f) => ({ note: f.note, noteH: f.noteH, topVisible: f.cardsTopVisible, fullyVisible: f.cardsFullyVisible, firstTops: f.cards.slice(0, 4).map((c) => c.top), vh: f.vh, head: f.head }))));
await browser.close();
