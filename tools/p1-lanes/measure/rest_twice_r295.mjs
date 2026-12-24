// Press a rest that costs a deadline twice, as the driver did at step 188/189 of c320L.
import { chromium } from "playwright";
import { MUTE, readSave, resume, seed, SETTINGS, stateOf, wait } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/tools/p1-lanes/measure/walk_r295.mjs";
const url = process.argv[2], browser = await chromium.launch();
for (const gap of [300, 700, 2500]) {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 640 } }); await seed(ctx, { ...SETTINGS, ...MUTE, ...readSave("F:/temp/p1-r295/impl/browser/c320L/trail/0188_SAFEHOUSE_CH05.save.json") });
  const page = await ctx.newPage(); await page.goto(url); console.log("open", await resume(page)); await wait(1500);
  const card = page.locator(".choice-card").nth(1), read = async () => { const s = await stateOf(page); return `injury ${s.stats.injury} hours ${s.elapsedHours} rests ${JSON.stringify(s.safehouseRestBudgets)} ask ${await page.locator("[data-rest-ask]").count()} focus ${await page.evaluate(() => document.activeElement.className.slice(0, 20))}`; };
  console.log(gap, "before", await read()); await card.click(); await wait(gap); console.log("first", await read()); await card.click(); await wait(1500); console.log("second", await read()); await card.click(); await wait(1500); console.log("third", await read()); await ctx.close();
}
await browser.close();
