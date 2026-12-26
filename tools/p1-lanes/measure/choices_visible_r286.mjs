// r286: a choice card can be in the page and take a click yet stand at opacity 0 (the five chapter bosses did, and playwright presses such a card).
// Opens events from a save and checks that every card is really drawn once the text is done.
// Usage: node choices_visible_r286.mjs <url> <trail folder with *.save.json> <out.json> [event_type ...]     exit 1 when a card is not drawn
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";
const [url, trail, out, ...types] = process.argv.slice(2);
const KEY = "donggri-part1-survival-save-v1";
const saves = fs.readdirSync(trail).filter((f) => f.endsWith(".save.json")).sort().map((f) => JSON.parse(fs.readFileSync(path.join(trail, f), "utf8")));
const jobs = [];
for (const chapter of ["CH01", "CH02", "CH03", "CH04", "CH05"]) {
  const base = saves.filter((s) => s.state.currentChapterId === chapter && s.state.currentScreenId === "EVENT").pop();
  if (!base) throw new Error(`no EVENT save for ${chapter}`);
  const content = JSON.parse(fs.readFileSync(`private/content/data/chapters/${chapter.toLowerCase()}.json`, "utf8"));
  for (const e of content.events) if (e.event_type !== "outcome" && e.choices?.length && (!types.length || types.includes(e.event_type))) {
    const s = structuredClone(base);
    Object.assign(s.state, { currentEventId: e.event_id, currentNodeId: e.node_id, currentScreenId: "EVENT", pendingDeadlineEvent: null, battleState: null, failureState: null, interruptedFightEventId: null, interruptedFightProgress: null });
    s.state.completedEvents = Array.isArray(s.state.completedEvents) ? s.state.completedEvents.filter((id) => id !== e.event_id) : s.state.completedEvents;
    jobs.push({ chapter, id: e.event_id, type: e.event_type, raw: JSON.stringify(s) });
  }
}
const browser = await chromium.launch({ args: ["--mute-audio", "--autoplay-policy=no-user-gesture-required"] });
const rows = [];
async function one(job) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }); const page = await ctx.newPage();
  await page.addInitScript(({ raw, key }) => { if (sessionStorage.getItem("__c")) return; sessionStorage.setItem("__c", "1"); localStorage.setItem(key, raw); }, { raw: job.raw, key: KEY });
  const row = { chapter: job.chapter, id: job.id, type: job.type };
  try {
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: /작전 계속/ }).first().click({ timeout: 45000 });
    for (let i = 0; i < 30; i += 1) {
      await page.waitForTimeout(1500);
      Object.assign(row, await page.evaluate(() => {
        const cards = [...document.querySelectorAll(".novel-choice-card")];
        return { screen: document.querySelector(".part1-app")?.getAttribute("data-screen-id"), typing: cards.some((c) => c.classList.contains("is-locked")), cards: cards.length, launcher: Boolean(document.querySelector(".ch01-decision-launcher")),
          unseen: cards.filter((c) => { let o = 1; for (let n = c; n; n = n.parentElement) o *= Number(getComputedStyle(n).opacity); return o < 0.3 || !c.checkVisibility({ checkVisibilityCSS: true }); }).length };
      }));
      if (row.cards && !row.typing && !row.unseen) break;
      const open = page.locator(".ch01-decision-launcher button, button.ch01-decision-launcher").first(); if (await open.isVisible().catch(() => false)) await open.click({ timeout: 2000 }).catch(() => undefined);
      else await page.locator(".event-screen h2, .event-screen h1").first().click({ timeout: 1000 }).catch(() => undefined);
    }
  } catch (e) { row.error = String(e.message).split("\n")[0]; }
  rows.push(row); await ctx.close();
}
await Promise.all(Array.from({ length: 5 }, async () => { while (jobs.length) await one(jobs.shift()); }));
await browser.close();
rows.sort((a, b) => a.id.localeCompare(b.id));
const bad = rows.filter((r) => r.error || !r.cards || r.unseen);
fs.writeFileSync(out, JSON.stringify(rows, null, 1));
for (const r of bad) console.log("NOT DRAWN", JSON.stringify(r));
console.log(`${rows.length} events, ${rows.length - bad.length} drawn, ${bad.length} not`);
process.exit(bad.length ? 1 : 0);
