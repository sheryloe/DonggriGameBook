// Quest-chain solver (measurement only): the least time (h) at which a deadline quest's completion event can first be
// selected, searched over map moves + event choices with the engine's own rules (eventRunner.enterNode / routeToNext /
// routeToPacingEventOrMap / ChapterMapScreen pending-travel deferral / choiceEconomy time costs). Battles cost 1h and are assumed won.
// Vitals (injury, mental ...) are read once and never change in the search. Not a UI file: lives with the other probes.
import fs from "node:fs";

export const ROOT = "G:/Donggri_DevDrive/repos/DonggrolGameBook/";
// [questId, chapter json, completionEventId, hoursAfterChapterEntry] - mirrors PART1_DEADLINES in apps/part1/src/utils/survival.ts
export const QUESTS = [
  ["qt_ch01_writer", "CH01", "EV_CH01_WRITER_RESCUE", 24],
  ["qt_ch02_scan", "CH02", "EV_CH02_TIDE_SCAN", 18],
  ["qt_ch02_sluice", "CH02", "EV_CH02_SLUICE_DIAGNOSTIC", 31],
  ["qt_ch03_rescue", "CH03", "EV_CH03_RESCUE_DETOUR", 33],
  ["qt_ch04_vendor", "CH04", "EV_CH04_VENDOR_BARTER", 19],
  ["qt_ch05_relay", "CH05", "EV_CH05_ARC_RELAY", 14],
];
const VITAL = new Set(["injury", "infection", "stamina", "mental", "noise", "contamination", "battery_charge", "filter_integrity", "heat", "carry_weight", "level", "exp", "stagger", "temporary_resistance", "maxInjury", "maxInfection", "maxStamina", "maxMental"]);
const DEF = { injury: 0, maxInjury: 100, infection: 0, maxInfection: 100, stamina: 100, maxStamina: 100, mental: 100, maxMental: 100, level: 1, exp: 0, noise: 0, contamination: 0, battery_charge: 100, filter_integrity: 100, heat: 0, temporary_resistance: 0, stagger: 0 };
const strip = (v) => String(v).replace(/^(flag|item|loot|stat):/u, "");

const cache = new Map();
export function loadChapter(chapterId) {
  if (!cache.has(chapterId)) cache.set(chapterId, JSON.parse(fs.readFileSync(`${ROOT}private/content/data/chapters/${chapterId.toLowerCase()}.json`, "utf8")));
  return cache.get(chapterId);
}

function evalCond(cond, S) {
  const n = String(cond ?? "").trim();
  if (!n) return true;
  if (n.startsWith("!")) return !evalCond(n.slice(1), S);
  const m = n.match(/^([A-Za-z0-9_.:-]+)\s*(<=|>=|==|=|<|>)\s*([A-Za-z0-9_.:-]+|-?\d+(?:\.\d+)?)$/u);
  if (m) {
    const [, rk, op, rv] = m; const key = strip(rk);
    const cur = rk.startsWith("item:") || rk.startsWith("loot:") ? (S.items[key] ?? 0) : (S.stats[key] ?? (S.flags.has(key) ? true : undefined));
    const cn = Number(cur), tn = Number(rv);
    if (!Number.isFinite(cn) || !Number.isFinite(tn)) { if (op === "=" || op === "==") return String(cur) === rv; return false; }
    return op === "<=" ? cn <= tn : op === ">=" ? cn >= tn : op === "<" ? cn < tn : op === ">" ? cn > tn : cn === tn;
  }
  const key = strip(n);
  if (n.startsWith("item:") || n.startsWith("loot:")) return (S.items[key] ?? 0) > 0;
  if (n.startsWith("flag:")) return S.flags.has(key);
  if (n.startsWith("stat:")) return Number(S.stats[key] ?? 0) > 0;
  if (S.flags.has(key)) return true;
  const sv = Number(S.stats[key]); return Number.isFinite(sv) && sv > 0;
}
// returns the list of failing conditions ([] = all pass)
function failing(conds, S) {
  const bad = [];
  for (const c of conds ?? []) {
    const parts = String(c).split("|").map((p) => p.trim()).filter(Boolean);
    if (parts.length && !parts.some((p) => evalCond(p, S))) bad.push(c);
  }
  return bad;
}

function choiceTime(ev, ch) {
  const et = String(ev.event_type ?? "").toLowerCase();
  if (et === "outcome") return 0;
  if ((ev.choices?.length ?? 0) === 1 && /_continue$/u.test(String(ch.choice_id ?? "")) && !(ch.effects ?? []).some((e) => e.op === "grant_loot_table")) return 0;
  const loot = [...(ch.effects ?? []), ...(ev.on_complete_effects ?? [])].some((e) => e.op === "grant_loot_table");
  return loot || et.includes("loot") || et.includes("search") || et.includes("scavenge") ? 2 : 1;
}
const isCombat = (ev) => Boolean(ev.combat) || ev.event_type === "BATTLE" || ev.event_type === "boss";
const isKey = (ev) => Number(ev.priority ?? 0) >= 70 || ["boss", "extraction"].includes(String(ev.event_type ?? "").toLowerCase());

function clone(S) { return { ...S, flags: new Set(S.flags), stats: { ...S.stats }, items: { ...S.items }, done: new Set(S.done) }; }
function applyEffects(S, effects) {
  for (const e of effects ?? []) {
    const t = strip(e.target ?? ""); const v = e.value;
    switch (e.op) {
      case "set_flag": if (v === undefined || v) S.flags.add(t); else S.flags.delete(t); break;
      case "clear_flag": S.flags.delete(t); break;
      case "add_stat": case "add_trust": case "add_reputation": if (!VITAL.has(t)) S.stats[t] = (Number(S.stats[t]) || 0) + Number(v ?? 0); break;
      case "sub_stat": if (!VITAL.has(t)) S.stats[t] = (Number(S.stats[t]) || 0) - Number(v ?? 0); break;
      case "grant_item": S.items[t] = (S.items[t] ?? 0) + Number(v ?? 1); break;
      case "remove_item": S.items[t] = Math.max(0, (S.items[t] ?? 0) - Number(v ?? 1)); break;
      case "set_value": case "set_route": if (!VITAL.has(t)) S.stats[t] = v; break;
      case "unlock_node": case "unlock_route": S.flags.add(t); break;
      default: break;
    }
  }
}
const keyOf = (S) => [S.node, S.ev, S.pt ? `${S.pt.t}>${S.pt.e}<${S.pt.src ?? ""}` : "", [...S.flags].sort().join(","),
  Object.entries(S.stats).filter(([k]) => !VITAL.has(k)).sort().map(([k, v]) => k + "=" + v).join(","),
  Object.entries(S.items).filter(([, v]) => v).sort().map(([k, v]) => k + "=" + v).join(","), [...S.done].sort().join(",")].join("|");

/** Flags / items the chapter reads but never sets itself: they come from earlier chapters. */
export function carryIn(chapter) {
  const setFlags = new Set(), grantItems = new Set(), refs = [];
  const walk = (ef) => { for (const e of ef ?? []) { const t = strip(e.target ?? ""); if (["set_flag", "unlock_node", "unlock_route"].includes(e.op)) setFlags.add(t); if (e.op === "grant_item") grantItems.add(t); } };
  const collect = (conds) => { for (const x of conds ?? []) for (const p of String(x).split("|")) { const m = p.trim().replace(/^!/, "").match(/^([A-Za-z0-9_.:-]+)/); if (m) refs.push(m[1]); } };
  for (const e of chapter.events) { walk(e.on_enter_effects); walk(e.on_complete_effects); walk(e.combat?.victory_effects); collect(e.conditions); for (const ch of e.choices ?? []) { walk(ch.effects); collect(ch.conditions); } }
  for (const n of chapter.nodes) for (const cn of n.connections ?? []) collect(cn.requires);
  const flags = new Set(), items = new Set();
  for (const r of refs) {
    const k = strip(r);
    if (r.startsWith("item:") || r.startsWith("loot:")) { if (!grantItems.has(k)) items.add(k); }
    else if (r.startsWith("flag:") || (!r.includes(".") && !VITAL.has(k))) { if (!setFlags.has(k)) flags.add(k); }
  }
  return { flags: [...flags], items: [...items] };
}

export function entryState(chapter, assumeCarry) {
  const S = { node: chapter.entry_node_id, ev: null, pt: null, flags: new Set(), stats: { ...DEF }, items: {}, done: new Set(), t: 0 };
  if (assumeCarry) { const c = carryIn(chapter); for (const f of c.flags) S.flags.add(f); for (const i of c.items) S.items[i] = 9; }
  return S;
}

/**
 * opts: { target, deadline, init (state; null = chapter entry), assumeCarry, relax, cap, horizon }
 * returns { minT, path:[{t,label,act}], expansions, capHit }
 * act: {k:"choice",eventId,choiceId} | {k:"move",to} | {k:"open",eventId} | {k:"start"}
 */
export function solve(chapter, opts) {
  const { target, deadline = 30, assumeCarry = true, relax = false, cap = 3_000_000, horizon = 14 } = opts;
  const EV = Object.fromEntries(chapter.events.map((e) => [e.event_id, e]));
  const NODE = Object.fromEntries(chapter.nodes.map((n) => [n.node_id, n]));
  const mainEvents = new Set((chapter.quest_tracks ?? []).filter((q) => q.kind === "main").flatMap((q) => [q.entry_event_id, q.completion_event_id].filter(Boolean)));
  const safe = (n) => n.node_type === "safehouse" || (n.tags ?? []).includes("safe") || (n.tags ?? []).includes("hub") || (chapter.chapter_id === "CH01" && n.node_id === "YD-01");
  const init = opts.init ? clone(opts.init) : entryState(chapter, assumeCarry);
  const real = (conds, S) => { const b = failing(conds, S); return relax ? { ok: true, bad: b } : { ok: b.length === 0, bad: b }; };
  const okc = (conds, S) => real(conds, S).ok;
  const avail = (S, e) => {
    if (!e) return false;
    if (!e.repeatable && S.done.has(e.event_id)) return false;
    return okc(e.conditions, S) && (isCombat(e) || !e.choices?.length || e.choices.some((ch) => okc(ch.conditions, S)));
  };
  const nodeEvents = (S, n) => (NODE[n].event_ids ?? []).map((id) => EV[id]).filter((e) => avail(S, e));
  const hopPath = (S, from, to) => { // findReachableMapPath: BFS by hop count
    if (!NODE[from] || !NODE[to]) return [];
    const q = [[from]]; const seen = new Set([from]);
    for (let i = 0; i < q.length; i++) {
      const r = q[i]; const n = r[r.length - 1]; if (n === to) return r;
      for (const cn of NODE[n].connections ?? []) { if (!NODE[cn.to] || seen.has(cn.to) || !okc(cn.requires, S)) continue; seen.add(cn.to); q.push([...r, cn.to]); }
    }
    return [];
  };
  const buckets = new Map(); const seen = new Map(); const parent = new Map(); let expansions = 0; let nextId = 0;
  const push = (S, from, label, act) => {
    const k = keyOf(S); const prev = seen.get(k);
    if (prev !== undefined && prev <= S.t) return;
    seen.set(k, S.t); S.id = nextId++; parent.set(S.id, { from: from ? from.id : null, label, t: S.t, act });
    if (!buckets.has(S.t)) buckets.set(S.t, []); buckets.get(S.t).push(S);
  };
  const guard = (S, pe) => isKey(pe) && !S.done.has(pe.event_id) && (pe.conditions?.length ?? 0) > 0 && !okc(pe.conditions, S);
  const afterArrival = (S, from, label, act) => {
    const n = NODE[S.node];
    if (S.pt) {
      if (S.pt.t === S.node && safe(n)) { push(S, from, label + " (안전 노드, 목표 사건 대기)", act); return; } // rest screen first; the target stays pending
      if (S.pt.t === S.node) {
        const pe = EV[S.pt.e]; const N = clone(S); N.pt = null;
        if (pe && guard(S, pe)) { push(N, from, label + " [잠긴 사건: 목표 해제]", act); return; }
        N.ev = S.pt.e; push(N, from, label + " -> 목표 사건", act); return;
      }
      push(S, from, label + " (목표 남음, 지도)", act); return;
    }
    if (safe(n)) { push(S, from, label + " (안전 노드)", act); return; }
    const av = nodeEvents(S, S.node).sort((a, b) => b.priority - a.priority);
    if (av.length) { const N = clone(S); N.ev = av[0].event_id; push(N, from, label + " -> " + av[0].event_id, act); return; }
    push(S, from, label + " (사건 없음)", act);
  };
  const start = clone(init);
  if (!start.ev && start.node && start.t === 0 && !opts.init) { // chapter entry: top-priority event at the entry node
    const av = nodeEvents(start, start.node).sort((a, b) => b.priority - a.priority); if (av.length) start.ev = av[0].event_id;
  }
  push(start, null, "시작 " + start.node + (start.ev ? " / " + start.ev : ""), { k: "start" });
  let found = null;
  for (;;) {
    let T = Infinity; for (const k of buckets.keys()) if (k < T) T = k;
    if (T === Infinity) break;
    const list = buckets.get(T); const S = list.pop(); if (!list.length) buckets.delete(T);
    if (seen.get(keyOf(S)) < S.t) continue;
    if (++expansions > cap) { found = { cap: true }; break; }
    if (S.t > deadline + horizon) continue;
    if (S.ev) {
      const e = EV[S.ev];
      if (S.ev === target && (e.choices ?? []).some((ch) => failing(ch.conditions, S).length === 0 || relax)) { found = { t: S.t, id: S.id }; break; }
      const chs = e.choices?.length ? e.choices : [{ choice_id: "_auto", conditions: [], effects: [], next_event_id: e.next_event_id }];
      for (const ch of chs) {
        const cr = real(ch.conditions, S); if (!cr.ok) continue;
        const N = clone(S); N.ev = null;
        let cost = e.choices?.length ? choiceTime(e, ch) : 0;
        if (isCombat(e) && ch.resolution_mode !== "bypass") { cost = 1; applyEffects(N, ch.effects); applyEffects(N, e.combat?.victory_effects); } else applyEffects(N, ch.effects);
        applyEffects(N, e.on_complete_effects);
        N.done.add(e.event_id); N.t = S.t + cost;
        const viol = cr.bad.length ? ` {조건 무시: ${cr.bad.join(",")}}` : "";
        const label = `${S.ev}:${ch.choice_id}(+${cost}h)${viol}`; const act = { k: "choice", eventId: S.ev, choiceId: ch.choice_id };
        const nid = ch.next_event_id ?? e.next_event_id ?? null;
        if (nid && nid.startsWith("END_")) continue;
        if (nid) {
          const ne = EV[nid];
          if (!ne) { push(N, S, label + " (다음 사건 없음)", act); continue; }
          if (!ne.repeatable && N.done.has(nid)) { push(N, S, label + " (다음 이미 완료 -> 지도)", act); continue; }
          if (ne.node_id && ne.node_id !== N.node) { N.pt = { t: ne.node_id, e: nid, src: S.ev }; push(N, S, label + " => 이동 목표 " + ne.node_id, act); continue; }
          if (guard(N, ne)) { push(N, S, label + " (잠긴 사건 -> 지도)", act); continue; }
          N.ev = nid; push(N, S, label + " -> " + nid, act); continue;
        }
        const mand = nodeEvents(N, N.node).filter((x) => Number(x.priority ?? 0) >= 70).sort((a, b) => b.priority - a.priority)[0];
        if (mand) { N.ev = mand.event_id; push(N, S, label + " -> (필수) " + mand.event_id, act); continue; }
        push(N, S, label + " -> 지도", act);
      }
      continue;
    }
    const n = NODE[S.node];
    if (safe(n)) { // SafehouseScreen lists the pending target event plus the node's own events; opening the target consumes it
      const ids = [...new Set([...(S.pt && S.pt.t === S.node ? [S.pt.e] : []), ...(n.event_ids ?? [])])];
      for (const id of ids) { const e = EV[id]; if (!avail(S, e)) continue; const N = clone(S); if (S.pt && S.pt.e === id) N.pt = null; N.ev = id; push(N, S, "안전 노드에서 열기 -> " + id, { k: "open", eventId: id }); }
    } else if (S.pt && S.pt.t === S.node) {
      const pe = EV[S.pt.e]; const N = clone(S); N.pt = null;
      if (pe && guard(S, pe)) push(N, S, "현재 위치 열기 (잠긴 사건: 목표 해제)", { k: "open", eventId: null });
      else { N.ev = S.pt.e; push(N, S, "현재 위치 열기 -> 목표 사건", { k: "open", eventId: S.pt.e }); }
    } else {
      const av = nodeEvents(S, S.node).sort((a, b) => b.priority - a.priority);
      if (av.length) { const N = clone(S); N.ev = av[0].event_id; push(N, S, "현재 위치 열기 -> " + av[0].event_id, { k: "open", eventId: av[0].event_id }); }
    }
    for (const cn of n.connections ?? []) {
      const cr = real(cn.requires, S); if (!cr.ok) continue;
      const N = clone(S); N.node = cn.to; N.t = S.t + Number(cn.cost?.time ?? 0);
      if (S.pt) { // ChapterMapScreen: an optional (non-key, non-main) target is dropped by a move off the suggested route
        const pe = EV[S.pt.e]; const route = hopPath(S, S.node, S.pt.t);
        const canDefer = Boolean(pe && !isKey(pe) && !mainEvents.has(pe.event_id) && !(S.pt.src && mainEvents.has(S.pt.src)));
        if (canDefer && cn.to !== S.pt.t && cn.to !== route[1]) N.pt = null;
      }
      afterArrival(N, S, `이동 ${S.node}->${cn.to}(+${cn.cost?.time ?? 0}h)${cr.bad.length ? ` {조건 무시: ${cr.bad.join(",")}}` : ""}`, { k: "move", to: cn.to });
    }
  }
  let path = null;
  if (found && found.id !== undefined) { path = []; let id = found.id; while (id !== null && id !== undefined) { const p = parent.get(id); path.unshift({ t: p.t, label: p.label, act: p.act }); id = p.from; } }
  return { minT: found?.t ?? null, path, expansions, capHit: Boolean(found?.cap) };
}

// ---- CLI: static analysis from chapter entry. node quest_chain_solver.mjs [permissive|strict] [outfile]
if (process.argv[1] && process.argv[1].replace(/\\/g, "/").endsWith("quest_chain_solver.mjs")) {
  const mode = process.argv[2] ?? "permissive"; const out = process.argv[3];
  const res = [];
  for (const [qid, ch, target, dl] of QUESTS) {
    const chapter = loadChapter(ch);
    let r = solve(chapter, { target, deadline: dl, assumeCarry: mode === "permissive" });
    let relaxed = null;
    if (r.minT === null) relaxed = solve(chapter, { target, deadline: dl, assumeCarry: mode === "permissive", relax: true });
    const row = { qid, target, deadline: dl, mode, minT: r.minT, slack: r.minT === null ? null : dl - r.minT, expansions: r.expansions, capHit: r.capHit, carryIn: carryIn(chapter), path: r.path?.map((p) => `t=${p.t} ${p.label}`), relaxedPath: relaxed?.path?.map((p) => `t=${p.t} ${p.label}`), relaxedMinT: relaxed?.minT ?? null };
    res.push(row);
    console.log(`${qid} ${target}: static min ${row.minT}h / deadline ${dl}h / slack ${row.slack}h` + (relaxed ? ` (BLOCKED; relaxed ${row.relaxedMinT}h)` : ""));
  }
  if (out) fs.writeFileSync(out, JSON.stringify(res, null, 1));
}
