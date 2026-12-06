// Opens an event from a saved run (store hook, DEV server) and reports whether each choice chip containing <needle> is cut off (scrollWidth > clientWidth) at the given widths.
//   node probe_choice_chip.mjs <base_url> <save.json> <chapter> <event_id> <needle> <width> [<width> ...]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [base, savePath, chapter, eventId, needle, ...widths] = process.argv.slice(2);
const save = fs.readFileSync(savePath, "utf8");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (const w of widths.map(Number)) {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: w, height: w < 500 ? 812 : 900 } });
  await ctx.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__seeded")) { localStorage.setItem(k, v); sessionStorage.setItem("__seeded", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, { k: "donggri-part1-survival-save-v1", v: save });
  const page = await ctx.newPage();
  await page.goto(base, { waitUntil: "networkidle" });
  const resume = page.getByRole("button", { name: /작전 계속/ }).first();
  if (await resume.count()) { await resume.click(); await sleep(2500); }
  await page.evaluate(({ chapter, eventId }) => { const s = window.__part1Store; s.setState({ currentChapterId: chapter, currentEventId: eventId, currentScreenId: "EVENT" }); }, { chapter, eventId });
  await sleep(4000);
  const out = await page.evaluate((needle) => {
    const all = [...document.querySelectorAll("*")].filter((el) => el.children.length === 0 && (el.textContent || "").includes(needle));
    return all.map((el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: el.textContent.trim().slice(0, 40), w: Math.round(r.width), h: Math.round(r.height), cut: el.scrollWidth > el.clientWidth + 1, ellipsis: cs.textOverflow, wrap: cs.whiteSpace, cls: el.className.toString().slice(0, 40) }; });
  }, needle);
  await page.screenshot({ path: `F:/temp/choice_chip_${w}.png` });
  console.log(JSON.stringify({ w, found: out.length, items: out }));
  await browser.close();
}
