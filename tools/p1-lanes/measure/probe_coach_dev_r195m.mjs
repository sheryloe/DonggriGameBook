// r195m 행 5 보조: DEV 서버(React.StrictMode) 와 배포본(프로덕션)에서 교전·지도 코치가 방문 몇 번째까지 뜨는지. DEV 훅 필요(배포본은 훅 없음 → DEV 만).
// Usage: node probe_coach_dev_r195m.mjs <dev url> <outJson>
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, outFile] = process.argv.slice(2);
const browser = await chromium.launch({ headless: true });
const page = await (await browser.newContext({ viewport: { width: 375, height: 812 } })).newPage();
await page.goto(url, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => window.__part1Store, null, { timeout: 45000 });
const res = { mapVisits: [], battleVisits: [] };
const set = (fn, args) => page.evaluate(fn, args);
for (let i = 1; i <= 4; i += 1) {
  await set(() => { const s = window.__part1Store.getState(); s.endBattle?.(); s.setScreen("EVENT"); s.setChapter("CH01"); s.setNode("YD-01"); }, null);
  await page.waitForTimeout(300);
  await set(() => window.__part1Store.getState().setScreen("CHAPTER_MAP"), null);
  await page.waitForSelector(".map-screen, [data-map-node-id], .chapter-map", { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(600);
  res.mapVisits.push({ visit: i, noteVisible: await page.evaluate(() => !!document.querySelector("[data-part1-map-note]")), counter: await page.evaluate(() => localStorage.getItem("donggri-part1-map-note-v1")) });
}
for (let i = 1; i <= 4; i += 1) {
  await set(() => { const s = window.__part1Store.getState(); s.endBattle?.(); s.setScreen("CHAPTER_MAP"); s.setChapter("CH01"); s.setNode("YD-02"); s.setEvent("EV_CH01_PATROL_AMBUSH"); s.startBattle("enc_ch01_street_low", { sourceEventId: "EV_CH01_PATROL_AMBUSH" }); s.setScreen("BATTLE"); }, null);
  await page.waitForSelector(".encounter-screen", { timeout: 15000 });
  await page.waitForTimeout(600);
  res.battleVisits.push({ visit: i, noteVisible: await page.evaluate(() => !!document.querySelector("[data-part1-battle-note]")), counter: await page.evaluate(() => localStorage.getItem("donggri-part1-battle-note-v1")) });
}
await browser.close();
fs.writeFileSync(outFile, JSON.stringify({ url, ...res }, null, 1));
console.log(JSON.stringify(res));
