// r217: one name for route.strain on screen. For every event of chapters 1-5 whose choices write 「긴장 N」 in a label/preview/consequence, opens the event in a DEV build,
// dumps each card's text (chips + preview), and counts: cards that still say 「긴장」 next to a number, and cards where the same 누적 부담 amount shows twice.
// Then shots: first card with the term note, 내 정보 with every fold open (the 「−」 mark), settings version line.
// Usage: node probe_strain_name_r217.mjs <url> <saveDir> <outDir> [w=375] [h=812]
// Needs a DEV server (window.__part1Store).
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";
const [url, saveDir, outDir, w = "375", h = "812"] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const ROOT = "G:/Donggri_DevDrive/repos/DonggrolGameBook";
const KEY = "donggri-part1-survival-save-v1";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const NUM = /긴장(?:이|가|은|는)?\s*[+-]?\d/u;
const targets = {};
for (const n of ["01", "02", "03", "04", "05"]) {
  const j = JSON.parse(fs.readFileSync(`${ROOT}/private/content/data/chapters/ch${n}.json`, "utf8"));
  for (const ev of j.events) {
    const hit = (ev.choices ?? []).some((c) => [c.risk_label, c.cost_label, c.gain_label, c.preview, c.consequence_text].some((t) => typeof t === "string" && NUM.test(t)));
    if (hit) (targets[`CH${n}`] ??= []).push(ev.event_id);
  }
}
const browser = await chromium.launch({ headless: true });
const rows = [];
const errors = [];
for (const [ch, ids] of Object.entries(targets)) {
  if (process.env.CH_ONLY && process.env.CH_ONLY !== ch) continue;
  const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 160)));
  await page.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__p")) { sessionStorage.setItem("__p", "1"); localStorage.setItem(k, v); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); } }, { k: KEY, v: fs.readFileSync(`${saveDir}/save_${ch}.json`, "utf8") });
  await page.goto(url, { waitUntil: "networkidle" }); await sleep(1500);
  const cont = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await cont.count()) { await cont.click().catch(() => {}); await sleep(1500); }
  let first = true;
  for (const id of ids) {
    await page.evaluate((eid) => { const st = window.__part1Store.getState(); st.setScreen("EVENT"); st.setEvent(eid); }, id);
    let cards = 0;
    for (let i = 0; i < 60; i += 1) { await sleep(500); cards = await page.locator(".novel-choice-card, .choice-card").count(); const typing = await page.locator(".typing-rest").count(); if (cards > 0 && !typing) break; }
    await sleep(600);
    // expand folded cards so the full preview is read too
    const dump = await page.evaluate(() => [...document.querySelectorAll(".novel-choice-card, .choice-card")].map((c) => ({ text: (c.innerText || "").replace(/\s+/g, " ").trim(), chips: [...c.querySelectorAll("[class*=chip]")].map((e) => (e.innerText || "").replace(/\s+/g, " ").trim()).filter(Boolean), full: c.querySelector(".choice-preview-full")?.textContent?.trim() ?? null })));
    const note = await page.evaluate(() => (document.body.innerText.match(/「누적 부담」은 카드에 적힌[^\n]*/) ?? [null])[0]);
    for (const c of dump) {
      const strainLeft = NUM.test(c.text) || NUM.test(c.full ?? "") || c.chips.some((t) => NUM.test(t));
      const strainChips = c.chips.filter((t) => /누적 부담/.test(t));
      const amounts = (c.text.match(/누적 부담[^\d+-]{0,3}[+-]?\d+/gu) ?? []).map((t) => t.replace(/\D/g, ""));
      rows.push({ ch, id, chips: c.chips, strainLeft, strainChipCount: strainChips.length, strainMentions: (c.text.match(/누적 부담/gu) ?? []).length, textHasStrain: /누적 부담/.test(c.text), full: c.full, text: c.text.slice(0, 260) });
    }
    if (first && ch === "CH01") { await page.screenshot({ path: path.join(outDir, `after_01_first_card_note_${w}.png`) }); first = false; }
    if (ch === "CH05") await page.screenshot({ path: path.join(outDir, `after_03_ch05_card_${id}_${w}.png`) });
    console.log(JSON.stringify({ ch, id, cards: dump.length, note: Boolean(note) }));
  }
  await ctx.close();
}
// stats fold shot + settings version shot (CH01 save)
{
  const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
  const page = await ctx.newPage();
  await page.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__p")) { sessionStorage.setItem("__p", "1"); localStorage.setItem(k, v); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); } }, { k: KEY, v: fs.readFileSync(`${saveDir}/save_CH05.json`, "utf8") });
  await page.goto(url, { waitUntil: "networkidle" }); await sleep(1500);
  const cont = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await cont.count()) { await cont.click().catch(() => {}); await sleep(1500); }
  await page.evaluate(() => { const st = window.__part1Store.getState(); st.setScreen("CHAPTER_MAP"); });
  await sleep(1200);
  await page.evaluate(() => { const st = window.__part1Store.getState(); if (!st.isStatsOpen) st.toggleStats(); });
  await sleep(900);
  await page.evaluate(() => { document.querySelectorAll(".stats-fold").forEach((d) => { d.open = true; }); });
  await sleep(500);
  const fold = await page.evaluate(() => { const d = document.querySelector(".stats-fold[open] > summary"); if (!d) return null; const cs = getComputedStyle(d, "::after"); return { content: cs.content, codepoints: [...cs.content.replace(/^"|"$/g, "")].map((c) => "U+" + c.codePointAt(0).toString(16)) }; });
  console.log("fold after", JSON.stringify(fold));
  await page.screenshot({ path: path.join(outDir, `after_02_stats_fold_open_${w}.png`) });
  const logText = await page.evaluate(() => [...document.querySelectorAll(".stats-fold-body li")].map((e) => e.textContent));
  await page.evaluate(() => { const st = window.__part1Store.getState(); if (st.isStatsOpen) st.toggleStats(); });
  await sleep(400);
  await page.getByRole("button", { name: /^설정$/ }).first().click().catch(() => {});
  await sleep(600);
  await page.locator("summary", { hasText: "만든 것" }).first().click().catch(() => {});
  await sleep(1200);
  const version = await page.locator("[data-part1-version]").first().textContent().catch(() => null);
  await page.screenshot({ path: path.join(outDir, `after_04_settings_version_${w}.png`) });
  console.log("version", version);
  fs.writeFileSync(path.join(outDir, "stats_aux.json"), JSON.stringify({ fold, logText, version }, null, 1));
  await ctx.close();
}
await browser.close();
fs.writeFileSync(path.join(outDir, `strain_name_rows_${w}.json`), JSON.stringify({ rows, errors }, null, 1));
const bad = rows.filter((r) => r.strainLeft);
const dup = rows.filter((r) => r.strainChipCount > 1);
console.log(JSON.stringify({ events: Object.values(targets).flat().length, cards: rows.length, cardsWithStrainStillShown: bad.length, cardsWithTwoStrainChips: dup.length, errors }));
