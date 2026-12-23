// Live status board, generated from docs/story/DEFECT_REGISTER.csv.
//
//   node scripts/story/status-board.mjs          # print
//   node scripts/story/status-board.mjs --write   # also write docs/story/STATUS.md
//
// The register is the source of truth; this only renders it. Never hand-edit
// STATUS.md - change the register and regenerate, or the two will drift.

import fs from 'node:fs';

const WRITE = process.argv.includes('--write');
const SRC = 'docs/story/DEFECT_REGISTER.csv';

function splitCsvLine(line) {
  const out = []; let cur = ''; let q = false;
  for (let i = 0; i < line.length; i += 1) {
    const c = line[i];
    if (q) {
      if (c === '"' && line[i + 1] === '"') { cur += '"'; i += 1; } else if (c === '"') q = false; else cur += c;
    } else if (c === '"') q = true;
    else if (c === ',') { out.push(cur); cur = ''; } else cur += c;
  }
  out.push(cur);
  return out;
}

const raw = fs.readFileSync(SRC, 'utf8').split(/\r?\n/).filter((l) => l.trim());
const head = splitCsvLine(raw[0]);
const col = Object.fromEntries(head.map((h, i) => [h, i]));
const rows = raw.slice(1).map(splitCsvLine).filter((f) => f[col.item_id]);

const items = rows.filter((f) => f[col.item_id].startsWith('WI-'));
const decisions = rows.filter((f) => f[col.item_id].startsWith('D-'));

const MARK = { Closed: '[x]', 'In-Progress': '[~]', Open: '[ ]' };
const SEV_ORDER = ['P0', 'S0', 'S1', 'S2', 'S3', 'S4', 'C1', 'C2', 'C3'];
const sevRank = (s) => { const i = SEV_ORDER.indexOf(s); return i < 0 ? 99 : i; };

const num = (id) => Number(id.split('-')[1]);
const byState = (s) => items.filter((f) => f[col.state] === s);

// Blocked = has a blocked_by that is not yet Closed.
const stateOf = new Map(items.map((f) => [f[col.item_id], f[col.state]]));
const blockers = (f) => (f[col.blocked_by] || '').split(';').map((x) => x.trim())
  .filter((x) => x && stateOf.get(x) !== 'Closed' && x !== f[col.item_id]);

const open = byState('Open');
const ready = open.filter((f) => blockers(f).length === 0)
  .sort((a, b) => sevRank(a[col.severity]) - sevRank(b[col.severity]) || num(a[col.item_id]) - num(b[col.item_id]));
const blocked = open.filter((f) => blockers(f).length > 0)
  .sort((a, b) => sevRank(a[col.severity]) - sevRank(b[col.severity]) || num(a[col.item_id]) - num(b[col.item_id]));
const prog = byState('In-Progress');
const done = byState('Closed').sort((a, b) => num(a[col.item_id]) - num(b[col.item_id]));

const line = (f, extra = '') => `${MARK[f[col.state]] ?? '[ ]'} \`${f[col.item_id]}\` **${f[col.severity]}** ${f[col.title]}${extra}`;

const L = [];
L.push('# 실시간 상황표');
L.push('');
L.push('> `docs/story/DEFECT_REGISTER.csv`에서 자동 생성된다. 이 파일을 직접 고치지 마라 — 대장을 고치고 `node scripts/story/status-board.mjs --write`로 다시 만든다.');
L.push('');
L.push(`| 상태 | 수 |`);
L.push(`|---|---:|`);
L.push(`| 완료 | **${done.length}** |`);
L.push(`| 진행 중 | ${prog.length} |`);
L.push(`| 착수 가능 | ${ready.length} |`);
L.push(`| 차단됨 | ${blocked.length} |`);
L.push(`| **합계** | **${items.length}** |`);
L.push('');

if (prog.length) {
  L.push('## 진행 중');
  L.push('');
  prog.forEach((f) => L.push(line(f)));
  L.push('');
}

L.push('## 착수 가능 (심각도순)');
L.push('');
ready.forEach((f) => L.push(line(f)));
L.push('');

L.push('## 차단됨');
L.push('');
blocked.forEach((f) => L.push(line(f, `  ← 차단: ${blockers(f).map((b) => '`' + b + '`').join(', ')}`)));
L.push('');

const openD = decisions.filter((f) => f[col.state] !== 'Closed');
if (openD.length) {
  L.push('## 미결 결정');
  L.push('');
  openD.forEach((f) => L.push(`[ ] \`${f[col.item_id]}\` ${f[col.title]}`));
  L.push('');
}

L.push('## 완료');
L.push('');
done.forEach((f) => L.push(line(f)));
L.push('');

const out = L.join('\n');
console.log(out);
if (WRITE) {
  fs.writeFileSync('docs/story/STATUS.md', out, 'utf8');
  console.error('\n-> docs/story/STATUS.md');
}
