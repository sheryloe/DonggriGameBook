// eval r213: geometry of the battle head row (「대응」 note + 「이 교전 자동 진행」 + 「수치 펼치기」) and the card tops, in the first battles of a new game (the first-two-fights note is shown there).
// Usage: node probe_first_battle.mjs <url> <outDir> <tag> [w=375] [h=812] [battles=3]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";
const [url, outDir, tag, w = "375", h = "812", battles = "3"] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
await ctx.addInitScript((LARGE) => { try { if (!sessionStorage.getItem("__r214seed")) { sessionStorage.setItem("__r214seed","1"); localStorage.setItem("donggri-part1-battle-note-v1","-1"); if (LARGE) localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "instant", fontScale: "large", browserTts: false, screenShake: true, highContrast: false, autoAdvance: true, narrationVoice: true })); } } catch {} }, process.env.LARGE === "1"); const page = await ctx.newPage();
const click = async (loc, d) => { try { await loc.click({ timeout: 3000 }); return d; } catch { return null; } };
const out = { url, w, h, battles: [] };
await page.goto(url, { waitUntil: "networkidle" }); await sleep(800);
let acts = 0; const t0 = Date.now(); let seen = 0; let inBattle = false;
while (acts < 400 && Date.now() - t0 < 300000 && seen < Number(battles)) {
  const s = await page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id") ?? null).catch(() => null);
  if (await page.locator('[role="dialog"] button').count()) { await click(page.locator('[role="dialog"] button').first(), "dialog"); await sleep(400); acts++; continue; }
  if (s !== "BATTLE") inBattle = false;
  if (s === "PROLOGUE") { const sk = page.locator(".prologue-sequence__skip"); const en = page.locator(".prologue-sequence__enter"); const pl = page.locator(".prologue-sequence__play"); if (await en.count()) await click(en, "enter"); else if (await sk.count()) await click(sk, "skip"); else if (await pl.count()) await click(pl, "play"); await sleep(600); acts++; continue; }
  if (s === "BATTLE") {
    if (!inBattle) {
      inBattle = true; await sleep(1500);
      if (await page.locator(".encounter-boss-card").count()) { await click(page.locator(".encounter-boss-card"), "boss"); await sleep(600); }
      const g = await page.evaluate(() => {
        const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y + scrollY), w: Math.round(b.width), h: Math.round(b.height), fs: getComputedStyle(e).fontSize, text: (e.innerText || "").replace(/\s+/g, " ").trim().slice(0, 90) }; };
        const head = document.querySelector(".encounter-head-actions")?.parentElement;
        return { scrollY, innerH: innerHeight, docH: document.documentElement.scrollHeight, overflowX: document.documentElement.scrollWidth - innerWidth, head: r(head), label: r(document.querySelector(".encounter-screen .panel-label")), note: r(document.querySelector("[data-part1-battle-note]")), noteLines: (() => { const e = document.querySelector("[data-part1-battle-note]"); if (!e) return null; const lh = parseFloat(getComputedStyle(e).lineHeight) || 1; return Math.round(e.getBoundingClientRect().height / lh); })(), auto: r(document.querySelector("[data-part1-auto-run]")), detail: r(document.querySelector("[data-part1-encounter-detail]")), cards: [...document.querySelectorAll(".bp-card")].map(r), cardsInFirstScreen: [...document.querySelectorAll(".bp-card")].filter((c) => c.getBoundingClientRect().bottom <= innerHeight).length, cardsTopInFirstScreen: [...document.querySelectorAll(".bp-card")].filter((c) => c.getBoundingClientRect().top < innerHeight).length };
      });
      const blocks = await page.evaluate(() => { const roots = [document.querySelector(".part1-app"), document.querySelector(".screen-wrapper"), document.querySelector(".encounter-header"), document.querySelector(".encounter-layout"), document.querySelector(".battle-actions, .encounter-actions"), document.querySelector(".part1-receipt-strip")]; const kids = roots.flatMap((r, ri) => r ? [...r.children].map((e) => { e.__ri = ri; return e; }) : []); return kids.map((e) => { const b = e.getBoundingClientRect(); return { root: e.__ri, cls: String(e.className).slice(0, 50), tag: e.tagName, y: Math.round(b.y + scrollY), h: Math.round(b.height) }; }); });
      g.blocks = blocks;
      const topsOf = async () => page.evaluate(() => [...document.querySelectorAll(".bp-card")].map((c) => Math.round(c.getBoundingClientRect().y + scrollY)).slice(0, 4));
      g.deep = await page.evaluate(() => { const out = []; const walk = (el, d) => { for (const c of el.children) { const b = c.getBoundingClientRect(); if (b.height < 1) continue; const cs = getComputedStyle(c); out.push({ d, tag: c.tagName.toLowerCase(), cls: String(c.className).slice(0, 40), y: Math.round(b.y + scrollY), h: Math.round(b.height), pad: cs.padding, mar: cs.margin, fs: cs.fontSize, lh: cs.lineHeight, gap: cs.gap, t: (c.innerText || "").replace(/\s+/g, " ").slice(0, 30) }); if (d < 3) walk(c, d + 1); } }; const hdr = document.querySelector(".encounter-header") || document.querySelector(".encounter-screen"); const rs = document.querySelector(".part1-receipt-strip"); if (rs) walk(rs, 1); const root = document.querySelector(".encounter-screen"); if (root) { out.push({ d: 0, tag: "ENC", y: Math.round(root.getBoundingClientRect().y + scrollY), h: Math.round(root.getBoundingClientRect().height) }); walk(root, 1); } return out; });
      g.exps = [];
      if (process.env.CSS_EXPS) { for (const exp of JSON.parse(fs.readFileSync(process.env.CSS_EXPS, "utf8"))) { const h = await page.addStyleTag({ content: exp.css }); await sleep(250); g.exps.push({ name: exp.name, tops: await topsOf(), note: await page.evaluate(() => { const n = document.querySelector("[data-part1-battle-note]"); return n ? Math.round(n.getBoundingClientRect().height) : null; }) }); if (exp.shot) await page.screenshot({ path: path.join(outDir, `${tag}_exp_${exp.name}_${w}.png`) }); await h.evaluate((el) => el.remove()); } }
      out.battles.push(g); seen++;
      await page.screenshot({ path: path.join(outDir, `${tag}_battle${seen}_${w}.png`) });
      console.log(JSON.stringify({ battle: seen, note: g.note && { w: g.note.w, h: g.note.h, lines: g.noteLines }, head: g.head && { y: g.head.y, h: g.head.h }, auto: g.auto && { w: g.auto.w, h: g.auto.h }, cardTops: g.cards.map((c) => c.y), fully: g.cardsInFirstScreen, started: g.cardsTopInFirstScreen, overflowX: g.overflowX }));
      continue;
    }
    const c = page.locator(".bp-card:not([disabled])").first();
    if (await c.count()) await click(c, "card"); else { const rc = page.locator(".bp-recovery-card:not([disabled])").first(); if (await rc.count()) await click(rc, "recov"); else await click(page.locator("button.primary-action:not([disabled])").first(), "primary"); }
    await sleep(500); acts++; continue;
  }
  let a = null;
  if (s === "EVENT") { const c = page.locator(".choice-card:not([disabled]):not(.is-unavailable)"); if (await page.locator(".ch01-decision-launcher:not([disabled])").count() && !(await c.count())) a = await click(page.locator(".ch01-decision-launcher"), "launcher"); else if (await c.count()) a = await click(c.first(), "choice"); else { const o = page.locator('[data-testid="outcome-progression-control"]:not([disabled])').first(); if (await o.count()) a = await click(o, "outcome"); else { const sk = page.locator(".event-reveal-skip").first(); if (await sk.count()) a = await click(sk, "reveal-skip"); } } }
  else if (s === "CHAPTER_MAP") { await sleep(500); const nodes = await page.evaluate(() => [...document.querySelectorAll("button[data-map-node-id]")].map((b, i) => ({ i, d: b.disabled, cur: b.classList.contains("current"), vis: b.classList.contains("visited"), reach: b.classList.contains("reachable"), tgt: b.getAttribute("data-travel-target") === "true", t: (b.innerText || "").replace(/\s+/g, " ").slice(0, 80) }))); const opt = nodes.filter((n) => !n.d && n.reach); const pick = opt.find((n) => n.tgt) ?? opt.find((n) => !n.cur && !n.vis && !/남은 일 없음/.test(n.t)) ?? opt.find((n) => !n.cur) ?? opt[0]; if (pick) a = await click(page.locator("button[data-map-node-id]").nth(pick.i), "node"); }
  else { const b = page.locator("button.primary-action:not([disabled])").first(); if (await b.count()) a = await click(b, "primary"); }
  acts++; await sleep(a ? 450 : 700);
}
fs.writeFileSync(path.join(outDir, `${tag}_${w}.json`), JSON.stringify(out, null, 1));
await browser.close();
