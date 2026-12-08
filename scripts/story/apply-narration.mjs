// Replace a scene block's lines with an authored set.
//
//   node scripts/story/apply-narration.mjs <delivery.json> [--dry]
//
// Each row gives the complete new line list for one block, plus `kept` - the
// indices of original lines the ruling decided to keep. The kept lines are already
// inside new_lines; `kept` exists so the applier can VERIFY rather than guess,
// which is the difference between this and the `also` field it deliberately
// ignores in apply-text-fix.
//
// So the check is: every index named in `kept` must still be findable in
// new_lines. If a ruling says it kept line 2 and line 2 is nowhere in the
// replacement, one of the two is wrong and the chapter is refused - a sentence
// silently disappearing is exactly what this whole item is about.
//
// The body mirror is rebuilt where body mirrors the blocks (WI-70's lesson).

import fs from 'node:fs';

const file = process.argv[2];
const DRY = process.argv.includes('--dry');
if (!file) { console.error('usage: apply-narration.mjs <delivery.json> [--dry]'); process.exit(1); }

const delivery = JSON.parse(fs.readFileSync(file, 'utf8'));
const cid = delivery.chapter;
const path = `private/content/data/chapters/${cid}.json`;
const raw = fs.readFileSync(path, 'utf8');
if (JSON.stringify(JSON.parse(raw), null, 2) + '\n' !== raw) { console.error(`${cid}: round-trip mismatch, refusing`); process.exit(1); }

const npcRaw = JSON.parse(fs.readFileSync('private/content/data/npc.registry.json', 'utf8'));
const npcRows = Array.isArray(npcRaw) ? npcRaw : (npcRaw.npcs ?? Object.values(npcRaw));
const npcName = new Map(npcRows.map((n) => [n.npc_id ?? n.id, n.name_ko ?? n.name ?? '']));

const doc = JSON.parse(raw);
const byId = new Map((doc.events ?? []).map((e) => [e.event_id, e]));
const problems = [];
const plan = [];
let keptTotal = 0;
let droppedTotal = 0;

for (const row of delivery.events ?? delivery.scenes ?? []) {
  const ev = byId.get(row.event_id);
  if (!ev) { problems.push(`${row.event_id}: 그런 이벤트가 없다`); continue; }
  const blocks = ev.text?.scene_blocks ?? [];
  const blk = blocks[row.block_index ?? 0];
  if (!blk) { problems.push(`${row.event_id}[${row.block_index}]: 블록이 없다`); continue; }
  const next = row.new_lines ?? row.lines;
  if (!Array.isArray(next) || !next.length) { problems.push(`${row.event_id}: new_lines 가 비었다`); continue; }

  const before = (blk.lines ?? []).map(String);
  for (const idx of row.kept ?? []) {
    const original = before[idx];
    if (original === undefined) { problems.push(`${row.event_id}: kept 가 없는 줄 ${idx} 을 가리킨다`); continue; }
    if (!next.some((l) => String(l).includes(original) || original.includes(String(l)))) {
      problems.push(`${row.event_id}: kept ${idx} 이 new_lines 에 없다\n        「${original.slice(0, 46)}」`);
    }
  }
  keptTotal += (row.kept ?? []).length;
  droppedTotal += Math.max(0, before.length - next.length);
  plan.push({ ev, blk, next, before });
}

if (problems.length) {
  console.error(`${cid}: ${problems.length}건 때문에 이 챕터 전체를 적용하지 않는다`);
  problems.forEach((p) => console.error('    ' + p));
  process.exit(1);
}

if (!DRY) {
  for (const step of plan) step.blk.lines = step.next.map(String);
  // rebuild body where it is a mirror of the blocks
  for (const step of new Set(plan.map((p) => p.ev))) {
    const body = step.text?.body ?? [];
    if (!body.length) continue;
    const mirror = [];
    for (const b of step.text.scene_blocks ?? []) {
      const lines = (b.lines ?? []).filter(Boolean);
      if (!lines.length) continue;
      if (b.kind === 'dialogue') {
        const who = npcName.get(b.speaker_id) ?? '';
        mirror.push(who ? `${who}: ${lines.join(' ')}` : lines.join(' '));
      } else {
        for (const l of lines) mirror.push(l);
      }
    }
    // only rewrite a body that WAS a mirror - P1 often uses body for a separate
    // short receipt line, and overwriting that would delete authored text
    if (body.length >= (step.text.scene_blocks ?? []).length) step.text.body = mirror;
  }
  fs.writeFileSync(path, JSON.stringify(doc, null, 2) + '\n', 'utf8');
}

const wasLines = plan.reduce((a, p) => a + p.before.length, 0);
const nowLines = plan.reduce((a, p) => a + p.next.length, 0);
console.log(`${cid}${DRY ? ' (dry)' : ''}: 이벤트 ${plan.length} · 줄 ${wasLines} -> ${nowLines} · 살린 원문 ${keptTotal}`);
