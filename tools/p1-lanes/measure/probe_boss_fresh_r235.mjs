// r235 (rubric 33): each chapter boss's first hand at 320x640 in a NEW browser (no first-visit notes stored), reached the way a player reaches it: the boss event is triggered and its fight choice pressed,
// so the 「방금 선택」 band, the key-fight rule (first time: two sentences) and the boss card are all there (the r234 probe called startBattle() directly and missed the band and the long key rule).
// Usage: node probe_boss_fresh_r235.mjs <url> <saveDir> <outPrefix> [K=6]    env VARIANTS='["new","noteSeen","seen"]' (new = battle note and key rule both unseen, noteSeen = only the first-fight note seen (what a run that already met an ordinary fight has),
//   seen = both seen (the r234 default)); BOSSES='[1,2,3,4,5]'; SIZES='[[320,640,0]]'; INJECT_CSS=<file>
// Each hand is its own browser context (so localStorage really is empty of notes). Reports per boss and variant: hands with card two fully inside the window, card-two bottoms, rows heights.
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveDir, outPrefix, K = "6"] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const BOSS = { 1: { node: "YD-06", ev: "EV_CH01_BOSS_BROADCAST", choice: "ch01_boss_fight" }, 2: { node: "NR-06", ev: "EV_CH02_SLUICE_BOSS", choice: "ch02_sluice_open" }, 3: { node: "JS-08", ev: "EV_CH03_BOSS_GARDEN", choice: "ch03_boss_clear" }, 4: { node: "MJ-05", ev: "EV_CH04_BOSS_PICKER", choice: "ch04_boss_clear" }, 5: { node: "PG-07", ev: "EV_CH05_BOSS_LINES", choice: "ch05_core_preserve" } };
const variants = process.env.VARIANTS ? JSON.parse(process.env.VARIANTS) : ["new", "noteSeen"];
const bosses = process.env.BOSSES ? JSON.parse(process.env.BOSSES) : [1, 2, 3, 4, 5];
const sizes = process.env.SIZES ? JSON.parse(process.env.SIZES) : [[320, 640, 0]];
const browser = await chromium.launch({ headless: true });
const measure = () => {
  const H = innerHeight; const rc = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height) }; };
  const cards = [...document.querySelectorAll(".bp-card")].map((c) => rc(c));
  const q = (s) => rc(document.querySelector(s));
  const ox = [...document.querySelectorAll("#part1-main *")].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && (b.right > innerWidth + 1 || b.left < -1); }).length;
  const small = [...document.querySelectorAll("#part1-main *")].filter((e) => e.children.length === 0 && (e.textContent || "").trim() && e.getBoundingClientRect().height > 0 && parseFloat(getComputedStyle(e).fontSize) < 12).length;
  const keyRule = document.querySelector(".encounter-key-rule"); const more = document.querySelector(".encounter-key-rule-more"); const moreRect = more ? more.getBoundingClientRect() : null; const smallTargets = [...document.querySelectorAll("#part1-main button, #part1-main [role='button']")].filter((e) => { const cs = getComputedStyle(e); if (cs.display === "none" || cs.visibility === "hidden") return false; return e.offsetWidth < 44 || e.offsetHeight < 44; }).map((e) => `${(e.className || "").toString().slice(0, 40)}:${e.offsetWidth}x${e.offsetHeight}`);
  return { H, screen: document.querySelector("[data-screen-id]")?.getAttribute("data-screen-id") ?? null, cards, fully: cards.filter((c) => c && c.bottom <= H).length, card2Bottom: cards[1] ? cards[1].bottom : null, header: q(".encounter-header"), stage: q(".encounter-stage"), bossCard: q("[data-part1-boss-card='true']"), keyRule: q(".encounter-key-rule"), keyRuleText: keyRule ? keyRule.textContent : null, keyRuleFont: keyRule ? parseFloat(getComputedStyle(keyRule).fontSize) : null, more: moreRect ? { w: Math.round(moreRect.width), h: Math.round(moreRect.height), offW: more.offsetWidth, offH: more.offsetHeight, expanded: more.getAttribute("aria-expanded") } : null, smallTargets, headNote: q(".encounter-head-note-toggle"), band: q(".last-choice-receipt, [data-part1-last-choice]"), small, ox };
};
const out = [];
for (const [w, h, large] of sizes) {
  for (const variant of variants) {
    for (const b of bosses) {
      const save = fs.readFileSync(`${saveDir}/save_CH0${b}.json`, "utf8");
      const hands = [];
      const errors = [];
      for (let k = 0; k < Number(K); k += 1) {
        const ctx = await browser.newContext({ viewport: { width: w, height: h } });
        await ctx.addInitScript(({ v, large, variant }) => { if (!sessionStorage.getItem("__seeded")) { sessionStorage.setItem("__seeded", "1"); localStorage.setItem("donggri-part1-survival-save-v1", v); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); if (variant !== "new") localStorage.setItem("donggri-part1-battle-note-v1", "1"); if (variant === "seen") localStorage.setItem("donggri-part1-key-rule-v1", "1"); localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "normal", fontScale: large ? "large" : "normal", browserTts: false, screenShake: true, highContrast: false, autoAdvance: true, narrationVoice: false })); } }, { v: save, large, variant });
        const page = await ctx.newPage();
        page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 160)));
        await page.goto(url, { waitUntil: "networkidle" }); await sleep(1200);
        const dlg = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await dlg.count()) { await dlg.click().catch(() => {}); await sleep(700); }
        if (process.env.INJECT_CSS) await page.addStyleTag({ content: fs.readFileSync(process.env.INJECT_CSS, "utf8") });
        const opened = await page.evaluate(async (t) => {
          const st = window.__part1Store; const run = window.__part1EventRunner;
          st.setState({ currentNodeId: t.node });
          run.triggerEvent(t.ev);
          await new Promise((r) => setTimeout(r, 500));
          const event = run.getCurrentEvent(t.ev);
          const choice = event && (event.choices || []).find((c) => c.choice_id === t.choice);
          if (!choice) return { ok: false, why: `no choice ${t.choice} screen=${st.getState().currentScreenId}` };
          run.selectChoice(choice);
          return { ok: true };
        }, BOSS[b]);
        await sleep(2600);
        const A = await page.evaluate(measure);
        if (process.env.SHOT_MAX === "1" && A.card2Bottom && A.card2Bottom > (globalThis.__maxC2 ?? {})[`${variant}${b}`]) { (globalThis.__maxC2 ??= {})[`${variant}${b}`] = A.card2Bottom; await page.screenshot({ path: `${outPrefix}_worst_${variant}_ch${b}.png` }); }
        if (process.env.SHOT_MAX === "1" && !(globalThis.__maxC2 ?? {})[`${variant}${b}`]) (globalThis.__maxC2 ??= {})[`${variant}${b}`] = 0;
        if (k === 0 && A.more) { await page.locator(".encounter-key-rule-more").click({ timeout: 2000 }).catch(() => {}); await sleep(400); const O = await page.evaluate(measure); hands.openState = { keyRule: O.keyRule, text: O.keyRuleText, more: O.more, card2Bottom: O.card2Bottom }; console.log("OPEN", JSON.stringify(hands.openState)); await page.screenshot({ path: `${outPrefix}_open_${variant}_ch${b}_${w}${large ? "L" : ""}.png` }); await page.locator(".encounter-key-rule-more").click({ timeout: 2000 }).catch(() => {}); await sleep(300); }
        if (k === 0) await page.screenshot({ path: `${outPrefix}_${variant}_ch${b}_${w}${large ? "L" : ""}.png` });
        hands.push({ opened, A });
        await ctx.close();
      }
      const good = hands.filter((x) => x.A.screen === "BATTLE");
      const row = { w, h, large, variant, boss: b, hands: hands.length, inBattle: good.length, two: good.filter((x) => x.A.fully >= 2).length, card2Bottom: good.map((x) => x.A.card2Bottom), keyRuleH: [...new Set(good.map((x) => x.A.keyRule && x.A.keyRule.h))], bandH: [...new Set(good.map((x) => x.A.band && x.A.band.h))], headerH: [...new Set(good.map((x) => x.A.header && x.A.header.h))], small: Math.max(0, ...good.map((x) => x.A.small)), moreSize: [...new Set(good.map((x) => x.A.more && `${x.A.more.offW}x${x.A.more.offH}`))], smallTargets: [...new Set(good.flatMap((x) => x.A.smallTargets))], ox: Math.max(0, ...good.map((x) => x.A.ox)), errors: errors.length, why: hands.filter((x) => !x.opened.ok).map((x) => x.opened.why).slice(0, 1) };
      out.push({ ...row, hands });
      console.log(JSON.stringify(row));
    }
  }
}
fs.writeFileSync(`${outPrefix}.json`, JSON.stringify(out, null, 1));
await browser.close();
