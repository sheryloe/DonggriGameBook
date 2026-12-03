// Deadline-guidance probe (r149/r150). DEV server only (window.__part1Store / __part1EventRunner).
// Usage: node probe_guidance.mjs forks   [url] [w=375] [variants=5]   every fork event x flag variants: the 「기한 의뢰(...)로 이어짐」 line vs an independent oracle
//        node probe_guidance.mjs map     [url] [w=375]               deadline rows (route hours, 「길만으로 기한 초과」), node 「기한 의뢰 사건 남음」, combat-hour note, HUD 추가 탐색 chip
//        node probe_guidance.mjs safehouse [url] [w=375]             r150: deadline buttons above the rest cards, 「휴식하면 기한」 lines
// Output: F:/temp/p1-guidance/<mode>-<w>.json  (+ a one-line verdict on stdout). Exit 1 when a false positive / false negative / cut line exists.
import fs from "node:fs";
import path from "node:path";
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";

const ROOT = "G:/Donggri_DevDrive/repos/DonggrolGameBook/";
const OUT = "F:/temp/p1-guidance";
fs.mkdirSync(OUT, { recursive: true });
const [mode = "forks", base = "http://localhost:5173/", wArg = "375", variantsArg = "5"] = process.argv.slice(2);
const W = Number(wArg), H = W >= 1000 ? 800 : 812;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- independent oracle (written apart from apps/part1/src/utils/survival.ts) ----
const DEADLINES = [
  ["qt_ch01_writer", "CH01", "EV_CH01_WRITER_RESCUE", 24],
  ["qt_ch02_scan", "CH02", "EV_CH02_TIDE_SCAN", 18],
  ["qt_ch02_sluice", "CH02", "EV_CH02_SLUICE_DIAGNOSTIC", 31],
  ["qt_ch03_rescue", "CH03", "EV_CH03_RESCUE_DETOUR", 17],
  ["qt_ch04_vendor", "CH04", "EV_CH04_VENDOR_BARTER", 15],
  ["qt_ch05_relay", "CH05", "EV_CH05_ARC_RELAY", 14],
];
const chapters = {};
const chapterJson = (id) => (chapters[id] ??= JSON.parse(fs.readFileSync(`${ROOT}private/content/data/chapters/${id.toLowerCase()}.json`, "utf8")));
const strip = (v) => String(v).replace(/^(flag|item|loot|stat):/u, "");
function evalOne(c, S) {
  const n = String(c ?? "").trim(); if (!n) return true;
  if (n.startsWith("!")) return !evalOne(n.slice(1), S);
  const m = n.match(/^([A-Za-z0-9_.:-]+)\s*(<=|>=|==|=|<|>)\s*([A-Za-z0-9_.:-]+|-?\d+(?:\.\d+)?)$/u);
  if (m) {
    const [, rk, op, rv] = m; const k = strip(rk);
    const cur = rk.startsWith("item:") || rk.startsWith("loot:") ? (S.items[k] ?? 0) : (S.stats[k] ?? S.flags[k]);
    const cn = Number(cur), tn = Number(rv);
    if (!Number.isFinite(cn) || !Number.isFinite(tn)) return op === "=" || op === "==" ? String(cur) === rv : false;
    return op === "<=" ? cn <= tn : op === ">=" ? cn >= tn : op === "<" ? cn < tn : op === ">" ? cn > tn : cn === tn;
  }
  const k = strip(n);
  if (n.startsWith("item:") || n.startsWith("loot:")) return (S.items[k] ?? 0) > 0;
  if (n.startsWith("flag:")) return S.flags[k] === true;
  if (n.startsWith("stat:")) return Number(S.stats[k] ?? 0) > 0;
  if (S.flags[k] === true) return true;
  const sv = Number(S.stats[k]); return Number.isFinite(sv) && sv > 0;
}
const check = (cs, S) => (cs ?? []).every((c) => { const p = String(c).split("|").map((x) => x.trim()).filter(Boolean); return p.length === 0 || p.some((x) => evalOne(x, S)); });
const withFlags = (S, effects) => { const f = { ...S.flags }; for (const e of effects ?? []) { if (e.op === "set_flag") f[strip(e.target)] = e.value !== false; else if (e.op === "clear_flag") delete f[strip(e.target)]; } return { ...S, flags: f }; };
function reaches(E, target, evId, choice, S, max = 6) {
  const always = (id, st, left) => {
    if (id === target) return true;
    const e = E[id]; if (!e || left <= 0 || !check(e.conditions, st)) return false;
    if (!(e.choices?.length)) return e.next_event_id ? always(e.next_event_id, st, left - 1) : false;
    const open = e.choices.filter((c) => check(c.conditions, st));
    return open.length > 0 && open.every((c) => { const n = c.next_event_id || e.next_event_id; return n ? always(n, withFlags(st, c.effects), left - 1) : false; });
  };
  const first = choice.next_event_id || E[evId].next_event_id;
  return first ? always(first, withFlags(S, choice.effects), max - 1) : false;
}
function expectedLeads(chapterId, eventId, S) {
  const j = chapterJson(chapterId); const E = Object.fromEntries(j.events.map((e) => [e.event_id, e])); const ev = E[eventId];
  const open = (ev.choices ?? []).filter((c) => check(c.conditions, S)); const out = {};
  if (open.length < 2) return out;
  for (const [qid, ch, target] of DEADLINES) {
    if (ch !== chapterId || eventId === target) continue;
    const hit = open.filter((c) => reaches(E, target, eventId, c, S));
    if (hit.length && hit.length < open.length) for (const c of hit) out[c.choice_id] ??= qid;
  }
  return out;
}
function fastestHours(chapterId, from, to, S) {
  const j = chapterJson(chapterId); const N = Object.fromEntries(j.nodes.map((n) => [n.node_id, n]));
  if (!N[from] || !N[to]) return null;
  const dist = { [from]: 0 }; const todo = [from];
  while (todo.length) {
    todo.sort((a, b) => dist[a] - dist[b]); const cur = todo.shift();
    if (cur === to) return dist[cur];
    for (const cn of N[cur].connections ?? []) { if (!N[cn.to] || !check(cn.requires, S)) continue; const t = dist[cur] + Number(cn.cost?.time ?? 0); if (dist[cn.to] === undefined || t < dist[cn.to]) { dist[cn.to] = t; todo.push(cn.to); } }
  }
  return null;
}

// ---- browser ----
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const page = await (await browser.newContext({ viewport: { width: W, height: H } })).newPage();
const consoleErrors = []; page.on("pageerror", (e) => consoleErrors.push(String(e).slice(0, 200))); page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text().slice(0, 200)); });
await page.goto(base, { waitUntil: "networkidle" });
const clickText = async (t, wait = 1000, tries = 40) => { for (let i = 0; i < tries; i++) { const b = page.getByRole("button", { name: t }).first(); if (await b.count() && await b.isEnabled().catch(() => false)) { await b.click().catch(() => {}); await sleep(wait); return true; } await sleep(500); } return false; };
await clickText("기록 재생", 1500); await clickText("건너뛰기", 1500, 30); await clickText("기록선에 진입"); await clickText("알겠습니다"); await clickText("작전 지역 진입", 3500);

const enterChapter = async (id) => {
  await page.evaluate(async (c) => {
    const st = window.__part1Store; st.setState({ flags: {}, completedEvents: [], visitedNodes: [], deadlineFlags: {}, failedQuestIds: [], questTerminalStates: {}, pendingDeadlineEvent: null, pendingTravel: null, elapsedHours: 0, chapterEnteredAt: {} });
    await window.__part1EventRunner.enterChapter(c);
  }, id);
  await sleep(400);
};
const snapshot = () => page.evaluate(() => { const g = window.__part1Store.getState(); const items = {}; for (const i of g.inventory ?? []) items[i.item_id] = i.quantity; return { stats: g.stats, flags: g.flags, items, elapsed: g.elapsedHours, node: g.currentNodeId, visited: g.visitedNodes, done: g.completedEvents, entered: g.chapterEnteredAt, budget: g.fieldActionBudget, screen: g.currentScreenId }; });
const rng = (seed) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;

const report = { mode, w: W, url: base, rows: [], problems: [], cut: [], consoleErrors };

if (mode === "forks") {
  const nVariants = Number(variantsArg);
  let tp = 0, fp = 0, fn = 0, cardsChecked = 0, rendered = 0;
  const labeledSeen = new Set();
  for (const chapterId of ["CH01", "CH02", "CH03", "CH04", "CH05"]) {
    await enterChapter(chapterId);
    const j = chapterJson(chapterId);
    const flagKeys = [...new Set(j.events.flatMap((e) => [...(e.on_enter_effects ?? []), ...(e.on_complete_effects ?? []), ...(e.choices ?? []).flatMap((c) => c.effects ?? [])]).filter((f) => f.op === "set_flag").map((f) => strip(f.target)))];
    const variants = [[], flagKeys];
    const rnd = rng(chapterId.charCodeAt(3) * 977);
    while (variants.length < nVariants) variants.push(flagKeys.filter(() => rnd() < 0.5));
    if (chapterId === "CH01") { variants.push(["ch01_route_writer"], ["ch01_route_archive"]); }
    const forkEvents = j.events.filter((e) => (e.choices?.length ?? 0) >= 2 && e.event_type !== "outcome");
    for (const flagSet of variants) {
      for (const ev of forkEvents) {
        await page.evaluate(({ c, id, flags }) => {
          const st = window.__part1Store; const fl = {}; for (const k of flags) fl[k] = true;
          st.setState({ currentChapterId: c, flags: fl, completedEvents: [], currentEventId: id, currentScreenId: "EVENT" });
        }, { c: chapterId, id: ev.event_id, flags: flagSet });
        try { await page.waitForSelector(`.choice-card[data-choice-id]`, { timeout: 2500 }); } catch { report.problems.push({ kind: "no-cards", chapterId, event: ev.event_id }); continue; }
        await sleep(60);
        const S = await snapshot();
        if (S.screen !== "EVENT") { report.problems.push({ kind: "left-event-screen", chapterId, event: ev.event_id, screen: S.screen }); continue; }
        rendered += 1;
        const dom = await page.evaluate(() => [...document.querySelectorAll(".choice-card[data-choice-id]")].map((card) => {
          const lead = card.querySelector(".choice-deadline-lead"); const r = lead?.getBoundingClientRect(); const cs = lead ? getComputedStyle(lead) : null;
          return { id: card.getAttribute("data-choice-id"), available: card.classList.contains("is-available"), lead: lead ? { quest: lead.getAttribute("data-deadline-lead"), text: lead.textContent, right: Math.round(r.right), left: Math.round(r.left), w: Math.round(r.width), h: Math.round(r.height), lh: parseFloat(cs.lineHeight) || 0, fs: parseFloat(cs.fontSize), cut: lead.scrollWidth > lead.clientWidth + 1 } : null, cardRight: Math.round(card.getBoundingClientRect().right) };
        }));
        const want = expectedLeads(chapterId, ev.event_id, S);
        for (const card of dom) {
          cardsChecked += 1;
          const expect = card.available ? want[card.id] ?? null : null;
          const got = card.lead?.quest ?? null;
          if (got && expect === got) { tp += 1; labeledSeen.add(`${chapterId}|${ev.event_id}|${card.id}|${got}|flags=${flagSet.length}`); }
          else if (got && expect !== got) { fp += 1; report.problems.push({ kind: "false-positive", chapterId, event: ev.event_id, choice: card.id, got, expect, flags: flagSet }); }
          else if (!got && expect) { fn += 1; report.problems.push({ kind: "false-negative", chapterId, event: ev.event_id, choice: card.id, expect, flags: flagSet }); }
          if (card.lead) {
            const lines = Math.round(card.lead.h / (card.lead.lh || card.lead.fs * 1.4));
            if (card.lead.cut || card.lead.right > W || card.lead.left < 0) report.cut.push({ chapterId, event: ev.event_id, choice: card.id, w: card.lead.w, right: card.lead.right, cut: card.lead.cut });
            report.rows.push({ chapterId, event: ev.event_id, choice: card.id, text: card.lead.text, lines, fs: card.lead.fs, w: card.lead.w });
          }
        }
      }
    }
  }
  report.summary = { rendered, cardsChecked, truePositive: tp, falsePositive: fp, falseNegative: fn, labeledCombos: [...labeledSeen].sort(), cutLines: report.cut.length, maxLines: Math.max(0, ...report.rows.map((r) => r.lines)), minFontPx: Math.min(99, ...report.rows.map((r) => r.fs)) };
}

if (mode === "map") {
  const rowsOut = [];
  let routeOk = 0, routeBad = 0, openOk = 0, openBad = 0;
  for (const chapterId of ["CH01", "CH02", "CH03", "CH04", "CH05"]) {
    await enterChapter(chapterId);
    const j = chapterJson(chapterId);
    const E = Object.fromEntries(j.events.map((e) => [e.event_id, e]));
    // walk a few places so there is a current node, visited nodes and a clock to read
    const nodeIds = j.nodes.map((n) => n.node_id);
    for (const [label, startNode, visited, elapsed, doneEvents] of [["entry", null, [], 0, []], ["mid", j.nodes[1]?.node_id ?? nodeIds[0], nodeIds.slice(0, 3), 6, []], ["late", j.nodes[3]?.node_id ?? nodeIds[0], nodeIds.slice(0, 5), 11, []], ["away", nodeIds[0], nodeIds, 9, []]]) {
      await page.evaluate(({ c, node, visited, elapsed, done }) => {
        const st = window.__part1Store; const g = st.getState();
        st.setState({ currentChapterId: c, currentNodeId: node, visitedNodes: visited, elapsedHours: elapsed, completedEvents: done, currentEventId: null, currentScreenId: "CHAPTER_MAP", chapterEnteredAt: { ...g.chapterEnteredAt, [c]: 0 }, fieldActionBudget: 2 });
      }, { c: chapterId, node: startNode, visited, elapsed, done: doneEvents });
      try { await page.waitForSelector(".map-node", { timeout: 3000 }); } catch { report.problems.push({ kind: "no-map", chapterId, label }); continue; }
      await sleep(250);
      const S = await snapshot();
      const dom = await page.evaluate(() => ({
        rows: [...document.querySelectorAll("[data-map-deadline]")].map((row) => { const route = row.querySelector("[data-map-deadline-route]"); const r = route?.getBoundingClientRect(); return { quest: row.getAttribute("data-map-deadline"), meta: row.querySelector(".map-deadline-row-meta")?.textContent ?? "", route: route ? { text: route.textContent, hours: Number(route.getAttribute("data-map-deadline-route-hours")), over: route.classList.contains("is-over"), right: Math.round(r.right), cut: route.scrollWidth > route.clientWidth + 1, h: Math.round(r.height) } : null }; }),
        open: [...document.querySelectorAll("[data-map-node-deadline-open]")].map((el) => { const r = el.getBoundingClientRect(); const card = el.closest("[data-map-node-id]"); return { quest: el.getAttribute("data-map-node-deadline-open"), node: card?.getAttribute("data-map-node-id"), text: el.textContent, right: Math.round(r.right), cardRight: Math.round(card.getBoundingClientRect().right), cut: el.scrollWidth > el.clientWidth + 1 }; }),
        note: (() => { const el = document.querySelector("[data-map-combat-hour]"); if (!el) return null; const r = el.getBoundingClientRect(); return { text: el.textContent, right: Math.round(r.right), cut: el.scrollWidth > el.clientWidth + 1 }; })(),
        hud: (() => { const el = document.querySelector("[data-hud-field-actions]"); if (!el) return null; const r = el.getBoundingClientRect(); const range = document.createRange(); range.selectNodeContents(el); const textW = range.getBoundingClientRect().width; const cs = getComputedStyle(el); const inner = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight); return { left: Number(el.getAttribute("data-hud-field-actions")), text: el.textContent, right: Math.round(r.right), cut: textW > inner + 0.5, textW: Math.round(textW * 10) / 10, inner: Math.round(inner * 10) / 10, h: Math.round(r.height) }; })(),
        mapChip: document.querySelector(".map-primary-action-chips")?.textContent ?? "",
      }));
      // oracle: route hours per active deadline
      for (const [qid, ch, target, hours] of DEADLINES.filter((d) => d[1] === chapterId)) {
        const placeId = E[target].node_id; const left = hours - S.elapsed;
        const here = S.node === placeId;
        const want = here ? null : fastestHours(chapterId, S.node ?? j.entry_node_id, placeId, S);
        const row = dom.rows.find((r) => r.quest === qid);
        if (!row) { report.problems.push({ kind: "no-deadline-row", chapterId, label, qid }); continue; }
        const gotHours = row.route?.hours ?? null; const wantHours = want && want > 0 ? want : null;
        if (gotHours === wantHours) routeOk += 1; else { routeBad += 1; report.problems.push({ kind: "route-hours", chapterId, label, qid, got: gotHours, want: wantHours }); }
        if (row.route) { const wantOver = row.route.hours >= left; if (wantOver !== row.route.over) report.problems.push({ kind: "route-over-flag", chapterId, label, qid, hours: row.route.hours, left, over: row.route.over }); if (row.route.cut || row.route.right > W) report.cut.push({ kind: "route-line", chapterId, label, qid, right: row.route.right, cut: row.route.cut }); }
        // 「기한 의뢰 사건 남음」 oracle: place visited, not current, completion event openable
        const canOpen = check(E[target].conditions, S) && !S.done.includes(target) && (E[target].choices ?? []).some((c) => check(c.conditions, S)) ;
        const wantOpen = S.visited.includes(placeId) && !here && canOpen;
        const gotOpen = dom.open.some((o) => o.quest === qid && o.node === placeId);
        if (wantOpen === gotOpen) openOk += 1; else { openBad += 1; report.problems.push({ kind: "deadline-open-line", chapterId, label, qid, got: gotOpen, want: wantOpen }); }
        rowsOut.push({ chapterId, label, qid, node: S.node, elapsed: S.elapsed, left, routeText: row.route?.text ?? null, open: gotOpen });
      }
      for (const o of dom.open) if (o.right > o.cardRight + 0.5 || o.right > W || o.cut) report.cut.push({ kind: "open-line", chapterId, label, ...o });
      const combatAhead = j.events.some((e) => (e.combat || e.event_type === "BATTLE" || e.event_type === "boss") && !S.done.includes(e.event_id));
      if (Boolean(dom.note) !== combatAhead) report.problems.push({ kind: "combat-note", chapterId, label, shown: Boolean(dom.note), combatAhead });
      if (dom.note && (dom.note.cut || dom.note.right > W)) report.cut.push({ kind: "combat-note", chapterId, label });
      const budgetMax = j.field_action_budget;
      const budgetLeft = Math.min(budgetMax, S.budget);
      // phones (<= 640px) hide every non-deadline HUD chip by design (index.css); there the map's own chip row carries the state
      const phoneHud = W <= 640;
      if (!dom.hud) report.problems.push({ kind: "hud-chip-missing", chapterId, label });
      else {
        if (dom.hud.left !== budgetLeft || dom.hud.text !== `추가 탐색 ${budgetLeft}/${budgetMax}`) report.problems.push({ kind: "hud-chip-text", chapterId, label, hud: dom.hud, budget: S.budget, budgetMax });
        if (!phoneHud && (dom.hud.h === 0 || dom.hud.cut || dom.hud.right > W)) report.cut.push({ kind: "hud-chip", chapterId, label, ...dom.hud });
      }
      const wantMapChip = budgetLeft > 0 ? `추가 탐색 ${budgetLeft}회 남음` : "추가 탐색 모두 씀";
      if (!dom.mapChip.includes(wantMapChip)) report.problems.push({ kind: "map-chip", chapterId, label, want: wantMapChip, got: dom.mapChip });
      rowsOut.push({ chapterId, label, hudChip: dom.hud?.text ?? null, hudH: dom.hud?.h ?? null, note: dom.note?.text ?? null });
    }
  }
  report.rows = rowsOut;
  report.summary = { routeOk, routeBad, openOk, openBad, cutLines: report.cut.length };
}

if (mode === "cards45") {
  // row 45: a choice's time chip says what it does to the nearest running deadline once that has 8 hours or less (or is passed).
  let checked = 0, withTime = 0, bad = 0, suffixed = 0;
  for (const chapterId of ["CH01", "CH02", "CH03", "CH04", "CH05"]) {
    await enterChapter(chapterId);
    const j = chapterJson(chapterId);
    const dl = DEADLINES.filter((d) => d[1] === chapterId);
    const forkEvents = j.events.filter((e) => (e.choices?.length ?? 0) >= 2 && e.event_type !== "outcome").slice(0, 14);
    for (const targetLeft of [1.5, 3, 5, 8, 9, 14]) {
      const nearest = dl.reduce((m, d) => Math.min(m, d[3]), 99);
      const elapsed = Math.max(0, nearest - targetLeft);
      for (const ev of forkEvents) {
        await page.evaluate(({ c, id, elapsed }) => { const st = window.__part1Store; st.setState({ currentChapterId: c, flags: {}, completedEvents: [], elapsedHours: elapsed, currentEventId: id, currentScreenId: "EVENT" }); }, { c: chapterId, id: ev.event_id, elapsed });
        try { await page.waitForSelector(".choice-card[data-choice-id]", { timeout: 2500 }); } catch { continue; }
        await sleep(40);
        const S = await snapshot();
        const left = nearest - S.elapsed;
        const dom = await page.evaluate(() => [...document.querySelectorAll(".choice-card[data-choice-id]")].map((card) => { const chip = card.querySelector(".choice-chip-time"); return { id: card.getAttribute("data-choice-id"), time: chip ? chip.textContent : null }; }));
        for (const card of dom) {
          checked += 1; if (!card.time) continue; withTime += 1;
          const hours = Number(/\+(\d+)시간/u.exec(card.time)?.[1] ?? 0); if (hours <= 0) continue;
          const after = Number((left - hours).toFixed(1));
          const wantSuffix = after > 8 ? null : after <= 0 ? "기한 초과" : `기한까지 ${after}시간`;
          const near = /기한까지 ([\d.]+)시간/u.exec(card.time);
          const got = /기한 초과/u.test(card.time) ? "기한 초과" : near ? `기한까지 ${near[1]}시간` : null;
          if (got) suffixed += 1;
          if (got !== wantSuffix) { bad += 1; report.problems.push({ kind: "time-chip", chapterId, event: ev.event_id, choice: card.id, text: card.time, left, hours, want: wantSuffix, got }); }
        }
      }
    }
  }
  report.summary = { cardsChecked: checked, withTimeChip: withTime, withDeadlineSuffix: suffixed, wrong: bad };
}

if (mode === "safehouse") {
  const REST = { short: 2, medical: 3, overnight: 10 };
  const LABEL = { qt_ch01_writer: "편집실 잔류자 구조 신호", qt_ch02_scan: "수몰시장 조류 기록", qt_ch02_sluice: "배수문 진단", qt_ch03_rescue: "유리정원 구조 대기", qt_ch04_vendor: "분류센터 거래선", qt_ch05_relay: "아크-P 중계 기록" };
  let checked = 0, linesOk = 0, eventsOk = 0, withDeadlineButton = 0;
  let shot = false;
  for (const chapterId of ["CH01", "CH02", "CH03", "CH04", "CH05"]) {
    await enterChapter(chapterId);
    const j = chapterJson(chapterId);
    const hubs = j.nodes.filter((n) => n.node_type === "safehouse" || (n.tags ?? []).some((t) => t === "safe" || t === "hub") || (chapterId === "CH01" && n.node_id === "YD-01"));
    const dl = DEADLINES.filter((d) => d[1] === chapterId);
    const tracks = j.quest_tracks ?? [];
    for (const hub of hubs) {
      const nearest = dl.reduce((m, d) => Math.min(m, d[3]), 99);
      for (const elapsed of [0, Math.max(0, nearest - 7), Math.max(0, nearest - 2.5)]) {
        await page.evaluate(({ c, node, elapsed }) => { const st = window.__part1Store; const g = st.getState(); st.setState({ currentChapterId: c, currentNodeId: node, visitedNodes: [node], flags: {}, completedEvents: [], elapsedHours: elapsed, chapterEnteredAt: { ...g.chapterEnteredAt, [c]: 0 }, pendingTravel: null, currentEventId: null, currentScreenId: "SAFEHOUSE" }); }, { c: chapterId, node: hub.node_id, elapsed });
        try { await page.waitForSelector(".safehouse-screen", { timeout: 3000 }); } catch { report.problems.push({ kind: "no-safehouse", chapterId, node: hub.node_id }); continue; }
        await sleep(250);
        const S = await snapshot();
        const active = dl.filter((d) => !S.done.includes(d[2]) && d[3] - S.elapsed >= 0).map((d) => ({ qid: d[0], left: d[3] - S.elapsed })).sort((a, b) => a.left - b.left);
        const dom = await page.evaluate(() => {
          const rect = (el) => { const r = el.getBoundingClientRect(); return { right: Math.round(r.right), left: Math.round(r.left), h: Math.round(r.height), cut: el.scrollWidth > el.clientWidth + 1 }; };
          const list = document.querySelector(".safehouse-screen .choice-list");
          const rest = {}; for (const el of document.querySelectorAll("[data-rest-deadline]")) rest[el.getAttribute("data-rest-deadline")] = { text: el.textContent, ...rect(el) };
          const buttons = [...document.querySelectorAll("button[data-safehouse-event-id]")].map((b) => ({ id: b.getAttribute("data-safehouse-event-id"), quest: b.getAttribute("data-deadline-event"), above: list ? Boolean(b.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING) : null, text: b.textContent, ...rect(b) }));
          return { rest, buttons };
        });
        checked += 1;
        for (const [kind, hours] of Object.entries(REST)) {
          const got = dom.rest[kind]?.text ?? null;
          let want = null;
          if (active.length) {
            const over = active.filter((d) => d.left - hours <= 0);
            want = over.length ? `휴식하면 기한 초과 · ${LABEL[over[0].qid]}` : `휴식하면 기한 ${Number((active[0].left - hours).toFixed(1))}시간 남음`;
          }
          if (got !== want) { report.problems.push({ kind: "rest-line", chapterId, node: hub.node_id, rest: kind, got, want, elapsed: S.elapsed }); continue; }
          linesOk += 1;
          if (dom.rest[kind] && (dom.rest[kind].cut || dom.rest[kind].right > W)) report.cut.push({ kind: "rest-line", chapterId, node: hub.node_id, rest: kind, ...dom.rest[kind] });
        }
        // a deadline event button = entry/completion event of a running deadline's quest; it sits above the rest cards, the others below
        const activeQuests = new Set(active.map((d) => d.qid));
        for (const b of dom.buttons) {
          const wantQuest = tracks.filter((t) => t.entry_event_id === b.id || t.completion_event_id === b.id).map((t) => t.quest_track_id).find((q) => activeQuests.has(q)) ?? null;
          if ((b.quest ?? null) === wantQuest && (wantQuest ? b.above === true : b.above === false)) eventsOk += 1;
          else report.problems.push({ kind: "deadline-button", chapterId, node: hub.node_id, event: b.id, got: b.quest, want: wantQuest, above: b.above, elapsed: S.elapsed });
          // buttons wrap (white-space: normal); scrollWidth runs 2px past clientWidth from the tactical-frame corner marks on every one of them, so only the right edge is checked
          if (b.right > W || b.left < 0) report.cut.push({ kind: "deadline-button", chapterId, node: hub.node_id, event: b.id, right: b.right, left: b.left });
        }
        if (dom.buttons.some((b) => b.quest)) withDeadlineButton += 1;
        if (!shot && dom.buttons.some((b) => b.quest)) { shot = true; await page.screenshot({ path: path.join(OUT, `safehouse-${chapterId}-${W}.png`), fullPage: true }); }
        report.rows.push({ chapterId, node: hub.node_id, elapsed: S.elapsed, buttons: dom.buttons.map((b) => `${b.id}${b.quest ? "*" : ""}`), rest: Object.fromEntries(Object.entries(dom.rest).map(([k, v]) => [k, v.text])) });
      }
    }
  }
  report.summary = { screens: checked, restLinesOk: linesOk, buttonsOk: eventsOk, screensWithDeadlineButton: withDeadlineButton, cutLines: report.cut.length };
}

await browser.close();
const bad = report.problems.length > 0 || report.cut.length > 0 || consoleErrors.length > 0;
fs.writeFileSync(path.join(OUT, `${mode}-${W}.json`), JSON.stringify(report, null, 1));
console.log(JSON.stringify({ mode, w: W, ...report.summary, problems: report.problems.length, firstProblems: report.problems.slice(0, 6), consoleErrors: consoleErrors.length, verdict: bad ? "FAIL" : "PASS" }));
process.exit(bad ? 1 : 0);
