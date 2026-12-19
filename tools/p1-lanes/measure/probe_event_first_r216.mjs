// r216 (F): for dialogue-heavy events, where the first choice card and 「이 선택이 남기는 것」 sit against the first screen, while the typewriter is still running (t=700ms) and after it finished.
// Usage: node probe_event_first_r216.mjs <url> <saveDir> <eventsJson> <w> <h> <out.json> [large=0]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveDir, evFile, w, h, outFile, large = "0"] = process.argv.slice(2);
const KEY = "donggri-part1-survival-save-v1";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const events = JSON.parse(fs.readFileSync(evFile, "utf8"));
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const out = [];
for (const [ch, ids] of Object.entries(events)) {
  const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
  const page = await ctx.newPage();
  await page.addInitScript(({ k, v, large }) => { if (!sessionStorage.getItem("__p")) { sessionStorage.setItem("__p", "1"); localStorage.setItem(k, v); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); if (!window.__noTermSeen) localStorage.setItem("donggri-part1-term-notes-v1", JSON.stringify(["strain", "route", "contamination"])); if (large === "1") localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "normal", fontScale: "large", browserTts: false, screenShake: true, highContrast: false, autoAdvance: true, narrationVoice: true })); } }, { k: KEY, v: fs.readFileSync(`${saveDir}/save_${ch}.json`, "utf8"), large });
  await page.goto(url, { waitUntil: "networkidle" }); await sleep(1500);
  const cont = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await cont.count()) { await cont.click().catch(() => {}); await sleep(1500); }
  for (const id of ids) {
    const ok = await page.evaluate((eid) => { try { const st = window.__part1Store.getState(); st.setScreen("EVENT"); st.setEvent(eid); return true; } catch (e) { return String(e); } }, id);
    const measure = () => page.evaluate(() => {
      const top = (e) => e ? Math.round(e.getBoundingClientRect().top + scrollY) : null;
      const cards = [...document.querySelectorAll(".novel-choice-card, .choice-card")];
      const cost = [...document.querySelectorAll("*")].filter((e) => e.children.length === 0 && /이 선택이 남기는 것/.test(e.textContent || ""));
      const typing = document.querySelectorAll(".typing-rest").length;
      const lines = [...document.querySelectorAll(".event-copy .scene-block, .event-copy .scene-line")].length;
      return { innerH: innerHeight, docH: document.documentElement.scrollHeight, firstCardTop: top(cards[0]), costTop: top(cost[0]), typingRest: typing, overflowX: document.documentElement.scrollWidth - innerWidth, title: document.querySelector(".event-title")?.textContent?.trim() ?? null, hasChoices: cards.length };
    });
    await sleep(700); const during = await measure();
    await page.screenshot({ path: `${outFile.replace(/\.json$/, "")}_${id}_${w}_typing.png` });
    for (let i = 0; i < 40; i += 1) { const t = await page.evaluate(() => document.querySelectorAll(".typing-rest").length); if (!t) break; await sleep(700); }
    await sleep(500); const settled = await measure();
    out.push({ ch, id, set: ok, during, settled, visibleCardDuring: during.firstCardTop != null && during.firstCardTop < during.innerH, visibleCostDuring: during.costTop != null && during.costTop < during.innerH, visibleCardSettled: settled.firstCardTop != null && settled.firstCardTop < settled.innerH, visibleCostSettled: settled.costTop != null && settled.costTop < settled.innerH });
    console.log(JSON.stringify(out.at(-1)));
  }
  await ctx.close();
}
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
await browser.close();
