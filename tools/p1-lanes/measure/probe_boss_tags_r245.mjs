// r245 (USER-20261206-P1-R245-LARGE-TEXT-TERMS, rubric 34): the boss fight's folded header and the one-line state-chip row at the large text size under 375px. DEV server only (window.__part1Store).
// Per size: the header while the boss entry card is up (lines drawn, height) and after the card is pressed, the chip row (chips drawn / folded, the 「+N ▾」 button's box, what is under its upper half), one press (every chip drawn),
// a second press (folded again), the first two cards' boxes against the window in each state, text under 12px, targets under 44px among the buttons of the screen, and axe when AXE=<axe.min.js> is given.
// After the card is pressed: the header with the name and the rule line, the 「설명 ▾」 button (box, any control under its upper and lower edge), one press (every header line), a second press.
// (the entry card leaves by itself after 3.2 s with auto-advance on, the default; the probe turns auto-advance off so the entry state can be pressed and measured)
// Usage: node probe_boss_tags_r245.mjs <url> <saveFile> <out.json> [SIZES='[[320,640,1],[360,740,1],[320,640,0],[375,812,1]]'] env TABLE EVENT ITEMS AXE
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveFile, outFile] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const raw = (() => { const text = fs.readFileSync(saveFile, "utf8"); if (!process.env.ITEMS) return text; const rec = JSON.parse(text); const st = rec.state ?? rec; st.inventory = [...(st.inventory ?? [])]; for (const id of process.env.ITEMS.split(",")) if (!st.inventory.some((e) => e.item_id === id)) st.inventory.push({ item_id: id, quantity: 1 }); return JSON.stringify(rec); })();
const axeSrc = process.env.AXE ? fs.readFileSync(process.env.AXE, "utf8") : null;
const browser = await chromium.launch({ headless: true });
const snap = () => {
  const H = innerHeight; const rc = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return b.width < 1 || b.height < 1 ? null : { top: Math.round(b.top), bottom: Math.round(b.bottom), left: Math.round(b.left), right: Math.round(b.right), w: Math.round(b.width), h: Math.round(b.height) }; };
  const head = document.querySelector(".encounter-header"); const tags = document.querySelector(".encounter-tags"); const more = document.querySelector(".encounter-tags-more");
  const chips = tags ? [...tags.querySelectorAll(":scope > span.status-chip")].map((c) => ({ t: c.textContent, shown: c.getBoundingClientRect().height > 0 })) : [];
  const headLines = head ? [...head.querySelectorAll("p, h1, .encounter-alert")].filter((e) => e.getBoundingClientRect().height > 0).map((e) => (e.className || e.tagName).toString().split(" ")[0] + ":" + e.textContent.trim().slice(0, 24)) : [];
  const cards = [...document.querySelectorAll(".bp-card")].slice(0, 2).map((c) => rc(c));
  let underMore = null;
  if (more) { const b = more.getBoundingClientRect(); const els = document.elementsFromPoint(b.left + b.width / 2, b.top + 6).filter((e) => !more.contains(e) && e !== more); underMore = els.filter((e) => e.matches("button, a[href], summary, [role='button']")).map((e) => e.className.toString().slice(0, 40)); }
  const small = [...document.querySelectorAll(".encounter-screen *")].filter((e) => e.children.length === 0 && (e.textContent || "").trim() && e.getBoundingClientRect().height > 0 && parseFloat(getComputedStyle(e).fontSize) < 12).length;
  const smallTargets = [...document.querySelectorAll(".encounter-screen button, .encounter-screen [role='button']")].filter((e) => { const b = e.getBoundingClientRect(); return b.height > 0 && (b.height < 43.5 || b.width < 43.5); }).map((e) => (e.className || "").toString().slice(0, 40) + ":" + Math.round(e.getBoundingClientRect().width) + "x" + Math.round(e.getBoundingClientRect().height));
  return { H, bossEntry: document.querySelector(".encounter-screen")?.dataset.bossEntry ?? null, header: rc(head), headLines, tags: rc(tags), tagsFold: tags?.dataset.tagsFold ?? null, chips, more: more ? { ...rc(more), text: more.innerText.trim(), label: more.getAttribute("aria-label"), expanded: more.getAttribute("aria-expanded") } : null, underMore, cards, card1In: !!cards[0] && cards[0].bottom <= H, card2TopIn: !!cards[1] && cards[1].top < H, small, smallTargets, ox: document.documentElement.scrollWidth > innerWidth };
};
const out = [];
for (const [w, h, large] of JSON.parse(process.env.SIZES || process.argv[5] || "[[320,640,1],[360,740,1],[320,640,0],[375,812,1]]")) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  await ctx.addInitScript(({ v, large }) => { if (!sessionStorage.getItem("__seeded")) { localStorage.setItem("donggri-part1-survival-save-v1", v); sessionStorage.setItem("__seeded", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); localStorage.setItem("donggri-part1-battle-note-v1", "-1"); localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "normal", fontScale: large ? "large" : "normal", browserTts: false, screenShake: true, highContrast: false, autoAdvance: false, narrationVoice: false })); } }, { v: raw, large });
  const page = await ctx.newPage(); const errors = []; page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 200)));
  await page.goto(url, { waitUntil: "networkidle" }); await sleep(1200);
  const dlg = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await dlg.count()) { await dlg.click().catch(() => {}); await sleep(600); }
  await page.evaluate((t) => { const st = window.__part1Store.getState(); st.endBattle(); window.__part1EventRunner.startBattle(t.table, { sourceEventId: t.event }); }, { table: process.env.TABLE || "enc_ch04_boss_picker", event: process.env.EVENT || "EV_CH04_BOSS_PICKER" });
  await sleep(2600);
  const row = { w, h, large, errors };
  row.entry = await page.evaluate(snap);
  const axe = async (name) => { if (!axeSrc) return; await page.evaluate(axeSrc); const res = await page.evaluate(async () => { const r = await window.axe.run(document, { resultTypes: ["violations"] }); return r.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, t: v.nodes.slice(0, 2).map((x) => x.target.join(" ")) })); }); row[name] = res; };
  await axe("axeEntry");
  await page.screenshot({ path: outFile.replace(/\.json$/, `_${w}${large ? "L" : ""}_entry.png`) });
  const more = page.locator(".encounter-tags-more").first();
  if (await more.count()) { await more.click(); await sleep(300); row.entryOpen = await page.evaluate(snap); await axe("axeEntryOpen"); await page.screenshot({ path: outFile.replace(/\.json$/, `_${w}${large ? "L" : ""}_open.png`) }); await page.locator(".encounter-tags-more").first().click(); await sleep(300); row.entryClosed = await page.evaluate(snap); }
  const bossCard = page.locator("[data-part1-boss-card='true']").first(); if (await bossCard.count()) { await bossCard.click({ timeout: 1500 }).catch(() => {}); await sleep(700); }
  row.started = await page.evaluate(snap); await axe("axeStarted");
  await page.screenshot({ path: outFile.replace(/\.json$/, `_${w}${large ? "L" : ""}_started.png`) });
  const headMore = page.locator(".encounter-head-more").first();
  if (await headMore.count()) { row.headMoreBox = await headMore.boundingBox(); row.headMoreUnder = await page.evaluate(() => { const m = document.querySelector(".encounter-head-more"); const b = m.getBoundingClientRect(); const hit = (y) => document.elementsFromPoint(b.left + b.width / 2, y).filter((e) => e !== m && !m.contains(e) && e.matches("button, a[href], summary, [role='button']")).map((e) => e.className.toString().slice(0, 40)); return { top: hit(b.top + 3), bottom: hit(b.bottom - 3) }; }); await headMore.click(); await sleep(300); row.headOpen = await page.evaluate(snap); await axe("axeHeadOpen"); await page.screenshot({ path: outFile.replace(/\.json$/, `_${w}${large ? "L" : ""}_headopen.png`) }); await page.locator(".encounter-head-more").first().click(); await sleep(300); row.headClosed = await page.evaluate(snap); }
  out.push(row);
  const s = (x) => x ? `head ${x.header?.h} lines ${x.headLines.length} chips ${x.chips.filter((c) => c.shown).length}/${x.chips.length} more ${x.more ? x.more.text + " " + x.more.w + "x" + x.more.h : "-"} under ${JSON.stringify(x.underMore)} c1 ${x.cards[0]?.top}-${x.cards[0]?.bottom} c2 ${x.cards[1]?.top}-${x.cards[1]?.bottom} small ${x.small} tgt ${JSON.stringify(x.smallTargets)}` : "-";
  console.log(`${w}x${h}${large ? "L" : ""} err ${errors.length}\n  entry   ${s(row.entry)}\n  open    ${s(row.entryOpen)}\n  closed  ${s(row.entryClosed)}\n  started ${s(row.started)}\n  headOpen ${s(row.headOpen)}\n  headClosed ${s(row.headClosed)}\n  headMore ${JSON.stringify(row.headMoreBox)} under ${JSON.stringify(row.headMoreUnder)}\n  axe ${JSON.stringify([row.axeEntry, row.axeEntryOpen, row.axeStarted, row.axeHeadOpen])}`);
  await ctx.close();
}
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
await browser.close();
