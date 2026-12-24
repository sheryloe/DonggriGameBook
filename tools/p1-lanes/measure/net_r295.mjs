// r295: network checks on a build. slow = 400 kbps / 400 ms: time to the first screen and to the first event, the ten largest requests. cut = the connection drops in an event, in a fight, at a chapter border and before the ending;
// what the screen says, whether play goes on, and whether the record is whole after the connection is back and after a reload. media = pictures and sound refused: text and choices must still work.
// Usage: node net_r295.mjs <url> <outDir> [slow,cut,media]
import fs from "node:fs";
import { chromium } from "playwright";
import { MUTE, newGame, readSave, resume, screenOf, seed, SAVE_KEY, SETTINGS, stateOf, stepOnce, wait } from "./walk_r295.mjs";
const [url, out, parts = "slow,cut,media"] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const TRAIL = "F:/temp/eval-pair-r290/r290tmp/plain/trail/", browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required", "--mute-audio"] }), report = {};
const open = async (save, extra = {}) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }); await seed(ctx, { ...SETTINGS, ...extra, ...(save ? readSave(`${TRAIL}${save}.save.json`) : {}) });
  const page = await ctx.newPage(), errors = []; page.on("pageerror", (e) => errors.push(e.message.slice(0, 200)));
  return { ctx, page, errors };
};
const says = (page) => page.evaluate(() => ({ notes: [...document.querySelectorAll("[data-part1-resource-kind],[data-part1-screen-chunk-failure],.resource-recovery-card,[data-part1-persistence]")].filter((e) => e.checkVisibility()).map((e) => e.innerText.replace(/\s+/g, " ").trim().slice(0, 140)).filter(Boolean), chars: (document.body.innerText || "").replace(/\s+/g, "").length }));
const brief = (s) => (s ? { screen: s.currentScreenId, chapter: s.currentChapterId, event: s.currentEventId, node: s.currentNodeId, done: s.completedEvents?.length, hours: s.elapsedHours } : s);

if (parts.includes("slow")) {
  const { ctx, page, errors } = await open(null); const cdp = await ctx.newCDPSession(page); await cdp.send("Network.enable"); await cdp.send("Network.setCacheDisabled", { cacheDisabled: false });
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 400, downloadThroughput: 400000 / 8, uploadThroughput: 400000 / 8 });
  const reqs = new Map(), t0 = Date.now(), at = (label) => { marks[label] = +((Date.now() - t0) / 1000).toFixed(1); }, marks = {};
  cdp.on("Network.requestWillBeSent", (e) => reqs.set(e.requestId, { url: e.request.url.replace(url, "/"), from: Date.now() - t0 })); cdp.on("Network.loadingFinished", (e) => { const r = reqs.get(e.requestId); if (r) { r.bytes = e.encodedDataLength; r.to = Date.now() - t0; } });
  await page.goto(url, { waitUntil: "commit", timeout: 120000 }); await page.waitForFunction(() => document.body?.innerText.trim().length > 20, null, { timeout: 120000 }); at("first_text"); await page.screenshot({ path: `${out}/slow_first.png` });
  await page.locator(".prologue-sequence__play").waitFor({ timeout: 120000 }); at("title_button"); await page.screenshot({ path: `${out}/slow_title.png` });
  await page.locator(".prologue-sequence__play").click(); await page.locator(".prologue-sequence__skip").click({ timeout: 60000 }); at("skip"); await page.locator(".prologue-sequence__enter").click({ timeout: 120000 }); at("enter");
  while ((await screenOf(page)) !== "BRIEFING") await wait(100); at("briefing"); const before = [...reqs.values()].filter((r) => r.to).length;
  for (let k = 0; k < 40 && (await screenOf(page)) === "BRIEFING"; k += 1) { await stepOnce(page); await wait(300); } await page.locator(".event-title").first().waitFor({ timeout: 120000 }); at("first_event_title");
  await page.waitForFunction(() => (document.querySelector(".event-copy")?.innerText ?? "").trim().length > 40, null, { timeout: 60000 }).catch(() => {}); at("first_event_text"); await page.screenshot({ path: `${out}/slow_event.png` });
  await page.locator(".event-reveal-skip").click({ timeout: 3000 }).catch(() => {}); await page.locator(".choice-card").first().waitFor({ timeout: 60000 }); at("first_choice"); await wait(15000);
  const all = [...reqs.values()].filter((r) => r.bytes), by = (list) => list.reduce((a, r) => a + r.bytes, 0);
  report.slow = { marks, requestsToBriefing: before, kbToTitle: Math.round(by(all.filter((r) => r.to <= marks.title_button * 1000)) / 1024), kbToFirstChoice: Math.round(by(all.filter((r) => r.to <= marks.first_choice * 1000)) / 1024), top: all.sort((a, b) => b.bytes - a.bytes).slice(0, 10).map((r) => ({ kb: Math.round(r.bytes / 1024), from: +(r.from / 1000).toFixed(1), to: +(r.to / 1000).toFixed(1), url: r.url.slice(-80) })), errors };
  console.log("slow", JSON.stringify(report.slow, null, 1)); await ctx.close();
}
if (parts.includes("cut")) {
  report.cut = [];
  for (const [name, save, presses] of [["event", "0010_EVENT_CH01", 7], ["battle", "0046_BATTLE_CH01", 8], ["border", "0059_EVENT_CH01", 8], ["ending", "0214_EVENT_CH05", 6], ["border4", "0178_EVENT_CH04", 8]]) for (const early of [true, false]) {
    // early: the cut comes right after the save opened, before the quiet prefetch had time; late: 9 s after.
    const { ctx, page, errors } = await open(save, MUTE); await page.goto(url, { waitUntil: "domcontentloaded" }); const row = { name, early, opened: await resume(page), trail: [], notes: new Set() };
    await wait(early ? 300 : 9000); await ctx.setOffline(true);
    let blank = 0;
    for (let k = 0; k < presses * 2 && row.trail.length < presses; k += 1) { const s = await stepOnce(page); if (s.did) row.trail.push(`${s.screen}:${s.did.replace(/^\S+(\[[^\]]*\])?\s?/, "").slice(0, 24)}`); await wait(s.did ? 1300 : 900); const now = await says(page); now.notes.forEach((n) => row.notes.add(n)); if (now.chars < 20) blank += 1; }
    row.blank = blank; row.screenOffline = await screenOf(page); await page.screenshot({ path: `${out}/cut_${name}_${early ? "early" : "late"}.png` }); row.savedOffline = brief(await stateOf(page));
    await ctx.setOffline(false); await wait(2500);
    const again = page.getByRole("button", { name: /다시 받기|다시 시도|새로 열기/ }).first(); if (await again.isVisible().catch(() => false)) { row.pressedAgain = (await again.innerText()).trim(); await again.click().catch(() => {}); await wait(3500); }
    row.after = await says(page); row.after.screen = await screenOf(page); const saved = brief(await stateOf(page));
    await page.reload({ waitUntil: "domcontentloaded" }); row.reopened = await resume(page).catch((e) => `FAIL ${e.message.slice(0, 80)}`); await wait(2000); const back = brief(await stateOf(page));
    row.saved = saved; row.back = back; row.kept = Boolean(back) && back.done >= saved.done && back.chapter === saved.chapter && back.hours >= saved.hours; for (let k = 0; k < 3; k += 1) { const s = await stepOnce(page); row.trail.push(`+${s.screen}:${(s.did ?? "-").slice(-20)}`); await wait(1200); }
    row.notes = [...row.notes]; row.errors = errors; report.cut.push(row); console.log("cut", JSON.stringify(row)); await ctx.close();
  }
}
if (parts.includes("media")) {
  report.media = [];
  for (const [name, save] of [["event", "0010_EVENT_CH01"], ["battle", "0046_BATTLE_CH01"], ["map", "0014_CHAPTER_MAP_CH01"], ["ending", "0214_EVENT_CH05"]]) {
    const { ctx, page, errors } = await open(save); await ctx.route(/\.(webp|png|jpe?g|avif|mp3|ogg|wav)(\?|$)/i, (route) => route.abort("failed")); await page.goto(url, { waitUntil: "domcontentloaded" }); const row = { name, opened: await resume(page), trail: [], notes: new Set() };
    await wait(2500); await page.screenshot({ path: `${out}/media_${name}.png` });
    for (let k = 0; k < 16 && row.trail.length < 7; k += 1) { const s = await stepOnce(page); if (s.did) row.trail.push(`${s.screen}:${s.did.slice(-24)}`); await wait(1400); (await says(page)).notes.forEach((n) => row.notes.add(n)); }
    row.end = await screenOf(page); await page.screenshot({ path: `${out}/media_${name}_end.png` }); row.notes = [...row.notes]; row.errors = errors; report.media.push(row); console.log("media", JSON.stringify(row)); await ctx.close();
  }
}
fs.writeFileSync(`${out}/net_${parts.replaceAll(",", "_")}.json`, JSON.stringify(report, null, 1)); await browser.close();
