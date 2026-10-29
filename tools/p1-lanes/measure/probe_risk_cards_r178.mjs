// r178 rescore (rows 24/29): opens the events that carry the three new 「실패하면」 choices (DEV hooks: npm run dev:part1 or any vite server) from a saved run
// and, per width, reports the chips of each target card (default-visible vs folded behind 「+N 상세」), whether the 「위험」 chip is cut, the card height, and saves a card screenshot.
//   node probe_risk_cards_r178.mjs <base_url> <saveDir containing save_CH01.json / save_CH03.json> <outDir> <w1,w2,...>
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [base = "http://127.0.0.1:5173/", saveDir, outDir = "F:/temp/rescore-r178/risk_cards", widthsArg = "375,1280"] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const targets = [
  { chapter: "CH01", chapterId: "CH01", eventId: "EV_CH01_BOSS_BROADCAST", choiceId: "ch01_boss_fight" },
  { chapter: "CH01", chapterId: "CH01", eventId: "EV_CH01_LOCKDOWN", choiceId: "ch01_lockdown_archive" },
  { chapter: "CH03", chapterId: "CH03", eventId: "EV_CH03_BASEMENT_MEET", choiceId: "ch03_skip_basement" },
];
const results = [];
for (const w of widthsArg.split(",").map(Number)) {
  const browser = await chromium.launch({ headless: true });
  for (const t of targets) {
    const save = fs.readFileSync(`${saveDir}/save_${t.chapter}.json`, "utf8");
    const ctx = await browser.newContext({ viewport: { width: w, height: w < 500 ? 812 : 900 } });
    await ctx.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__seeded")) { localStorage.setItem(k, v); sessionStorage.setItem("__seeded", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, { k: "donggri-part1-survival-save-v1", v: save });
    const page = await ctx.newPage();
    await page.goto(base, { waitUntil: "networkidle" });
    const resume = page.getByRole("button", { name: /작전 계속/ }).first();
    if (await resume.count()) { await resume.click(); await sleep(2500); }
    await page.evaluate(({ chapterId, eventId }) => { window.__part1Store.setState({ currentChapterId: chapterId, currentEventId: eventId, currentScreenId: "EVENT" }); }, t);
    await sleep(4500);
    const m = await page.evaluate((choiceId) => {
      const card = document.querySelector(`.choice-card[data-choice-id="${choiceId}"]`);
      if (!card) return { error: "card not found", ids: [...document.querySelectorAll(".choice-card")].map((c) => c.getAttribute("data-choice-id")) };
      card.scrollIntoView({ block: "center" });
      const chips = [...card.querySelectorAll(".choice-chip:not(.choice-chip-more)")].map((el) => {
        const r = el.getBoundingClientRect();
        return { em: el.querySelector("em")?.innerText ?? "", text: (el.innerText ?? "").replace(/\s+/g, " ").trim(), extra: el.classList.contains("choice-chip-extra"), cut: el.scrollWidth > el.clientWidth + 1, w: Math.round(r.width), h: Math.round(r.height) };
      });
      const more = card.querySelector(".choice-chip-more")?.innerText ?? null;
      const cr = card.getBoundingClientRect();
      const siblings = [...document.querySelectorAll(".choice-card")].map((c) => ({ id: c.getAttribute("data-choice-id"), h: Math.round(c.getBoundingClientRect().height) }));
      return { label: card.querySelector("strong")?.innerText ?? "", h: Math.round(cr.height), w: Math.round(cr.width), chips, more, overflowX: card.scrollWidth > card.clientWidth + 1, siblings };
    }, t.choiceId);
    const el = page.locator(`.choice-card[data-choice-id="${t.choiceId}"]`).first();
    if (await el.count()) { await el.screenshot({ path: `${outDir}/${t.choiceId}_${w}.png` }).catch(() => {}); await page.screenshot({ path: `${outDir}/${t.choiceId}_${w}_view.png` }).catch(() => {}); }
    results.push({ w, choiceId: t.choiceId, ...m });
    console.log(JSON.stringify(results.at(-1)));
    await ctx.close();
  }
  await browser.close();
}
fs.writeFileSync(`${outDir}/risk_cards.json`, JSON.stringify(results, null, 1));
