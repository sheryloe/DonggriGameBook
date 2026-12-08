// Apply an authored line-level text fix.
//
//   node scripts/story/apply-text-fix.mjs <delivery.json> [--dry]
//
// Each row names one string by a path and replaces it:
//
//   {event_id, path: ".text.scene_blocks[0].lines[0]", old, new}
//   {event_id, path: ".text.body[1]", old_contains, new_contains}
//   {path: "ch05 .chapter_cinematic.beats[2].title", old, new}
//
// `old` must match the current value EXACTLY, `old_contains` must be present. A
// row whose old value does not match is not applied and is not skipped either -
// the whole chapter is refused and nothing is written. A delivery is written
// against a known state of the file, and applying the half that still matches
// leaves a chapter where some lines follow the new ruling and some the old one.
//
// The `also` field on a row is prose for a human, not an instruction: a row that
// wants text.body changed too says so as its own row. Acting on `also` would mean
// this applier guessing which other strings are "the same sentence", and guessing
// is what put another choice's narration on screen in WI-63.

import fs from 'node:fs';

const file = process.argv[2];
const DRY = process.argv.includes('--dry');
if (!file) { console.error('usage: apply-text-fix.mjs <delivery.json> [--dry]'); process.exit(1); }

const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
const rows = [];
for (const [key, value] of Object.entries(doc)) {
  if (!Array.isArray(value)) continue;
  for (const row of value) {
    if (row && typeof row === 'object' && row.path && (row.old !== undefined || row.old_contains !== undefined)) {
      rows.push({ ...row, section: key });
    }
  }
}
if (!rows.length) { console.error('적용할 행이 없다'); process.exit(1); }

// ".text.scene_blocks[0].lines[0]" -> ["text","scene_blocks",0,"lines",0]
const parsePath = (raw) => {
  const steps = [];
  for (const part of String(raw).trim().replace(/^\./, '').split('.')) {
    const m = /^([A-Za-z0-9_]+)((\[\d+\])*)$/.exec(part);
    if (!m) return null;
    steps.push(m[1]);
    for (const idx of m[2].match(/\d+/g) ?? []) steps.push(Number(idx));
  }
  return steps;
};

const chapterOf = (row) => {
  const lead = /^(ch\d{2})\s/.exec(String(row.path).trim());
  if (lead) return lead[1];
  const m = /^EV_(CH\d{2})_/.exec(String(row.event_id ?? ''));
  return m ? m[1].toLowerCase() : null;
};

const byChapter = new Map();
for (const row of rows) {
  const cid = chapterOf(row);
  if (!cid) { console.error(`챕터를 알 수 없는 행: ${row.path}`); process.exit(1); }
  if (!byChapter.has(cid)) byChapter.set(cid, []);
  byChapter.get(cid).push(row);
}

let applied = 0;
let refused = 0;

for (const [cid, list] of byChapter) {
  const path = `private/content/data/chapters/${cid}.json`;
  const raw = fs.readFileSync(path, 'utf8');
  if (JSON.stringify(JSON.parse(raw), null, 2) + '\n' !== raw) { console.error(`${cid}: round-trip mismatch, refusing`); refused += 1; continue; }
  const chapter = JSON.parse(raw);
  const byId = new Map((chapter.events ?? []).map((e) => [e.event_id, e]));
  const problems = [];
  const plan = [];

  for (const row of list) {
    const cleaned = String(row.path).trim().replace(/^ch\d{2}\s+/, '');
    const steps = parsePath(cleaned);
    if (!steps) { problems.push(`${row.path}: 경로를 읽을 수 없다`); continue; }
    let holder = row.event_id ? byId.get(row.event_id) : chapter;
    if (!holder) { problems.push(`${row.event_id}: 그런 이벤트가 없다`); continue; }
    for (let i = 0; i < steps.length - 1; i += 1) {
      holder = holder?.[steps[i]];
      if (holder === undefined) break;
    }
    const leaf = steps[steps.length - 1];
    if (holder === undefined || typeof holder[leaf] !== 'string') {
      problems.push(`${row.event_id ?? cid} ${row.path}: 그 자리에 문자열이 없다`);
      continue;
    }
    const current = holder[leaf];
    if (row.old !== undefined) {
      if (current !== row.old) { problems.push(`${row.event_id ?? cid} ${row.path}: old 가 현재 값과 다르다\n        현재 「${current.slice(0, 60)}」\n        old  「${String(row.old).slice(0, 60)}」`); continue; }
      plan.push({ holder, leaf, next: row.new, was: current, at: `${row.event_id ?? cid} ${row.path}` });
    } else {
      if (!current.includes(row.old_contains)) { problems.push(`${row.event_id ?? cid} ${row.path}: old_contains 가 없다`); continue; }
      plan.push({ holder, leaf, next: current.split(row.old_contains).join(row.new_contains), was: current, at: `${row.event_id ?? cid} ${row.path}` });
    }
  }

  if (problems.length) {
    console.error(`${cid}: ${problems.length}건 때문에 이 챕터 전체를 적용하지 않는다`);
    problems.forEach((p) => console.error('    ' + p));
    refused += 1;
    continue;
  }

  if (!DRY) {
    for (const step of plan) step.holder[step.leaf] = step.next;
    fs.writeFileSync(path, JSON.stringify(chapter, null, 2) + '\n', 'utf8');
  }
  applied += plan.length;
  console.log(`${cid}${DRY ? ' (dry)' : ''}: ${plan.length}건`);
  plan.forEach((s) => console.log(`    ${s.at}\n        「${s.was.slice(0, 56)}」\n     -> 「${String(s.next).slice(0, 56)}」`));
}

console.log(`\n적용 ${applied} · 거부된 챕터 ${refused}`);
process.exit(refused === 0 ? 0 : 1);
