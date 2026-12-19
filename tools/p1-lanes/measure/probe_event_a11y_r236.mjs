// r236 (rubric 26/48): reading order of the event screen at rest. For each event: the accessibility tree order (aria snapshot) of [first paragraph, 「본문 전체 보기」 toggle, remaining paragraphs, first choice card],
// and the keyboard order (Tab from the top of the page): which controls come before the first choice card, folded and after the toggle is pressed.
// Usage: node probe_event_a11y_r236.mjs <devUrl> <width> <chapter> <eventId,eventId,...> [saveDir]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, wArg, ch, idsArg, saveDir = "F:/temp/eval-5000-r235/runs/f_m375_first"] = process.argv.slice(2);
const KEY = "donggri-part1-survival-save-v1";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const w = Number(wArg); const h = w === 320 ? 640 : w === 360 ? 740 : 812;
const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: w, height: h } });
const page = await ctx.newPage();
const raw = fs.readFileSync(`${saveDir}/save_${ch}.json`, "utf8");
await page.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__p")) { sessionStorage.setItem("__p", "1"); localStorage.setItem(k, v); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); localStorage.setItem("donggri-part1-map-note-v1", "seen"); localStorage.setItem("donggri-part1-term-notes-v1", JSON.stringify(["strain", "route", "contamination", "auto-run-tip"])); localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "instant", fontScale: "normal" })); } }, { k: KEY, v: raw });
await page.goto(url, { waitUntil: "networkidle" }); await sleep(1200);
const cont = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await cont.count()) await cont.click().catch(() => {});
await sleep(2500);
const dlg = page.locator('[role="dialog"] button').first(); if (await dlg.count()) { await dlg.click().catch(() => {}); await sleep(800); }
const ORDER = () => {
  // DOM order of the things a reader meets: every scene paragraph (shown or not), the fold toggle and the choice cards; "visible" = not display:none (what the accessibility tree keeps)
  const items = [];
  const all = [...document.querySelectorAll(".event-screen .scene-block, .event-screen .ch01-key-lines > p, .event-screen .event-body-toggle, .event-screen .novel-choice-card, .event-screen .choice-card")];
  const seen = new Set();
  for (const el of all) { if (seen.has(el)) continue; seen.add(el); const cs = getComputedStyle(el); const shown = cs.display !== "none" && cs.visibility !== "hidden" && el.getClientRects().length > 0;
    const kind = el.classList.contains("event-body-toggle") ? "TOGGLE" : el.classList.contains("choice-card") ? "CARD" : "PARA";
    items.push({ kind, shown, text: (el.innerText || "").replace(/\s+/g, " ").slice(0, 24) }); }
  return items;
};
for (const id of idsArg.split(",")) {
  await page.evaluate((id) => { const st = window.__part1Store; const s = st.getState(); st.setState({ currentScreenId: "EVENT", currentEventId: id, battleState: null, completedEvents: s.completedEvents.filter((e) => e !== id) }); window.scrollTo(0, 0); }, id);
  await sleep(900);
  const skip = page.locator(".event-reveal-skip"); if (await skip.count()) { await skip.first().click({ timeout: 1000 }).catch(() => {}); await sleep(700); }
  await page.evaluate(() => { window.scrollTo(0, 0); document.activeElement?.blur?.(); }); await sleep(250);
  const tabsUntilCard = async () => {
    await page.evaluate(() => { window.scrollTo(0, 0); document.body.focus(); });
    const seq = [];
    for (let i = 0; i < 40; i += 1) {
      await page.keyboard.press("Tab");
      const f = await page.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return null; return { tag: e.tagName.toLowerCase(), cls: [...e.classList].slice(0, 2).join("."), text: (e.innerText || e.getAttribute("aria-label") || "").replace(/\s+/g, " ").slice(0, 26), card: e.classList.contains("choice-card") }; });
      if (f) seq.push(f);
      if (f?.card) break;
    }
    return seq;
  };
  const folded = await page.evaluate(ORDER);
  const tabsFolded = await tabsUntilCard();
  const toggle = page.locator(".event-body-toggle"); const hasToggle = await toggle.count();
  let opened = null, tabsOpen = null;
  if (hasToggle) { await toggle.first().click(); await sleep(400); opened = await page.evaluate(ORDER); tabsOpen = await tabsUntilCard(); }
  console.log("== " + id + " w=" + w);
  const fmt = (L) => L.map((x) => `${x.kind}${x.shown ? "" : "(hidden)"}`).join(" ");
  console.log(" DOM/AT order folded :", fmt(folded));
  if (opened) console.log(" DOM/AT order opened :", fmt(opened));
  const pos = (L) => ({ firstCard: L.findIndex((x) => x.kind === "CARD" && x.shown), hiddenParasBeforeCard: L.filter((x, i) => x.kind === "PARA" && !x.shown && i < L.findIndex((y) => y.kind === "CARD")).length, shownParasAfterCard: L.filter((x, i) => x.kind === "PARA" && x.shown && i > L.findIndex((y) => y.kind === "CARD")).length });
  console.log(" folded  :", JSON.stringify(pos(folded)), " tabs to first card:", tabsFolded.length, tabsFolded.map((x) => x.text || x.cls).join(" > "));
  if (opened) console.log(" opened  :", JSON.stringify(pos(opened)), " tabs to first card:", tabsOpen.length, tabsOpen.map((x) => x.text || x.cls).join(" > "));
}
await browser.close();
