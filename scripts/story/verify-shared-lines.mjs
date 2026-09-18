// WI-14 gate: no dialogue line may be spoken by more than one character.
//
//   node scripts/story/verify-shared-lines.mjs
//   node scripts/story/verify-shared-lines.mjs --order   # write the work order
//
// 467 distinct dialogue lines; 16 of them are shared, across 70 occurrences.
// The shape is not "a few duplicated lines" - it is a template: the same
// scene_block is stamped into EV_CHNN_ROUTE / ACTION_A / ACTION_B across
// chapters with only speaker_id swapped. "이제 기준을 피할 수는 없어" is said by
// six different characters in seven chapters.
//
// This matters beyond prose. Canon fixes each character's sentence endings,
// vocabulary and prohibitions (V1_KOREAN_VOICE_RULES, V1_CHARACTER_BIBLE section 2),
// and authored voice lines are generated from these strings - a line rewritten
// without the voice rules means regenerating audio later.
//
// OWNERSHIP: the rewrite is the canon owner's. This side measures, wires and
// gates; writing a character's words in another session would have to be
// reviewed twice. --order emits docs/story/shared-lines-order.json with every
// occurrence (chapter, event, block_id, speaker) so the rewrite can be applied
// without re-deriving anything.
//
// Read-only.

import fs from 'node:fs';

const ORDER = process.argv.includes('--order');
let speakerless = 0;
const lines = new Map();

for (let i = 1; i <= 20; i += 1) {
  const cid = 'ch' + String(i).padStart(2, '0');
  const c = JSON.parse(fs.readFileSync(`private/content/data/chapters/${cid}.json`, 'utf8'));
  for (const e of c.events || []) {
    for (const b of (e.text || {}).scene_blocks || []) {
      if (b.kind !== 'dialogue') continue;
      if (!b.speaker_id) { speakerless += 1; continue; }
      for (const raw of b.lines || []) {
        const line = String(raw).trim();
        if (!line) continue;
        if (!lines.has(line)) lines.set(line, []);
        lines.get(line).push({ chapter: cid, event_id: e.event_id, block_id: b.block_id, speaker_id: b.speaker_id });
      }
    }
  }
}

const shared = [...lines.entries()]
  .map(([line, at]) => ({ line, at, speakers: [...new Set(at.map((x) => x.speaker_id))] }))
  .filter((x) => x.speakers.length > 1)
  .sort((a, b) => b.speakers.length - a.speakers.length);

const occurrences = shared.reduce((a, x) => a + x.at.length, 0);

// A dialogue block with no speaker_id is invisible to this gate - it cannot be
// attributed, so it cannot be shared. That is not the same as clean, and the
// difference has to be a number rather than a silence: 56 blocks sat speakerless,
// and recovering their ids (WI-73) turned this gate from 0 to 17 shared lines
// across 87 places. The defect was always there; the gate could not see it.
console.log(`speaker_id 없는 대사 블록 : ${speakerless}   (세는 대상 밖 - 이 게이트가 귀속을 물을 수 없다)`);
console.log(`distinct dialogue lines : ${lines.size}`);
console.log(`SHARED lines            : ${shared.length}   (gate: must be 0)`);
console.log(`  occurrences           : ${occurrences}`);
for (const s of shared) {
  console.log(`  [${s.speakers.length} speakers x ${s.at.length} places] "${s.line.slice(0, 46)}"`);
  console.log(`      ${s.speakers.map((x) => x.replace(/^npc_/, '')).join(', ')}`);
}

if (ORDER) {
  const out = {
    note: 'Work order for WI-14. Each line is spoken by more than one character; the rewrite belongs to the canon owner (voice rules are canon). Replace per occurrence using block_id.',
    regenerate: 'node scripts/story/verify-shared-lines.mjs --order',
    shared_lines: shared.length,
    occurrences,
    lines: shared
  };
  fs.writeFileSync('docs/story/shared-lines-order.json', JSON.stringify(out, null, 2) + String.fromCharCode(10), 'utf8');
  console.error('-> docs/story/shared-lines-order.json');
}

process.exit(shared.length > 0 ? 1 : 0);
