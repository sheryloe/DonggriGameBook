// WI-05 gate: does every boss the chapters fight actually exist?
//
//   node scripts/story/verify-boss-registry.mjs
//
// ch01-ch05 pointed at real registry entries (editing_aberration, ...) while
// ch06-ch20 pointed at placeholders `chNN_boss` that were in no registry at
// all. The registry already held all fifteen real bosses with the right
// introduced_in, so the fix was wiring, not authoring - and the mapping is
// DERIVED from introduced_in here rather than hardcoded, so a registry rename
// moves the expectation with it.
//
// CHECK 1  every combat.boss_id resolves in enemy.registry.json
// CHECK 2  each P2-P4 chapter's boss is the entry introduced in that chapter
// CHECK 3  (informational) does the boss's name appear in the chapter prose?
//          Reported, not enforced: several of these "boss" nodes are thematic
//          confrontations with no creature on stage, and canon says at least
//          one of them (CH14) is deliberately not a boss node. Turning that
//          into a hard failure would push authors to write a monster into a
//          scene that is supposed to be a person at a switch.
//
// Read-only.

import fs from 'node:fs';

const reg = JSON.parse(fs.readFileSync('private/content/data/enemy.registry.json', 'utf8'));
const byId = new Map(reg.enemies.map((e) => [e.enemy_id, e]));
const byChapter = new Map();
for (const e of reg.enemies) {
  if (!byChapter.has(e.introduced_in)) byChapter.set(e.introduced_in, []);
  byChapter.get(e.introduced_in).push(e);
}

let unresolved = 0;
let mismatched = 0;
const unnamed = [];

for (let i = 1; i <= 20; i += 1) {
  const cid = 'ch' + String(i).padStart(2, '0');
  const CH = 'CH' + String(i).padStart(2, '0');
  const c = JSON.parse(fs.readFileSync(`private/content/data/chapters/${cid}.json`, 'utf8'));
  const blob = JSON.stringify(c);

  for (const e of c.events || []) {
    const id = e.combat?.boss_id;
    if (!id) continue;
    const entry = byId.get(id);
    if (!entry) {
      console.log(`  UNRESOLVED  ${cid} ${e.event_id} -> ${id}`);
      unresolved += 1;
      continue;
    }
    // P2-P4 has exactly one registry entry per chapter; P1 chapters also carry
    // rank-and-file enemies, so only check the one-candidate case.
    const cands = byChapter.get(CH) || [];
    if (i >= 6 && cands.length === 1 && cands[0].enemy_id !== id) {
      console.log(`  MISMATCH    ${cid} ${e.event_id} -> ${id}, but ${CH} introduces ${cands[0].enemy_id}`);
      mismatched += 1;
    }
    if (!blob.includes(entry.name_ko)) unnamed.push(`${cid} ${entry.enemy_id} "${entry.name_ko}"`);
  }
}

const total = reg.enemies.length;
console.log(`registry entries      : ${total}`);
console.log(`UNRESOLVED boss_id    : ${unresolved}   (gate: must be 0)`);
console.log(`chapter MISMATCH      : ${mismatched}   (gate: must be 0)`);
console.log(`name absent from prose: ${unnamed.length}   (informational - see header)`);
unnamed.forEach((l) => console.log('    ' + l));

process.exit(unresolved + mismatched > 0 ? 1 : 0);
