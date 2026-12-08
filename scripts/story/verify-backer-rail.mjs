// WI-10 / WI-23 / U-3 / U-8 gate: does the backer rail reach an endpoint?
//
//   node scripts/story/verify-backer-rail.mjs
//
// Two clue paths were opened early and closed nowhere:
//   path A  p2_selection_prefix_clue   written CH02, read 0
//   path B  p1_blockade_bureau_named   named by canon, written 0
//
// Both terminate at CH08 「잠긴 인장실」, where the counterfeit pass is laid over
// the official seal set. That is also the pass's only spend site (canon 3-7) and
// the single exception to "spending does not consume the item".
//
// A separate strand runs to the CH19 anchor: who owned the weighting (CH12) and
// who signed the open order (CH17). canon named both as inputs to EV_CH19_ANCHOR
// and neither was written by any chapter, so producer and consumer went in together.
//
// WHAT THIS RAIL MUST NOT DO: Baek Dohyeong ends in CH02 as a reseller (approval
// lock D2). Wiring his disposition into the Cha Munsik confrontation would promote
// him to the backer rail and break "the institution is the backer, and no
// individual sits above it". So CH05 names the BUREAU, not a person, and D-09
// keeps the log anonymous until CH19. The check below asserts that separation.
//
// Read-only.

import fs from 'node:fs';

const CH = Array.from({ length: 20 }, (_, i) => 'ch' + String(i + 1).padStart(2, '0'));
const strip = (s) => String(s).replace(/^!/, '').replace(/^flag:/, '').replace(/^item:/, '').trim();

const writes = new Map();
const reads = new Map();
const note = (m, k, cid) => { if (!m.has(k)) m.set(k, new Set()); m.get(k).add(cid); };

for (const cid of CH) {
  const c = JSON.parse(fs.readFileSync(`private/content/data/chapters/${cid}.json`, 'utf8'));
  for (const e of c.events || []) {
    const effs = [...(e.on_enter_effects || []), ...((e.combat || {}).victory_effects || []), ...(e.on_complete_effects || [])];
    for (const ch of e.choices || []) effs.push(...(ch.effects || []));
    for (const f of effs) {
      if (f.op !== 'set_flag' && f.op !== 'clear_flag') continue;
      note(writes, strip(f.target), cid);
    }
    const conds = [...(e.conditions || [])];
    for (const ch of e.choices || []) conds.push(...(ch.conditions || []));
    for (const cond of conds) {
      for (const atom of String(cond).split(/[|&]/)) {
        note(reads, strip(atom).replace(/(>=|<=|=|>|<).*$/, '').trim(), cid);
      }
    }
  }
}

const RAIL = [
  { flag: 'p2_selection_prefix_clue', from: 'ch02', to: 'ch08', what: 'path A - the selection prefix' },
  { flag: 'p1_blockade_bureau_named', from: 'ch05', to: 'ch08', what: 'path B - the issuing bureau (a bureau, never a person)' },
  { flag: 'p2.ch08_seal_crosscheck', from: 'ch08', to: 'ch10', what: 'the seal room result re-read at the manifest' },
  { flag: 'p2.ch08_prefix_owner_traced', from: 'ch08', to: 'ch19', what: 'both clues together trace the form owner' },
  { flag: 'p3.ch12_weighting_owner_named', from: 'ch12', to: 'ch19', what: 'who put the weighting in' },
  { flag: 'p4.ch17_signed_open_order', from: 'ch17', to: 'ch19', what: 'who signed the opening order' },
  { flag: 'p4.ch19_price_of_pass_named', from: 'ch19', to: null, what: 'the price of one pass, named' }
];

let broken = 0;
console.log('flag                             written  read   verdict');
for (const r of RAIL) {
  const w = writes.get(r.flag);
  const rd = reads.get(r.flag);
  const problems = [];
  if (!w || !w.has(r.from)) problems.push(`not written in ${r.from}`);
  if (r.to && (!rd || !rd.has(r.to))) problems.push(`not read in ${r.to}`);
  if (problems.length) broken += 1;
  console.log(`${r.flag.padEnd(32)}${[...(w ?? [])].join(',').padEnd(9)}${[...(rd ?? [])].join(',').padEnd(6)} ${problems.length ? 'BROKEN: ' + problems.join('; ') : 'ok'}`);
  if (problems.length) console.log(`    ${r.what}`);
}

// The separation the rail depends on.
const BAEK = ['baek_dohyeong_detained', 'baek_dohyeong_expelled', 'baek_dohyeong_resolved_p1', 'baek_dohyeong_network_disabled', 'baek_forge_destroyed', 'baek_ledger_seized'];
const leaked = BAEK.filter((f) => [...(reads.get(f) ?? [])].some((cid) => ['ch19', 'ch20'].includes(cid)));
console.log(`\nBaek flags read in CH19/CH20 : ${leaked.length}   (gate: must be 0 - approval lock D2)`);
leaked.forEach((f) => console.log('  ' + f));

console.log(`BROKEN rail links            : ${broken}   (gate: must be 0)`);
process.exit(broken + leaked.length > 0 ? 1 : 0);
