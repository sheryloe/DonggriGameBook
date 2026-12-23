import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

export const SCHEMA = 'donggrol.p1.qwen_pilot_machine_evaluation.v1';
export const TARGET_CPS = 5;

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const stable = value => JSON.stringify(value, (_, item) =>
  item && typeof item === 'object' && !Array.isArray(item)
    ? Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]]))
    : item);
const assert = (condition, message) => { if (!condition) throw new Error(message); };
const round = value => Math.round(value * 10000) / 10000;

export function normalizeTranscript(value) {
  return String(value).normalize('NFKC').toLocaleLowerCase('ko-KR')
    .replace(/[\p{P}\p{S}\s]/gu, '');
}

export function editDistance(left, right) {
  const a = Array.from(left), b = Array.from(right);
  let previous = Array.from({length: b.length + 1}, (_, index) => index);
  for (let row = 1; row <= a.length; row++) {
    const current = [row];
    for (let column = 1; column <= b.length; column++) {
      current[column] = Math.min(
        current[column - 1] + 1,
        previous[column] + 1,
        previous[column - 1] + (a[row - 1] === b[column - 1] ? 0 : 1)
      );
    }
    previous = current;
  }
  return previous[b.length];
}

function transcriptMetrics(expected, heard) {
  const expectedNormal = normalizeTranscript(expected);
  const heardNormal = normalizeTranscript(heard);
  const rawDistance = editDistance(expected, heard);
  const normalDistance = editDistance(expectedNormal, heardNormal);
  return {
    expected_raw: expected,
    heard_raw: heard,
    strict_exact: expected === heard,
    raw_edit_distance: rawDistance,
    raw_cer: round(rawDistance / Math.max(Array.from(expected).length, 1)),
    expected_normalized: expectedNormal,
    heard_normalized: heardNormal,
    normalized_exact: expectedNormal === heardNormal,
    normalized_edit_distance: normalDistance,
    normalized_cer: round(normalDistance / Math.max(Array.from(expectedNormal).length, 1))
  };
}

function evaluateCandidate(row, candidate, mapping, targetCps) {
  assert(typeof candidate.id === 'string' && candidate.id === `${row.ordinal}-${candidate.label}`, 'candidate_identity');
  const authority = mapping.find(item => item.id === candidate.id);
  assert(authority, `mapping_missing:${candidate.id}`);
  assert(authority.ordinal === row.ordinal && authority.label === candidate.label, `mapping_identity:${candidate.id}`);
  assert(authority.sha256 === candidate.metrics?.sha256, `mapping_audio_hash:${candidate.id}`);
  const transcript = transcriptMetrics(row.text, candidate.heard);
  const duration = Number(candidate.metrics.duration_seconds ?? candidate.duration);
  const leading = Number(candidate.metrics.leading_silence_seconds);
  const trailing = Number(candidate.metrics.trailing_silence_seconds);
  const activeSeconds = Math.max(0, duration - leading - trailing);
  const effectiveCps = activeSeconds > 0 ? Array.from(transcript.expected_normalized).length / activeSeconds : null;
  const mechanical = candidate.mechanical === true && candidate.metrics.passed === true;
  const approximate = candidate.approximate_pass === true;
  const rejectReasons = [];
  if (!mechanical) rejectReasons.push('mechanical_required');
  if (!approximate) rejectReasons.push('approximate_transcript_required');
  if (!(activeSeconds > 0) || effectiveCps === null || !Number.isFinite(effectiveCps)) rejectReasons.push('effective_cps_unavailable');
  return {
    id: candidate.id,
    ordinal: row.ordinal,
    label: candidate.label,
    job_id: authority.job_id,
    wav: path.resolve(authority.file),
    wav_sha256: authority.sha256,
    transcript,
    approximate_pass: approximate,
    mechanical_pass: mechanical,
    acoustic: {
      duration_seconds: duration,
      active_seconds: round(activeSeconds),
      effective_cps: effectiveCps === null ? null : round(effectiveCps),
      target_cps: targetCps,
      target_distance: effectiveCps === null ? null : round(Math.abs(effectiveCps - targetCps)),
      leading_silence_seconds: leading,
      trailing_silence_seconds: trailing,
      clipped_samples: candidate.metrics.clipped_samples
    },
    eligible: rejectReasons.length === 0,
    reject_reasons: rejectReasons
  };
}

export function compareCandidates(left, right) {
  if (left.eligible !== right.eligible) return left.eligible ? -1 : 1;
  if (left.transcript.normalized_exact !== right.transcript.normalized_exact) return left.transcript.normalized_exact ? -1 : 1;
  if (left.transcript.normalized_cer !== right.transcript.normalized_cer) return left.transcript.normalized_cer - right.transcript.normalized_cer;
  const leftDistance = left.acoustic.target_distance ?? Number.POSITIVE_INFINITY;
  const rightDistance = right.acoustic.target_distance ?? Number.POSITIVE_INFINITY;
  if (leftDistance !== rightDistance) return leftDistance - rightDistance;
  if (left.acoustic.leading_silence_seconds !== right.acoustic.leading_silence_seconds) return left.acoustic.leading_silence_seconds - right.acoustic.leading_silence_seconds;
  return left.job_id.localeCompare(right.job_id, 'en');
}

export function evaluatePilot(report, mapping, {targetCps = TARGET_CPS} = {}) {
  assert(report?.schema === 'donggrol.blind_pilot.v1', 'report_schema');
  assert(Array.isArray(report.rows) && report.rows.length === 3, 'pilot_row_count');
  assert(Array.isArray(mapping) && mapping.length === 9, 'pilot_mapping_count');
  assert(new Set(mapping.map(row => row.id)).size === 9, 'pilot_mapping_duplicates');
  assert(targetCps > 0 && Number.isFinite(targetCps), 'target_cps');
  const rows = report.rows.map(row => {
    assert(Array.isArray(row.candidates) && row.candidates.length === 3, `candidate_count:${row.ordinal}`);
    const candidates = row.candidates.map(candidate => evaluateCandidate(row, candidate, mapping, targetCps)).sort(compareCandidates);
    const winner = candidates.find(candidate => candidate.eligible) ?? null;
    return {
      ordinal: row.ordinal,
      speaker: row.speaker,
      text: row.text,
      status: winner ? 'machine_selected' : 'machine_rejected_all',
      selected: winner ? {id: winner.id, label: winner.label, job_id: winner.job_id, wav_sha256: winner.wav_sha256} : null,
      candidates: candidates.map((candidate, index) => ({...candidate, rank: index + 1}))
    };
  });
  const contract = {
    approval_id: 'APR-DGB-QUEST-011',
    source_schema: report.schema,
    source_report_sha256: sha256(Buffer.from(JSON.stringify(report))),
    mapping_sha256: sha256(Buffer.from(JSON.stringify(mapping))),
    policy: {
      eligibility: ['mechanical_pass', 'approximate_pass', 'effective_cps_available'],
      ranking: ['normalized_exact_desc', 'normalized_cer_asc', 'effective_cps_target_distance_asc', 'leading_silence_asc', 'job_id_asc'],
      normalization: 'Unicode NFKC, Korean locale lowercase, remove Unicode punctuation/symbols/whitespace',
      effective_cps: 'normalized expected characters / (duration - leading silence - trailing silence)',
      target_cps: targetCps
    },
    rows,
    selected_ids: rows.map(row => row.selected?.id ?? null),
    all_rows_selected: rows.every(row => row.selected !== null),
    human_receipt_created: false,
    human_listening_approved: false,
    next36_generation_authorized: false,
    runtime_promotion_authorized: false
  };
  return {...contract, schema: SCHEMA, receipt_digest: sha256(Buffer.from(stable(contract)))};
}

const escapeHtml = value => String(value).replace(/[&<>"']/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));
export function renderDashboard(receipt) {
  const cards = receipt.rows.map(row => `<section><h2>${row.ordinal}. ${escapeHtml(row.speaker)} <b>${row.selected ? escapeHtml(row.selected.id) : '모두 거부'}</b></h2><p>${escapeHtml(row.text)}</p><table><thead><tr><th>순위</th><th>후보</th><th>적격</th><th>정규 일치</th><th>CER</th><th>유효 CPS</th><th>목표 거리</th><th>앞 침묵</th><th>인식문</th><th>거부 사유</th></tr></thead><tbody>${row.candidates.map(candidate => `<tr class="${candidate.eligible ? 'pass' : 'fail'}"><td>${candidate.rank}</td><td>${escapeHtml(candidate.id)}</td><td>${candidate.eligible ? '통과' : '거부'}</td><td>${candidate.transcript.normalized_exact ? '예' : '아니오'}</td><td>${candidate.transcript.normalized_cer}</td><td>${candidate.acoustic.effective_cps ?? '-'}</td><td>${candidate.acoustic.target_distance ?? '-'}</td><td>${candidate.acoustic.leading_silence_seconds}</td><td>${escapeHtml(candidate.transcript.heard_raw)}</td><td>${escapeHtml(candidate.reject_reasons.join(', ') || '-')}</td></tr>`).join('')}</tbody></table></section>`).join('');
  return `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Qwen pilot machine evaluation</title><style>body{font-family:system-ui,sans-serif;margin:24px;background:#111827;color:#e5e7eb}section{margin:20px 0;padding:16px;background:#1f2937;border-radius:12px;overflow:auto}b{color:#86efac}table{border-collapse:collapse;width:100%;font-size:14px}th,td{padding:8px;border-bottom:1px solid #374151;text-align:left}.pass{background:#052e16}.fail{opacity:.68}code{color:#93c5fd}</style><h1>Qwen 대표 9개 기계 평가</h1><p>선택: <code>${escapeHtml(receipt.selected_ids.join(', '))}</code> · 목표 발화율 ${receipt.policy.target_cps}자/초 · 사람 영수증 생성 안 함 · 런타임 반영 금지</p>${cards}</html>`;
}

function parseArgs(args) {
  const values = {};
  for (const arg of args) {
    const match = /^--(report|mapping|output|dashboard)=(.+)$/.exec(arg);
    assert(match, `unknown_argument:${arg}`);
    assert(values[match[1]] === undefined, `duplicate_argument:${match[1]}`);
    values[match[1]] = path.resolve(match[2]);
  }
  assert(values.report && values.mapping, 'report_and_mapping_required');
  return values;
}

function writeExclusive(file, bytes) {
  assert(!fs.existsSync(file), `output_exists:${file}`);
  fs.mkdirSync(path.dirname(file), {recursive: true});
  fs.writeFileSync(file, bytes, {flag: 'wx'});
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const reportBytes = fs.readFileSync(args.report);
  const mappingBytes = fs.readFileSync(args.mapping);
  const receipt = evaluatePilot(JSON.parse(reportBytes), JSON.parse(mappingBytes));
  const json = JSON.stringify(receipt, null, 2) + '\n';
  if (args.output) writeExclusive(args.output, json);
  if (args.dashboard) writeExclusive(args.dashboard, renderDashboard(receipt));
  if (!args.output) process.stdout.write(json);
}

const self = fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(self)) {
  try { main(); } catch (error) { console.error(JSON.stringify({status:'failed_closed', error:String(error), writes:0})); process.exitCode = 1; }
}
