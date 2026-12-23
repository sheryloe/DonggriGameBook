import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const expectedRequirementsSha = 'e4ae0a9f3694e2a702d30a1e8666e32d54cc065dbc8c5971e549b3cc3753c85c';
const expectedChapterEntries = [15, 8, 8, 8, 36, 15, 8, 8, 8, 16, 16, 8, 8, 8, 73];

const readJson = (relativePath) => JSON.parse(fs.readFileSync(path.join(root, relativePath), 'utf8'));
const sha256 = (relativePath) => crypto.createHash('sha256').update(fs.readFileSync(path.join(root, relativePath))).digest('hex');

function formatChoiceRequirementValue(value) {
  if (/^-?\d+(?:\.\d+)?$/.test(value)) return value;
  const labels = {
    true: '충족', false: '미충족', official: '공식 경로', broker: '중개 경로', witness: '증언 경로',
    truth: '진실 우선', rescue: '구조 우선', forge: '재건 우선', lock: '봉쇄 우선',
    north: '북쪽', south: '남쪽', east: '동쪽', west: '서쪽',
  };
  if (/^(?:ENDING|END|P\d+_END)_/.test(value)) return '기록된 결말';
  return labels[value] ?? '지정 상태';
}

function describeChoiceRequirement(condition) {
  const disjunction = String(condition).split('|').map((entry) => entry.trim()).filter(Boolean);
  if (disjunction.length > 1) return disjunction.map(describeChoiceRequirement).join(' 또는 ');
  const normalized = disjunction[0] ?? String(condition).trim();
  if (normalized.startsWith('!flag:')) return '이미 완료한 현장 조치';
  if (normalized.startsWith('flag:')) return '선행 현장 조치 완료';
  const comparison = /^([a-zA-Z0-9_.:-]+)\s*(>=|<=|=|>|<)\s*([a-zA-Z0-9_.:-]+)$/.exec(normalized);
  if (!comparison) return '현재 진행 상태와 맞는 경로';
  const [, key, operator, value] = comparison;
  const labels = {
    field_actions_remaining: '남은 현장 행동', flood_pressure: '침수 압력', queue_pressure: '대기열 압력',
    pursuit_meter: '추적 지수', stamp_auth: '도장 인증', power_router: '현장 전력',
    'p3.power_margin': '전력 여유', 'p3.sacrifice_load': '희생 부담', 'route.current': '현재 노선',
  };
  const operators = { '>=': '이상', '<=': '이하', '>': '초과', '<': '미만', '=': '일치' };
  return `${labels[key] ?? '현재 진행 조건'} ${formatChoiceRequirementValue(value)} ${operators[operator]}`;
}

function collect(chapter) {
  const records = [];
  for (const event of chapter.events ?? []) {
    for (const choice of event.choices ?? []) {
      if (!(choice.conditions ?? []).length || String(choice.condition_hint ?? '').trim()) continue;
      records.push({ eventId: event.event_id, choiceId: choice.choice_id, conditions: choice.conditions });
    }
  }
  return records;
}

const runtime = readJson('public/runtime-content/game-content-pack.json');
const sourceRecords = [];
const runtimeRecords = [];
const chapterEntryCounts = [];
const rawSamples = [];

for (let chapterNumber = 6; chapterNumber <= 20; chapterNumber += 1) {
  const lowerId = `ch${String(chapterNumber).padStart(2, '0')}`;
  const upperId = lowerId.toUpperCase();
  const source = collect(readJson(`private/content/data/chapters/${lowerId}.json`));
  const projected = collect(runtime.chapters[upperId]);
  chapterEntryCounts.push(source.reduce((sum, record) => sum + record.conditions.length, 0));
  sourceRecords.push(...source.map((record) => ({ chapterId: upperId, ...record })));
  runtimeRecords.push(...projected.map((record) => ({ chapterId: upperId, ...record })));
}

const sourceEntries = sourceRecords.reduce((sum, record) => sum + record.conditions.length, 0);
const runtimeEntries = runtimeRecords.reduce((sum, record) => sum + record.conditions.length, 0);
const projectionExact = JSON.stringify(sourceRecords) === JSON.stringify(runtimeRecords);

for (const record of sourceRecords) {
  for (const condition of record.conditions) {
    const rendered = describeChoiceRequirement(condition);
    const rawTokens = String(condition).match(/[A-Za-z][A-Za-z0-9_.:-]*/g) ?? [];
    const leaked = rawTokens.filter((token) => token !== 'flag' && !/^\d/.test(token) && rendered.includes(token));
    const rawPattern = /\b(?:[a-z][A-Za-z0-9]*(?:[._:][A-Za-z0-9]+)+|[A-Z][A-Z0-9]{2,}(?:_[A-Z0-9]+)+)\b/;
    if (leaked.length || rawPattern.test(rendered)) {
      rawSamples.push({ chapterId: record.chapterId, eventId: record.eventId, choiceId: record.choiceId, condition, rendered, leaked });
    }
  }
}

const appSource = fs.readFileSync(path.join(root, 'packages/app-runtime/src/App.tsx'), 'utf8');
const contractSource = fs.readFileSync(path.join(root, 'scripts/story/verify-v001-document-contracts.mjs'), 'utf8');
const formatterBound = appSource.includes('function formatChoiceRequirementValue')
  && appSource.includes('labels[key] ?? "현재 진행 조건"')
  && appSource.includes('choice.conditions.map(describeChoiceRequirement)');
const documentContractBound = contractSource.includes("candidateChoices === 145 && conditionEntries === 243")
  && contractSource.includes("labels[key] ?? '현재 진행 조건'");
const requirementsSha = sha256('packages/app-runtime/src/engine/requirements.ts');

const checks = {
  sourceChoices: sourceRecords.length,
  sourceEntries,
  runtimeChoices: runtimeRecords.length,
  runtimeEntries,
  chapterEntryCounts,
  sourceRuntimeExact: projectionExact,
  rawExposures: rawSamples.length,
  formatterBound,
  documentContractBound,
  requirementsSha,
  evaluatorInvariant: requirementsSha === expectedRequirementsSha,
};
const pass = sourceRecords.length === 145
  && sourceEntries === 243
  && runtimeRecords.length === 145
  && runtimeEntries === 243
  && JSON.stringify(chapterEntryCounts) === JSON.stringify(expectedChapterEntries)
  && projectionExact
  && rawSamples.length === 0
  && formatterBound
  && documentContractBound
  && requirementsSha === expectedRequirementsSha;

console.log(JSON.stringify({ stage: 'S06R', result: pass ? 'PASS' : 'FAIL', checks, rawSamples: rawSamples.slice(0, 8) }, null, 2));
process.exit(pass ? 0 : 1);
