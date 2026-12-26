// r295 pair evaluation (r285 tool, two faults mended): numbers of an earlier look are taken off first (a number could sit on two elements), a checkbox or a radio is named by its label, and text clipped for screen readers only is not read as if it stood on the screen.
// Usage: node pair_step_r295.mjs <port> [look] [all] [press:<number or words>] [scroll:<px>] [wait:<ms>] [shot:<file.png>] [size:<w>x<h>] ...   (done in order; ends with a look unless the last word is shot)
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
const [port, ...acts] = process.argv.slice(2);
const browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`);
const page = browser.contexts()[0].pages()[0];
const SCAN = (all) => {
  const H = innerHeight;
  const shown = (el) => el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
  const inWin = (r) => r.width > 1 && r.height > 1 && r.bottom > 0 && r.top < H;
  const dialog = [...document.querySelectorAll('[role="dialog"]')].filter(shown).pop();
  const controls = [...(dialog ?? document).querySelectorAll('button,a[href],summary,[role="button"],input,select')].filter((el) => shown(el) && el.getBoundingClientRect().width > 1);
  document.querySelectorAll("[data-seat-n]").forEach((el) => el.removeAttribute("data-seat-n"));
  controls.forEach((el, i) => el.setAttribute("data-seat-n", String(i)));
  const words = [];
  const walk = document.createTreeWalker(dialog ?? document.body, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const t = n.nodeValue.replace(/\s+/g, " ").trim(); const p = n.parentElement;
    if (!t || !p || ["SCRIPT", "STYLE", "NOSCRIPT"].includes(p.tagName) || !shown(p) || p.closest(".sr-only")) continue;
    const range = document.createRange(); range.selectNodeContents(n); const r = range.getBoundingClientRect();
    if (r.width <= 2 || r.height <= 2 || (!all && !inWin(r))) continue;
    words.push(t);
  }
  return {
    screen: document.querySelector(".part1-app")?.getAttribute("data-screen-id") ?? null, page: `${Math.round(scrollY)}/${Math.round(document.documentElement.scrollHeight - H)}`, text: words.join(" / "),
    controls: controls.map((el, i) => { const r = el.getBoundingClientRect(); return { i, t: ((el.innerText || (el.tagName === "INPUT" ? el.closest("label")?.innerText : "") || "").trim() || el.getAttribute("aria-label") || el.title || "").replace(/\s+/g, " ").trim().slice(0, 90), off: el.disabled || el.getAttribute("aria-disabled") === "true", where: r.bottom <= 0 ? "위" : r.top >= H ? "아래" : "" }; }),
  };
};
const look = async (all = false) => {
  const s = await page.evaluate(SCAN, all);
  console.log(`[${s.screen}] 스크롤 ${s.page}\n${s.text}\n단추:`);
  for (const c of s.controls) if (all || !c.where || c.where === "아래") console.log(`  ${c.i}${c.off ? " (꺼짐)" : ""}${c.where ? ` (화면 ${c.where})` : ""} ${c.t}`);
};
let last = "";
for (const act of acts.length ? acts : ["look"]) {
  const [verb, ...rest] = act.split(":"); const arg = rest.join(":"); last = verb;
  if (verb === "look") await look();
  else if (verb === "all") await look(true);
  else if (verb === "wait") await page.waitForTimeout(Math.min(Number(arg) || 1000, 20000));
  else if (verb === "scroll") await page.mouse.wheel(0, Number(arg) || 400).then(() => page.waitForTimeout(500));
  else if (verb === "size") { const [w, h] = arg.split("x").map(Number); await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(500); }
  else if (verb === "reload") { await page.reload({ waitUntil: "domcontentloaded" }); await page.waitForTimeout(3000); }
  else if (verb === "shot") await page.screenshot({ path: arg });
  else if (verb === "press") {
    await page.evaluate(SCAN, false);
    const target = /^\d+$/.test(arg) ? page.locator(`[data-seat-n="${arg}"]`) : page.locator("[data-seat-n]").filter({ hasText: arg }).first();
    try { await target.click({ timeout: 6000 }); console.log(`누름: ${arg}`); } catch (e) { console.log(`못 누름: ${arg} — ${String(e.message).split("\n")[0]}`); break; }
    await page.waitForTimeout(1500);
  } else { console.log(`모르는 말: ${act}`); break; }
}
if (!["look", "all", "shot"].includes(last)) await look();
process.exit(0);
