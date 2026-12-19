// WI-18 gate: a carry_line that names a later chapter must be true there.
//
//   node scripts/story/verify-carry-promises.mjs
//
// 562 events carry a carry_line; 29 of them name a specific later chapter. Those
// 29 are promises to the player, and the same honesty rule the choice receipts
// follow applies: a line may be incomplete, it may never be false.
//
// Measured before the fix: chapters hand each other exactly four chNN_exit_*
// readback flags and nothing else. Every other thing a carry_line named - the
// rescued writer, the amplifier, the boat-or-land route, the waterway map, the
// capacitor, the relay lens, Kim Ara's survival, the mirror core - was written
// and then never looked at by the chapter it was promised to.
//
// The promise-to-key mapping below is PINNED, not re-derived. Reading "the boat
// or land choice and the waterway map remain in the CH03 approach" and deciding
// that means ch02_boat_route / ch02_land_route / itm_waterway_map is an act of
// interpretation; a regex over prose would quietly drift. If a carry_line is
// reworded, update this table deliberately.
//
// Reading the key in `conditions` IS the fulfilment - no new flag is minted for
// the occasion, which would move the orphan rather than close it.
//
// Two promises checked out as already kept and are listed so nobody "fixes" them:
//   ch04 EV_CH04_SECURITY_BADGES -> ch05 reads the badge
//   ch09 EV_CH09_RESULT          -> ch10 reads p2.ch09*
//
// Read-only.

import fs from 'node:fs';

const PROMISES = [
  { from: 'ch01/EV_CH01_WRITER_RESCUE', to: 'ch02', keys: ['rescued_writer'],
    line: 'the rescue remains as the reason CH02 can look at people first' },
  { from: 'ch01/EV_CH01_ROOFTOP_SIGNAL', to: 'ch02', keys: ['ch01_broadcast_kept', 'itm_shortwave_amplifier'],
    line: 'whether the broadcast stayed up, and the amplifier, carry into the CH02 checkpoint line' },
  { from: 'ch02/EV_CH02_PIER_BARGAIN', to: 'ch03', keys: ['ch02_boat_route', 'ch02_land_route', 'itm_waterway_map'],
    line: 'the boat-or-land choice and the waterway map remain in the CH03 approach' },
  { from: 'ch03/EV_CH03_EXTRACTION', to: 'ch04', keys: ['itm_highcap_capacitor', 'itm_relay_lens'],
    line: 'the capacitor and the relay lens are handed to CH04' },
  { from: 'ch05/EV_CH05_KIM_ARA', to: 'ch06', keys: ['ch05_kim_ara_alive'],
    line: 'the survival record stays branch-for-branch in the CH06 handover' },
  { from: 'ch05/EV_CH05_BOSS_LINES', to: 'ch06', keys: ['ch05_core_preserved', 'ch05_core_damaged'],
    line: 'the core decision becomes the opening state of the CH06 gate' },
  { from: 'ch04/EV_CH04_SECURITY_BADGES', to: 'ch05', keys: ['badge'],
    line: 'already kept before WI-18 - listed so it stays kept' },
  { from: 'ch09/EV_CH09_RESULT', to: 'ch10', keys: ['p2.ch09'],
    line: 'already kept before WI-18 - listed so it stays kept' },
  // WI-22. The word 완장 appeared only in ch16, always being handed over: Seo
  // Jinseo arrived holding an authority the story never gave him. canon fixes the
  // CH16 transfer as an event that always happens, so acquisition is mandatory and
  // only its ORIGIN branches - handed over, or picked out of an empty cabinet.
  // Two flags rather than one inverted: with a single flag, "never acquired" and
  // "picked it up" would be the same value.
  { from: 'ch10/EV_CH10_ANCHOR', to: 'ch16', keys: ['p2.ch10_field_armband_handed'],
    line: 'the armband was handed over, hand to hand' },
  { from: 'ch10/EV_CH10_ANCHOR', to: 'ch16', keys: ['p2.ch10_field_armband_found'],
    line: 'the armband was picked up - the ceremony hands on something that was never granted' },
  { from: 'ch16/EV_CH16_ACTION_A', to: 'ch17', keys: ['p4.ch16_double_succession'],
    line: 'the inherited authority is first tested at the fragment sluice' }
];

const readTokens = (cid) => {
  const c = JSON.parse(fs.readFileSync(`private/content/data/chapters/${cid}.json`, 'utf8'));
  const q = [];
  for (const e of c.events || []) {
    q.push(...(e.conditions || []));
    for (const ch of e.choices || []) q.push(...(ch.conditions || []));
    for (const f of e.on_enter_effects || []) if (f.meta?.if) q.push(f.meta.if);
    for (const ch of e.choices || []) for (const f of ch.effects || []) if (f.meta?.if) q.push(f.meta.if);
  }
  for (const m of c.ending_matrix || []) q.push(...(m.conditions || []));
  for (const o of c.objectives || []) q.push(...(o.complete_when || []));
  for (const t of c.quest_tracks || []) q.push(...(t.unlock_when || []));
  for (const n of c.nodes || []) for (const cn of n.connections || []) q.push(...(cn.requires || []));
  return q.join(' | ');
};

const cache = new Map();
const reads = (cid) => {
  if (!cache.has(cid)) cache.set(cid, readTokens(cid));
  return cache.get(cid);
};

let broken = 0;
console.log('promise                                  target  kept');
for (const p of PROMISES) {
  const text = reads(p.to);
  const missing = p.keys.filter((k) => !text.includes(k));
  if (missing.length) broken += 1;
  console.log(`${p.from.padEnd(40)}${p.to.padStart(6)}  ${missing.length ? 'BROKEN: ' + missing.join(', ') : 'yes'}`);
  if (missing.length) console.log(`    "${p.line}"`);
}

console.log(`\nBROKEN promises : ${broken}   (gate: must be 0)`);
process.exit(broken > 0 ? 1 : 0);
