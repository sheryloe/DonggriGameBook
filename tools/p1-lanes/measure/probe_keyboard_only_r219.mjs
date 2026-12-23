// r219 (rubric 48): keyboard only (Tab / Shift+Tab / Enter / Space / digit keys, no mouse, no store calls): title -> first choice -> first battle card.
// Usage: node probe_keyboard_only_r219.mjs <url> <outJson> [w=375] [h=812]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, outFile, w = "375", h = "812"] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
const page = await ctx.newPage();
const log = [];
const state = () => page.evaluate(() => {
  const a = document.activeElement; const t = (a?.innerText || a?.getAttribute?.("aria-label") || "").replace(/\s+/g, " ").trim().slice(0, 40);
  return { screen: document.querySelector("[data-screen-id]")?.getAttribute("data-screen-id") ?? null, tag: a?.tagName, cls: (a?.className || "").toString().slice(0, 40), text: t, overlay: Boolean(document.querySelector("[data-part1-onboarding]")), battleCard: Boolean(a?.classList?.contains("encounter-action-card")), h1: document.querySelector("main h1")?.textContent?.slice(0, 30) ?? null };
});
await page.goto(url, { waitUntil: "networkidle" }); await sleep(1500);
const PRIORITY = /기록 재생|건너뛰기|기록선에 진입|알겠습니다|^다음$|작전 지역 진입|선택지 열기|작전 계속|이어지는 길|^계속/u;
let mapVisits = 0; let skipReach = 0;
let reached = { battle: false, cardPicked: false, event: false, choicePicked: false };
let stuck = null; let tabsTotal = 0;
for (let step = 0; step < 140 && !reached.cardPicked; step += 1) {
  const s0 = await state();
  if (s0.screen === "CHAPTER_MAP" && mapVisits < 2) log.push({ mapNodes: await page.evaluate(() => [...document.querySelectorAll(".map-node")].map((n) => `${n.className.replace(/tactical-frame|map-node/g, "").trim()}|${n.innerText.replace(/\s+/g, " ").slice(0, 40)}|dis=${n.disabled}`)) });
  if (s0.screen === "CHAPTER_MAP") { skipReach = mapVisits % 3; mapVisits += 1; }
  if (s0.screen === "BATTLE") reached.battle = true;
  if (s0.screen === "EVENT") reached.event = true;
  // battle: Tab to a card then Enter
  let found = false;
  for (let i = 0; i < 40; i += 1) {
    const s = await state();
    const wanted = s0.screen === "BATTLE" ? s.battleCard : s.screen === "EVENT" && s.tag === "BUTTON" && /choice|primary-action|launcher/u.test(s.cls) ? true : s.screen === "CHAPTER_MAP" && s.tag === "BUTTON" && ((/reachable/u.test(s.cls) && !/current/u.test(s.cls) && (skipReach-- <= 0))) ? true : (s.screen === "SAFEHOUSE" || s.screen === "RESULT" || s.screen === "DEADLINE_CONSEQUENCE") && s.tag === "BUTTON" && (/primary-action/u.test(s.cls) || (s.screen !== "SAFEHOUSE" && /다음 장|계속/u.test(s.text))) ? true : PRIORITY.test(s.text) && s.tag === "BUTTON";
    if (wanted) { found = true; break; }
    await page.keyboard.press("Tab"); tabsTotal += 1; await sleep(60);
  }
  if (!found) { const seq = []; for (let i = 0; i < 30; i += 1) { await page.keyboard.press("Tab"); const q = await state(); seq.push(`${q.tag}.${q.cls.slice(0, 18)}|${q.text.slice(0, 16)}`); } stuck = { step, screen: s0.screen, at: await state(), seq }; break; }
  const before = await state();
  await page.keyboard.press("Enter"); await sleep(s0.screen === "BATTLE" ? 1500 : 900);
  if (s0.screen === "BATTLE" && before.battleCard) { reached.cardPicked = true; log.push({ step, screen: s0.screen, picked: before.text }); break; }
  if (s0.screen === "EVENT" && before.cls.includes("choice")) reached.choicePicked = true;
  log.push({ step, screen: s0.screen, pressed: before.text });
}
const res = { w, reached, stuck, tabsTotal, steps: log.length, log: log.slice(-12), final: await state() };
fs.writeFileSync(outFile, JSON.stringify(res, null, 1));
console.log(JSON.stringify({ reached, stuck, tabsTotal, steps: log.length, final: res.final }));
await browser.close();
