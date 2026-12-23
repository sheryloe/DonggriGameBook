// WI-17 gate: the part-boundary posture flags must be read somewhere.
//
//   node scripts/story/verify-part-boundary-postures.mjs
//
// Each part's ENTRY event records HOW the player arrived - which posture the
// previous part handed over. Thirteen flags across three boundaries:
//
//   EV_CH06_ENTRY  p2.handoff_{truth,compassion,underworld,neutral,standalone}
//   EV_CH11_ENTRY  p3.handoff_{official,broker,witness,standalone}
//   EV_CH16_ENTRY  p4.handoff_{evidence,reserve,sacrifice,standalone}
//
// All thirteen were write-only: the part recorded how you came in and then never
// looked at it again. They are now read at each part's late anchor (CH09 / CH14 /
// CH19), where the posture picks the option the anchor offers.
//
// Reading them in `conditions` IS the consumption - no new flag is minted for the
// occasion. Minting one would just move the orphan somewhere else, which is the
// failure mode that turned the theme-item cleanup into a P0.
//
// Every boundary keeps a standalone branch, so a player who skipped the earlier
// part still gets an option. The gate would catch a posture that can be recorded
// but never answered.
//
// Read-only.

import fs from 'node:fs';

const POSTURES = {
  'EV_CH06_ENTRY': ['p2.handoff_truth', 'p2.handoff_compassion', 'p2.handoff_underworld', 'p2.handoff_neutral', 'p2.handoff_standalone'],
  'EV_CH11_ENTRY': ['p3.handoff_official', 'p3.handoff_broker', 'p3.handoff_witness', 'p3.handoff_standalone'],
  'EV_CH16_ENTRY': ['p4.handoff_evidence', 'p4.handoff_reserve', 'p4.handoff_sacrifice', 'p4.handoff_standalone']
};

const strip = (s) => String(s).replace(/^!/, '').replace(/^flag:/, '').trim();

const writes = new Map();
const reads = new Map();
const all = Object.values(POSTURES).flat();
for (const f of all) { writes.set(f, []); reads.set(f, []); }

for (let i = 1; i <= 20; i += 1) {
  const cid = 'ch' + String(i).padStart(2, '0');
  const c = JSON.parse(fs.readFileSync(`private/content/data/chapters/${cid}.json`, 'utf8'));
  for (const e of c.events || []) {
    const effs = [...(e.on_enter_effects || []), ...((e.combat || {}).victory_effects || []), ...(e.on_complete_effects || [])];
    for (const ch of e.choices || []) effs.push(...(ch.effects || []));
    for (const f of effs) {
      if (f.op !== 'set_flag' && f.op !== 'clear_flag') continue;
      const k = strip(f.target);
      if (writes.has(k)) writes.get(k).push(`${cid}/${e.event_id}`);
    }
    const conds = [...(e.conditions || [])];
    for (const ch of e.choices || []) conds.push(...(ch.conditions || []));
    for (const cond of conds) {
      for (const atom of String(cond).split(/[|&]/)) {
        const k = strip(atom).replace(/(>=|<=|=|>|<).*$/, '').trim();
        if (reads.has(k)) reads.get(k).push(`${cid}/${e.event_id}`);
      }
    }
  }
}

let unread = 0;
let unwritten = 0;
console.log('posture                       written  read  verdict');
for (const [entry, flags] of Object.entries(POSTURES)) {
  console.log(`  ${entry}`);
  for (const f of flags) {
    const w = writes.get(f).length;
    const r = reads.get(f).length;
    let verdict = 'ok';
    if (!w) { verdict = 'NEVER WRITTEN'; unwritten += 1; }
    else if (!r) { verdict = 'WRITE-ONLY'; unread += 1; }
    console.log(`    ${f.padEnd(26)}${String(w).padStart(5)}${String(r).padStart(6)}  ${verdict}`);
  }
}
console.log(`\nWRITE-ONLY postures : ${unread}   (gate: must be 0)`);
console.log(`never written       : ${unwritten}   (gate: must be 0)`);
process.exit(unread + unwritten > 0 ? 1 : 0);
