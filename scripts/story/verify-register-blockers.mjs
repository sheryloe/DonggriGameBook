// A blocker that has been resolved must stop blocking.
//
//   node scripts/story/verify-register-blockers.mjs
//
// Four S2 items sat blocked on D-01, D-02, D-04 and D-05 - decisions closed on
// 260825 and 260826. Nothing was waiting on anything; the register simply never
// asked whether the thing it was waiting for had arrived. The board printed
// "차단됨 10" and that number was believed.
//
// This is the same failure the exemption rule already names: a reason that stops
// being true has to void itself, or it becomes permanent. An exemption that has
// lapsed and a blocker that has cleared are the same object - a claim about the
// past, still being read as a claim about now.
//
// Three checks:
//
//   stale     blocked_by names an item that is Closed
//   dangling  blocked_by names an item that does not exist in the register
//   cyclic    two items blocking each other, which can never resolve
//
// Free-text blockers (APPROVAL-REQUIRED, fa-text) are not item ids and are not
// checked here - they are waiting on a person, and no row in this file can say
// whether that person has answered. They are counted so the number is visible
// rather than silently excluded.
//
// Read-only.

import fs from 'node:fs';

const REGISTER = 'docs/story/DEFECT_REGISTER.csv';

// minimal RFC4180 reader - fields contain commas inside quotes
const parseCsv = (text) => {
  const rows = [];
  let row = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cur += '"'; i += 1; } else if (c === '"') { quoted = false; } else { cur += c; }
      continue;
    }
    if (c === '"') { quoted = true; continue; }
    if (c === ',') { row.push(cur); cur = ''; continue; }
    if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; continue; }
    if (c === '\r') continue;
    cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows;
};

const rows = parseCsv(fs.readFileSync(REGISTER, 'utf8'));
const head = rows[0];
const col = (name) => head.indexOf(name);
const ID = col('item_id');
const STATE = col('state');
const BLOCKED = col('blocked_by');
const TITLE = col('title');

const items = new Map();
for (const r of rows.slice(1)) {
  if (!r[ID]) continue;
  items.set(r[ID], { id: r[ID], state: r[STATE], blocked: (r[BLOCKED] ?? '').trim(), title: r[TITLE] ?? '' });
}

const stale = [];
const dangling = [];
const cyclic = [];
let waitingOnPerson = 0;
let openBlocked = 0;

const isItemId = (s) => /^(WI|D)-\d+$/.test(s);

for (const item of items.values()) {
  if (!item.blocked) continue;
  if (item.state === 'Closed') continue;
  openBlocked += 1;
  for (const raw of item.blocked.split(';').map((s) => s.trim()).filter(Boolean)) {
    if (!isItemId(raw)) { waitingOnPerson += 1; continue; }
    const target = items.get(raw);
    if (!target) { dangling.push(`${item.id} <- ${raw} (대장에 없는 항목)`); continue; }
    if (target.state === 'Closed') {
      stale.push(`${item.id} ${item.title}\n        <- ${raw} 는 ${target.state} (${target.title})`);
      continue;
    }
    const back = (target.blocked ?? '').split(';').map((s) => s.trim());
    if (back.includes(item.id)) cyclic.push(`${item.id} <-> ${raw}`);
  }
}

console.log('대장 차단 관계');
console.log(`  차단된 미종결 항목       : ${openBlocked}`);
console.log(`  사람을 기다리는 차단     : ${waitingOnPerson}   (승인·문장 대기 - 이 파일이 판정할 수 없다)`);
console.log(`  이미 풀린 차단           : ${stale.length}   (gate: must be 0)`);
stale.forEach((s) => console.log('    ' + s));
console.log(`  없는 항목을 가리키는 차단 : ${dangling.length}   (gate: must be 0)`);
dangling.forEach((s) => console.log('    ' + s));
console.log(`  서로 막는 차단           : ${cyclic.length}   (gate: must be 0)`);
cyclic.forEach((s) => console.log('    ' + s));

process.exit(stale.length + dangling.length + cyclic.length === 0 ? 0 : 1);
