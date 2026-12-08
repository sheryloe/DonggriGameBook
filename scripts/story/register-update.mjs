// Field-level editor for docs/story/DEFECT_REGISTER.csv.
//
//   node scripts/story/register-update.mjs WI-03 state=Closed closed=260826 blocked_by= \
//     note+="완료(260826): ..."
//   node scripts/story/register-update.mjs --check
//   node scripts/story/register-update.mjs --repair-note-overflow
//
// String-replacing rows breaks quietly: a pattern that assumes an empty
// blocked_by silently no-ops when the column is filled, and the row keeps its
// old state while the note says it is done. Parse the row, set the named
// columns, re-serialise.
//
//   name=value    set the column
//   name+=value   append to it, joined with " || "

import fs from 'node:fs';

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
const esc = (v) => (/[",\n]/.test(String(v)) ? '"' + String(v).split('"').join('""') + '"' : String(v));

const lines = fs.readFileSync(SRC, 'utf8').split('\n');
const head = splitCsvLine(lines[0]);
const col = Object.fromEntries(head.map((h, i) => [h, i]));
const [id, ...assigns] = process.argv.slice(2);

// The note is the last column. Historical rows contained unquoted commas inside
// that note, which made RFC4180 readers see 14~19 columns and silently discard
// the tail. Repair is an explicit one-shot mode: every overflow field is joined
// back into the final note, then the row is quoted by esc(). No other column may
// be inferred or shifted.
const rowWidths = lines.slice(1).map((line, offset) => ({
  line,
  lineNo: offset + 2,
  fields: line.trim() ? splitCsvLine(line) : []
})).filter((row) => row.fields.length && row.fields.length !== head.length);

if (id === '--check') {
  if (assigns.length) { console.error('--check takes no assignments'); process.exit(2); }
  console.log(`header columns: ${head.length}`);
  console.log(`data rows: ${lines.slice(1).filter((line) => line.trim()).length}`);
  console.log(`malformed rows: ${rowWidths.length}`);
  rowWidths.forEach((row) => console.error(`line ${row.lineNo}: ${row.fields.length}/${head.length}`));
  process.exit(rowWidths.length ? 1 : 0);
}

if (id === '--repair-note-overflow') {
  if (assigns.length) { console.error('--repair-note-overflow takes no assignments'); process.exit(2); }
  if (col.note !== head.length - 1) { console.error('note must be the final column'); process.exit(3); }
  const short = rowWidths.filter((row) => row.fields.length < head.length);
  if (short.length) {
    short.forEach((row) => console.error(`line ${row.lineNo}: short row ${row.fields.length}/${head.length}`));
    process.exit(3);
  }
  for (const row of rowWidths) {
    const repaired = [
      ...row.fields.slice(0, col.note),
      row.fields.slice(col.note).join(',')
    ];
    lines[row.lineNo - 1] = repaired.map(esc).join(',');
    console.log(`line ${row.lineNo}: ${row.fields.length} -> ${repaired.length} columns`);
  }
  fs.writeFileSync(SRC, lines.join('\n'), 'utf8');
  console.log(`repaired note overflow rows: ${rowWidths.length}`);
  process.exit(0);
}

if (!id || !assigns.length) {
  console.error('usage: register-update.mjs <ITEM-ID> col=value [col+=append ...]');
  console.error('       register-update.mjs --check');
  console.error('       register-update.mjs --repair-note-overflow');
  process.exit(2);
}

if (rowWidths.length) {
  rowWidths.forEach((row) => console.error(`line ${row.lineNo}: malformed width ${row.fields.length}/${head.length}`));
  console.error('registry is malformed; run --repair-note-overflow before editing a row');
  process.exit(3);
}

const idx = lines.findIndex((l) => l.startsWith(id + ','));
if (idx < 0) { console.error(`no such row: ${id}`); process.exit(1); }

const f = splitCsvLine(lines[idx]);
if (f.length !== head.length) {
  console.error(`${id}: malformed width ${f.length}/${head.length}`);
  process.exit(3);
}

const before = { state: f[col.state], blocked_by: f[col.blocked_by] };
for (const a of assigns) {
  const m = a.match(/^([a-z_]+)(\+?=)([\s\S]*)$/);
  if (!m) { console.error(`bad assignment: ${a}`); process.exit(2); }
  const [, name, op, value] = m;
  if (col[name] === undefined) { console.error(`no such column: ${name}`); process.exit(2); }
  if (op === '+=') f[col[name]] = f[col[name]] ? `${f[col[name]]} || ${value}` : value;
  else f[col[name]] = value;
}

lines[idx] = f.map(esc).join(',');
fs.writeFileSync(SRC, lines.join('\n'), 'utf8');
console.log(`${id}  state ${before.state} -> ${f[col.state]}  blocked_by "${before.blocked_by}" -> "${f[col.blocked_by]}"`);
