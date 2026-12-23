// WI-33 gate: which flags are actually dead?
//
//   node scripts/story/verify-flag-surfaces.mjs
//   node scripts/story/verify-flag-surfaces.mjs --list-orphans
//
// The same question was answered 393, 325 and 286 by three separate passes. The
// number moved because nobody pinned the surfaces first. This file IS the
// definition; change it deliberately or the count drifts again.
//
// WRITE - a flag is set or cleared. `op` must be set_flag or clear_flag.
//   events[].choices[].effects[]
//   events[].on_enter_effects[]
//   events[].combat.victory_effects[]
//   events[].on_complete_effects[]
//   (on_exit_effects exists in the type but no event carries one)
//
// READ - a flag gates something.
//   events[].conditions[]
//   events[].choices[].conditions[]
//   objectives[].complete_when[]
//   ending_matrix[].conditions[]
//   quest_tracks[].unlock_when[]
//   nodes[].connections[].requires[]
//   events[].on_enter_effects[].meta.if
//   events[].choices[].effects[].meta.if
//
// NOT a surface, though a naive scan catches them:
//   nodes[].revisit_rule                 - "always" / "after_event_clear"
//   quest_tracks[].player_surface.payoff_witness_refs[]  - event ids
//   events[].presentation.widget_overrides[]             - widget names
//   events[].choices[].choice_id                         - identifiers
//   carryover_keys[]                                     - stat keys
//
// CODE - prod code that reads a flag. Template literals matter here:
// `part1_evidence_ch0${chapter}` never matches a plain grep, and those four
// flags gate four of the five P1 endings. A flag referenced only by code still
// counts as read.
//
// Read-only.

import fs from 'node:fs';
import path from 'node:path';

const LIST = process.argv.includes('--list-orphans');
const CH = Array.from({ length: 20 }, (_, i) => 'ch' + String(i + 1).padStart(2, '0'));
const load = (c) => JSON.parse(fs.readFileSync(`private/content/data/chapters/${c}.json`, 'utf8'));

const strip = (s) => String(s).replace(/^!/, '').replace(/^flag:/, '').trim();
// A condition is an AND-term; `|` splits OR; each atom may compare.
function flagsIn(cond) {
  const out = [];
  for (const atom of String(cond).split('|')) {
    const a = atom.trim();
    if (!/^!?flag:/.test(a)) continue;
    out.push(strip(a).replace(/(>=|<=|=|>|<).*$/, '').trim());
  }
  return out;
}

const writes = new Map(); // flag -> Set(chapter)
const reads = new Map();
const add = (m, f, cid) => { if (!m.has(f)) m.set(f, new Set()); m.get(f).add(cid); };

for (const cid of CH) {
  const c = load(cid);

  const writeEffects = [];
  for (const e of c.events || []) {
    writeEffects.push(...(e.on_enter_effects || []), ...((e.combat || {}).victory_effects || []), ...(e.on_complete_effects || []));
    for (const ch of e.choices || []) writeEffects.push(...(ch.effects || []));
  }
  for (const eff of writeEffects) {
    if (eff.op !== 'set_flag' && eff.op !== 'clear_flag') continue;
    add(writes, strip(eff.target), cid);
  }

  const readConds = [];
  for (const e of c.events || []) {
    readConds.push(...(e.conditions || []));
    for (const eff of e.on_enter_effects || []) if (eff.meta?.if) readConds.push(eff.meta.if);
    for (const ch of e.choices || []) {
      readConds.push(...(ch.conditions || []));
      for (const eff of ch.effects || []) if (eff.meta?.if) readConds.push(eff.meta.if);
    }
  }
  for (const o of c.objectives || []) readConds.push(...(o.complete_when || []));
  for (const m of c.ending_matrix || []) readConds.push(...(m.conditions || []));
  for (const q of c.quest_tracks || []) readConds.push(...(q.unlock_when || []));
  for (const n of c.nodes || []) for (const cn of n.connections || []) readConds.push(...(cn.requires || []));
  for (const cond of readConds) for (const f of flagsIn(cond)) add(reads, f, cid);
}

// --- code consumers ------------------------------------------------------
const codeText = [];
const walkDir = (dir) => {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) { if (ent.name !== 'node_modules') walkDir(p); }
    else if (/\.(ts|tsx)$/.test(ent.name)) codeText.push(fs.readFileSync(p, 'utf8'));
  }
};
for (const d of ['packages', 'apps']) if (fs.existsSync(d)) walkDir(d);
const code = codeText.join('\n');
// Template literals such as `part1_evidence_ch0${chapter}` become a prefix probe.
const codeReads = new Set();
for (const f of writes.keys()) {
  if (code.includes(f)) { codeReads.add(f); continue; }
  // A trailing-digit flag may be assembled by a template literal. Peel digits off
  // the end one at a time and probe every prefix: `part1_evidence_ch0${chapter}`
  // needs the prefix 'part1_evidence_ch0', not 'part1_evidence_ch'.
  const digits = f.match(/(\d+)$/);
  if (!digits) continue;
  for (let keep = 0; keep < digits[1].length; keep += 1) {
    const prefix = f.slice(0, f.length - digits[1].length + keep);
    if (code.includes(prefix + '${')) { codeReads.add(f); break; }
  }
}

const all = [...writes.keys()];
const orphans = all.filter((f) => !reads.has(f) && !codeReads.has(f));
const dataRead = all.filter((f) => reads.has(f));
const codeOnly = all.filter((f) => !reads.has(f) && codeReads.has(f));
const crossChapter = dataRead.filter((f) => [...reads.get(f)].some((c) => !writes.get(f).has(c)));

console.log(`flags written            : ${all.length}`);
console.log(`  read in data           : ${dataRead.length}`);
console.log(`  read only by prod code : ${codeOnly.length}`);
console.log(`  ORPHAN (neither)       : ${orphans.length}   ${(orphans.length / all.length * 100).toFixed(1)}%`);
console.log(`  read in another chapter: ${crossChapter.length}`);

if (codeOnly.length) {
  console.log('\ncode-only (never delete - a plain grep misses these):');
  codeOnly.sort().forEach((f) => console.log('  ' + f));
}
if (LIST) {
  console.log('\norphans:');
  orphans.sort().forEach((f) => console.log(`  ${f}  <- ${[...writes.get(f)].join(',')}`));
}
