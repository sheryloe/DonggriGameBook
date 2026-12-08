// Row 45 (r185): is the HUD deadline chip's text cut (ellipsis) when the bar is crowded? Opens the map from a saved run, puts the longest real
// deadline text in the chip (calm and urgent form), optionally adds the 「휴식 가능」 chip, and reports the chip width, its text width and the overlap pairs.
//   node probe_hud_deadline_cut.mjs <base_url> <save.json> <width> [<width> ...]
//   P1_HUD_EXTRA_REST=1 fills the action chip with all three parts (탐색 2/2 · 휴식 · 치료, the longest real state); =2 / =3 also add that many extra synthetic chips.
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [base, savePath, ...widths] = process.argv.slice(2);
const save = fs.readFileSync(savePath, "utf8");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const FORMS = [
  { name: "calm", full: "기한 12시간 · 편집실 잔류자 구조 신호", short: "기한 12시간" },
  { name: "urgent", full: "기한 8시간 남음 · 편집실 잔류자 구조 신호", short: "기한 8시간" },
];
for (const w of widths.map(Number)) {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: w, height: 900 } });
  await ctx.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__seeded")) { localStorage.setItem(k, v); sessionStorage.setItem("__seeded", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, { k: "donggri-part1-survival-save-v1", v: save });
  const page = await ctx.newPage();
  await page.goto(base, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /작전 계속/ }).first().click(); await sleep(2500);
  await page.evaluate(() => window.__part1Store?.getState?.().setScreen?.("CHAPTER_MAP")); await sleep(2500);
  // r185: 탐색·휴식·치료 are one chip now, so the crowded case is the deadline chip + the action chip + the extra 「휴식 가능」 chip (P1_HUD_EXTRA_REST=1),
  // and P1_HUD_EXTRA_REST=2 adds a second extra chip (the old four-chip row: deadline, 탐색, 휴식, 치료).
  if (process.env.P1_HUD_EXTRA_REST) await page.evaluate((n) => {
    const row = document.querySelector(".hud-actions");
    let act = row.querySelector("[data-hud-actions]");
    if (!act) { act = document.createElement("span"); act.className = "status-chip tactical-frame"; act.setAttribute("data-hud-actions", "true"); act.setAttribute("style", "background: rgba(156,207,214,0.10); border: none"); row.insertBefore(act, row.querySelector(".hud-btn")); }
    act.textContent = "탐색 2/2 · 휴식 · 치료";
    for (const text of ["휴식 가능", "치료 가능"].slice(0, Math.max(0, n - 1))) {
      const chip = document.createElement("span");
      chip.className = "status-chip tactical-frame"; chip.title = text; chip.textContent = text;
      chip.setAttribute("style", "background: rgba(156,207,214,0.12); border: none");
      row.insertBefore(chip, row.querySelector(".hud-btn"));
    }
  }, Number(process.env.P1_HUD_EXTRA_REST) || 1);
  for (const f of FORMS) {
    await page.evaluate((f) => {
      const chip = document.querySelector(".hud-actions > .status-chip[data-hud-deadline], .hud-actions > .status-chip.flicker-anim");
      if (!chip) return;
      chip.querySelector(".hud-deadline-full").textContent = f.full;
      chip.querySelector(".hud-deadline-short").textContent = f.short;
    }, f);
    await sleep(200);
    const out = await page.evaluate(() => {
      const hud = document.querySelector(".hud-container");
      const chip = hud.querySelector(".hud-actions > .status-chip[data-hud-deadline], .hud-actions > .status-chip.flicker-anim");
      if (!chip) return { chip: false };
      const full = chip.querySelector(".hud-deadline-full"), short = chip.querySelector(".hud-deadline-short");
      const shown = getComputedStyle(full).display !== "none" ? full : short;
      const r = chip.getBoundingClientRect();
      const range = document.createRange(); range.selectNodeContents(shown);
      const textW = Math.round(range.getBoundingClientRect().width);
      const items = [...hud.querySelectorAll(".hud-status-group > .hud-stat-card, .hud-mini-stats > *, .hud-actions > *, .hud-chapter")].filter((el) => el.getBoundingClientRect().width > 0)
        .map((el) => { const q = el.getBoundingClientRect(); return { t: (el.innerText || el.className || "").replace(/\s+/g, " ").trim().slice(0, 14), x: q.left, y: q.top, r: q.right, b: q.bottom }; });
      const pairs = [];
      for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
        const a = items[i], b = items[j];
        if (Math.min(a.r, b.r) - Math.max(a.x, b.x) > 1 && Math.min(a.b, b.b) - Math.max(a.y, b.y) > 1) pairs.push(`${a.t}×${b.t}`);
      }
      const lines = Math.round((r.height - 8) / 17);
      return { chipW: Math.round(r.width), chipH: Math.round(r.height), lines, textW, cut: chip.scrollWidth > chip.clientWidth + 1, sw: chip.scrollWidth, cw: chip.clientWidth, sh: chip.scrollHeight, ch: chip.clientHeight, hudH: Math.round(hud.getBoundingClientRect().height), pairs, chips: [...hud.querySelectorAll(".hud-actions > .status-chip")].filter((el) => el.getBoundingClientRect().width > 0).length };
    });
    console.log(JSON.stringify({ w, form: f.name, extra: !!process.env.P1_HUD_EXTRA_REST, ...out }));
  }
  await browser.close();
}
