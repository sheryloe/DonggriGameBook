// Apply an emphasis ruling.
//
//   node scripts/story/apply-emphasis.mjs <delivery.json> [--dry]
//
// Each scene names its block by event_id + block_index and carries one of:
//   replace   set scene_blocks[i].emphasis to the given string
//   clear     DELETE the key, not blank it. A blank string renders as nothing
//             (App.tsx guards on `block.emphasis &&`), but it still counts as an
//             emphasis on the next measurement, and this whole item exists because
//             emphasis is too uniformly present. Leaving 320 empty strings behind
//             would keep reporting 320.
//
// Refuses the whole chapter - writing nothing - on an unknown event, an out-of-range
// block index, a block that has no emphasis to act on, or a round-trip mismatch.
// Partial application is the failure mode that keeps costing here: half a ruling
// applied is a chapter where some scenes follow the new rule and some follow the
// old one, which is worse than either.

import fs from 'node:fs';

const file = process.argv[2];
const DRY = process.argv.includes('--dry');
if (!file) { console.error('usage: apply-emphasis.mjs <delivery.json> [--dry]'); process.exit(1); }

const delivery = JSON.parse(fs.readFileSync(file, 'utf8'));
const cid = delivery.chapter;
const path = `private/content/data/chapters/${cid}.json`;
const raw = fs.readFileSync(path, 'utf8');
if (JSON.stringify(JSON.parse(raw), null, 2) + '\n' !== raw) { console.error(`${cid}: round-trip mismatch, refusing`); process.exit(1); }

const doc = JSON.parse(raw);
const byId = new Map((doc.events ?? []).map((e) => [e.event_id, e]));
const problems = [];
const alreadyDone = [];
const kept = [];
const plan = [];

for (const scene of delivery.scenes ?? []) {
  const ev = byId.get(scene.event_id);
  if (!ev) { problems.push(`${scene.event_id}: 그런 이벤트가 없다`); continue; }
  const blocks = ev.text?.scene_blocks ?? [];
  const blk = blocks[scene.block_index];
  if (!blk) { problems.push(`${scene.event_id}[${scene.block_index}]: 블록이 없다 (블록 수 ${blocks.length})`); continue; }
  if (!blk.emphasis) {
    // A `clear` on an already-empty block is this delivery having been applied
    // before - nothing to do, and not a mismatch worth refusing the chapter over.
    // A `replace` on an empty block is the ruling having CHANGED from clear to
    // replace, which happened when ch19's tail turned out to be earned rather than
    // stock. Both are re-application, not a delivery written against another state,
    // so they are allowed and counted separately rather than silently.
    if (scene.action === 'clear') { alreadyDone.push(`${scene.event_id}[${scene.block_index}]`); continue; }
    if (scene.action === 'replace' && scene.emphasis) {
      plan.push({ blk, action: 'replace', text: scene.emphasis, at: `${scene.event_id}[${scene.block_index}]`, was: '(비어 있었음 - 판정이 바뀜)' });
      continue;
    }
    problems.push(`${scene.event_id}[${scene.block_index}]: emphasis 가 이미 없다`);
    continue;
  }
  if (scene.action === 'replace') {
    if (!scene.emphasis) { problems.push(`${scene.event_id}: replace 인데 문장이 없다`); continue; }
    plan.push({ blk, action: 'replace', text: scene.emphasis, at: `${scene.event_id}[${scene.block_index}]`, was: blk.emphasis });
  } else if (scene.action === 'clear') {
    plan.push({ blk, action: 'clear', at: `${scene.event_id}[${scene.block_index}]`, was: blk.emphasis });
  } else if (scene.action === 'keep') {
    // `keep` is a judgement, not a no-op: the ruling looked at this block and
    // decided the sentence stays. Refusing on it would block the chapter over the
    // one decision that asks for nothing, and silently ignoring it would make
    // 「examined and kept」 indistinguishable from 「never mentioned」 - the same
    // distinction the gates keep having to draw.
    kept.push(`${scene.event_id}[${scene.block_index}]`);
  } else {
    problems.push(`${scene.event_id}: 모르는 action "${scene.action}"`);
  }
}

if (problems.length) {
  console.error(`${cid}: ${problems.length}건 때문에 이 챕터 전체를 적용하지 않는다`);
  problems.forEach((p) => console.error('  ' + p));
  process.exit(1);
}

for (const step of plan) {
  if (DRY) continue;
  if (step.action === 'replace') step.blk.emphasis = step.text;
  else delete step.blk.emphasis;
}

if (!DRY) {
  const next = JSON.stringify(doc, null, 2) + '\n';
  fs.writeFileSync(path, next, 'utf8');
}

const replaced = plan.filter((p) => p.action === 'replace').length;
const cleared = plan.filter((p) => p.action === 'clear').length;
console.log(`${cid}${DRY ? ' (dry)' : ''}: 교체 ${replaced} · 제거 ${cleared}${alreadyDone.length ? ` · 이미 반영됨 ${alreadyDone.length}` : ''}${kept.length ? ` · 유지 판정 ${kept.length}` : ''}`);
for (const step of plan) {
  if (step.action === 'replace') console.log(`  ${step.at}\n      「${step.was.slice(0, 56)}」\n   -> 「${step.text.slice(0, 56)}」`);
  else console.log(`  ${step.at}  제거  「${step.was.slice(0, 56)}」`);
}
