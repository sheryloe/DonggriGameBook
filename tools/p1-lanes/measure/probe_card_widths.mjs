// r173 rescore (rows 22/24/26/29): renders every event that carries an authored risk_label (DEV hooks: npm run dev:part1) at several widths and reports, per choice card,
// its height, the chips that are visible by default (not the 1px-clipped extras behind 「+N 상세」), whether the 「주의」 warning chip is one of them, whether any chip is cut,
// the card height with that warning chip hidden (what the r172 chip added), the number-like tokens in the default view, and repeated chip text.
//   node probe_card_widths.mjs <baseUrl> <saveDir containing save_CH01..05.json> <out.json> <w1,w2,...> [maxEventsPerChapter]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";

const [base = "http://localhost:5173/", saveDir, outFile = "card_widths.json", widthsArg = "375", maxEv = "999"] = process.argv.slice(2);
const widths = widthsArg.split(",").map(Number);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const chapters = ["ch01", "ch02", "ch03", "ch04", "ch05"];
const plan = {};
for (const c of chapters) {
  const j = JSON.parse(fs.readFileSync(`G:/Donggri_DevDrive/repos/DonggrolGameBook/private/content/data/chapters/${c}.json`, "utf8"));
  plan[c] = { chapterId: j.chapter_id ?? c.toUpperCase(), events: j.events.filter((e) => process.env.P1_ALLEV ? (e.choices ?? []).length >= 2 : (e.choices ?? []).some((x) => String(x.risk_label ?? "").trim())).map((e) => ({ id: e.event_id, risk: Object.fromEntries((e.choices ?? []).map((x) => [x.choice_id, String(x.risk_label ?? "").trim()])) })).slice(0, Number(maxEv)) };
}
const out = { widths, cards: [], eventsSeen: 0, eventsEmpty: [] };
for (const w of widths) {
  const browser = await chromium.launch({ headless: true });
  for (const c of chapters) {
    const save = fs.readFileSync(`${saveDir}/save_${c.toUpperCase()}.json`, "utf8");
    const ctx = await browser.newContext({ viewport: { width: w, height: w < 500 ? 812 : 900 } });
    await ctx.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__seeded")) { localStorage.setItem(k, v); sessionStorage.setItem("__seeded", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, { k: "donggri-part1-survival-save-v1", v: save });
    const page = await ctx.newPage();
    await page.goto(base, { waitUntil: "networkidle" });
    const resume = page.getByRole("button", { name: /작전 계속/ }).first();
    if (await resume.count()) { await resume.click(); await sleep(2500); }
    for (const ev of plan[c].events) {
      await page.evaluate(({ chapterId, eventId }) => { window.__part1Store.setState({ currentChapterId: chapterId, currentEventId: eventId, currentScreenId: "EVENT" }); }, { chapterId: plan[c].chapterId, eventId: ev.id });
      await sleep(450);
      const cards = await page.evaluate(({ risk }) => {
        const flat = (s) => String(s ?? "").replace(/\s+/g, "");
        const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
        const num = (t) => (t.match(/[+\-−]?\d+(?:[.,]\d+)?/g) ?? []).length;
        return [...document.querySelectorAll(".choice-card")].filter(vis).map((card) => {
          const id = card.getAttribute("data-choice-id");
          const label = card.querySelector("strong")?.innerText ?? "";
          const chipEls = [...card.querySelectorAll(".choice-chip:not(.choice-chip-more)")];
          const chips = chipEls.map((el, i) => ({ i, em: el.querySelector("em")?.innerText ?? "", text: (el.innerText ?? "").replace(/\s+/g, " ").trim(), extra: el.classList.contains("choice-chip-extra"), cut: !el.classList.contains("choice-chip-extra") && el.scrollWidth > el.clientWidth + 1, w: Math.round(el.getBoundingClientRect().width) }));
          const want = flat(risk[id]);
          const riskChip = want ? chips.find((x) => flat(x.text).includes(want)) : null;
          const rEl = riskChip ? chipEls[riskChip.i] : null;
          const h = Math.round(card.getBoundingClientRect().height);
          let hNo = null;
          if (rEl) { const prev = rEl.style.display; rEl.style.display = "none"; hNo = Math.round(card.getBoundingClientRect().height); rEl.style.display = prev; }
          const visibleChipText = chips.filter((x) => !x.extra).map((x) => x.text).join(" ");
          const visTokens = num(visibleChipText);
          // the number-like tokens of everything shown by default (label excluded): the 1px-clipped extra chips are hidden for this read.
          const extras = [...card.querySelectorAll(".choice-chip-extra, .choice-chip-more")]; const keep = extras.map((el) => el.style.display); extras.forEach((el) => { el.style.display = "none"; });
          const shownText = (card.innerText ?? "").replace(/\s+/g, " ").trim().replace(label.replace(/\s+/g, " ").trim(), "");
          extras.forEach((el, i) => { el.style.display = keep[i]; });
          const visAllTokens = num(shownText);
          const norm = chips.filter((x) => !x.extra).map((x) => flat(x.text.replace(x.em, "")));
          const dup = norm.length !== new Set(norm).size;
          return { id, label, labelLen: [...label].length, h, hNo, chipsVisible: chips.filter((x) => !x.extra).length, chipsAll: chips.length, risk: risk[id] || null, riskShown: riskChip ? !riskChip.extra : null, riskEm: riskChip?.em ?? null, riskIdx: riskChip?.i ?? null, riskCut: riskChip ? riskChip.cut : null, anyCut: chips.some((x) => x.cut), visTokens, visAllTokens, labelDigits: /\d/.test(label), dup, overflowX: card.scrollWidth > card.clientWidth + 1, enabled: !card.disabled && !card.classList.contains("is-unavailable") };
        });
      }, { risk: ev.risk });
      out.eventsSeen += 1;
      if (!cards.length) out.eventsEmpty.push(`${w}:${ev.id}`);
      for (const k of cards) out.cards.push({ w, chapter: c, event: ev.id, ...k });
    }
    await ctx.close();
  }
  await browser.close();
}
fs.writeFileSync(outFile, JSON.stringify(out));
const sum = {};
for (const w of widths) {
  const cs = out.cards.filter((x) => x.w === w);
  const withRisk = cs.filter((x) => x.risk);
  sum[w] = { cards: cs.length, withRisk: withRisk.length, riskShown: withRisk.filter((x) => x.riskShown).length, riskCut: withRisk.filter((x) => x.riskCut).length, anyCut: cs.filter((x) => x.anyCut).length, over160: cs.filter((x) => x.h > 160).length, hMax: Math.max(...cs.map((x) => x.h)), tokensOver4: cs.filter((x) => x.visTokens > 4).length, allTokensOver4: cs.filter((x) => x.visAllTokens > 4).length, allTokensMax: Math.max(...cs.map((x) => x.visAllTokens)), allTokensAvg: +(cs.reduce((p, x) => p + x.visAllTokens, 0) / cs.length).toFixed(2), labelDigits: cs.filter((x) => x.labelDigits).length, dup: cs.filter((x) => x.dup).length, overflowX: cs.filter((x) => x.overflowX).length };
}
console.log(JSON.stringify({ eventsSeen: out.eventsSeen, empty: out.eventsEmpty.length, sum }));
