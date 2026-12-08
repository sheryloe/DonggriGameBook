// r231 (rubric 36): copy of probe_settlement_r229.mjs; after the panel shows, the 「획득」 line is replaced with the longest real wording (3 named items) and the clip (stage top - panel top, > 0 = the top is cut) is read for each CSS in EXPERIMENTS (env, JSON file [{name, css}]; '' name base = no extra CSS), per case.
// r229 (rubric 22/23): the lost-fight settlement in the real app, and whether its numbers are the change the map HUD shows once the screen moves on.
// Per case: seed a chapter save, continue, open the combat event the way the game does (event, then the choice that opens the fight), press a card with the rolls forced
// (outcome / relief / fatal: the three Math.random() calls of handlePattern are queued), read the settlement panel (cause line, rows, event-effects line), take a picture, wait for the screen to move on and
// compare the rows with stats after - stats at the start of the fight.
// Usage: node probe_settlement_r229.mjs <url> <outDir> [width=375] [height=812] [cases=all]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";
const [url, outDir, wArg = "375", hArg = "812", only = ""] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(outDir, { recursive: true });
const SAVES = { CH01: "F:/temp/eval-5000-r228/runs/f_m375_first/save_CH02.json" };
const saveFor = (ch) => `F:/temp/eval-5000-r228/runs/f_m375_first/save_${ch}.json`;
// [id, chapter, eventId, mode]: mode = fatal-high (failure, fatal, pressure high) | fatal-zero (partial that takes the pressure to 0 and rolls fatal) | escape (success that ends it)
const CASES = [
  ["boss_ch02", "CH02", "EV_CH02_SLUICE_BOSS", "enc_ch02_boss_gate", "fatal-high", []],
  ["boss_ch03", "CH03", "EV_CH03_BOSS_GARDEN", "enc_ch03_boss_garden", "fatal-high", []],
  ["boss_ch04", "CH04", "EV_CH04_BOSS_PICKER", "enc_ch04_boss_picker", "fatal-high", []],
  ["boss_ch05", "CH05", "EV_CH05_BOSS_LINES", "enc_ch05_boss_lines", "fatal-high", []],
  ["boss_ch05_zero", "CH05", "EV_CH05_BOSS_LINES", "enc_ch05_boss_lines", "fatal-zero", []],
  ["boss_ch03_zero", "CH03", "EV_CH03_BOSS_GARDEN", "enc_ch03_boss_garden", "fatal-zero", []],
  ["ord_ch03_fatal", "CH03", "EV_CH03_STAIR_AMBUSH", "enc_ch03_tower_mid", "fatal-high", []],
  ["ord_ch03_escape", "CH03", "EV_CH03_STAIR_AMBUSH", "enc_ch03_tower_mid", "escape", [{ op: "add_stat", target: "noise", value: 1 }]],
  ["ord_ch05_fatal", "CH05", "EV_CH05_CONTAINMENT_BREACH", "enc_ch05_cooling", "fatal-high", []],
  ["ord_ch05_escape", "CH05", "EV_CH05_CONTAINMENT_BREACH", "enc_ch05_cooling", "escape", [{ op: "add_stat", target: "injury", value: 2 }]],
];
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const out = [];
for (const [id, ch, eventId, table, mode, choiceEffects] of CASES) {
  if (only && !only.split(",").includes(id)) continue;
  const ctx = await browser.newContext({ viewport: { width: Number(wArg), height: Number(hArg) } });
  const page = await ctx.newPage();
  const errors = []; page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 160)));
  await page.addInitScript(({ k, v, large, tip }) => { if (!sessionStorage.getItem("__p")) { sessionStorage.setItem("__p", "1"); localStorage.setItem(k, v); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); localStorage.setItem("donggri-part1-map-note-v1", "seen"); localStorage.setItem("donggri-part1-term-notes-v1", JSON.stringify(tip ? ["strain", "route", "contamination"] : ["strain", "route", "contamination", "auto-run-tip"])); localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "normal", fontScale: large ? "large" : "normal", browserTts: false, screenShake: false, highContrast: false, autoAdvance: false, narrationVoice: false })); } }, { k: "donggri-part1-survival-save-v1", v: fs.readFileSync(saveFor(ch), "utf8"), large: process.env.LARGE === "1", tip: process.env.TIP === "1" });
  await page.goto(url, { waitUntil: "networkidle" }); await sleep(1200);
  const cont = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await cont.count()) await cont.click().catch(() => {});
  await sleep(2500);
  const dlg = page.locator('[role="dialog"] button').first(); if (await dlg.count()) { await dlg.click().catch(() => {}); await sleep(800); }
  const screen = () => page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id"));
  // the chapter must be the case's chapter (the CH02 save also carries the CH01 boss: it is reached through the store when the chapter id matches)
  const chNow = await page.evaluate(() => window.__part1Store.getState().currentChapterId);
  // start state: moderate wounds so the totals are not clamped
  await page.evaluate(({ eventId }) => { const st = window.__part1Store; const s = st.getState(); st.setState({ stats: { ...s.stats, injury: 21, infection: 12, contamination: 9, noise: 30, stamina: 80 }, currentScreenId: "CHAPTER_MAP", battleState: null, completedEvents: s.completedEvents.filter((e) => e !== eventId) }); }, { eventId });
  // The fight is opened the way the game opens it from a choice: startBattle with the event as its source (so the event's own effects apply when it ends) and the choice's effects pending.
  await page.evaluate(({ eventId, table, choiceEffects }) => { const st = window.__part1Store.getState(); st.endBattle?.(); st.setEvent(eventId); window.__part1EventRunner.startBattle(table, { sourceEventId: eventId, pendingChoiceEffects: choiceEffects, pendingNextEventId: null }); }, { eventId, table, choiceEffects });
  await sleep(1500);
  let opened = (await screen()) === "BATTLE";
  if (!opened) { out.push({ id, ch, eventId, mode, opened: false, chNow, screen: await screen() }); console.log(JSON.stringify({ id, opened: false, screen: await screen() })); await ctx.close(); continue; }
  await sleep(1800);
  const bossCard = page.locator("[data-part1-boss-card='true']").first(); if (await bossCard.count()) { await bossCard.click({ timeout: 1500 }).catch(() => {}); await sleep(700); }
  const startStats = await page.evaluate(() => { const s = window.__part1Store.getState().stats; return { injury: s.injury, infection: s.infection, contamination: s.contamination, noise: s.noise, stamina: s.stamina }; });
  if (mode === "fatal-zero" || mode === "escape") await page.evaluate(() => { const st = window.__part1Store.getState(); const bs = st.battleState; st.updateThreatPressure(-(Number(bs.threatPressure) - 3)); });
  await sleep(900);
  const chance = await page.evaluate(() => { const t = document.querySelector(".bp-card .bp-chance")?.textContent ?? ""; const m = /성공\s*(\d+)%/.exec(t); return m ? Number(m[1]) / 100 : 0.5; });
  const rolls = mode === "fatal-high" ? [0.995, 0.5, 0.0] : mode === "fatal-zero" ? [Math.min(0.99, chance + 0.09), 0.999, 0.0] : [0.0, 0.999, 0.999];
  await page.evaluate(({ rolls }) => { const orig = Math.random; let i = 0; Math.random = () => { if (i < rolls.length) return rolls[i++]; Math.random = orig; return orig(); }; }, { rolls });
  const card = page.locator(".bp-card:not([disabled])").first(); await card.click({ timeout: 2500 }).catch(() => {});
  await page.evaluate(() => setTimeout(() => { if (Math.random.toString().includes("rolls")) { /* queue empty restores itself */ } }, 0));
  // wait for the settlement
  let panel = null;
  for (let i = 0; i < 20 && !panel; i += 1) { await sleep(300); panel = await page.evaluate(() => { const e = document.querySelector("[data-part1-encounter-settlement]"); if (!e) return null; const q = (s) => document.querySelector(s); return { kind: e.getAttribute("data-part1-encounter-settlement"), cause: q("[data-part1-settlement-cause]")?.textContent ?? null, gain: q("[data-part1-settlement-gain]")?.textContent ?? null, rows: [...e.querySelectorAll("li[data-part1-settlement-stat]")].map((li) => ({ label: li.getAttribute("data-part1-settlement-stat"), value: Number(li.getAttribute("data-part1-settlement-value")) })), after: q("[data-part1-settlement-after]")?.textContent ?? null, afterRaw: q("[data-part1-settlement-after]")?.getAttribute("data-part1-settlement-after") ?? null, caption: q(".bp-settlement-caption")?.textContent ?? null, text: e.innerText.replace(/\s+/g, " ").slice(0, 400), rect: (() => { const b = e.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height) }; })(), stage: (() => { const g = document.querySelector(".encounter-stage")?.getBoundingClientRect(); return g ? { top: Math.round(g.top), bottom: Math.round(g.bottom), h: Math.round(g.height) } : null; })(), H: innerHeight }; }); }
  await sleep(300);
  const GAINS = ["획득 컨테이너 봉인씰 1 · 분류 라벨 롤 1 · 물자 회수 1회", "획득 방송국 비상 송출 로그 1", "획득 열전도 페이스트 1 · 예비 배터리 팩 1 · 물자 회수 1회 · 소독용 알코올 3", "획득 열전도 페이스트 1 · 예비 배터리 팩 1 · 물자 회수 1회 · 소독용 알코올 3 · 정화 필터 2 · 방호 마스크 1 · 비상 식량 4"];
  const clipNow = () => page.evaluate(() => { const e = document.querySelector("[data-part1-encounter-settlement]"); const g = document.querySelector(".encounter-stage"); if (!e || !g) return null; const b = e.getBoundingClientRect(), t = g.getBoundingClientRect(); return { clip: Math.round(t.top - b.top), panelH: Math.round(b.height), stageH: Math.round(t.height), bottomGap: Math.round(t.bottom - b.bottom) }; });
  const expRes = {};
  const exps = process.env.EXPERIMENTS ? JSON.parse(fs.readFileSync(process.env.EXPERIMENTS, "utf8")) : [{ name: "base", css: "" }];
  for (let gi = 0; gi < GAINS.length; gi += 1) {
    await page.evaluate((g) => { const e = document.querySelector("[data-part1-settlement-gain]"); if (e) e.innerHTML = "<b>획득</b> " + g.replace(/^획득 /, ""); }, GAINS[gi]); await sleep(200);
    for (const ex of exps) {
      await page.evaluate((css) => { const t = document.createElement("style"); t.id = "__exp"; t.textContent = css; document.head.appendChild(t); }, ex.css); await sleep(250);
      (expRes[ex.name] ??= []).push(await clipNow());
      await page.evaluate(() => document.getElementById("__exp")?.remove()); await sleep(100);
    }
  }
  console.log("EXP " + JSON.stringify({ id, w: wArg, large: process.env.LARGE ?? "", expRes }));
  await page.screenshot({ path: path.join(outDir, `${id}_${wArg}.png`) });
  // let it move on: with auto-advance off the settlement waits for a tap
  const settle = page.locator("[data-part1-encounter-settlement]").first(); if (await settle.count()) await settle.click().catch(() => {});
  await sleep(2500);
  const endStats = await page.evaluate(() => { const s = window.__part1Store.getState().stats; return { injury: s.injury, infection: s.infection, contamination: s.contamination, noise: s.noise, stamina: s.stamina }; });
  const endScreen = await screen();
  // an event the fight opened next carries its own on_enter cost: it is not the fight's, so it is read from the survival log of the screen moved to (kept apart here)
  const real = { 부상: Math.ceil(endStats.injury - startStats.injury), "감염 위험": Math.ceil(endStats.infection - startStats.infection), 소음: Math.ceil(endStats.noise - startStats.noise), 기력: Math.ceil(endStats.stamina - startStats.stamina) };
  const shown = Object.fromEntries((panel?.rows ?? []).map((r) => [r.label, r.value]));
  const keys = ["부상", "감염 위험", "소음", "기력"];
  const mismatch = keys.filter((k) => (shown[k] ?? 0) !== real[k]);
  const rec = { id, ch, eventId, mode, opened, panel, startStats, endStats, endScreen, real, shown, mismatch, errors: errors.length };
  out.push(rec);
  console.log(JSON.stringify({ id, mode, kind: panel?.kind, cause: panel?.cause, caption: panel?.caption, rows: panel?.rows?.map((r) => `${r.label}${r.value > 0 ? "+" : ""}${r.value}`).join(" "), after: panel?.after, real, mismatch, endScreen, errors: errors.length, panelRect: panel?.rect, stage: panel?.stage, clipTop: panel?.stage && panel?.rect ? panel.stage.top - panel.rect.top : null, H: panel?.H }));
  await ctx.close();
}
fs.writeFileSync(path.join(outDir, `settlement_${wArg}.json`), JSON.stringify(out, null, 1));
await browser.close();
