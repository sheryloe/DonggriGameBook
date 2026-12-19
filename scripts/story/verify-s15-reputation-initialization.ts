import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  applyCampaignHandoffRecord,
  derivePartReputationInitialStats
} from '../../packages/app-runtime/src/services/campaignHandoff';

const root = process.cwd();
const readJson = (relativePath: string) => JSON.parse(fs.readFileSync(path.join(root, relativePath), 'utf8'));

const initializers = [
  { part: 'P2', key: 'reputation.blockade_bureau', expected: 2 },
  { part: 'P2', key: 'reputation.harbor_contract', expected: 4 },
  { part: 'P3', key: 'reputation.quarantine_line', expected: 4 },
  { part: 'P3', key: 'reputation.disclosure_bloc', expected: 2 },
  { part: 'P4', key: 'reputation.gate_control', expected: 4 },
  { part: 'P4', key: 'reputation.salt_station', expected: 3 }
];
const axes = {
  'campaign.P1.axis.record': 2,
  'campaign.P1.axis.rescue': 3,
  'campaign.P1.axis.order': 4,
  'campaign.P1.axis.debt': 1
};
const sourceStats = readJson('private/content/data/stats.registry.json').stats;
const runtimeStats = readJson('public/runtime-content/game-content-pack.json').stats_registry;
const sourceByKey = new Map(sourceStats.map((entry: { key: string }) => [entry.key, entry]));

for (const initializer of initializers) {
  const source = sourceByKey.get(initializer.key);
  assert.deepEqual(source, runtimeStats[initializer.key], `${initializer.key}: source/runtime projection`);
  assert.equal(source.type, 'number', `${initializer.key}: numeric`);
  assert.equal(source.default, 0, `${initializer.key}: default zero`);
  assert.equal(derivePartReputationInitialStats(initializer.part, axes)[initializer.key], initializer.expected, `${initializer.key}: formula`);
}

assert.deepEqual(Object.keys(derivePartReputationInitialStats('P2', axes)).sort(), ['reputation.blockade_bureau', 'reputation.harbor_contract']);
assert.deepEqual(Object.keys(derivePartReputationInitialStats('P3', axes)).sort(), ['reputation.disclosure_bloc', 'reputation.quarantine_line']);
assert.deepEqual(Object.keys(derivePartReputationInitialStats('P4', axes)).sort(), ['reputation.gate_control', 'reputation.salt_station']);
assert.deepEqual(derivePartReputationInitialStats('P1', axes), {});

const record = {
  schema: 'donggrol.campaign_handoff.v1',
  record_id: 's15-verifier-p2',
  source_part_id: 'P1',
  source_chapter_id: 'CH05',
  target_part_id: 'P2',
  target_chapter_id: 'CH06',
  ending_id: null,
  carryover_keys: [],
  stats: axes,
  flags: {},
  part1_carry_flags: null,
  created_at: '2026-08-29T00:00:00.000Z'
} as any;
const runtime = {
  stats: { ...axes, 'reputation.record_bureau': 7, 'reputation.under_market': -2, 'reputation.blockade_bureau': 99 },
  flags: {}
} as any;
const applied = applyCampaignHandoffRecord(runtime, 'P2', record);
assert.equal(applied.stats['reputation.blockade_bureau'], 2, 'P2 blockade initialization');
assert.equal(applied.stats['reputation.harbor_contract'], 4, 'P2 harbor initialization');
assert.equal(applied.stats['reputation.record_bureau'], 7, 'unrelated carried reputation preserved');
assert.equal(applied.stats['reputation.under_market'], -2, 'unrelated carried relationship preserved');
assert.strictEqual(applyCampaignHandoffRecord(applied, 'P2', record), applied, 'same record is idempotent');

const documentVerifier = fs.readFileSync(path.join(root, 'scripts/story/verify-v001-document-contracts.mjs'), 'utf8');
assert.ok(documentVerifier.includes("'WORLD-9-3-REPUTATION'"), 'document contract assertion present');
assert.ok(documentVerifier.includes("id: 'WORLD-D-REPUTATION'"), 'document directive present');

console.log(JSON.stringify({
  pass: true,
  source_runtime_entries: initializers.length,
  formulas: initializers.length,
  target_isolation: true,
  repeated_record_idempotent: true,
  unrelated_carry_preserved: true
}));
