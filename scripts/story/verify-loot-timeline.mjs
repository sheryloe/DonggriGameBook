// WI-45 gate: can an item drop before it exists in the story?
//
//   node scripts/story/verify-loot-timeline.mjs
//   node scripts/story/verify-loot-timeline.mjs --list-unlooted
//
// Twenty chapters shared six loot tables:
//   lt_global_basic_office -> CH01-05 AND CH16-20
//   lt_ch04_logistics      -> CH04    AND CH06-10
//   lt_ch05_server         -> CH05    AND CH11-15
// Late-chapter items were appended to early-chapter tables so the late chapters
// that reuse them would have something to drop - which also handed them to the
// player in CH01. The CH20 relay seal came out of a CH05 server room.
//
// Fixed by splitting per part (lt_p2_logistics / lt_p3_server / lt_p4_office)
// rather than by gating entries: the loot resolver has no entry-level condition
// (rewards.ts:347 grantLoot just rolls the table), so a gate could not be
// expressed in data.
//
// CHECK 1  no entry may appear in a table whose earliest use precedes the item's
//          introduced_in.
// CHECK 2  the seven theme items never appear in ANY loot table. They are the
//          "holding the list in your hands" chain and are granted by named
//          scenes only (V1_QUEST_ITEM_BIBLE section 3).
// CHECK 3  (informational) items now in no table at all - the split can strand
//          an item, and stranding one silently would trade one defect for another.
//
// Read-only.

import fs from 'node:fs';

const THEME = new Set([
  'itm_family_registry_stub', 'itm_witness_audio_capsule', 'itm_quarantine_transfer_slip',
  'itm_relief_allocation_log', 'itm_gate_priority_band', 'itm_relay_core_seal',
  'itm_counterfeit_quarantine_pass'
]);

const items = JSON.parse(fs.readFileSync('private/content/data/inventory.items.json', 'utf8')).items || [];
const introOf = new Map(items.map((i) => [i.item_id, Number((String(i.introduced_in).match(/CH(\d+)/) || [])[1] || 0)]));
const loot = JSON.parse(fs.readFileSync('private/content/data/loot_tables.json', 'utf8'));
const tables = new Map(loot.loot_tables.map((t) => [t.loot_table_id, t]));

// which chapters use which table
const usedIn = new Map();
for (let i = 1; i <= 20; i += 1) {
  const cid = 'ch' + String(i).padStart(2, '0');
  const raw = fs.readFileSync(`private/content/data/chapters/${cid}.json`, 'utf8');
  for (const id of tables.keys()) {
    if (raw.includes(id)) {
      if (!usedIn.has(id)) usedIn.set(id, new Set());
      usedIn.get(id).add(i);
    }
  }
}

const travel = [];
const themeLeak = [];
for (const [id, t] of tables) {
  const chs = usedIn.get(id);
  if (!chs || !chs.size) continue;
  const first = Math.min(...chs);
  for (const e of t.entries || []) {
    if (THEME.has(e.item_id)) themeLeak.push(`${id} <- ${e.item_id}`);
    const ic = introOf.get(e.item_id) || 0;
    if (ic > first) travel.push(`${id} (first used ch${first}) <- ${e.item_id} introduced CH${ic}`);
  }
}

const looted = new Set(loot.loot_tables.flatMap((t) => (t.entries || []).map((e) => e.item_id)));
const unlooted = items.map((i) => i.item_id).filter((id) => !looted.has(id) && !THEME.has(id));

console.log(`items                    : ${items.length}`);
console.log(`loot tables              : ${loot.loot_tables.length}`);
console.log(`TIME TRAVEL entries      : ${travel.length}   (gate: must be 0)`);
console.log(`THEME items in loot      : ${themeLeak.length}   (gate: must be 0)`);
console.log(`items in no loot table   : ${unlooted.length}   (informational - many are event-granted)`);

travel.forEach((l) => console.log('  ' + l));
themeLeak.forEach((l) => console.log('  ' + l));
if (process.argv.includes('--list-unlooted')) unlooted.forEach((l) => console.log('    ' + l));

process.exit(travel.length + themeLeak.length > 0 ? 1 : 0);
