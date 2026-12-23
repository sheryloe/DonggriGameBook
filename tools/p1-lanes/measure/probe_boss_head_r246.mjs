// r246 (USER-20261206-P1-R246-FOLD-LINES, r245 report ⑥-3): the boss fight's folded header at the large text size under 375px, before and after the entry card leaves. DEV server only (window.__part1Store).
// Per size and boss table: (a) auto-advance off: the entry state (header height, rule lines, the 「설명 ▾」 button's box, what is the topmost element on its lower edge, whether another control lies under it), one press of
// 「설명 ▾」 while the card is up (every header line), a second press, then the card is pressed away (header height, the rule line: lines drawn, cut or not, first two cards), then cards are played: the first two cards' boxes of
// hands 2..N; (b) auto-advance on (the default): the first card's top is sampled every 100 ms for 4.6 s across the card's own 3.2 s timer: the distinct tops (one value = the hand did not move).
// Text under 12px, targets under 44px, page overflow; axe when AXE=<axe.min.js>.
// Usage: node probe_boss_head_r246.mjs <url> <saveFile> <out.json>   env SIZES='[[320,640,1],[360,740,1]]' TABLES='enc_ch04_boss_picker:EV_CH04_BOSS_PICKER,...' HANDS=4 AXE
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveFile, outFile] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const raw = fs.readFileSync(saveFile, "utf8");
const axeSrc = process.env.AXE ? fs.readFileSync(process.env.AXE, "utf8") : null;
const SIZES = JSON.parse(process.env.SIZES || "[[320,640,1],[360,740,1]]");
const TABLES = (process.env.TABLES || "enc_ch04_boss_picker:EV_CH04_BOSS_PICKER").split(",").map((x) => x.split(":"));
const HANDS = Number(process.env.HANDS || 4);
const browser = await chromium.launch({ headless: true });
const snap = () => {
  const H = innerHeight; const rc = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return b.width < 1 || b.height < 1 ? null : { top: Math.round(b.top), bottom: Math.round(b.bottom), left: Math.round(b.left), right: Math.round(b.right), w: Math.round(b.width), h: Math.round(b.height) }; };
  const screen = document.querySelector(".encounter-screen"); const head = document.querySelector(".encounter-header"); const stage = document.querySelector(".encounter-stage"); const rule = document.querySelector(".encounter-boss-rule"); const more = document.querySelector(".encounter-head-more");
  const headLines = head ? [...head.querySelectorAll("p, h1, .encounter-alert")].filter((e) => e.getBoundingClientRect().height > 0).map((e) => (e.className || e.tagName).toString().split(" ")[0]) : [];
  const cards = [...document.querySelectorAll(".encounter-buttons .bp-card")].slice(0, 2).map((c) => rc(c));
  let moreInfo = null;
  if (more) {
    const b = more.getBoundingClientRect();
    const at = (y) => { const els = document.elementsFromPoint(b.left + b.width / 2, y); return { top: els[0] === more || more.contains(els[0]), under: els.filter((e) => e !== more && !more.contains(e) && e.matches("button, a[href], summary, [role='button']")).map((e) => (e.className || "").toString().split(" ")[0]) }; };
    moreInfo = { ...rc(more), text: more.innerText.trim(), expanded: more.getAttribute("aria-expanded"), upper: at(b.top + 3), lower: at(b.bottom - 3), chip: rc(more.querySelector(".status-chip")) };
  }
  const lh = rule ? parseFloat(getComputedStyle(rule).lineHeight) : 0;
  const small = [...document.querySelectorAll(".encounter-screen *")].filter((e) => e.children.length === 0 && (e.textContent || "").trim() && e.getBoundingClientRect().height > 0 && parseFloat(getComputedStyle(e).fontSize) < 12).length;
  const smallTargets = [...document.querySelectorAll(".encounter-screen button, .encounter-screen [role='button']")].filter((e) => { const b = e.getBoundingClientRect(); return b.height > 0 && (b.height < 43.5 || b.width < 43.5); }).map((e) => (e.className || "").toString().slice(0, 40) + ":" + Math.round(e.getBoundingClientRect().width) + "x" + Math.round(e.getBoundingClientRect().height));
  const ro = document.querySelector(".encounter-readout"); const roLh = ro ? parseFloat(getComputedStyle(ro).lineHeight) : 0;
  return { H, readout: ro && ro.getBoundingClientRect().height > 0 ? { h: Math.round(ro.getBoundingClientRect().height), text: ro.textContent, nameCut: !!ro.querySelector(".encounter-readout__name") && ro.querySelector(".encounter-readout__name").scrollWidth > ro.querySelector(".encounter-readout__name").clientWidth + 1 } : null, fold: screen?.dataset.bossHeadFold ?? null, entry: screen?.dataset.bossEntry ?? null, name: head?.querySelector("h1")?.textContent ?? null, nameH: rc(head?.querySelector("h1"))?.h ?? null, header: rc(head), stage: rc(stage), headPlusStage: (rc(head)?.h ?? 0) + (rc(stage)?.h ?? 0), headLines,
    rule: rule && rule.getBoundingClientRect().height > 0 ? { h: Math.round(rule.getBoundingClientRect().height), lines: lh ? Math.round(rule.getBoundingClientRect().height / lh) : null, cut: rule.scrollHeight > rule.clientHeight + 1, text: rule.textContent } : null,
    more: moreInfo, cards, card1In: !!cards[0] && cards[0].bottom <= H, card2TopIn: !!cards[1] && cards[1].top < H, card2TopRoom: cards[1] ? H - cards[1].top : null, small, smallTargets, ox: document.documentElement.scrollWidth > innerWidth, focus: (document.activeElement?.className || "").toString().split(" ")[0] };
};
const out = [];
const open = async (w, h, large, auto, table, event) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  await ctx.addInitScript(({ v, large, auto }) => { if (!sessionStorage.getItem("__seeded")) { localStorage.setItem("donggri-part1-survival-save-v1", v); sessionStorage.setItem("__seeded", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); localStorage.setItem("donggri-part1-battle-note-v1", "-1"); localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "normal", fontScale: large ? "large" : "normal", browserTts: false, screenShake: true, highContrast: false, autoAdvance: auto, narrationVoice: false })); } }, { v: raw, large, auto });
  const page = await ctx.newPage(); const errors = []; page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 200)));
  await page.goto(url, { waitUntil: "networkidle" }); await sleep(1200);
  const dlg = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await dlg.count()) { await dlg.click().catch(() => {}); await sleep(600); }
  await page.evaluate((t) => { const st = window.__part1Store.getState(); st.endBattle(); window.__part1EventRunner.startBattle(t.table, { sourceEventId: t.event }); }, { table, event });
  return { ctx, page, errors };
};
for (const [table, event] of TABLES) for (const [w, h, large] of SIZES) {
  const row = { table, w, h, large };
  // (a) auto-advance off
  {
    const { ctx, page, errors } = await open(w, h, large, false, table, event);
    await sleep(2400);
    const axe = async (name) => { if (!axeSrc) return; await page.evaluate(axeSrc); row[name] = await page.evaluate(async () => { const r = await window.axe.run(document, { resultTypes: ["violations"] }); return r.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, t: v.nodes.slice(0, 2).map((x) => x.target.join(" ")) })); }); };
    row.entry = await page.evaluate(snap); await axe("axeEntry");
    await page.screenshot({ path: outFile.replace(/\.json$/, `_${table}_${w}${large ? "L" : ""}_entry.png`) });
    const more = page.locator(".encounter-head-more").first();
    if (await more.count() && row.entry.entry === "true") {
      await more.click(); await sleep(350); row.entryHeadOpen = await page.evaluate(snap); await axe("axeEntryHeadOpen");
      await page.screenshot({ path: outFile.replace(/\.json$/, `_${table}_${w}${large ? "L" : ""}_entry_headopen.png`) });
      await page.locator(".encounter-head-more").first().click(); await sleep(350); row.entryHeadClosed = await page.evaluate(snap);
    }
    const bossCard = page.locator("[data-part1-boss-card='true']").first(); if (await bossCard.count()) { await bossCard.click({ timeout: 1500 }).catch(() => {}); await sleep(700); }
    row.started = await page.evaluate(snap); await axe("axeStarted");
    await page.screenshot({ path: outFile.replace(/\.json$/, `_${table}_${w}${large ? "L" : ""}_started.png`) });
    row.hands = [];
    for (let i = 2; i <= HANDS; i += 1) {
      const card = page.locator(".encounter-buttons .bp-card:not([disabled])").first();
      if (!(await card.count())) break;
      await card.click({ timeout: 2000 }).catch(() => {});
      await sleep(2600);
      const s = await page.evaluate(snap);
      if (!s.cards[0] || s.fold !== "rule") break;   // the fight is over (settlement)
      const above = await page.evaluate(() => { const first = document.querySelector(".encounter-buttons .bp-card"); const top = first ? first.getBoundingClientRect().top : 0; return [...document.querySelectorAll(".encounter-actions > *, .encounter-buttons > *")].filter((e) => { const b = e.getBoundingClientRect(); return b.height > 0 && b.bottom <= top + 1 && !e.matches(".encounter-buttons"); }).map((e) => `${(e.className || e.tagName).toString().split(" ")[0]}:${Math.round(e.getBoundingClientRect().height)}`); });
      row.hands.push({ hand: i, fold: s.fold, header: s.header?.h, stage: s.stage?.h, rule: s.rule, readout: s.readout, above, c1: s.cards[0], c2: s.cards[1], card2TopIn: s.card2TopIn, card2TopRoom: s.card2TopRoom, small: s.small, smallTargets: s.smallTargets });
      await page.screenshot({ path: outFile.replace(/\.json$/, `_${table}_${w}${large ? "L" : ""}_hand${i}.png`) });
      if (i === 2) await axe("axeHand2");
    }
    row.errors = errors; await ctx.close();
  }
  // (b) auto-advance on: the card leaves by its own 3.2 s timer
  {
    const { ctx, page, errors } = await open(w, h, large, true, table, event);
    const samples = [];
    for (let i = 0; i < 46; i += 1) { await sleep(100); samples.push(await page.evaluate(() => { const s = document.querySelector(".encounter-screen"); const c = document.querySelector(".encounter-buttons .bp-card"); const hd = document.querySelector(".encounter-header"); return s && c ? { entry: s.dataset.bossEntry ?? null, fold: s.dataset.bossHeadFold ?? null, head: Math.round(hd.getBoundingClientRect().height), c1: Math.round(c.getBoundingClientRect().top) } : null; })); }
    const seen = samples.filter(Boolean);
    row.auto = { n: seen.length, entryTops: [...new Set(seen.filter((s) => s.entry === "true").map((s) => s.c1))], afterTops: [...new Set(seen.filter((s) => s.entry !== "true").map((s) => s.c1))], heads: [...new Set(seen.map((s) => `${s.fold}:${s.head}`))], errors };
    await ctx.close();
  }
  out.push(row);
  const s = (x) => x ? `fold ${x.fold} head ${x.header?.h} stage ${x.stage?.h} sum ${x.headPlusStage} nameH ${x.nameH} rule ${x.rule ? x.rule.lines + "줄" + (x.rule.cut ? "(잘림)" : "") : "-"} more ${x.more ? `${x.more.text} ${x.more.w}x${x.more.h} @${x.more.top}-${x.more.bottom} onTop ${x.more.upper.top}/${x.more.lower.top} under ${JSON.stringify(x.more.upper.under)}/${JSON.stringify(x.more.lower.under)}` : "-"} c1 ${x.cards[0]?.top}-${x.cards[0]?.bottom} c2 ${x.cards[1]?.top}-${x.cards[1]?.bottom} small ${x.small} tgt ${JSON.stringify(x.smallTargets)} focus ${x.focus}` : "-";
  console.log(`${table} ${w}x${h}${large ? "L" : ""} err ${row.errors.length} name ${row.entry?.name}\n  entry      ${s(row.entry)}\n  entryOpen  ${s(row.entryHeadOpen)}\n  entryClose ${s(row.entryHeadClosed)}\n  started    ${s(row.started)}\n  rule: ${row.started?.rule?.text}\n  hands ${row.hands.map((x) => `#${x.hand} head ${x.header} c1 ${x.c1?.top}-${x.c1?.bottom} c2top ${x.c2?.top} (room ${x.card2TopRoom})`).join(" | ")}\n  auto entryTops ${JSON.stringify(row.auto.entryTops)} afterTops ${JSON.stringify(row.auto.afterTops)} heads ${JSON.stringify(row.auto.heads)}\n  axe ${JSON.stringify([row.axeEntry, row.axeEntryHeadOpen, row.axeStarted, row.axeHand2])}`);
}
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
await browser.close();
