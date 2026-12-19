// r195m 행 34: 교전 해결 로직 몬테카를로 — 최고/최저 성공률 전략의 턴 차.
// 실행: npx tsx tools/p1-lanes/measure/probe_encounter_turns_r195m.mjs <outJson> [runsPerEvent=2000]
// 소스(apps/part1/src)는 읽기만 한다. BattleScreen.tsx 의 handlePattern 루프를 그대로 따른다:
//   pickEncounterPatterns -> ensureAffordableEncounterPatterns -> (전략이 한 장 고름) -> resolveEncounterPattern
//   -> updateThreatPressure(-relief) (0..max*PRESSURE_OVERFLOW_RATIO 클램프) -> statDeltas 반영 -> fatal 이면 종료.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = "G:/Donggri_DevDrive/repos/DonggrolGameBook";
const SRC = (p) => pathToFileURL(path.join(ROOT, "apps/part1/src/utils", p)).href;
const R = await import(SRC("encounterResolver.ts"));
const outFile = process.argv[2];
const RUNS = Number(process.argv[3] ?? 2000);

const encounters = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(ROOT, "private/content/data/encounter_tables.json"), "utf8")).encounter_tables.map((e) => [e.encounter_table_id, e]));
const enemies = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(ROOT, "private/content/data/enemy.registry.json"), "utf8")).enemies.map((e) => [e.enemy_id, e]));

// 실제 전투 이벤트 (CH01~05). contextKey 는 BattleScreen 과 같은 모양: `${chapter} ${node} ${event} ${enemyGroupId}`.toLowerCase()
const battles = [];
for (let c = 1; c <= 5; c += 1) {
  const chapterId = `CH0${c}`;
  const ch = JSON.parse(fs.readFileSync(path.join(ROOT, `private/content/data/chapters/ch0${c}.json`), "utf8"));
  for (const ev of ch.events) {
    const tid = ev.combat?.encounter_table_id;
    if (!tid) continue;
    battles.push({ chapterId, eventId: ev.event_id, nodeId: ev.node_id, table: tid });
  }
}

const LOADOUTS = {
  empty: { weaponChance: 0, armorReduction: 0, utilityChance: 0, medicalChance: 0, labels: [] },
  gear: { weaponChance: 0.1, armorReduction: 8, utilityChance: 0.1, medicalChance: 0.1, medicalItemId: "itm_firstaid_kit_small", medicalItemLabel: "소형 구급함", sacrificeItemId: "itm_ration_bar", sacrificeItemLabel: "압축 식량바", mainHandItemId: "itm_service_pistol", mainHandAmmoItemId: "itm_ammo_9mm", labels: ["권총", "보호구", "의료 도구"] },
};
const STARTS = {
  fresh: { injury: 0, infection: 0, noise: 0, stamina: 100, mental: 100 },
  worn: { injury: 30, infection: 20, noise: 40, stamina: 70, mental: 80 },
};
const SCENARIOS = [
  { id: "fresh_empty", start: "fresh", loadout: "empty" },
  { id: "fresh_gear", start: "fresh", loadout: "gear" },
  { id: "worn_empty", start: "worn", loadout: "empty" },
];
const STRATEGIES = ["best", "worst", "random"];
const MAX_ACTIONS = 40;

// 시드 고정 PRNG (mulberry32). pickEncounterPatterns 의 weightedPick 이 Math.random 을 쓰므로 전역 교체.
function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function hashStr(s) { let h = 2166136261; for (const ch of s) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
const nativeRandom = Math.random;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function runOne(ev, scenario, strategy, rng) {
  Math.random = rng;
  const enc = encounters[ev.table];
  const enemy = enemies[enc.units[0].enemy_id];
  const archetype = String(enemy?.archetype ?? enc.units[0].enemy_id).toLowerCase();
  const isHumanThreat = archetype.includes("human") || archetype.includes("raider") || archetype.includes("survivor");
  const isBoss = !isHumanThreat && enc.threat_level === "boss";
  const basePressure = Number(enemy?.base_stats?.noise_response ?? enemy?.speed ?? enemy?.level ?? 12);
  const maxP = R.initialEncounterPressure(basePressure, isBoss);
  let threat = maxP;
  const st = { ...STARTS[scenario.start] };
  const loadout = LOADOUTS[scenario.loadout];
  const contextKey = `${ev.chapterId} ${ev.nodeId} ${ev.eventId} ${ev.table}`.toLowerCase();
  let observed = false;
  let actions = 0;
  let fatal = false;
  const used = {};
  while (threat > 0 && actions < MAX_ACTIONS) {
    const pressurePercent = clamp((threat / maxP) * 100, 0, 100);
    const ctx = { chapterId: ev.chapterId, enemyGroupId: ev.table, isBoss, isHumanThreat, observedBonus: observed ? 0.12 : 0, noise: st.noise, pressurePercent, injury: st.injury, infection: st.infection, loadout, stamina: st.stamina };
    const offered = R.ensureAffordableEncounterPatterns(R.pickEncounterPatterns(ev.chapterId, "encounter", observed, loadout, contextKey, st.injury, st.infection), st.stamina);
    const affordable = offered.filter((p) => R.canAffordEncounterPattern(p, st.stamina));
    if (affordable.length === 0) return { actions, unresolved: true, softlock: true, fatal, maxP, isBoss, used };
    let pick;
    if (strategy === "random") pick = affordable[Math.floor(rng() * affordable.length)];
    else {
      const scored = affordable.map((p) => ({ p, chance: R.resolvePatternChance(p, ctx) }));
      scored.sort((a, b) => (strategy === "best" ? b.chance - a.chance : a.chance - b.chance) || a.p.staminaCost - b.p.staminaCost);
      pick = scored[0].p;
    }
    const rolls = { outcome: rng(), relief: rng(), fatal: rng() };
    const res = R.resolveEncounterPattern(pick, ctx, rolls);
    used[pick.id] = (used[pick.id] ?? 0) + 1;
    threat = Math.max(0, Math.min(maxP * R.PRESSURE_OVERFLOW_RATIO, threat - res.pressureRelief));
    for (const [k, d] of Object.entries(res.statDeltas)) {
      if (!d) continue;
      if (k === "injury" || k === "infection") st[k] = clamp(st[k] + d, 0, 100);
      else if (k === "stamina" || k === "mental") st[k] = clamp(st[k] + d, 0, 100);
      else if (k === "noise") st[k] = clamp(st[k] + d, 0, 200);
    }
    if (pick.observedAfterUse && res.outcome !== "failure") observed = true;
    actions += 1;
    if (res.fatal) { fatal = true; break; }
  }
  return { actions, unresolved: threat > 0 && !fatal, softlock: false, fatal, maxP, isBoss, used };
}

const stat = (xs) => {
  const s = [...xs].sort((a, b) => a - b); const n = s.length; const mean = s.reduce((a, b) => a + b, 0) / n;
  const sd = Math.sqrt(s.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, n - 1));
  return { n, mean: +mean.toFixed(3), sd: +sd.toFixed(3), se: +(sd / Math.sqrt(n)).toFixed(4), median: s[Math.floor((n - 1) / 2)], p95: s[Math.ceil(n * 0.95) - 1], min: s[0], max: s[n - 1] };
};

// 결과: scenario -> table -> strategy -> {actions[], fatal, unresolved, events}
const raw = {};
for (const sc of SCENARIOS) {
  raw[sc.id] = {};
  for (const ev of battles) {
    for (const strat of STRATEGIES) {
      const slot = ((raw[sc.id][ev.table] ??= { isBoss: null, events: new Set(), strategies: {} }).strategies[strat] ??= { actions: [], actionsNoFatal: [], fatal: 0, unresolved: 0, softlock: 0, used: {} });
      raw[sc.id][ev.table].events.add(ev.eventId);
      for (let i = 0; i < RUNS; i += 1) {
        const rng = mulberry32(hashStr(`${sc.id}|${ev.eventId}|${strat}|${i}`));
        const r = runOne(ev, sc, strat, rng);
        raw[sc.id][ev.table].isBoss = r.isBoss;
        raw[sc.id][ev.table].maxP = r.maxP;
        slot.actions.push(r.actions);
        if (!r.fatal) slot.actionsNoFatal.push(r.actions);
        if (r.fatal) slot.fatal += 1;
        if (r.unresolved) slot.unresolved += 1;
        if (r.softlock) slot.softlock += 1;
        for (const [k, v] of Object.entries(r.used)) slot.used[k] = (slot.used[k] ?? 0) + v;
      }
    }
  }
}
Math.random = nativeRandom;

const summary = { schema: "r195m.row34.encounter-turns.v1", runsPerEvent: RUNS, maxActions: MAX_ACTIONS, seedScheme: "mulberry32(fnv1a(scenario|eventId|strategy|runIndex))", battles: battles.length, scenarios: {}, };
for (const sc of SCENARIOS) {
  const out = { start: STARTS[sc.start], loadout: sc.loadout, tables: {}, groups: {} };
  const groupActs = {}; // group -> strat -> actions[]
  for (const [table, v] of Object.entries(raw[sc.id])) {
    const row = { isBoss: v.isBoss, maxPressure: v.maxP, events: [...v.events], strategies: {} };
    for (const strat of STRATEGIES) {
      const s = v.strategies[strat];
      row.strategies[strat] = { ...stat(s.actions), fatalRate: +(s.fatal / s.actions.length).toFixed(4), unresolvedRate: +(s.unresolved / s.actions.length).toFixed(4), softlockRate: +(s.softlock / s.actions.length).toFixed(4), meanNoFatal: +(s.actionsNoFatal.reduce((a, b) => a + b, 0) / s.actionsNoFatal.length).toFixed(3), topPatterns: Object.entries(s.used).sort((a, b) => b[1] - a[1]).slice(0, 4) };
      const g = v.isBoss ? "boss" : "ordinary";
      ((groupActs[g] ??= {})[strat] ??= []).push(...s.actions);
    }
    const best = row.strategies.best, worst = row.strategies.worst;
    row.gapWorstMinusBest = +(worst.mean - best.mean).toFixed(3);
    row.gapSE = +Math.sqrt(worst.se ** 2 + best.se ** 2).toFixed(4);
    row.gapMedian = worst.median - best.median;
    row.gapNoFatal = +(worst.meanNoFatal - best.meanNoFatal).toFixed(3);
    row.gapPass = row.gapWorstMinusBest >= 2;
    out.tables[table] = row;
  }
  for (const [g, byStrat] of Object.entries(groupActs)) {
    out.groups[g] = {};
    for (const strat of STRATEGIES) out.groups[g][strat] = stat(byStrat[strat]);
    out.groups[g].gapWorstMinusBest = +(out.groups[g].worst.mean - out.groups[g].best.mean).toFixed(3);
  }
  summary.scenarios[sc.id] = out;
}
fs.writeFileSync(outFile, JSON.stringify(summary, null, 2));
for (const [sid, sc] of Object.entries(summary.scenarios)) {
  console.log(`== ${sid}`);
  for (const [t, r] of Object.entries(sc.tables)) console.log(`${t.padEnd(26)} ${r.isBoss ? "boss " : "ord  "} P=${r.maxPressure} best=${r.strategies.best.mean} worst=${r.strategies.worst.mean} random=${r.strategies.random.mean} gap=${r.gapWorstMinusBest} gapNoFatal=${r.gapNoFatal} (medianGap ${r.gapMedian}) fatal b/w ${r.strategies.best.fatalRate}/${r.strategies.worst.fatalRate} unres w ${r.strategies.worst.unresolvedRate}`);
  console.log(JSON.stringify(sc.groups));
}
