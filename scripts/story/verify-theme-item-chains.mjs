// WI-51 gate: the seven theme items must be obtainable AND spendable.
//
//   node scripts/story/verify-theme-item-chains.mjs
//
// These seven carry the "holding the list in your hands" chain
// (V1_QUEST_ITEM_BIBLE section 3). They are deliberately kept out of every loot
// table so they arrive only in named scenes.
//
// THE TRAP THIS GATE EXISTS FOR: taking them out of loot and wiring the scenes
// are two halves of ONE change. WI-45 did the first half; for a while four of
// them existed with no acquisition path anywhere - previously they dropped at
// the wrong time, then they did not drop at all. Removing a bad source without
// adding the good one trades one defect for a worse one, because the second
// failure is invisible: nothing errors, the item simply never appears.
//
// CHECK 1  never in a loot table
// CHECK 2  at least one grant_item somewhere
// CHECK 3  at least one condition reads it (a spend site)
//
// Section 3 rule 4: spending does NOT remove the item - the flag is the record.
// itm_counterfeit_quarantine_pass is the single exception and its spend site is
// CH08, deliberately deferred to WI-48 so CH08 is opened once, not twice.
//
// Read-only.

import fs from 'node:fs';

const THEME = [
  'itm_family_registry_stub', 'itm_witness_audio_capsule', 'itm_quarantine_transfer_slip',
  'itm_relief_allocation_log', 'itm_gate_priority_band', 'itm_relay_core_seal',
  'itm_counterfeit_quarantine_pass'
];
const DEFERRED_SPEND = new Set(['itm_counterfeit_quarantine_pass']); // WI-48 / CH08

const loot = JSON.parse(fs.readFileSync('private/content/data/loot_tables.json', 'utf8'));
const looted = new Set(loot.loot_tables.flatMap((t) => (t.entries || []).map((e) => e.item_id)));

const grants = new Map(THEME.map((i) => [i, []]));
const spends = new Map(THEME.map((i) => [i, []]));

for (let i = 1; i <= 20; i += 1) {
  const cid = 'ch' + String(i).padStart(2, '0');
  const c = JSON.parse(fs.readFileSync(`private/content/data/chapters/${cid}.json`, 'utf8'));
  for (const e of c.events || []) {
    const effs = [...(e.on_enter_effects || []), ...((e.combat || {}).victory_effects || []), ...(e.on_complete_effects || [])];
    for (const ch of e.choices || []) effs.push(...(ch.effects || []));
    for (const f of effs) {
      if (f.op !== 'grant_item') continue;
      const t = String(f.target || '').replace(/^item:/, '');
      if (grants.has(t)) grants.get(t).push(`${cid}/${e.event_id}`);
    }
    const conds = [...(e.conditions || [])];
    for (const ch of e.choices || []) conds.push(...(ch.conditions || []));
    for (const cond of conds) {
      for (const it of THEME) if (String(cond).includes(it)) spends.get(it).push(`${cid}/${e.event_id}`);
    }
  }
}

let fail = 0;
console.log('item                             loot  grant  spend  verdict');
for (const it of THEME) {
  const g = grants.get(it).length;
  const s = spends.get(it).length;
  const inLoot = looted.has(it);
  const problems = [];
  if (inLoot) problems.push('IN LOOT');
  if (!g) problems.push('NO SOURCE');
  if (!s && !DEFERRED_SPEND.has(it)) problems.push('NO SPEND');
  if (problems.length) fail += 1;
  const verdict = problems.length ? problems.join(' + ')
    : (DEFERRED_SPEND.has(it) && !s ? 'ok (spend deferred to WI-48)' : 'ok');
  console.log(`${it.padEnd(33)}${(inLoot ? 'yes' : 'no').padStart(4)}${String(g).padStart(7)}${String(s).padStart(7)}  ${verdict}`);
}
console.log(`\nbroken chains : ${fail}   (gate: must be 0)`);
process.exit(fail > 0 ? 1 : 0);
