// 375px check of two phone truncations seen in the beta playtest: the 「경로가 기울었다」 toast note and the atmosphere place pill beside the
// two dock buttons. The toast is built with the real markup inside the real slot; the pill is read on a real battle screen and re-measured with
// the longest place names. DEV server only (window.__part1EventRunner).
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
const base = process.argv[2] ?? "http://localhost:5173/", w = Number(process.argv[3] ?? 375), h = Number(process.argv[4] ?? 812);
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const page = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
const errors = []; page.on("pageerror", (e) => errors.push(String(e))); page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await page.goto(base, { waitUntil: "networkidle" });
const clickText = async (t, wait = 1000, tries = 40) => { for (let i = 0; i < tries; i++) { const b = page.getByRole("button", { name: t }).first(); if (await b.count() && await b.isEnabled().catch(() => false)) { await b.click().catch(() => {}); await sleep(wait); return true; } await sleep(500); } return false; };
await clickText("기록 재생", 1500); await clickText("건너뛰기", 1500, 30); await clickText("기록선에 진입"); await clickText("알겠습니다"); await clickText("작전 지역 진입", 3500);
const notes = [
  ["구조 쪽으로", "이 기울기는 장마다 쌓여, 다섯 결말 가운데 어디에 닿을지를 정한다."],
  ["구조 경로 → 실리", "결말 두 곳에 한 걸음 가까워지고, 두 곳에서 멀어졌다."],
  ["거래 경로 → 정식 거래", "이 값은 다섯 결말의 조건에 쓰이지 않는다. 다른 경로가 결말을 정한다."],
];
const toast = await page.evaluate((list) => {
  const slot = document.querySelector("[data-part1-axis-shift-slot]"); if (!slot) return { slot: false };
  return list.map(([strong, note]) => {
    slot.innerHTML = `<p class="axis-shift-toast"><span class="eyebrow">경로가 기울었다</span><strong>${strong}</strong><small class="axis-shift-toast__note">${note}</small></p>`;
    const t = slot.querySelector(".axis-shift-toast"), n = slot.querySelector(".axis-shift-toast__note");
    const r = t.getBoundingClientRect();
    return { strong, h: Math.round(r.height), w: Math.round(r.width), cutY: t.scrollHeight > t.clientHeight + 1, cutX: t.scrollWidth > t.clientWidth + 1, noteLines: Math.round(n.getBoundingClientRect().height / 18) };
  });
}, notes);
await page.screenshot({ path: `F:/temp/toast_${w}.png` });
await page.evaluate(() => window.__part1EventRunner.startBattle("default_enemy"));
await sleep(2500);
const pill = await page.evaluate(() => {
  const el = document.querySelector(".part1-atmosphere-readout"); if (!el) return { found: false, screen: window.__part1Store.getState().currentScreenId };
  const out = [];
  for (const name of [el.querySelector("strong").textContent, "패키지 분류 메인홀", "정지한 판교 관제 로비", "판교 외곽 인터체인지", "B2 주차장 난민구역"]) {
    el.querySelector("strong").textContent = name;
    const s = el.querySelector("strong"); const r = el.getBoundingClientRect();
    out.push({ name, pillW: Math.round(r.width), pillH: Math.round(r.height), cut: s.scrollWidth > s.clientWidth + 1 });
  }
  const row = el.closest(".screen-dock-row"); const rr = row?.getBoundingClientRect();
  return { found: true, screen: window.__part1Store.getState().currentScreenId, rowH: rr ? Math.round(rr.height) : null, out };
});
await page.screenshot({ path: `F:/temp/pill_${w}.png` });
console.log(JSON.stringify({ w, toast, pill, errors }, null, 1));
await browser.close();
