// r246 (USER-20261206-P1-R246-FOLD-LINES, r245 report ⑥-5): the examples of the opened phone HUD's note (STAT_CAUSE_EXAMPLES) are drawn the first two times a browser opens the HUD; from the third opening on a 「예 보기 ▾」 button
// stands beside 「상태 접기 ▴」 and draws them when pressed. Works on a final build (no app state is read).
// From a save, on the first event screen: the HUD is opened and closed OPENS times (default 4). Per opening: the HUD's height, the note's height, whether the examples are drawn, the button (box, text, aria-expanded, what else is
// under its centre), the counter in localStorage; at the first opening that has the button it is pressed (height with the examples) and pressed again. Text under 12px, targets under 44px in the HUD, page overflow; axe when AXE=<axe.min.js>.
// A reload between openings 2 and 3 (RELOAD=1, default) shows that the count is kept by the browser, not by the page.
// Usage: node probe_hud_examples_r246.mjs <url> <saveFile> <out.json> [w=320] [h=640]   env OPENS RELOAD AXE
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveFile, outFile, W = "320", H = "640"] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const raw = fs.readFileSync(saveFile, "utf8");
const axeSrc = process.env.AXE ? fs.readFileSync(process.env.AXE, "utf8") : null;
const OPENS = Number(process.env.OPENS || 4);
const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: Number(W), height: Number(H) } });
await ctx.addInitScript(({ v }) => { if (!sessionStorage.getItem("__seeded")) { localStorage.setItem("donggri-part1-survival-save-v1", v); sessionStorage.setItem("__seeded", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); } }, { v: raw });
const page = await ctx.newPage(); const errors = []; page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 200)));
const screenId = () => page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id"));
const toEvent = async () => {
  await page.goto(url, { waitUntil: "networkidle" }); await sleep(1500);
  const dlg = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await dlg.count()) { await dlg.click().catch(() => {}); await sleep(1200); }
  for (let i = 0; i < 16 && (await screenId()) !== "EVENT"; i += 1) {
    const here = page.locator("button[data-map-node-id].current:not(:disabled)").first();
    const next = page.locator("button[data-map-node-id].reachable:not(.current):not(:disabled)").first();
    const named = page.getByRole("button", { name: /이곳 사건 열기|사건 열기|이동 확정|이동하기|들어가기/ }).first();
    if ((await screenId()) === "SAFEHOUSE") { const leave = page.getByRole("button", { name: /지도|출발|나서|떠나|작전/ }).first(); if (await leave.count()) await leave.click({ timeout: 1500 }).catch(() => {}); await sleep(1100); continue; }
    if (await named.count() && await named.isVisible().catch(() => false)) await named.click({ timeout: 1500 }).catch(() => {});
    else if (i % 2 === 0 && await here.count()) await here.click({ timeout: 1500 }).catch(() => {});
    else if (await next.count()) await next.click({ timeout: 1500 }).catch(() => {});
    await sleep(1100);
  }
};
const snap = () => page.evaluate(() => {
  const hud = document.querySelector(".hud-container"); const note = hud.querySelector("[data-hud-axis-note]"); const ex = hud.querySelector("[data-part1-stat-examples]"); const btn = hud.querySelector("[data-hud-examples-toggle]"); const close = hud.querySelector("[data-hud-fold-toggle]");
  const rc = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return b.height < 1 ? null : [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; };
  let under = null;
  if (btn) { const b = btn.getBoundingClientRect(); const els = document.elementsFromPoint(b.left + b.width / 2, b.top + b.height / 2); under = { top: els[0] === btn || btn.contains(els[0]), others: els.filter((e) => e !== btn && !btn.contains(e) && e.matches("button, a[href], summary, [role='button']")).map((e) => (e.className || "").toString().split(" ")[0]) }; }
  const small = [...hud.querySelectorAll("*")].filter((e) => e.children.length === 0 && (e.textContent || "").trim() && e.getBoundingClientRect().height > 1 && !e.closest(".sr-only") && parseFloat(getComputedStyle(e).fontSize) < 12).length;
  const smallTargets = [...hud.querySelectorAll("button")].filter((e) => { const b = e.getBoundingClientRect(); return b.height > 0 && (b.height < 43.5 || b.width < 43.5); }).map((e) => (e.className || "").toString().split(" ")[0] + ":" + Math.round(e.getBoundingClientRect().width) + "x" + Math.round(e.getBoundingClientRect().height));
  return { hudH: Math.round(hud.getBoundingClientRect().height), fold: hud.dataset.hudFold ?? null, examplesAttr: hud.dataset.hudExamples ?? null, note: rc(note), noteKind: note?.getAttribute("data-hud-axis-note") ?? null, examples: rc(ex), button: btn ? { box: rc(btn), text: btn.innerText.trim(), expanded: btn.getAttribute("aria-expanded"), label: btn.getAttribute("aria-label"), under } : null, close: rc(close), counter: localStorage.getItem("donggri-part1-hud-examples-v1"), small, smallTargets, ox: document.documentElement.scrollWidth > innerWidth };
});
const axe = async () => { if (!axeSrc) return null; await page.evaluate(axeSrc); return page.evaluate(async () => (await window.axe.run(document, { resultTypes: ["violations"] })).violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, t: v.nodes.slice(0, 2).map((x) => x.target.join(" ")) }))); };
const out = { url, w: Number(W), h: Number(H), errors, openings: [] };
await toEvent();
out.screen = await screenId();
out.folded = await snap();
let pressed = false;
for (let k = 1; k <= OPENS; k += 1) {
  if (k === 3 && process.env.RELOAD !== "0") { await toEvent(); out.reloadedBefore3 = await screenId(); }
  await page.locator("[data-hud-fold-toggle]").first().click(); await sleep(450);
  const row = { opening: k, open: await snap(), axe: await axe() };
  await page.screenshot({ path: outFile.replace(/\.json$/, `_open${k}.png`) });
  if (row.open.button && !pressed) {
    pressed = true;
    await page.locator("[data-hud-examples-toggle]").first().click(); await sleep(350); row.pressed = await snap(); row.axePressed = await axe();
    await page.screenshot({ path: outFile.replace(/\.json$/, `_open${k}_examples.png`) });
    await page.locator("[data-hud-examples-toggle]").first().click(); await sleep(350); row.pressedAgain = await snap();
  }
  out.openings.push(row);
  await page.locator("[data-hud-fold-toggle]").first().click(); await sleep(350);
}
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
for (const r of out.openings) console.log(`open ${r.opening}: HUD ${r.open.hudH}px note ${r.open.note?.[3]}px(${r.open.noteKind}) examples ${r.open.examples ? r.open.examples[3] + "px" : "-"} button ${r.open.button ? `${r.open.button.text} ${r.open.button.box[2]}x${r.open.button.box[3]} onTop ${r.open.button.under.top} others ${JSON.stringify(r.open.button.under.others)}` : "-"} counter ${r.open.counter} small ${r.open.small} tgt ${JSON.stringify(r.open.smallTargets)} ox ${r.open.ox} axe ${JSON.stringify(r.axe)}${r.pressed ? `\n   pressed: HUD ${r.pressed.hudH}px examples ${r.pressed.examples?.[3]}px button ${r.pressed.button?.text} expanded ${r.pressed.button?.expanded} axe ${JSON.stringify(r.axePressed)} | again: HUD ${r.pressedAgain.hudH}px examples ${r.pressedAgain.examples ? "drawn" : "-"}` : ""}`);
console.log("errors", errors.length, "folded HUD", out.folded.hudH);
await browser.close();
