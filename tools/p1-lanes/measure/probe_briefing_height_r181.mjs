// r181 rescore: 375 briefing document height per chapter, seeded from the chapter-entry saves of natural runs (DEV hooks: npm run dev:part1).
// Shows whether the 1,451px briefing seen in one driver run comes from carried state (missed deadlines) or from the chapter text.
//   node probe_briefing_height_r181.mjs <baseUrl> <outJson> <saveDir1> [saveDir2 ...]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [base, outFile, ...dirs] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const browser = await chromium.launch({ headless: true });
for (const dir of dirs) for (const c of ["CH01", "CH02", "CH03", "CH04", "CH05"]) {
  const f = `${dir}/save_${c}.json`; if (!fs.existsSync(f)) continue;
  const save = fs.readFileSync(f, "utf8");
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 } });
  await ctx.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__seeded")) { localStorage.setItem(k, v); sessionStorage.setItem("__seeded", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, { k: "donggri-part1-survival-save-v1", v: save });
  const page = await ctx.newPage();
  await page.goto(base, { waitUntil: "networkidle" });
  const resume = page.getByRole("button", { name: /작전 계속/ }).first();
  if (await resume.count()) { await resume.click(); await sleep(2000); }
  await page.evaluate((chapterId) => { window.__part1Store.setState({ currentChapterId: chapterId, currentScreenId: "BRIEFING" }); }, c);
  await sleep(900);
  const r = await page.evaluate(() => ({ screen: window.__part1Store.getState().currentScreenId, docH: document.documentElement.scrollHeight, enterBottom: (() => { const b = [...document.querySelectorAll("button")].find((x) => /작전 지역 진입/.test(x.textContent)); return b ? Math.round(b.getBoundingClientRect().bottom + scrollY) : null; })(), notes: [...document.querySelectorAll("[class*=carry], [class*=aftermath], [class*=missed]")].length }));
  res.push({ dir: dir.split("/").pop(), chapter: c, ...r });
  await ctx.close();
}
await browser.close();
fs.writeFileSync(outFile, JSON.stringify(res, null, 1));
for (const r of res) console.log(r.dir, r.chapter, r.screen, "docH", r.docH, "enterBottom", r.enterBottom);
