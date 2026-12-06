// WI-17 gate: do the flags that cross a part boundary get read on the far side?
//
//   node scripts/story/verify-lineage-consumption.mjs
//
// TWO SURFACES, AND THAT IS THE WHOLE LESSON HERE. A first pass measured only
// chapter JSON conditions and reported 11 of 12 lineage flags as dead. Four of
// them were not dead at all - they are read by the Part 1 axis formulas in
// campaignHandoff.ts (derivePart1CampaignAxes), which is code, not data:
//
//     record = ... + (baek_ledger_seized AND p2_selection_prefix_clue)
//     rescue = ... + ch05_kim_ara_alive + rescued_writer
//     debt   = ... + left_writer + ...
//
// Same failure as the 393-orphan-flag count and the choiceless-combat finding:
// the thing was not missing, it was in the other layer. So this gate reads both
// and labels which surface answered.
//
// DATA  - conditions in any chapter after the flag's origin part.
// CODE  - packages/app-runtime + apps, including template-literal assembly.
//
// A flag read ONLY by an axis formula is not a defect: the axis is a real
// consumer and it reaches the endings. It is reported separately so nobody
// "fixes" it by inventing a second consumer and double-counting the same fact.
//
// Read-only.

import fs from 'node:fs';
import path from 'node:path';

const LINEAGE_FLAGS = [
  'ch05_kim_ara_alive', 'part1_evidence_bundle_complete', 'part1_hidden_evidence_ch05',
  'rescued_writer', 'left_writer', 'baek_dohyeong_network_disabled',
  'baek_dohyeong_resolved_p1', 'baek_dohyeong_detained', 'baek_dohyeong_expelled',
  'baek_ledger_seized', 'baek_forge_destroyed', 'p2_selection_prefix_clue'
];

// Not every carried flag is supposed to be read.
//
// DEGENERATE - the flag cannot discriminate anything. Every CH02 resolution path
//   (ch02_ledger_take, ch02_ledger_skip, EV_CH02_PIER_BARGAIN) sets
//   network_disabled and resolved_p1, and NR-06/NR-07 are reachable only through
//   NR-04 or NR-05, so one of those paths always runs. Past CH02 they are
//   constants. Giving a constant a "consumer" can only produce an always-true
//   condition. They are the data form of approval lock D2 ("Baek is resolved in
//   CH02"), not a defect.
// ALIAS - expelled and forge_destroyed are set by exactly the same paths, so
//   they are coextensive. CH10's reader keys off forge_destroyed because what
//   the reader scans is the object, not the person's disposition. Reading both
//   would count one branch twice - the same double-counting that got
//   !ch05_kim_ara_alive removed from the debt axis.
const DEGENERATE = new Set(['baek_dohyeong_network_disabled', 'baek_dohyeong_resolved_p1']);
const ALIAS = new Map([['baek_dohyeong_expelled', 'baek_forge_destroyed']]);

const load = (c) => JSON.parse(fs.readFileSync(`private/content/data/chapters/${c}.json`, 'utf8'));

// conditions in ch06..ch20 (the far side of the P1 boundary)
const dataReads = new Map(LINEAGE_FLAGS.map((f) => [f, []]));
for (let i = 6; i <= 20; i += 1) {
  const cid = 'ch' + String(i).padStart(2, '0');
  const c = load(cid);
  const conds = [];
  for (const e of c.events || []) {
    conds.push(...(e.conditions || []).map((x) => [x, e.event_id]));
    for (const ch of e.choices || []) conds.push(...(ch.conditions || []).map((x) => [x, ch.choice_id]));
    for (const eff of e.on_enter_effects || []) if (eff.meta?.if) conds.push([eff.meta.if, e.event_id + ':guard']);
    for (const ch of e.choices || []) for (const eff of ch.effects || []) if (eff.meta?.if) conds.push([eff.meta.if, ch.choice_id + ':guard']);
  }
  for (const m of c.ending_matrix || []) conds.push(...(m.conditions || []).map((x) => [x, 'ending:' + m.ending_id]));
  for (const o of c.objectives || []) conds.push(...(o.complete_when || []).map((x) => [x, 'objective']));
  for (const q of c.quest_tracks || []) conds.push(...(q.unlock_when || []).map((x) => [x, 'quest']));
  for (const n of c.nodes || []) for (const cn of n.connections || []) conds.push(...(cn.requires || []).map((x) => [x, 'node:' + n.node_id]));
  for (const [cond, where] of conds) {
    for (const f of LINEAGE_FLAGS) if (String(cond).includes(f)) dataReads.get(f).push(`${cid}/${where}`);
  }
}

// CODE SURFACES - three different things look alike in a plain grep:
//
//   apps/part1/src/utils/campaignHandoff.ts   TRANSPORT. `x: Boolean(state.flags.x)`
//                                             copies the flag into the payload. It
//                                             makes the flag travel; it consumes
//                                             nothing. Counting it as a consumer
//                                             makes every carried flag look alive.
//   apps/part1/src/utils/relationshipLedger.ts  P1-INTERNAL. A real read, but it
//                                             happens before the boundary, so it
//                                             does not answer "is this read on the
//                                             far side".
//   packages/app-runtime/src/services/campaignHandoff.ts  FAR SIDE. The axis
//                                             formulas. This is what WI-17 asks about.
const read = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '');
const FAR = read('packages/app-runtime/src/services/campaignHandoff.ts');
const P1_INTERNAL = read('apps/part1/src/utils/relationshipLedger.ts');

// Deliberately NOT a regex: a heredoc-authored `\b` collapses to a literal
// backspace inside a template literal and the pattern then matches nothing,
// silently reporting every flag as dead.
const countIn = (text, needle) => text.split(needle).length - 1;
// The allowlist in the far-side file is a bare string, not `flags.x`, so it does
// not count - only an actual property read does.
const farReads = new Map(LINEAGE_FLAGS.map((f) => [f, countIn(FAR, 'flags.' + f)]));
const p1Reads = new Map(LINEAGE_FLAGS.map((f) => [f, countIn(P1_INTERNAL, 'flags.' + f)]));

let dead = 0;
let axisOnly = 0;
let excused = 0;
console.log('flag                             data  axis   p1  verdict');
for (const f of LINEAGE_FLAGS) {
  const d = dataReads.get(f).length;
  const a = farReads.get(f);
  const p1 = p1Reads.get(f);
  let verdict;
  if (DEGENERATE.has(f)) { verdict = 'DEGENERATE - always true past CH02'; excused += 1; }
  else if (ALIAS.has(f)) { verdict = `ALIAS of ${ALIAS.get(f)} - read that one`; excused += 1; }
  else if (d && a) verdict = 'CONSUMED (data + axis)';
  else if (d) verdict = 'CONSUMED (chapter data)';
  else if (a) { verdict = 'CONSUMED (axis term only)'; axisOnly += 1; }
  else { verdict = p1 ? 'DEAD past P1 (p1-internal only)' : 'DEAD'; dead += 1; }
  console.log(`${f.padEnd(33)}${String(d).padStart(4)}${String(a).padStart(6)}${String(p1).padStart(5)}  ${verdict}`);
}
console.log(`
DEAD past the P1 boundary : ${dead}   (gate: must be 0)`);
console.log(`read only by an axis term : ${axisOnly}   (not a defect)`);
console.log(`degenerate / alias        : ${excused}   (excused by design - see header)`);
process.exit(dead > 0 ? 1 : 0);
