// r246 (USER-20261206-P1-R246-FOLD-LINES, r245 report ⑥-2): every line EndingCompass.routeMoveEndingLine can give, and how tall the folded map row is with the longest of them. DEV server only (the module is imported from Vite).
// 1) The chapter-5 ending table's route conditions give each route axis its values (plus one value no condition names). For every assignment of the axes and every single-axis move (before -> after) the line is built with no ending
//    seen (the longest names: route words) and with every ending seen (titles). Counted: lines, lines that name endings, the most endings that came closer in one move, the most names printed, the longest line of each kind.
// 2) On a map at each width (default 320, 360, 375, 412) the folded row is given a 「방금」 line and each of the longest lines in turn (written into the page as ChapterMapScreen.tsx draws them; React is not involved),
//    and the row's height, the ending line's height and page overflow are read.
// Usage: node probe_ending_line_r246.mjs <devUrl> <saveFile> <out.json>   env WIDTHS='[[320,640],[360,740],[375,812],[412,915]]'
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveFile, outFile] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const raw = fs.readFileSync(saveFile, "utf8");
const WIDTHS = JSON.parse(process.env.WIDTHS || "[[320,640],[360,740],[375,812],[412,915]]");
const browser = await chromium.launch({ headless: true });
const out = { url, widths: [] };
const open = async (w, h) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  await ctx.addInitScript(({ v }) => { if (!sessionStorage.getItem("__seeded")) { localStorage.setItem("donggri-part1-survival-save-v1", v); sessionStorage.setItem("__seeded", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); localStorage.setItem("donggri-part1-map-note-v1", "1"); } }, { v: raw });
  const page = await ctx.newPage(); const errors = []; page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 200)));
  await page.goto(url, { waitUntil: "networkidle" }); await sleep(1500);
  const dlg = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await dlg.count()) { await dlg.click().catch(() => {}); await sleep(1200); }
  for (let i = 0; i < 6 && (await page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id"))) === "SAFEHOUSE"; i += 1) { const leave = page.getByRole("button", { name: /지도|출발|나서|떠나|작전/ }).first(); if (await leave.count()) await leave.click({ timeout: 1500 }).catch(() => {}); await sleep(1100); }
  return { ctx, page, errors };
};
// 1) every line
{
  const { ctx, page, errors } = await open(375, 812);
  out.lines = await page.evaluate(async () => {
    const mod = await import("/src/components/EndingCompass.tsx");
    const loader = (await import("/src/loaders/contentLoader.ts")).contentLoader;
    await loader.ensureChapter("CH05");
    const matrix = loader.getChapter("CH05").ending_matrix;
    const values = {};
    for (const rule of matrix) for (const condition of rule.conditions ?? []) for (const part of String(condition).split("|")) { const m = /^!?(route\.[a-z_]+)(?:=|>=|<=|>|<)(.+)$/u.exec(part.trim()); if (m) (values[m[1]] ??= new Set()).add(m[2].trim()); }
    const keys = Object.keys(values).filter((k) => [...values[k]].some((v) => Number.isNaN(Number(v))));
    const domain = Object.fromEntries(keys.map((k) => [k, [...[...values[k]].filter((v) => Number.isNaN(Number(v))), "__other__"]]));
    const assignments = keys.reduce((acc, k) => acc.flatMap((a) => domain[k].map((v) => ({ ...a, [k]: v }))), [{}]);
    const run = (seenAll) => {
      if (seenAll) localStorage.setItem("donggri-part1-endings-seen-v1", JSON.stringify(matrix.map((rule) => rule.ending_id))); else localStorage.removeItem("donggri-part1-endings-seen-v1");
      const res = { calls: 0, lines: 0, closerLines: 0, fartherOnly: 0, maxNames: 0, maxOthers: 0, longestCloser: "", longestAny: "", distinct: new Set() };
      for (const stats of assignments) for (const key of keys) for (const after of domain[key]) {
        if (after === stats[key]) continue;
        res.calls += 1;
        const line = mod.routeMoveEndingLine(matrix, [{ key, before: stats[key], after }], { ...stats, [key]: after }, {}, []);
        if (!line) continue;
        res.lines += 1; res.distinct.add(line);
        if (line.length > res.longestAny.length) res.longestAny = line;
        if (/가까워진 결말:/u.test(line)) {
          res.closerLines += 1;
          const others = Number(/ 외 (\d+)곳$/u.exec(line)?.[1] ?? 0);
          const names = line.replace(/^이 변화로 가까워진 결말: /u, "").replace(/ 외 \d+곳$/u, "").split(", ").length;
          res.maxNames = Math.max(res.maxNames, names); res.maxOthers = Math.max(res.maxOthers, others);
          if (line.length > res.longestCloser.length) res.longestCloser = line;
        } else res.fartherOnly += 1;
      }
      return { ...res, distinct: [...res.distinct].sort((a, b) => b.length - a.length) };
    };
    const unseen = run(false); const seen = run(true);
    localStorage.removeItem("donggri-part1-endings-seen-v1");
    return { keys, domain, assignments: assignments.length, unseen, seen, seenKeyWorked: seen.distinct.join("|") !== unseen.distinct.join("|") };
  });
  out.lines.errors = errors;
  await ctx.close();
}
const L = out.lines;
console.log(`axes ${L.keys.join(", ")} assignments ${L.assignments}`);
for (const [tag, r] of [["unseen", L.unseen], ["seen", L.seen]]) console.log(`${tag}: moves ${r.calls} lines ${r.lines} (closer ${r.closerLines}, farther-only ${r.fartherOnly}) distinct ${r.distinct.length} most names ${r.maxNames} most 「외 N곳」 ${r.maxOthers}\n  longest: ${r.longestAny} (${r.longestAny.length}자)`);
console.log("seen names differ from unseen:", L.seenKeyWorked);
// 2) the folded row with the longest lines (and a made-up line with three long names and 「외 1곳」, the most the function can print)
const names = [...new Set(L.unseen.distinct.flatMap((line) => line.replace(/^이 변화로 가까워진 결말: /u, "").replace(/ 외 \d+곳$/u, "").split(", ")).filter((n) => /결말$/u.test(n)))].sort((a, b) => b.length - a.length);
const samples = [
  { tag: "longest real (unseen)", text: L.unseen.longestAny },
  { tag: "longest real (seen)", text: L.seen.longestAny },
  { tag: "farther only", text: L.unseen.distinct.find((x) => /멀어진 결말 \d+곳$/u.test(x)) ?? "이 변화로 멀어진 결말 2곳" },
  ...(names.length >= 2 ? [{ tag: "two longest names (made up)", text: `이 변화로 가까워진 결말: ${names.slice(0, 2).join(", ")}` }] : []),
  ...(names.length >= 3 ? [{ tag: "three longest names + 외 1곳 (made up, the function's upper bound)", text: `이 변화로 가까워진 결말: ${names.slice(0, 3).join(", ")} 외 1곳` }] : []),
];
for (const [w, h] of WIDTHS) {
  const { ctx, page, errors } = await open(w, h);
  const row = { w, h, errors, screen: await page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id")), rows: [] };
  for (const sample of samples) {
    const r = await page.evaluate((text) => {
      const rowEl = document.querySelector('[data-map-head-fold-row="true"]'); const line = rowEl?.querySelector('[data-map-head-fold-line="true"]'); if (!rowEl || !line) return null;
      const base = Math.round(rowEl.getBoundingClientRect().height);
      rowEl.querySelectorAll("[data-probe]").forEach((e) => e.remove());
      line.setAttribute("data-map-head-fold-moved", "true");
      const moved = document.createElement("span"); moved.className = "map-head-fold-line__moved"; moved.setAttribute("data-map-head-fold-axis", "true"); moved.setAttribute("data-probe", "1"); moved.innerHTML = '<span class="map-head-fold-line__label">방금</span> 진실 경로 진실→침묵'; line.appendChild(moved);
      rowEl.setAttribute("data-map-head-fold-has-ending", "true");
      const p = document.createElement("p"); p.className = "map-head-fold-ending"; p.setAttribute("data-map-head-fold-ending", "true"); p.setAttribute("data-probe", "1"); p.textContent = text; rowEl.appendChild(p);
      const lh = parseFloat(getComputedStyle(p).lineHeight) || 16;
      const res = { base, rowH: Math.round(rowEl.getBoundingClientRect().height), endingH: Math.round(p.getBoundingClientRect().height), endingLines: Math.round(p.getBoundingClientRect().height / lh), fontPx: parseFloat(getComputedStyle(p).fontSize), ox: document.documentElement.scrollWidth > innerWidth, clipped: p.scrollWidth > p.clientWidth + 1 };
      return res;
    }, sample.text);
    row.rows.push({ ...sample, ...r });
  }
  await page.screenshot({ path: outFile.replace(/\.json$/, `_${w}.png`) });
  out.widths.push(row);
  console.log(`${w}x${h} screen ${row.screen} err ${errors.length}`); for (const r of row.rows) console.log(`  ${r.tag}: row ${r.base} -> ${r.rowH}px (ending ${r.endingLines}줄 ${r.endingH}px, ${r.fontPx}px) ox ${r.ox} | ${r.text}`);
  await ctx.close();
}
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
await browser.close();
