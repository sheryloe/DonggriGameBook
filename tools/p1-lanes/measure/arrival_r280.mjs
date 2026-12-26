// r280: two things seen once in the r271 evaluation, tried again: (map) the top of the chapter 4 map black with the HUD in the middle of the window right after arriving, (result) 「다음 구역으로 이동」 missing for some seconds on the settlement.
// A page plays from a record to the wanted screen and an in-page loop writes down every frame where the HUD's top, the first drawn text and the button are. A map frame is bad when the HUD stands more than 8px under the top of the window
// or nothing is drawn in the upper half, for more than 0.4s (the screen change itself takes 60-220ms); a settlement is bad when the button can not be pressed within 1.6s of the screen's first frame.
// Usage: node tools/p1-lanes/measure/arrival_r280.mjs <url> <outDir> map|result|reload [tries=5] [w=320] [h=640] [slow=1] [font=normal]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, outDir, mode, ...rest] = process.argv.slice(2);
const opt = Object.fromEntries(rest.map((entry) => entry.split("=")));
const w = Number(opt.w ?? 320), h = Number(opt.h ?? 640), slow = Number(opt.slow ?? 1), tries = Number(opt.tries ?? 5);
fs.mkdirSync(outDir, { recursive: true });
const TRAIL = "F:/temp/p1-r275/impl/run_last390/trail";
const files = fs.readdirSync(TRAIL).filter((name) => name.endsWith(".save.json"));
const load = (n) => fs.readFileSync(`${TRAIL}/${files.find((name) => Number(name.slice(0, 4)) === n)}`, "utf8");
const START = { map: Number(opt.record ?? 129), result: Number(opt.record ?? 166), reload: Number(opt.record ?? 166) }[mode];
const WANT = mode === "map" ? "CHAPTER_MAP" : "RESULT";
const browser = await chromium.launch({ headless: true });
const LOOP = () => {
  window["__frames"] = [];
  const read = () => {
    const app = document.querySelector(".part1-app")?.getAttribute("data-screen-id") ?? null;
    const hud = document.querySelector(".hud-container")?.getBoundingClientRect();
    const main = document.querySelector("main:not([inert])");
    let upper = 0; let first = null;
    for (const el of main?.querySelectorAll("h1,h2,strong,p,button,img,svg") ?? []) { const r = el.getBoundingClientRect(); if (r.width < 4 || r.height < 4 || r.bottom <= 0 || r.top >= innerHeight) continue; const s = getComputedStyle(el); if (s.visibility === "hidden" || Number(s.opacity) < 0.1) continue; first = first === null ? r.top : Math.min(first, r.top); if (r.top < innerHeight / 2) upper += 1; if (upper > 3) break; }
    const cta = document.querySelector("[data-part1-result-top-cta] button");
    const c = cta?.getBoundingClientRect(); let op = 1; for (let e = cta; e; e = e.parentElement) op *= Number(getComputedStyle(e).opacity);
    window["__frames"].push({ t: Math.round(performance.now()), app, scroll: Math.round(scrollY), hud: hud ? Math.round(hud.top) : null, upper, first: first === null ? null : Math.round(first), cta: c ? { top: Math.round(c.top), op: Math.round(op * 100) / 100, wait: cta.getAttribute("aria-disabled") === "true" || cta.disabled } : null });
    requestAnimationFrame(read);
  };
  requestAnimationFrame(read);
};
let bad = 0;
for (let index = 0; index < tries; index += 1) {
  const page = await (await browser.newContext({ viewport: { width: w, height: h }, ...(opt.motion === "1" ? {} : { reducedMotion: index % 2 ? "reduce" : "no-preference" }) })).newPage();
  const errors = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 160)); });
  await page.addInitScript(({ raw, font }) => {
    if (sessionStorage.getItem("__a")) return; sessionStorage.setItem("__a", "1");
    localStorage.setItem("donggri-part1-survival-save-v1", raw); localStorage.setItem("donggri-part1-run-started-v1", "1790000000000");
    localStorage.setItem("part1-audio-mix-v1", JSON.stringify({ bgm: 0, sfx: 0, voice: 0 }));
    localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "instant", fontScale: font, browserTts: false, screenShake: true, highContrast: false, autoAdvance: true, narrationVoice: false }));
  }, { raw: load(START), font: opt.font ?? "normal" });
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "작전 계속" }).click({ timeout: 45000 });
  await page.waitForTimeout(1500);
  if (slow > 1) { const cdp = await page.context().newCDPSession(page); await cdp.send("Emulation.setCPUThrottlingRate", { rate: slow }); }
  const screen = () => page.evaluate(() => window.__part1Store?.getState().currentScreenId ?? null);
  await page.evaluate(LOOP);
  for (let i = 0; i < 160 && (await screen()) !== WANT; i += 1) {
    await page.evaluate(() => {
      const next = document.querySelector("[data-part1-settlement-next], [data-part1-encounter-settlement]"); if (next) return next.click();
      const card = [...document.querySelectorAll(".bp-card")].find((e) => !e.disabled); if (card) return card.click();
      const skip = document.querySelector(".event-reveal-skip"); if (skip && skip.getClientRects().length) return skip.click();
      const choice = [...document.querySelectorAll(".choice-card")].filter((e) => !e.disabled && !e.classList.contains("is-unavailable"));
      if (choice.length) { scrollTo(0, document.scrollingElement.scrollHeight); return choice[0].click(); }
      const go = [...document.querySelectorAll("main button")].find((e) => !e.disabled && /계속|다음|나간다|진행|돌아/u.test(e.innerText)); go?.click();
    });
    await page.waitForTimeout(250);
  }
  const reached = await screen();
  for (const [name, wait] of [["a", 60], ["b", 300], ["c", 1200]]) { await page.waitForTimeout(wait); await page.screenshot({ path: `${outDir}/${mode}_${w}_${index}_${name}.png` }); }
  if (mode === "reload") {
    await page.evaluate(() => { localStorage.setItem("__keep", "1"); });
    await page.reload({ waitUntil: "commit" });
    await page.waitForFunction(() => document.body, null, { timeout: 20000 });
    await page.evaluate(LOOP);
    await page.waitForSelector("[data-part1-result-top-cta] button", { timeout: 45000 }).catch(() => undefined);
  }
  await page.waitForTimeout(2200);
  const frames = (await page.evaluate(() => window["__frames"])).filter((row) => row.app === WANT || (mode === "reload" && row.app !== null));
  const t0 = frames[0]?.t ?? 0;
  if (mode === "map") {
    const wrong = frames.filter((row) => (row.hud !== null && row.hud > 8) || row.upper === 0);
    const span = wrong.length ? wrong.at(-1).t - wrong[0].t : 0;
    if (span > 400) bad += 1;
    console.log(`try ${index} ${reached} frames ${frames.length} | bad frames ${wrong.length} (${span}ms) ${JSON.stringify(wrong.slice(0, 3))} | last ${JSON.stringify(frames.at(-1))} | errors ${errors.length}`);
  } else {
    const seen = frames.find((row) => row.cta && row.cta.op > 0.5);
    const press = frames.find((row) => row.cta && row.cta.op > 0.5 && !row.cta.wait);
    const ok = press && press.t - t0 <= 1600;
    if (!ok) bad += 1;
    console.log(`try ${index} ${reached} | button drawn ${seen ? seen.t - t0 : "never"}ms | pressable ${press ? press.t - t0 : "never"}ms | top ${press?.cta.top} of ${h} | errors ${errors.length}`);
  }
  await page.context().close();
}
console.log(`arrival_r280 ${mode} ${w}x${h} slow ${slow}: seen again ${bad}/${tries}`);
await browser.close();
