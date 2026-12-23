// Read-only live checks for the three V1 canon documents that WI-00 had not
// opened, plus the eleven remaining machine-checkable MASTER clauses.
//
//   node scripts/story/verify-v001-document-contracts.mjs
//
// stdout is one JSON document. The process exits 1 when a checked contract is
// currently false, but parsing/denominator failures are represented explicitly
// rather than disappearing into a zero.

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const ROOT = process.cwd();
const BIBLE = 'private/story/world/story-bible';
const WORLD_PATH = `${BIBLE}/V1_WORLD_BIBLE.md`;
const QUEST_PATH = `${BIBLE}/V1_QUEST_ITEM_BIBLE.md`;
const VOICE_PATH = `${BIBLE}/V1_KOREAN_VOICE_RULES.md`;
const MASTER_PATH = `${BIBLE}/V1_CANON_MASTER.md`;

const read = (p) => fs.readFileSync(p, 'utf8');
const world = read(WORLD_PATH);
const quest = read(QUEST_PATH);
const voice = read(VOICE_PATH);
const master = read(MASTER_PATH);

const chapters = new Map();
for (let i = 1; i <= 20; i += 1) {
  const cid = `ch${String(i).padStart(2, '0')}`;
  chapters.set(cid, JSON.parse(read(`private/content/data/chapters/${cid}.json`)));
}
const runtime = JSON.parse(read('public/runtime-content/game-content-pack.json'));
const statsRegistry = JSON.parse(read('private/content/data/stats.registry.json')).stats ?? [];
const reputationInitializers = [
  { part: 'P2', key: 'reputation.blockade_bureau', formula: 'order-record' },
  { part: 'P2', key: 'reputation.harbor_contract', formula: 'debt+rescue' },
  { part: 'P3', key: 'reputation.quarantine_line', formula: 'order' },
  { part: 'P3', key: 'reputation.disclosure_bloc', formula: 'record' },
  { part: 'P4', key: 'reputation.gate_control', formula: 'order' },
  { part: 'P4', key: 'reputation.salt_station', formula: 'rescue' }
];
const sourceStatsByKey = new Map(statsRegistry.map((entry) => [entry.key, entry]));
const reputationInitialization = reputationInitializers.map((initializer) => {
  const source = sourceStatsByKey.get(initializer.key);
  const projected = runtime.stats_registry?.[initializer.key];
  return {
    ...initializer,
    source_default_zero: source?.type === 'number' && source?.default === 0,
    source_runtime_exact: JSON.stringify(source) === JSON.stringify(projected)
  };
});
const reputationInitializationFulfilled = reputationInitialization.length === 6
  && reputationInitialization.every((initializer) => initializer.source_default_zero && initializer.source_runtime_exact);
const campaignHandoffSource = read('packages/app-runtime/src/services/campaignHandoff.ts');
const reputationMapperStatic = campaignHandoffSource.includes('derivePartReputationInitialStats')
  && campaignHandoffSource.includes('"reputation.blockade_bureau"')
  && campaignHandoffSource.includes('"reputation.salt_station"')
  && campaignHandoffSource.includes('...derivePartReputationInitialStats(targetPartId, mergedStats)');
const worldOrgTargets = [
  { chapter: 'ch08', event_id: 'EV_CH08_ENTRY', body_index: 3, scene_index: 2, line_index: 1, text: '봉쇄 행정국이라는 이름이 봉쇄 제어실 뒷방에서 처음 입 밖에 나왔다.' },
  { chapter: 'ch12', event_id: 'EV_CH12_ACTION_A_OUTCOME_OWNER', body_index: 2, scene_index: 0, line_index: 2, text: '가중치 산출 규격의 발신처가 봉쇄 행정국이다.' },
  { chapter: 'ch19', event_id: 'EV_CH19_RESULT', body_index: 3, scene_index: 2, line_index: 1, text: '차문식이 자기가 그 승인 해시의 주인임을 인정한다.' }
];
const worldOrgExposure = worldOrgTargets.map((target) => {
  const source = chapters.get(target.chapter)?.events?.find((event) => event.event_id === target.event_id);
  const projected = runtime.chapters?.[target.chapter.toUpperCase()];
  const runtimeEvent = projected?.events?.find((event) => event.event_id === target.event_id);
  const runtimeById = projected?.events_by_id?.[target.event_id];
  return {
    ...target,
    source_text: source?.text?.body?.[target.body_index] === target.text && source?.text?.scene_blocks?.[target.scene_index]?.lines?.[target.line_index] === target.text,
    runtime_events_exact: JSON.stringify(source) === JSON.stringify(runtimeEvent),
    runtime_events_by_id_exact: JSON.stringify(source) === JSON.stringify(runtimeById)
  };
});
const worldOrgFulfilled = worldOrgExposure.every((target) => target.source_text && target.runtime_events_exact && target.runtime_events_by_id_exact);

const checks = [];
const supplemental = [];
const directives = [];
const add = (list, id, doc, subject, expected, actual, pass, owner_terms = [], evidence = {}) => {
  list.push({ id, doc, subject, expected: String(expected), actual: String(actual), pass: Boolean(pass), owner_terms, evidence });
};

const runGate = (script) => {
  const run = spawnSync(process.execPath, [script], { cwd: ROOT, encoding: 'utf8' });
  return {
    script,
    status: run.status,
    signal: run.signal,
    stdout: String(run.stdout ?? '').trim(),
    stderr: String(run.stderr ?? '').trim()
  };
};

const conditionKeys = new Set(['conditions', 'requires', 'complete_when', 'unlock_when', 'if']);
const conditionStrings = [];
const effectObjects = [];
const visit = (value, key = '') => {
  if (Array.isArray(value)) {
    for (const item of value) visit(item, key);
    return;
  }
  if (!value || typeof value !== 'object') {
    if (typeof value === 'string' && conditionKeys.has(key)) conditionStrings.push(value);
    return;
  }
  if (typeof value.op === 'string' && typeof value.target === 'string') effectObjects.push(value);
  for (const [childKey, child] of Object.entries(value)) visit(child, childKey);
};
for (const doc of chapters.values()) visit(doc);

const normalizeTarget = (target) => String(target ?? '').replace(/^flag:/, '').trim();
const writers = new Map();
for (const effect of effectObjects) {
  const key = normalizeTarget(effect.target);
  if (!writers.has(key)) writers.set(key, []);
  writers.get(key).push(effect);
}
const conditionBlob = conditionStrings.join('\n');

const sourceFiles = [];
const walkSource = (dir) => {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules') continue;
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walkSource(p);
    else if (/\.(?:ts|tsx)$/.test(entry.name)) sourceFiles.push(p);
  }
};
walkSource('apps');
walkSource('packages');
const code = sourceFiles.map(read).join('\n');
const isRead = (key) => conditionBlob.includes(key) || code.includes(key);

// K 1-2 — WORLD's three allowed location sets, not a brittle node-number map.
{
  const allowed = new Map([['ch11', new Set()], ['ch12', new Set()], ['ch15', new Set()]]);
  const row = /^\|\s*(CH11|CH12|CH15)\s*\|\s*\d+\s*\|[^|]*\|\s*`([^`]+)`\s*\|/;
  for (const line of world.split(/\r?\n/)) {
    const match = row.exec(line);
    if (match) allowed.get(match[1].toLowerCase()).add(match[2]);
  }
  const bad = [];
  const seen = new Set();
  let nodeCount = 0;
  for (const [cid, slugs] of allowed) {
    for (const node of chapters.get(cid)?.nodes ?? []) {
      nodeCount += 1;
      if (slugs.has(node.slug)) seen.add(`${cid}:${node.slug}`);
      else bad.push(`${node.node_id}:${node.slug ?? '(empty)'}`);
    }
  }
  add(checks, '1-2', 'V1_WORLD_BIBLE.md', 'CH11·12·15 허용 실장소 slug', 'slug 9 · nodes 15 · 범위 이탈 0', `slug ${[...allowed.values()].reduce((n, set) => n + set.size, 0)} · nodes ${nodeCount} · 이탈 ${bad.length}`, [...allowed.values()].reduce((n, set) => n + set.size, 0) === 9 && nodeCount === 15 && bad.length === 0 && seen.size === 9, ['무대 이식', 'slug'], { bad });
}

// K 4-2 — the repository's canonical structural receipt gate.
{
  const gate = runGate('scripts/story/verify-choice-receipts.mjs');
  add(checks, '4-2', 'V1_QUEST_ITEM_BIBLE.md', '선택 영수증 구조·효과 정합', 'exit 0', `exit ${gate.status}`, gate.status === 0, ['영수증', 'choice receipt'], { stdout: gate.stdout.split(/\r?\n/).slice(-8) });
}

// K 8-5 — exact twelve lineage keys and far-side reads.
{
  const gate = runGate('scripts/story/verify-lineage-consumption.mjs');
  const hasDenominator = /DEAD past the P1 boundary\s*:\s*0/.test(gate.stdout) && /degenerate \/ alias\s*:\s*3/.test(gate.stdout);
  add(checks, '8-5', 'V1_CANON_MASTER.md', 'P1 계보 12종 live 소비', 'DEAD 0 · 분류 12', `exit ${gate.status}`, gate.status === 0 && hasDenominator, ['P1 계보', 'WI-96'], { stdout: gate.stdout.split(/\r?\n/).slice(-7) });
}

// K 8-6 — rederive the two degenerate and one alias relationships from CH02.
{
  const ch02 = chapters.get('ch02');
  const sites = new Map();
  const noteSite = (target, site) => {
    const key = normalizeTarget(target);
    if (!sites.has(key)) sites.set(key, new Set());
    sites.get(key).add(site);
  };
  for (const event of ch02?.events ?? []) {
    for (const effect of event.on_enter_effects ?? []) noteSite(effect.target, `${event.event_id}:enter:${effect.meta?.if ?? ''}`);
    for (const choice of event.choices ?? []) {
      for (const effect of choice.effects ?? []) noteSite(effect.target, `${event.event_id}/${choice.choice_id}:${effect.meta?.if ?? ''}`);
    }
  }
  const same = (a, b) => {
    const left = [...(sites.get(a) ?? [])].sort();
    const right = [...(sites.get(b) ?? [])].sort();
    return JSON.stringify(left) === JSON.stringify(right);
  };
  const network = sites.get('baek_dohyeong_network_disabled')?.size ?? 0;
  const resolved = sites.get('baek_dohyeong_resolved_p1')?.size ?? 0;
  const alias = same('baek_dohyeong_expelled', 'baek_forge_destroyed');
  add(checks, '8-6', 'V1_CANON_MASTER.md', '백도형 축퇴·별칭 write-site 재계수', '축퇴 2 · alias 1', `network sites ${network} · resolved sites ${resolved} · alias ${alias}`, network >= 3 && resolved >= 3 && alias, ['축퇴', '별칭'], { sites: Object.fromEntries([...sites].filter(([key]) => key.startsWith('baek_')).map(([key, set]) => [key, [...set]])) });
}

// K 8-7 — the six rows named by the clause must be live or carry all three debt fields.
{
  const section = master.split('#### `WI-51` 산출 6종 판정')[1]?.split('#### 정정 1')[0] ?? '';
  const flags = [...section.matchAll(/^\|\s*`([^`]+)`\s*\|/gm)].map((match) => match[1]);
  const unresolved = flags.filter((flag) => !(writers.get(flag)?.length && isRead(flag)));
  add(checks, '8-7', 'V1_CANON_MASTER.md', 'PENDING 3조건 또는 live 소비', '표 6 · 미충족 0', `표 ${flags.length} · 미충족 ${unresolved.length}`, flags.length === 6 && unresolved.length === 0, ['FLAG_CITATION_INDEX', 'PENDING'], { flags, unresolved });
}

// K 8-8 — exact registered LEDGER families, across all chapter writer buckets.
{
  const families = [
    (flag) => /^ch\d\d_prep_\d+$/.test(flag),
    (flag) => /^ch\d\d_chapter_closed$/.test(flag),
    (flag) => /^p[1-4]\.anchor_[a-z_]+$/.test(flag),
    (flag) => /^p[1-4]\.ch\d\d_anchor_[a-z_]+$/.test(flag),
    (flag) => /^ch\d\d_route_official$/.test(flag),
    (flag) => /^ch\d\d_route_broker$/.test(flag),
    (flag) => /^ch\d\d_route_witness$/.test(flag),
    (flag) => /^ch\d\d_route_order$/.test(flag),
    (flag) => /^ch\d\d_route_solidarity$/.test(flag),
    (flag) => /^p4\.recall_p[123]_/.test(flag) && !/_standalone$|_unknown$|_lineage_without_ending$/.test(flag)
  ];
  const member = (flag) => families.some((test) => test(flag));
  const members = new Set();
  const effectless = [];
  const inspectBucket = (effects, site) => {
    const flags = (effects ?? []).filter((effect) => ['set_flag', 'clear_flag'].includes(effect.op)).map((effect) => normalizeTarget(effect.target)).filter(member);
    if (!flags.length) return;
    flags.forEach((flag) => members.add(flag));
    if (!(effects ?? []).some((effect) => !['set_flag', 'clear_flag'].includes(effect.op))) effectless.push(`${site}:${flags.join('|')}`);
  };
  for (const [cid, doc] of chapters) {
    for (const event of doc.events ?? []) {
      inspectBucket(event.on_enter_effects, `${cid}/${event.event_id}:enter`);
      for (const choice of event.choices ?? []) inspectBucket(choice.effects, `${cid}/${event.event_id}/${choice.choice_id}`);
    }
  }
  add(checks, '8-8', 'V1_CANON_MASTER.md', 'LEDGER 등재 계열 전 챕터 계수', 'members 101 · effectless writers 0', `members ${members.size} · effectless ${effectless.length}`, members.size === 101 && effectless.length === 0, ['LEDGER', 'ledger family'], { effectless: effectless.slice(0, 12) });
}

// K 8-11 — U-1~U-9's exact 17 keys exist and are consumed.
{
  const section = master.split('#### 만기 배정 — 챕터 사슬 단위로 묶는다')[1]?.split('#### ⚠ 오분류')[0] ?? '';
  const keys = new Set();
  for (const line of section.split(/\r?\n/).filter((line) => /^\| \*\*U-\d+/.test(line))) {
    for (const match of line.matchAll(/`(p[1-4][a-zA-Z0-9_.]+)`/g)) keys.add(match[1]);
  }
  const missingWrite = [...keys].filter((key) => !(writers.get(key)?.length || code.includes(key)));
  const missingRead = [...keys].filter((key) => !isRead(key));
  add(checks, '8-11', 'V1_CANON_MASTER.md', 'U-1~U-9 UNIMPLEMENTED live 재검사', 'keys 17 · write/read 누락 0', `keys ${keys.size} · write 누락 ${missingWrite.length} · read 누락 ${missingRead.length}`, keys.size === 17 && missingWrite.length === 0 && missingRead.length === 0, ['UNIMPLEMENTED', 'U-1'], { missingWrite, missingRead });
}

// K 8-16 — the five hearing debts were paid by WI-60 and are read in CH19.
{
  const flags = ['p4.hearing_witness_backed', 'p4.hearing_witness_alone', 'p4.hearing_paper_alone', 'p4.hearing_alone', 'p4.hearing_hidden_ledger'];
  const unpaid = flags.filter((flag) => !(writers.get(flag)?.length && isRead(flag)));
  add(checks, '8-16', 'V1_CANON_MASTER.md', '만기 소유자의 실제 부채 상환', 'hearing 5 · unpaid 0', `hearing ${flags.length} · unpaid ${unpaid.length}`, unpaid.length === 0, ['WI-60', '만기'], { unpaid });
}

// K 8-18 — reproduce the shared runtime's actual fallback strings.
{
  const formatValue = (value) => {
    if (/^-?\d+(?:\.\d+)?$/.test(value)) return value;
    const labels = { true: '충족', false: '미충족', official: '공식 경로', broker: '중개 경로', witness: '증언 경로', truth: '진실 우선', rescue: '구조 우선', forge: '재건 우선', lock: '봉쇄 우선', north: '북쪽', south: '남쪽', east: '동쪽', west: '서쪽' };
    if (/^(?:ENDING|END|P\d+_END)_/.test(value)) return '기록된 결말';
    return labels[value] ?? '지정 상태';
  };
  const describe = (condition) => {
    const disjunction = String(condition).split('|').map((entry) => entry.trim()).filter(Boolean);
    if (disjunction.length > 1) return disjunction.map(describe).join(' 또는 ');
    const normalized = disjunction[0] ?? String(condition).trim();
    if (normalized.startsWith('!flag:')) return '이미 완료한 현장 조치';
    if (normalized.startsWith('flag:')) return '선행 현장 조치 완료';
    const comparison = /^([a-zA-Z0-9_.:-]+)\s*(>=|<=|=|>|<)\s*([a-zA-Z0-9_.:-]+)$/.exec(normalized);
    if (!comparison) return '현재 진행 상태와 맞는 경로';
    const [, key, operator, value] = comparison;
    const labels = { field_actions_remaining: '남은 현장 행동', flood_pressure: '침수 압력', queue_pressure: '대기열 압력', pursuit_meter: '추적 지수', stamp_auth: '도장 인증', power_router: '현장 전력', 'p3.power_margin': '전력 여유', 'p3.sacrifice_load': '희생 부담', 'route.current': '현재 노선' };
    const operators = { '>=': '이상', '<=': '이하', '>': '초과', '<': '미만', '=': '일치' };
    return `${labels[key] ?? '현재 진행 조건'} ${formatValue(value)} ${operators[operator]}`;
  };
  const rawId = /(?:^|[\s(「'"])([a-z][a-z0-9]*(?:[._][a-z0-9]+)+)(?=[\s).,」'"]|$)/g;
  const slotId = /(?:^|[\s(·「'"])([A-Z][A-Z0-9]{2,}(?:_[A-Z0-9]+)*)(?=[\s).,·」'"]|$)/g;
  let candidateChoices = 0;
  let conditionEntries = 0;
  let badChoices = 0;
  let badEntries = 0;
  let occurrences = 0;
  const samples = [];
  for (let n = 6; n <= 20; n += 1) {
    const cid = `ch${String(n).padStart(2, '0')}`;
    for (const event of chapters.get(cid)?.events ?? []) {
      for (const choice of event.choices ?? []) {
        if (!(choice.conditions ?? []).length || String(choice.condition_hint ?? '').trim()) continue;
        candidateChoices += 1;
        conditionEntries += choice.conditions.length;
        let choiceBad = false;
        for (const condition of choice.conditions) {
          const rendered = describe(condition);
          const hits = [...rendered.matchAll(rawId)].length + [...rendered.matchAll(slotId)].length;
          if (!hits) continue;
          choiceBad = true;
          badEntries += 1;
          occurrences += hits;
          if (samples.length < 8) samples.push(`${cid}/${event.event_id}/${choice.choice_id}: ${rendered}`);
        }
        if (choiceBad) badChoices += 1;
      }
    }
  }
  const exactCoverage = candidateChoices === 145 && conditionEntries === 243;
  add(checks, '8-18', 'V1_KOREAN_VOICE_RULES.md', '공용 runtime 조건 fallback 식별자 노출', '145 choices · 243 entries · raw identifiers 0', `${badChoices}/${candidateChoices} choices · ${conditionEntries} entries · bad entries ${badEntries} · occurrences ${occurrences}`, exactCoverage && occurrences === 0, ['공용 app-runtime 조건', 'raw identifier', 'WI-100'], { samples, exactCoverage });
}

// K 8-20 — compare rates by cross multiplication, never floating thresholds.
{
  let total1 = 0; let with1 = 0; let total3 = 0; let with3 = 0; let emphasis = 0;
  for (let n = 6; n <= 20; n += 1) {
    const cid = `ch${String(n).padStart(2, '0')}`;
    for (const event of chapters.get(cid)?.events ?? []) {
      const blocks = event.text?.scene_blocks ?? [];
      const count = blocks.filter((block) => String(block.emphasis ?? '').trim()).length;
      emphasis += count;
      if (blocks.length === 1) { total1 += 1; if (count) with1 += 1; }
      if (blocks.length === 3) { total3 += 1; if (count) with3 += 1; }
    }
  }
  const comparable = total1 > 0 && total3 > 0;
  const equalRate = comparable && with1 * total3 === with3 * total1;
  add(checks, '8-20', 'V1_CANON_MASTER.md', 'P2~P4 emphasis 보유율과 블록 수 독립성', '1블록율 = 3블록율', `1블록 ${with1}/${total1} · 3블록 ${with3}/${total3} · emphasis ${emphasis}`, equalRate, ['emphasis 보유율', 'WI-103'], { comparable, cross_products: [with1 * total3, with3 * total1] });
}

// K 9-4 — only runtime-resolvable, non-empty files count as an icon.
{
  const section = quest.split('### 6-3.')[1]?.split('---\n\n## 7.')[0] ?? '';
  const ids = [...section.matchAll(/^\|\s*\d+\s*\|\s*`(itm_[a-z0-9_]+)`\s*\|/gm)].map((match) => match[1]);
  const extensions = ['png', 'webp', 'jpg', 'jpeg', 'svg'];
  const found = [];
  const missing = [];
  for (const id of ids) {
    const hit = extensions.map((extension) => `public/generated/icons/items/${id}.${extension}`).find((p) => fs.existsSync(p) && fs.statSync(p).size > 0);
    if (hit) found.push(hit); else missing.push(id);
  }
  add(checks, '9-4', 'V1_QUEST_ITEM_BIBLE.md', '아이템 아이콘 발주 대비 runtime 실파일', '40/40', `${found.length}/${ids.length}`, ids.length === 40 && missing.length === 0, ['아이템 아이콘 40종', 'WI-101'], { missing });
}

// Supplemental binding rules from the three documents. They do not change the
// MASTER K=28 denominator; they decide whether 7/7 means the documents were
// actually examined rather than merely opened.

// WORLD §2-2 current measurement.
{
  const asserted = Number(/`consume_slot`\s*op\s*(\d+)회/.exec(world)?.[1] ?? NaN);
  const actual = effectObjects.filter((effect) => effect.op === 'consume_slot').length;
  add(supplemental, 'WORLD-2-2', 'V1_WORLD_BIBLE.md', 'consume_slot 현재 수치', asserted, actual, Number.isFinite(asserted) && asserted === actual, ['consume_slot', 'WORLD 수치']);
}

// WORLD §3-2 duplicate map coordinates.
{
  const runtimeChapters = JSON.parse(read('public/runtime-content/game-content-pack.json')).chapters;
  const sourceGroups = [];
  const runtimeGroups = [];
  const sourceProjection = [];
  const runtimeProjection = [];
  for (let n = 6; n <= 20; n += 1) {
    const cid = `ch${String(n).padStart(2, '0')}`;
    const runtimeId = cid.toUpperCase();
    for (const [nodes, groups, projection] of [
      [chapters.get(cid)?.nodes ?? [], sourceGroups, sourceProjection],
      [runtimeChapters[runtimeId]?.nodes ?? [], runtimeGroups, runtimeProjection],
    ]) {
      const byCoord = new Map();
      for (const node of nodes) {
        const key = `${node.coordinates?.x ?? '?'}:${node.coordinates?.y ?? '?'}`;
        if (!byCoord.has(key)) byCoord.set(key, []);
        byCoord.get(key).push(node.node_id);
        projection.push(`${runtimeId}/${node.node_id}@${key}`);
      }
      for (const [coordinate, nodeIds] of byCoord) if (nodeIds.length > 1) groups.push(`${runtimeId}@${coordinate}:${nodeIds.join('|')}`);
    }
  }
  const sourceRuntimeAgreement = JSON.stringify(sourceProjection) === JSON.stringify(runtimeProjection);
  add(supplemental, 'WORLD-3-2', 'V1_WORLD_BIBLE.md', '동일 챕터 노드 좌표 중복과 runtime 일치', 'source/runtime groups 0/0 · agreement true', `source/runtime groups ${sourceGroups.length}/${runtimeGroups.length} · agreement ${sourceRuntimeAgreement}`, sourceGroups.length === 0 && runtimeGroups.length === 0 && sourceRuntimeAgreement, ['노드 좌표 중복', 'source/runtime agreement', 'WI-104'], { sourceGroups, runtimeGroups, sourceRuntimeAgreement });
}

// QUEST theme chains are the document's main item promise.
{
  const gate = runGate('scripts/story/verify-theme-item-chains.mjs');
  add(supplemental, 'QUEST-3', 'V1_QUEST_ITEM_BIBLE.md', '주제·경계 아이템 7개 획득/소비 사슬', 'broken 0', `exit ${gate.status}`, gate.status === 0, ['주제 아이템'], { stdout: gate.stdout.split(/\r?\n/).slice(-8) });
}

// VOICE length, cadence, narration, speaker attribution and selector contract.
{
  let dialogueLines = 0; let longDialogue = 0; let dialogueBlocks = 0; let overLongBlocks = 0; let noShortLineBlocks = 0; // 2026-09-06: VOICE-2-1 = 40자/줄 · 2줄/블록 (USER-20260906-P1-DECISIONS-001)
  let narrationLines = 0; let narrationOut = 0; let speakerlessBlocks = 0; let speakerlessLines = 0; let systemFallbackCandidates = 0;
  const narrationSelector = read('apps/part1/src/utils/narration.ts');
  const selectorContract = narrationSelector.includes('const dialogue = blocks.find')
    && narrationSelector.includes('const narration = blocks.find')
    && !narrationSelector.includes('const system = blocks.find')
    && !narrationSelector.includes('const firstBlock = blocks.find');
  const lengthOf = (line) => [...String(line).replace(/\s/gu, '')].length;
  for (const [, doc] of chapters) {
    for (const event of doc.events ?? []) {
      const blocks = event.text?.scene_blocks ?? [];
      const hasDialogue = blocks.some((block) => block.kind === 'dialogue' && (block.lines ?? []).length > 0);
      const hasSystem = blocks.some((block) => block.kind === 'system' && (block.lines ?? []).length > 0);
      if (!hasDialogue && hasSystem) systemFallbackCandidates += 1;
      for (const block of blocks) {
        const lengths = (block.lines ?? []).map(lengthOf);
        if (block.kind === 'dialogue') {
          dialogueBlocks += 1;
          dialogueLines += lengths.length;
          longDialogue += lengths.filter((length) => length > 40).length;
          if (lengths.length > 2) overLongBlocks += 1;
          if (!lengths.some((length) => length <= 20)) noShortLineBlocks += 1;
          if (!block.speaker_id) { speakerlessBlocks += 1; speakerlessLines += lengths.length; }
        }
        if (block.kind === 'narration') {
          narrationLines += lengths.length;
          narrationOut += lengths.filter((length) => length < 20 || length > 60).length; // 2026-09-06: VOICE-4 = 20~60자
        }
      }
    }
  }
  add(supplemental, 'VOICE-2-1', 'V1_KOREAN_VOICE_RULES.md', '대사 40자 상한·블록 2줄', '위반 0', `장문 ${longDialogue}/${dialogueLines} · 3줄 이상 블록 ${overLongBlocks}/${dialogueBlocks} · 짧은 줄 없는 블록(권장) ${noShortLineBlocks}`, longDialogue === 0 && overLongBlocks === 0, ['대사 길이 혼합', 'WI-105']);
  add(supplemental, 'VOICE-4', 'V1_KOREAN_VOICE_RULES.md', '내레이션 20~60자', '범위 밖 0', `${narrationOut}/${narrationLines}`, narrationOut === 0, ['내레이션 길이', 'WI-106']);
  add(supplemental, 'VOICE-2-SPEAKER', 'V1_KOREAN_VOICE_RULES.md', 'speaker_id 없는 dialogue', '0 blocks / 0 lines', `${speakerlessBlocks} blocks / ${speakerlessLines} lines`, speakerlessBlocks === 0, ['speaker_id 없는 dialogue', 'WI-107']);
  add(supplemental, 'VOICE-4-SELECTOR', 'V1_KOREAN_VOICE_RULES.md', 'narration selector는 dialogue→narration→body/empty이며 system/memory를 선택하지 않음', 'static order true · system candidates 75', `static order ${selectorContract} · system candidates ${systemFallbackCandidates}`, selectorContract && systemFallbackCandidates === 75, ['narration selector', 'system/memory 제외', 'WI-108']);
}

add(supplemental, 'WORLD-5-3-ORG', 'V1_WORLD_BIBLE.md', 'CH08 조직명 노출 · CH12 가중치 규격 발신처 · CH19 승인 해시 소유 인정', 'source/runtime/events_by_id exact for 3 target events', `fulfilled ${worldOrgFulfilled} · targets ${worldOrgExposure.length}`, worldOrgFulfilled, ['봉쇄 행정국', '차문식 승인 해시', 'WI-109'], { targets: worldOrgExposure });
add(supplemental, 'WORLD-9-3-REPUTATION', 'V1_WORLD_BIBLE.md', 'P2~P4 신규 평판 6키와 P1 4축 초기화', '6 source/runtime keys · mapper static true', `keys ${reputationInitialization.length} · source/runtime ${reputationInitializationFulfilled} · mapper ${reputationMapperStatic}`, reputationInitializationFulfilled && reputationMapperStatic, ['신규 평판 6키', '4축 초기값', 'WI-109'], { initializers: reputationInitialization });
const routeMarkerContract = read('schemas/chapter_event.schema.json').includes('"route_marker"') && read('packages/app-runtime/src/store/gameStore.ts').includes('route_marker_receipts');
add(supplemental, 'QUEST-4-6-ROUTE', 'V1_QUEST_ITEM_BIBLE.md', 'route marker 26개 영수증 표면', 'schema/store static true', `static ${routeMarkerContract}`, routeMarkerContract, ['route_marker', 'WI-110']);

// D work remains owned work, not A/B disagreement.
directives.push(
  { id: 'WORLD-D-ORG', doc: 'V1_WORLD_BIBLE.md', status: worldOrgFulfilled ? 'fulfilled' : 'unfulfilled', owner_terms: ['봉쇄 행정국 CH08 CH12 CH19', 'WI-109'], evidence: worldOrgExposure },
  { id: 'WORLD-D-REPUTATION', doc: 'V1_WORLD_BIBLE.md', status: reputationInitializationFulfilled && reputationMapperStatic ? 'fulfilled' : 'unfulfilled', owner_terms: ['신규 평판 6키', 'WI-109'], evidence: reputationInitialization },
  { id: 'QUEST-D-ROUTE', doc: 'V1_QUEST_ITEM_BIBLE.md', status: routeMarkerContract ? 'fulfilled' : 'unfulfilled', owner_terms: ['route marker 26개', 'WI-110'] },
);

const result = {
  generated_by: 'scripts/story/verify-v001-document-contracts.mjs',
  documents_read: ['V1_WORLD_BIBLE.md', 'V1_QUEST_ITEM_BIBLE.md', 'V1_KOREAN_VOICE_RULES.md'],
  master_k_checks: checks,
  supplemental_document_checks: supplemental,
  directives,
  totals: {
    master_checked: checks.length,
    master_failed: checks.filter((check) => !check.pass).length,
    supplemental_checked: supplemental.length,
    supplemental_failed: supplemental.filter((check) => !check.pass).length
  }
};

console.log(JSON.stringify(result, null, 2));
process.exit(result.totals.master_failed + result.totals.supplemental_failed > 0 ? 1 : 0);
