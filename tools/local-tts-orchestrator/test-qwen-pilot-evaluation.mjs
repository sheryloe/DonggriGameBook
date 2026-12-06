import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {evaluatePilot, normalizeTranscript, editDistance, renderDashboard, SCHEMA} from './evaluate-qwen-pilot.mjs';

const base = 'G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/2026-09-08/codex-takeover';
const read = name => JSON.parse(fs.readFileSync(path.join(base, name), 'utf8'));
const report = read('listening-report.json');
const mapping = read('listening-seed-map.json');
const cases = [];
const check = (name, fn) => { fn(); cases.push(name); };

check('normalization', () => assert.equal(normalizeTranscript(' 길게 싸우지 마. '), '길게싸우지마'));
check('unicode-codepoint-edit-distance', () => assert.equal(editDistance('판매불가', '판매불과'), 1));
const first = evaluatePilot(report, mapping);
const second = evaluatePilot(structuredClone(report), structuredClone(mapping));
check('deterministic-receipt', () => assert.equal(first.receipt_digest, second.receipt_digest));
check('schema-and-boundaries', () => {
  assert.equal(first.schema, SCHEMA);
  assert.equal(first.human_receipt_created, false);
  assert.equal(first.human_listening_approved, false);
  assert.equal(first.next36_generation_authorized, false);
  assert.equal(first.runtime_promotion_authorized, false);
});
check('expected-selection', () => assert.deepEqual(first.selected_ids, ['63-C', '50-A', '69-B']));
check('all-nine-scored', () => assert.equal(first.rows.flatMap(row => row.candidates).length, 9));
check('raw-and-normalized-metrics', () => {
  for (const candidate of first.rows.flatMap(row => row.candidates)) {
    assert.equal(typeof candidate.transcript.raw_cer, 'number');
    assert.equal(typeof candidate.transcript.normalized_cer, 'number');
    assert.equal(typeof candidate.acoustic.effective_cps, 'number');
  }
});
check('mandatory-gates-and-reasons', () => {
  const rejected = first.rows.flatMap(row => row.candidates).filter(candidate => !candidate.eligible);
  assert.deepEqual(rejected.map(row => row.id).sort(), ['50-C', '63-A', '63-B']);
  assert(rejected.every(candidate => candidate.reject_reasons.includes('approximate_transcript_required')));
});
check('cps-breaks-69-tie', () => {
  const row = first.rows.find(item => item.ordinal === 69);
  assert.equal(row.candidates[0].id, '69-B');
  assert(row.candidates[0].acoustic.target_distance < row.candidates[1].acoustic.target_distance);
});
check('dashboard-is-non-authoritative', () => {
  const html = renderDashboard(first);
  assert(html.includes('63-C, 50-A, 69-B'));
  assert(html.includes('사람 영수증 생성 안 함'));
});
check('mapping-hash-drift-rejected', () => {
  const changed = structuredClone(mapping); changed[0].sha256 = '0'.repeat(64);
  assert.throws(() => evaluatePilot(report, changed), /mapping_audio_hash/);
});
check('bad-mechanical-is-ineligible', () => {
  const changed = structuredClone(report);
  const candidate = changed.rows.find(row => row.ordinal === 63).candidates.find(item => item.label === 'C');
  candidate.mechanical = false;
  const result = evaluatePilot(changed, mapping);
  const evaluated = result.rows.find(row => row.ordinal === 63).candidates.find(item => item.id === '63-C');
  assert.equal(evaluated.eligible, false);
  assert(evaluated.reject_reasons.includes('mechanical_required'));
});

console.log(JSON.stringify({pass:true, count:cases.length, cases, selected_ids:first.selected_ids, receipt_digest:first.receipt_digest, writes:0, generation_calls:0, runtime_promotion_authorized:false}, null, 2));
