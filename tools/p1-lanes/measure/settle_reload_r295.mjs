// r295: a record that stands on a settlement. The kept trails have none (they save after the press), so the last record of each chapter is played on to its settlement, the page is reloaded there, and the settlement must come back with the same numbers and lead into the next chapter.
// Usage: node settle_reload_r295.mjs <url> <out.json>
import fs from "node:fs";
import { chromium } from "playwright";
import { MUTE, readSave, resume, screenOf, seed, SETTINGS, stateOf, stepOnce, wait } from "./walk_r295.mjs";
const [url, out] = process.argv.slice(2), browser = await chromium.launch(), rows = [];
const T = { r255: "F:/temp/p1-r255/fix/campaign-375/trail/", r270: "F:/temp/eval-pair-r290/r270tmp/plain/trail/", r280: "F:/temp/p1-r280/impl/play/final390/trail/", r285: "F:/temp/eval-pair-r285/r285tmp/plain/trail/", r290: "F:/temp/eval-pair-r290/r290tmp/plain/trail/" };
for (const [rel, dir] of Object.entries(T)) {
  const list = fs.readdirSync(dir).filter((n) => n.endsWith(".save.json")).sort().map((n) => ({ n, s: JSON.parse(fs.readFileSync(dir + n, "utf8")).state }));
  for (let c = 1; c <= 4; c += 1) {
    const at = list.findIndex((x) => x.s.currentScreenId === "BRIEFING" && x.s.currentChapterId === `CH0${c + 1}`); if (at < 2) continue; const from = list[at - 2], row = { rel, chapter: `CH0${c}`, from: from.n };
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }); await seed(ctx, { ...SETTINGS, ...MUTE, ...readSave(dir + from.n) }); const page = await ctx.newPage(), errors = []; page.on("pageerror", (e) => errors.push(e.message.slice(0, 140)));
    try {
      await page.goto(url); await resume(page); for (let k = 0; k < 24 && (await screenOf(page)) !== "RESULT"; k += 1) { await stepOnce(page); await wait(900); }
      row.reached = await screenOf(page); await wait(1500); const pick = (s) => JSON.stringify([s.currentScreenId, s.currentChapterId, s.completedEvents.length, s.elapsedHours, s.stats.injury, s.inventory.length]), was = pick(await stateOf(page));
      await page.reload(); row.opened = await resume(page, 20000); await wait(1500); row.same = pick(await stateOf(page)) === was; if (!row.same) row.diff = [was, pick(await stateOf(page))]; row.title = await page.evaluate(() => document.querySelector("h1")?.innerText);
      for (let k = 0; k < 10; k += 1) { if ((await stateOf(page)).currentChapterId === `CH0${c + 1}`) break; await stepOnce(page); await wait(900); }
      row.next = (await stateOf(page)).currentChapterId; row.ok = row.reached === "RESULT" && row.opened === "RESULT" && row.same && row.next === `CH0${c + 1}` && !errors.length;
    } catch (e) { row.why = e.message.slice(0, 140); row.ok = false; }
    row.errors = errors; rows.push(row); console.log(row.ok ? "ok  " : "FAIL", JSON.stringify(row)); await ctx.close();
  }
}
fs.writeFileSync(out, JSON.stringify(rows, null, 1)); console.log(`${rows.filter((r) => r.ok).length}/${rows.length}`); await browser.close();
