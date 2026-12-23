// Read-only verification for CANON_VERSION_REGISTRY.csv.
//
//   node scripts/story/verify-canon-registry.mjs
//
// CANON_VERSION_REGISTRY.hashed.csv is a historical snapshot. This verifier
// never emits or overwrites it. Registry integrity and V001 freeze readiness are
// reported separately: a clean ledger is necessary, but unresolved canon/data
// findings still keep the version in draft.

import fs from 'node:fs';
import crypto from 'node:crypto';

const SRC = 'private/story/world/story-bible/CANON_VERSION_REGISTRY.csv';
if (process.argv.length > 2) {
  console.error('verify-canon-registry is verify-only; arguments and --emit are not supported');
  process.exit(2);
}

const EXPECTED_HEADER = [
  'version_stamp', 'frozen_on', 'doc_id', 'category', 'path', 'layer',
  'status', 'data_scope', 'conflicts', 'source_of_truth', 'bytes',
  'sha256_16', 'notes'
];
const ALLOWED_STATUSES = new Set([
  'v1.0-input',
  'conflict-review',
  'pending-reconcile',
  'v1.0-reconciled-source',
  'v1.0-canon',
  'superseded-by-v1.0'
]);
const MASTER_IDS = new Map([
  ['private/story/world/story-bible/V1_CANON_MASTER.md', '정본-001'],
  ['private/story/world/story-bible/V1_KOREAN_VOICE_RULES.md', '정본-002'],
  ['private/story/world/story-bible/V1_STORYLINE_CH01_CH10.md', '정본-003'],
  ['private/story/world/story-bible/V1_WORLD_BIBLE.md', '정본-004'],
  ['private/story/world/story-bible/V1_CHARACTER_BIBLE.md', '정본-005'],
  ['private/story/world/story-bible/V1_QUEST_ITEM_BIBLE.md', '정본-006'],
  ['private/story/world/story-bible/V1_STORYLINE_CH11_CH20.md', '정본-007']
]);

// Minimal RFC4180 line splitter (handles quoted fields containing commas).
function splitCsvLine(line) {
  const out = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < line.length; i += 1) {
    const c = line[i];
    if (q) {
      if (c === '"' && line[i + 1] === '"') { cur += '"'; i += 1; } else if (c === '"') { q = false; } else { cur += c; }
    } else if (c === '"') { q = true; } else if (c === ',') { out.push(cur); cur = ''; } else { cur += c; }
  }
  out.push(cur);
  return out;
}
const sourceBuffer = fs.readFileSync(SRC);
const hasBom = sourceBuffer.length >= 3 && sourceBuffer[0] === 0xef && sourceBuffer[1] === 0xbb && sourceBuffer[2] === 0xbf;
const raw = sourceBuffer.toString('utf8').replace(/^﻿/, '');
const lines = raw.split(/\r?\n/).filter((l) => l.trim() !== '');
const header = splitCsvLine(lines[0]);
const at = Object.fromEntries(header.map((name, index) => [name, index]));
const problems = {
  schema: [], rowWidth: [], required: [], status: [], missing: [], byteMismatch: [],
  hashMismatch: [], dupPath: [], dupDocId: [], stamp: [], master: []
};
if (!hasBom) problems.schema.push('registry must start with UTF-8 BOM');
if (JSON.stringify(header) !== JSON.stringify(EXPECTED_HEADER)) {
  problems.schema.push(`header mismatch: ${header.join('|')}`);
}
const seenPath = new Map();
const seenDocId = new Map();
const rows = [];

for (const [offset, line] of lines.slice(1).entries()) {
  const f = splitCsvLine(line);
  const lineNo = offset + 2;
  if (f.length !== EXPECTED_HEADER.length) {
    problems.rowWidth.push(`line ${lineNo}: ${f.length}/${EXPECTED_HEADER.length}`);
    continue;
  }
  const p = String(f[at.path] ?? '').replaceAll('\\', '/').trim();
  const docId = String(f[at.doc_id] ?? '').trim();
  for (const name of ['version_stamp', 'doc_id', 'category', 'path', 'layer', 'status', 'data_scope', 'source_of_truth', 'bytes', 'sha256_16']) {
    if (!String(f[at[name]] ?? '').trim()) problems.required.push(`line ${lineNo}: empty ${name}`);
  }
  if (!ALLOWED_STATUSES.has(String(f[at.status] ?? '').trim())) {
    problems.status.push(`line ${lineNo}: unsupported status ${f[at.status] || '(empty)'}`);
  }

  if (seenPath.has(p)) problems.dupPath.push(`${docId} <-> ${seenPath.get(p)} : ${p}`);
  else seenPath.set(p, docId);
  if (seenDocId.has(docId)) problems.dupDocId.push(`${docId}: ${p} <-> ${seenDocId.get(docId)}`);
  else seenDocId.set(docId, p);

  let sha = '';
  if (!fs.existsSync(p)) {
    problems.missing.push(`${docId} : ${p}`);
  } else {
    const buf = fs.readFileSync(p);
    sha = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 16);
    if (!/^\d+$/.test(f[at.bytes]) || Number(f[at.bytes]) !== buf.length) {
      problems.byteMismatch.push(`${docId} : registry=${f[at.bytes]} actual=${buf.length} : ${p}`);
    }
    if (!/^[0-9a-f]{16}$/.test(f[at.sha256_16]) || f[at.sha256_16] !== sha) {
      problems.hashMismatch.push(`${docId} : registry=${f[at.sha256_16]} actual=${sha} : ${p}`);
    }
  }
  rows.push({ fields: f, sha, path: p, docId, lineNo });
}

// A draft/frozen stamp is one global state, not a row-local mixture.
const stamps = new Set(rows.map((row) => row.fields[at.version_stamp]));
if (stamps.size !== 1) problems.stamp.push(`mixed version_stamp values: ${[...stamps].join(' | ')}`);
const stamp = [...stamps][0] ?? '';
const draft = /^V\d{3}-draft$/.test(stamp);
const frozen = /^V\d{3} - (\d{6})$/.exec(stamp);
if (!draft && !frozen) problems.stamp.push(`invalid version_stamp: ${stamp}`);
for (const row of rows) {
  const frozenOn = String(row.fields[at.frozen_on] ?? '').trim();
  if (draft && frozenOn) problems.stamp.push(`${row.docId}: draft row has frozen_on=${frozenOn}`);
  if (frozen && frozenOn !== frozen[1]) problems.stamp.push(`${row.docId}: frozen_on=${frozenOn}, expected ${frozen[1]}`);
}

const masters = rows.filter((row) => row.fields[at.category] === 'V1정본');
if (masters.length !== MASTER_IDS.size) problems.master.push(`V1 master rows ${masters.length}/${MASTER_IDS.size}`);
for (const [p, expectedId] of MASTER_IDS) {
  const row = masters.find((candidate) => candidate.path === p);
  if (!row) { problems.master.push(`missing master row: ${p}`); continue; }
  if (row.docId !== expectedId) problems.master.push(`${p}: doc_id ${row.docId}, expected ${expectedId}`);
  if (row.fields[at.status] !== 'v1.0-canon') problems.master.push(`${p}: status ${row.fields[at.status]}`);
  if (row.fields[at.data_scope] !== '검증완료') problems.master.push(`${p}: data_scope ${row.fields[at.data_scope]}`);
  if (!fs.existsSync(p)) continue;
  const text = fs.readFileSync(p, 'utf8');
  const fm = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)?.[1] ?? '';
  const front = (name) => new RegExp(`^${name}:[ \\t]*([^\\r\\n]*)$`, 'm').exec(fm)?.[1]?.trim() ?? '';
  if (front('canon_version') !== stamp) problems.master.push(`${p}: front canon_version=${front('canon_version') || '(empty)'}, registry=${stamp}`);
  const rowFrozen = String(row.fields[at.frozen_on] ?? '').trim();
  if (front('frozen_on') !== rowFrozen) problems.master.push(`${p}: front frozen_on=${front('frozen_on') || '(empty)'}, registry=${rowFrozen || '(empty)'}`);
  if (front('status') !== 'binding') problems.master.push(`${p}: front status=${front('status') || '(empty)'}, expected binding`);
}

// The other direction. `missing paths 0` says every registered file exists; it
// says nothing about whether every file is registered, and those are different
// claims. A canon document nobody entered is a document with no recorded version,
// no bytes, no hash - invisible to exactly the check that exists to make canon
// auditable. Ninth instance of the same shape today: the set being checked was
// chosen by a list rather than by the directory.
const unregistered = [];
{
  // rows holds {fields, sha}, not the field array, so r[iPath] was undefined for
  // every row: the registered set came out empty and the check called all 94 files
  // unregistered when 92 are registered. A checker whose very first number is
  // alarming is more likely broken than the data is.
  const registered = new Set(rows.map((r) => r.path).filter(Boolean));
  const walk = (dir) => {
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      const rel = `${dir}/${e.name}`;
      if (e.isDirectory()) { walk(rel); continue; }
      if (!/\.(md|json|csv)$/.test(e.name)) continue;
      // The ledger is not an entry in itself. Registering the registry would make
      // its own bytes a row that changes every time any other row changes.
      if (rel === SRC) continue;
      if (!registered.has(rel)) unregistered.push(rel);
    }
  };
  walk('private/story/world/story-bible');
}

console.log(`registry rows: ${rows.length}`);
console.log(`schema problems: ${problems.schema.length}`);
problems.schema.forEach((m) => console.log('  SCHEMA  ' + m));
console.log(`row width problems: ${problems.rowWidth.length}`);
problems.rowWidth.forEach((m) => console.log('  WIDTH   ' + m));
console.log(`required-field problems: ${problems.required.length}`);
problems.required.forEach((m) => console.log('  REQUIRED ' + m));
console.log(`status problems: ${problems.status.length}`);
problems.status.forEach((m) => console.log('  STATUS   ' + m));
console.log(`unregistered files: ${unregistered.length}   (등재된 것이 다 있다 와 있는 것이 다 등재됐다 는 다른 주장이다)`);
unregistered.slice(0, 20).forEach((m) => console.log('  UNREGISTERED  ' + m));
if (unregistered.length > 20) console.log(`  ... 외 ${unregistered.length - 20}건`);
console.log(`missing paths: ${problems.missing.length}`);
problems.missing.forEach((m) => console.log('  MISSING  ' + m));
console.log(`byte mismatches: ${problems.byteMismatch.length}`);
problems.byteMismatch.forEach((m) => console.log('  BYTES    ' + m));
console.log(`SHA mismatches: ${problems.hashMismatch.length}`);
problems.hashMismatch.forEach((m) => console.log('  SHA      ' + m));
console.log(`duplicate paths: ${problems.dupPath.length}`);
problems.dupPath.forEach((m) => console.log('  DUP PATH ' + m));
console.log(`duplicate doc_id: ${problems.dupDocId.length}`);
problems.dupDocId.forEach((m) => console.log('  DUP ID   ' + m));
console.log(`stamp problems: ${problems.stamp.length}`);
problems.stamp.forEach((m) => console.log('  STAMP    ' + m));
console.log(`master contract problems: ${problems.master.length}`);
problems.master.forEach((m) => console.log('  MASTER   ' + m));

let freezeReady = false;
let freezeReason = 'agreement artifact unavailable';
try {
  const agreement = JSON.parse(fs.readFileSync('docs/story/canon-data-agreement.json', 'utf8'));
  const totals = agreement.totals ?? {};
  const docs = agreement.document_coverage ?? {};
  const clauses = agreement.clause_coverage ?? {};
  const terminal = agreement.terminal ?? {};
  const fingerprints = agreement.input_sha256 ?? {};
  const staleInputs = [];
  for (const [path, expected] of Object.entries(fingerprints)) {
    if (!fs.existsSync(path)) { staleInputs.push(`${path}:missing`); continue; }
    const actual = crypto.createHash('sha256').update(fs.readFileSync(path)).digest('hex');
    if (actual !== expected) staleInputs.push(path);
  }
  if (!Object.keys(fingerprints).length) staleInputs.push('input_sha256:missing');
  const unresolvedRegistry = rows.filter((row) => row.fields[at.data_scope] === '★검증대상' && ['pending-reconcile', 'conflict-review'].includes(row.fields[at.status]));
  const unfulfilledDirectives = (agreement.directive_statuses ?? []).filter((directive) => directive.status !== 'fulfilled');
  const exactKinds = clauses.total_master === 47 && clauses.classified === 47 &&
    clauses.kinds?.K === 28 && clauses.kinds?.D === 12 && clauses.kinds?.J === 2 && clauses.kinds?.M === 5;
  freezeReady = terminal.wi00_ready === true && staleInputs.length === 0 &&
    docs.read?.length === 7 && (docs.unread?.length ?? 0) === 0 &&
    clauses.checked_K === 28 && clauses.total_K === 28 && exactKinds &&
    totals.A === 0 && totals.B === 0 && totals.C === 0 &&
    unfulfilledDirectives.length === 0 && unresolvedRegistry.length === 0;
  freezeReason = `docs ${docs.read?.length ?? 0}/7 · K ${clauses.checked_K ?? 0}/${clauses.total_K ?? 0} · class ${clauses.classified ?? 0}/${clauses.total_master ?? 0} · A/B/C ${totals.A ?? '?'}/${totals.B ?? '?'}/${totals.C ?? '?'} · stale ${staleInputs.length} · D-open ${unfulfilledDirectives.length} · registry-open ${unresolvedRegistry.length}`;
} catch { /* reported as unavailable */ }
console.log(`registry integrity: ${Object.values(problems).reduce((n, list) => n + list.length, 0) + unregistered.length === 0 ? 'PASS' : 'FAIL'}`);
console.log(`V001 freeze-ready: ${freezeReady ? 'PASS' : 'HOLD'} (${freezeReason})`);

const bad = Object.values(problems).reduce((n, list) => n + list.length, 0) + unregistered.length;
process.exit(bad > 0 ? 1 : 0);
