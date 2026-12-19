// r201: measures where a rewritten choice label is actually rendered. An outcome event's single continue choice has no card of its own
// (OutcomeProgressionControl shows 「지금 이동」+next title); its label reaches the screen only as 「선택 결과 - <label>」 in the stats modal's survival log
// (StatsModal keeps the last four entries that do not end in 「(+0시간)」). So for each row: reach the outcome by pressing its predecessor choice in a DEV server,
// press the outcome's skip/continue control, open the stats modal, and measure the log line (text match, wrapped lines, clipping, ellipsis, overflow).
// Decision labels (no preds) are measured as choice cards. Usage: node probe_labels_r201.mjs <save.json> <w> <h> <url> <out.json> <shotsDir> <rows.json>
// rows.json: [{ch, event_id, choice_id, label, node_id, preds:[{event_id, choice_id, cond, econd, node_id}]}]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [file, w, h, base, outFile, shotsDir, rowsFile] = process.argv.slice(2);
const KEY = "donggri-part1-survival-save-v1";
const norm = (t) => String(t ?? "").replace(/[\u00a0\u200b-\u200d\u2060\ufeff]/g, " ").replace(/\s+/g, " ").trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rows = JSON.parse(fs.readFileSync(rowsFile, "utf8"));
fs.mkdirSync(shotsDir, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const page = await (await browser.newContext({ viewport: { width: Number(w), height: Number(h) } })).newPage();
const save = fs.readFileSync(file, "utf8");
await page.addInitScript(({ k, v }) => {
  if (!sessionStorage.getItem("__p")) { localStorage.setItem(k, v); sessionStorage.setItem("__p", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); }
}, { k: KEY, v: save });
await page.goto(base, { waitUntil: "networkidle" }); await sleep(1500);
const cont = page.getByRole("button", { name: /작전 계속|이어/ }).first();
if (await cont.count()) { await cont.click().catch(() => {}); await sleep(1500); }
const measure = (labelText) => page.evaluate((text) => {
  const els = [...document.querySelectorAll("li, strong, p, span")].filter((e) => e.children.length === 0 && (e.textContent || "").includes(text));
  const e = els.find((x) => { const q = x.getBoundingClientRect(); return q.width > 0 && q.height > 0 && getComputedStyle(x).visibility !== "hidden"; });
  if (!e) return { found: false };
  const cs = getComputedStyle(e);
  const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.4;
  const r = e.getBoundingClientRect();
  return { found: true, tag: e.tagName, full: e.textContent.trim(), fontPx: parseFloat(cs.fontSize), lines: Math.round(r.height / lh), wClip: e.scrollWidth > e.clientWidth + 1, hClip: e.scrollHeight > e.clientHeight + 1,
    ellipsis: cs.textOverflow === "ellipsis", lineClamp: cs.webkitLineClamp !== "none" && cs.webkitLineClamp !== "", right: Math.round(r.right), left: Math.round(r.left), vw: innerWidth, overflow: r.right > innerWidth + 0.5 || r.left < -0.5, docW: document.documentElement.scrollWidth };
}, labelText);
const out = [];
for (const [i, row] of rows.entries()) {
  const pred = row.preds?.[0];
  await page.evaluate(({ eid, ch, pred, node }) => {
    const st = window.__part1Store; const cur = st.getState();
    const stats = { ...cur.stats, injury: 5, infection: 5, stamina: 100, mental: 60, noise: 0, contamination: 0 };
    const flags = { ...cur.flags };
    for (const c of [...(pred?.cond ?? []), ...(pred?.econd ?? [])]) if (typeof c === "string" && c.startsWith("flag:")) flags[c.slice(5)] = true;
    st.setState({ currentNodeId: pred ? pred.node_id : node, completedEvents: [], deadlineFlags: {}, elapsedHours: 1, failedQuestIds: [], missedQuestIds: [], pendingDeadlineEvent: null, survivalLog: [],
      currentChapterId: "CH0" + ch, currentEventId: pred ? pred.event_id : eid, currentScreenId: "EVENT", stats, flags });
  }, { eid: row.event_id, ch: row.ch, pred, node: row.node_id });
  await sleep(900);
  let reached = null, info = { found: false };
  if (pred) {
    const b = await page.$(`.novel-choice-card[data-choice-id="${pred.choice_id}"]`);
    if (b) { await b.click({ timeout: 3000 }).catch(() => {}); }
    await sleep(1200);
    reached = await page.evaluate(() => window.__part1Store.getState().currentEventId);
    if (reached === row.event_id) {
      for (let k = 0; k < 3; k++) {
        const sk = await page.$(".outcome-skip-now, [data-testid='outcome-progression-control']");
        if (!sk) break;
        await sk.click({ timeout: 2000 }).catch(() => {});
        await sleep(900);
        if ((await page.evaluate(() => window.__part1Store.getState().currentEventId)) !== row.event_id) break;
      }
    }
    const logHas = await page.evaluate((l) => window.__part1Store.getState().survivalLog.filter((x) => x.includes(l)), row.label);
    const statsBtn = page.getByRole("button", { name: /내 정보/ }).first();
    if (await statsBtn.count()) { await statsBtn.click({ timeout: 2000 }).catch(() => {}); await sleep(700); }
    const fold = page.getByText("최근 기록", { exact: true }).first();
    if (await fold.count()) { await fold.click({ timeout: 2000 }).catch(() => {}); await sleep(500); }
    info = await measure(row.label);
    info.logEntries = logHas;
    if (info.found) await page.screenshot({ path: `${shotsDir}/${String(i).padStart(2, "0")}_${row.choice_id}.png` }).catch(() => {});
    await page.keyboard.press("Escape").catch(() => {});
    await page.evaluate(() => { const s = window.__part1Store.getState(); if (s.isStatsOpen) s.toggleStats(); });
  } else {
    await sleep(500);
    info = await measure(row.label);
    const card = await page.$(`.novel-choice-card[data-choice-id="${row.choice_id}"]`);
    if (card) await card.screenshot({ path: `${shotsDir}/${String(i).padStart(2, "0")}_${row.choice_id}.png` }).catch(() => {});
  }
  const matches = info.found && norm(info.full).includes(norm(row.label));
  const pass = matches && !info.wClip && !info.hClip && !info.ellipsis && !info.overflow;
  out.push({ ...row, reached, ...info, matches, pass });
  console.log(String(i).padStart(2, "0"), row.choice_id, "reached=" + (reached ?? "-"), info.found ? `lines=${info.lines} font=${info.fontPx} wClip=${info.wClip} hClip=${info.hClip} ell=${info.ellipsis} overflow=${info.overflow} match=${matches}` : "NOT FOUND");
}
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
await browser.close();
