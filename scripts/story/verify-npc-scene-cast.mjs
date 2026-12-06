// WI-15 gate: does the portrait match the person speaking?
//
//   node scripts/story/verify-npc-scene-cast.mjs
//   node scripts/story/verify-npc-scene-cast.mjs --cast   # chapter-cast report
//
// npc_ids is consumed by exactly one thing that the player can see:
//
//   apps/part1/src/screens/EventScreen.tsx:248
//     const firstNpcId = event.npc_ids?.[0] ?? null;   -> the scene portrait
//
// ONLY THE FIRST ENTRY IS SHOWN, so the order is not cosmetic. Six P1 events had
// someone else's face on screen while a different character spoke - Yoon Haein
// talking under Kang Minjae's portrait, and so on.
//
// CHECK: in ch01-ch05, npc_ids[0] must be the first speaker in scene_blocks.
//
// P2-P4 are NOT checked, deliberately. packages/app-runtime draws portraits from
// block.speaker_id (App.tsx:1231), not npc_ids, and nothing in app-runtime reads
// npc_ids at all - so there the field is inert metadata and no ordering rule
// applies. Enforcing a P1 rule there would be inventing a requirement.
//
// The --cast report is informational: ch06-ch20 each stamp ONE npc_ids
// combination on every single event (100% identical), i.e. a chapter cast list
// rather than a scene cast. Harmless today because nothing reads it; recorded so
// it is not mistaken for scene data later.
//
// Read-only.

import fs from 'node:fs';

const CAST = process.argv.includes('--cast');
const load = (c) => JSON.parse(fs.readFileSync(`private/content/data/chapters/${c}.json`, 'utf8'));

const speakersOf = (e) => {
  const out = [];
  for (const b of (e.text || {}).scene_blocks || []) {
    if (b.speaker_id && !out.includes(b.speaker_id)) out.push(b.speaker_id);
  }
  return out;
};

let mismatched = 0;
let checked = 0;
for (let i = 1; i <= 5; i += 1) {
  const cid = 'ch0' + i;
  for (const e of load(cid).events || []) {
    const ids = e.npc_ids || [];
    if (!ids.length) continue;
    const sp = speakersOf(e);
    if (!sp.length) continue;
    checked += 1;
    if (ids[0] === sp[0]) continue;
    mismatched += 1;
    console.log(`  ${cid}/${e.event_id}  portrait=${ids[0]}  first speaker=${sp[0]}`);
  }
}

console.log(`P1 events with a cast and a speaker : ${checked}`);
console.log(`portrait != first speaker           : ${mismatched}   (gate: must be 0)`);

// P2-P4 RULING (WI-85): the field is inert there - app-runtime draws portraits
// from block.speaker_id (App.tsx:1231) and reads npc_ids nowhere. It was neither
// regenerated per scene nor deleted; it is DECLARED to be a chapter cast, and the
// declaration is checked. A chapter cast that lists people who never speak and are
// never named is not a cast, it is a ghost roster - it cost three separate register
// items (WI-38, WI-02, WI-85) before anyone measured it.
//
// CHECK: in ch06-ch20 the union of declared cast ids must equal the exact set of
// speakers in that chapter. Scene-specific casts and the legacy chapter-uniform
// form are both valid because app-runtime reads speaker_id, not npc_ids.
const casts = [];
for (let i = 6; i <= 20; i += 1) {
  const cid = 'ch' + String(i).padStart(2, '0');
  const doc = JSON.parse(fs.readFileSync(`private/content/data/chapters/${cid}.json`, 'utf8'));
  const speakers = new Set();
  const shapes = new Set();
  for (const e of doc.events || []) {
    shapes.add(JSON.stringify(e.npc_ids || []));
    for (const b of (e.text || {}).scene_blocks || []) if (b.speaker_id) speakers.add(b.speaker_id);
  }
  // Being named is not being present: Shin Dogyeom talks about Ahn Bogyeong in CH17,
  // and counting a mention as presence put her back on stage. The cast is the
  // speakers, and only them.
  const expected = [...speakers].sort();
  const cast = new Set();
  for (const e of doc.events || []) (e.npc_ids || []).forEach((n) => cast.add(n));
  const actual = [...cast].sort();
  const ghosts = actual.filter((n) => !expected.includes(n));
  const missing = expected.filter((n) => !actual.includes(n));
  casts.push({ cid, shapes: shapes.size, ghosts, missing });
}
const castSplit = casts.filter((c) => c.shapes !== 1);
const castGhosts = casts.reduce((a, c) => a + c.ghosts.length, 0);
const castMissing = casts.reduce((a, c) => a + c.missing.length, 0);
for (const c of casts) {
  if (!c.ghosts.length && !c.missing.length && c.shapes === 1) continue;
  console.log(`  ${c.cid}  shapes=${c.shapes} ghosts=${c.ghosts.join(',') || '-'} missing=${c.missing.join(',') || '-'}`);
}
console.log(`P2-P4 scene-specific cast chapters  : ${castSplit.length}   (informational)`);
console.log(`P2-P4 cast ghosts                   : ${castGhosts}   (gate: must be 0)`);
console.log(`P2-P4 speakers absent from cast     : ${castMissing}   (gate: must be 0)`);
if (castGhosts || castMissing) process.exitCode = 1;

if (CAST) {
  console.log('\nchapter-cast report (informational - npc_ids is inert in P2-P4):');
  for (let i = 1; i <= 20; i += 1) {
    const cid = 'ch' + String(i).padStart(2, '0');
    const combos = new Map();
    let withCast = 0;
    for (const e of load(cid).events || []) {
      const ids = e.npc_ids || [];
      if (!ids.length) continue;
      withCast += 1;
      const k = [...ids].sort().join(',');
      combos.set(k, (combos.get(k) ?? 0) + 1);
    }
    if (!withCast) continue;
    const top = [...combos.entries()].sort((a, b) => b[1] - a[1])[0];
    const pct = Math.round((top[1] / withCast) * 100);
    console.log(`  ${cid}  events ${String(withCast).padStart(3)}  distinct casts ${String(combos.size).padStart(2)}  most common ${pct}%`);
  }
}

process.exit(mismatched > 0 || castGhosts > 0 || castMissing > 0 ? 1 : 0);
