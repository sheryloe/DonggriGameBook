// A condition may only use the operators the engine that reads it understands.
//
//   node scripts/story/verify-condition-grammar.mjs
//   node scripts/story/verify-condition-grammar.mjs --table
//
// Two engines read this data and they do not share a grammar, and neither do the
// surfaces inside one engine. `&` is split by the EFFECT GUARD in both engines and
// by neither engine's condition evaluator - so the same string means AND in one
// field and is a single unparsable key in the field next to it, where it evaluates
// to false forever and says nothing.
//
//                       |          &
//   P1  conditions      |  yes    no      apps/part1/src/engine/conditions.ts:86
//   P1  effect meta.if  |  yes*   yes     effectConditions.ts:14, * via checkConditions
//   RT  conditions      |  yes    no      packages/.../requirements.ts:24
//   RT  effect meta.if  |  yes*   yes     requirements.ts:324, * via evaluateCondition
//
// Nothing is broken today: all ten `&` conditions are ch20 effect guards, which is
// the one place that splits them. That is the point. They are fine BY ACCIDENT of
// where they were written, and the next author to put one in a choice condition
// gets a silent permanent false - the same shape as the josa rule that passed
// because the common adverbs happened to have batchim stems.
//
// The matrix is read from the engine source, not hardcoded: if someone teaches an
// evaluator a new operator, this gate follows without being edited. A hardcoded
// table would be one more list to fall behind (canon §8-19).
//
// Read-only.

import fs from 'node:fs';

const TABLE = process.argv.includes('--table');

const SRC = {
  p1_condition: 'apps/part1/src/engine/conditions.ts',
  p1_guard: 'apps/part1/src/engine/effectConditions.ts',
  rt_condition: 'packages/app-runtime/src/engine/requirements.ts',
  rt_guard: 'packages/app-runtime/src/engine/requirements.ts'
};

// Does this source split on the operator? Read it rather than assume it.
const splitsOn = (text, op, scope) => {
  const body = scope ? (text.slice(text.indexOf(scope)).split('\n').slice(0, 40).join('\n')) : text;
  return body.includes(`split("${op}")`) || body.includes(`split('${op}')`);
};

const read = (p) => (fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '');
const p1c = read(SRC.p1_condition);
const p1g = read(SRC.p1_guard);
const rt = read(SRC.rt_condition);

// An evaluator that DELEGATES inherits what it delegates to. P1's effect guard
// splits `&` itself and then hands the parts to checkConditions, which splits `|`
// - so reading effectConditions.ts alone printed |=X for a surface that supports
// it. The table was wrong on a row nothing currently violates, which is the worst
// kind of wrong: a person reads it and writes to it.
const delegatesTo = (text, fn) => text.includes(`${fn}(`) || text.includes(`${fn} (`);

const p1Cond = { or: splitsOn(p1c, '|'), and: splitsOn(p1c, '&') };
const rtCond = { or: splitsOn(rt, '|', 'function splitDisjunction'), and: splitsOn(rt, '&', 'function splitDisjunction') };

const GRAMMAR = {
  'P1 conditions': p1Cond,
  'P1 effect meta.if': {
    or: splitsOn(p1g, '|') || (delegatesTo(p1g, 'checkConditions') && p1Cond.or),
    and: splitsOn(p1g, '&')
  },
  'RT conditions': rtCond,
  'RT effect meta.if': {
    or: splitsOn(rt, '|', 'export function evaluateEffectGuard') || (rt.includes('evaluateCondition(term') && rtCond.or),
    and: splitsOn(rt, '&', 'export function evaluateEffectGuard')
  }
};

// which engine reads a chapter, and which grammar row a surface uses
const engineOf = (cid) => (Number(cid.slice(2)) <= 5 ? 'P1' : 'RT');
const GUARD_SURFACES = new Set(['choice.effect.meta.if', 'on_enter_effects.meta.if', 'on_complete_effects.meta.if', 'victory.meta.if']);

const violations = [];
let scanned = 0;

for (let i = 1; i <= 20; i += 1) {
  const cid = `ch${String(i).padStart(2, '0')}`;
  const doc = JSON.parse(fs.readFileSync(`private/content/data/chapters/${cid}.json`, 'utf8'));
  const engine = engineOf(cid);

  const check = (surface, where, cond) => {
    const text = String(cond ?? '');
    if (!text.trim()) return;
    scanned += 1;
    const row = GRAMMAR[`${engine} ${GUARD_SURFACES.has(surface) ? 'effect meta.if' : 'conditions'}`];
    if (text.includes('&') && !row.and) {
      violations.push(`${cid}/${where}  ${surface}  「${text.slice(0, 56)}」  ← ${engine} 의 이 표면은 & 를 쪼개지 않는다 (영구 false)`);
    }
    if (text.includes('|') && !row.or) {
      violations.push(`${cid}/${where}  ${surface}  「${text.slice(0, 56)}」  ← ${engine} 의 이 표면은 | 를 쪼개지 않는다`);
    }
  };

  for (const ev of doc.events ?? []) {
    for (const c of ev.conditions ?? []) check('event.conditions', ev.event_id, c);
    for (const ch of ev.choices ?? []) {
      for (const c of ch.conditions ?? []) check('choice.conditions', `${ev.event_id}/${ch.choice_id}`, c);
      for (const f of ch.effects ?? []) if (f.meta?.if) check('choice.effect.meta.if', `${ev.event_id}/${ch.choice_id}`, f.meta.if);
    }
    for (const b of ['on_enter_effects', 'on_complete_effects']) {
      for (const f of ev[b] ?? []) if (f.meta?.if) check(`${b}.meta.if`, ev.event_id, f.meta.if);
    }
    for (const f of ev.combat?.victory_effects ?? []) if (f.meta?.if) check('victory.meta.if', ev.event_id, f.meta.if);
  }
  for (const n of doc.nodes ?? []) for (const c of n.connections ?? []) for (const r of c.requires ?? []) check('connection.requires', n.node_id, r);
  for (const o of doc.objectives ?? []) if (o.complete_when) check('objective.complete_when', o.objective_id ?? '?', o.complete_when);
  for (const q of doc.quest_tracks ?? []) if (q.unlock_when) check('quest.unlock_when', q.quest_track_id ?? '?', q.unlock_when);
}

// A node's declared type must agree with its tags and with what it actually
// contains. Two nodes disagreed and each disagreed in the opposite direction:
// ch14/CH14_N05 kept tags[boss] after canon §8-21 took the boss away (WI-71 moved
// node_type and the tag stayed - 「한 단위로 옮긴다」 reached further than I did),
// and ch04/MJ-05 was typed danger while holding EV_CH04_BOSS_PICKER. The label
// and the thing have to be checked against each other in both directions.
// An event belongs to ONE node. Two did not - EV_CH18_BOSS and EV_CH18_RESULT sat
// in both CH18_N05 and CH18_N06, which is also why ch18 is the only six-node
// chapter: N06 was added and the events were copied rather than moved.
//
// That pair is why CH18_N05 read as a type mismatch, and why raising its type
// would have been the wrong fix - it would have produced two boss nodes. When the
// substance is split across two places, the label cannot be made to match either
// of them (canon §8-24).
// Two choices of one event may share a label ONLY if they can never be offered
// together. EV_CH14_ACTION_A and EV_CH15_ACTION_B each carry the same label twice,
// and that is deliberate: the conditions are exact complements (flag:X / !flag:X),
// so the player sees one action whose scene depends on what they already know
// (WI-62). Deleting the "duplicate" would delete a branch.
//
// So the check is not "same label twice" - it is "same label twice AND both can be
// offered". Exclusivity is read from the conditions, not assumed from intent.
const dupLabels = [];
const isComplement = (a, b) => {
  const norm = (c) => (c ?? []).map((x) => String(x).trim()).sort().join('|');
  const A = norm(a);
  const B = norm(b);
  if (!A || !B) return false;
  return A === `!${B}` || B === `!${A}`;
};

const dualOwned = [];
const typeTagMismatch = [];
for (let i = 1; i <= 20; i += 1) {
  const cid = `ch${String(i).padStart(2, '0')}`;
  const doc = JSON.parse(fs.readFileSync(`private/content/data/chapters/${cid}.json`, 'utf8'));
  const bossEvents = new Set((doc.events ?? []).filter((e) => e.combat?.boss_id).map((e) => e.event_id));
  const owner = new Map();
  for (const n of doc.nodes ?? []) for (const id of n.event_ids ?? []) owner.set(id, [...(owner.get(id) ?? []), n.node_id]);
  for (const [id, nodes] of owner) if (nodes.length > 1) dualOwned.push(`${cid}/${id}  <- ${nodes.join(' + ')}`);

  for (const ev of doc.events ?? []) {
    const byLabel = new Map();
    for (const ch of ev.choices ?? []) {
      const key = String(ch.label ?? '').trim();
      if (!key) continue;
      if (!byLabel.has(key)) byLabel.set(key, []);
      byLabel.get(key).push(ch);
    }
    for (const [label, list] of byLabel) {
      if (list.length < 2) continue;
      const exclusive = list.every((a, i) => list.every((b, j) => i === j || isComplement(a.conditions, b.conditions)));
      if (exclusive) continue;
      dupLabels.push(`${cid}/${ev.event_id}  「${label.slice(0, 34)}」 ×${list.length}  (조건이 배타가 아니라 둘 다 열린다)`);
    }
  }
  for (const n of doc.nodes ?? []) {
    const tags = (n.tags ?? []).map(String);
    const type = String(n.node_type ?? '');
    const holdsBoss = (n.event_ids ?? []).some((id) => bossEvents.has(id));
    if (tags.includes('boss') !== (type === 'boss')) typeTagMismatch.push(`${cid}/${n.node_id}  node_type=${type} · tags=[${tags.join(' ')}]`);
    else if (holdsBoss !== (type === 'boss')) typeTagMismatch.push(`${cid}/${n.node_id}  node_type=${type} · 실제 보스전 ${holdsBoss ? '있음' : '없음'}`);
  }
}

console.log('조건 문법 대 엔진 지원');
if (TABLE) {
  for (const [row, g] of Object.entries(GRAMMAR)) console.log(`  ${row.padEnd(20)} |=${g.or ? 'O' : 'X'}  &=${g.and ? 'O' : 'X'}`);
}
console.log(`  검사한 조건        : ${scanned}`);
console.log(`  엔진이 모르는 문법 : ${violations.length}   (gate: must be 0)`);
violations.forEach((v) => console.log('    ' + v));

// A grammar read from source that came back empty would pass everything silently.
const selfTest = Object.values(GRAMMAR).some((g) => g.or) && GRAMMAR['RT effect meta.if'].and;
console.log(`  문법표 자체검사    : ${selfTest ? 'ok' : '실패 - 엔진 소스에서 문법을 읽지 못했다'}`);
console.log(`  한 이벤트가 두 노드에    : ${dualOwned.length}   (gate: must be 0)`);
dualOwned.forEach((m) => console.log('    ' + m));
console.log(`  같은 라벨이 동시에 열림  : ${dupLabels.length}   (gate: must be 0 - 조건이 여집합이면 정상)`);
dupLabels.forEach((m) => console.log('    ' + m));
console.log(`  node_type 과 실체 불일치 : ${typeTagMismatch.length}   (gate: must be 0)`);
typeTagMismatch.forEach((m) => console.log('    ' + m));
process.exit(violations.length === 0 && selfTest && typeTagMismatch.length === 0 && dualOwned.length === 0 && dupLabels.length === 0 ? 0 : 1);
