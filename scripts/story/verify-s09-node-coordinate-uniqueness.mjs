import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const preimageRoot = 'E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-08-29/v001-wave-a/s09-d4981144bbbc/preimages';
const gridOffsets = [[4, 0], [0, -4], [-4, 0], [0, 4]];
const relocations = [];
for (let chapterNumber = 6; chapterNumber <= 20; chapterNumber += 1) {
  const chapterId = `CH${String(chapterNumber).padStart(2, '0')}`;
  relocations.push({ chapterId, nodeId: `${chapterId}_N03`, before: { x: 22, y: 74 }, after: { x: 26, y: 74 } });
}
relocations.push({ chapterId: 'CH18', nodeId: 'CH18_N02', before: { x: 26, y: 70 }, after: { x: 30, y: 70 } });

const readJson = (base, relativePath) => JSON.parse(fs.readFileSync(path.join(base, relativePath), 'utf8'));
const coordinateKey = (coordinate) => `${coordinate.x},${coordinate.y}`;
const findNode = (chapter, nodeId) => (chapter.nodes ?? []).find((node) => node.node_id === nodeId);

function duplicateGroups(chapter) {
  const byCoordinate = new Map();
  for (const node of chapter.nodes ?? []) {
    const key = coordinateKey(node.coordinates);
    if (!byCoordinate.has(key)) byCoordinate.set(key, []);
    byCoordinate.get(key).push(node.node_id);
  }
  return [...byCoordinate.entries()].filter(([, nodeIds]) => nodeIds.length > 1);
}

function expectedNearestCoordinate(chapter, relocation) {
  const used = new Set((chapter.nodes ?? [])
    .filter((node) => node.node_id !== relocation.nodeId)
    .map((node) => coordinateKey(node.coordinates)));
  for (const [dx, dy] of gridOffsets) {
    const candidate = { x: relocation.before.x + dx, y: relocation.before.y + dy };
    if (!used.has(coordinateKey(candidate))) return candidate;
  }
  return null;
}

function restoreCoordinates(chapter, chapterRelocations, includeIndex = false) {
  for (const relocation of chapterRelocations) {
    const node = findNode(chapter, relocation.nodeId);
    node.coordinates = { ...relocation.before };
    if (includeIndex && chapter.nodes_by_id?.[relocation.nodeId]) chapter.nodes_by_id[relocation.nodeId].coordinates = { ...relocation.before };
  }
}

const runtimePath = 'public/runtime-content/game-content-pack.json';
const runtime = readJson(root, runtimePath);
const runtimePreimage = readJson(preimageRoot, runtimePath);
const selfTestUnallowlistedContent = process.argv.includes('--self-test-unallowlisted-content');
const routeNote = '이 챕터에서 고른 노선이 남긴 흔적';
const routeTitleRepairs = {
  qt_ch12_route_2: '호출부호 복원 흔적',
  qt_ch13_route_3: '보관 슬롯 재배치 흔적',
  qt_ch15_route_1: '잔류 인수 흔적',
  qt_ch17_route_1: '부식 기록 공개 흔적',
  qt_ch20_route_1: '최종 카메라 라인 흔적',
};
const speakerAllowlist = {
  CH11: {
    EV_CH11_RESULT_AUDIT: 'npc_park_isaac',
    EV_CH11_RESULT_EVIDENCE: 'npc_park_isaac',
    EV_CH11_RESULT_RESERVE: 'npc_park_isaac',
  },
  CH17: {
    EV_CH17_ROUTE_ORDER: 'npc_shin_dogyeom',
    EV_CH17_ROUTE_WITNESS: 'npc_shin_dogyeom',
    EV_CH17_ROUTE_SOLIDARITY: 'npc_shin_dogyeom',
  },
};
const bridgeAllowlist = {
  CH08: { eventId: 'EV_CH08_ENTRY', body: 3, scene: 2, line: 1, text: '봉쇄 행정국이라는 이름이 봉쇄 제어실 뒷방에서 처음 입 밖에 나왔다.' },
  CH12: { eventId: 'EV_CH12_ACTION_A_OUTCOME_OWNER', body: 2, scene: 0, line: 2, text: '가중치 산출 규격의 발신처가 봉쇄 행정국이다.' },
  CH19: { eventId: 'EV_CH19_RESULT', body: 3, scene: 2, line: 1, text: '차문식이 자기가 그 승인 해시의 주인임을 인정한다.' },
};
const registryAllowlist = {
  'reputation.blockade_bureau': { key: 'reputation.blockade_bureau', type: 'number', default: 0, polarity: 'gain', label_ko: '봉쇄 행정국 평판', surface_tokens: ['봉쇄 행정국', '평판'] },
  'reputation.harbor_contract': { key: 'reputation.harbor_contract', type: 'number', default: 0, polarity: 'gain', label_ko: '하항 계약망 평판', surface_tokens: ['하항 계약망', '평판'] },
  'reputation.quarantine_line': { key: 'reputation.quarantine_line', type: 'number', default: 0, polarity: 'gain', label_ko: '동해 격리선 관리단 평판', surface_tokens: ['동해 격리선 관리단', '평판'] },
  'reputation.disclosure_bloc': { key: 'reputation.disclosure_bloc', type: 'number', default: 0, polarity: 'gain', label_ko: '기록 공개파 평판', surface_tokens: ['기록 공개파', '평판'] },
  'reputation.gate_control': { key: 'reputation.gate_control', type: 'number', default: 0, polarity: 'gain', label_ko: '차문식 보존파 평판', surface_tokens: ['차문식 보존파', '평판'] },
  'reputation.salt_station': { key: 'reputation.salt_station', type: 'number', default: 0, polarity: 'gain', label_ko: '소금 정거장 자치회 평판', surface_tokens: ['소금 정거장 자치회', '평판'] },
};

function requireValue(value, label) {
  if (!value) throw new Error(`missing composed allowlist target: ${label}`);
  return value;
}

function applyCoordinates(chapter, chapterRelocations, includeIndex = false) {
  for (const relocation of chapterRelocations) {
    const node = requireValue(findNode(chapter, relocation.nodeId), relocation.nodeId);
    node.coordinates = { ...relocation.after };
    if (includeIndex) requireValue(chapter.nodes_by_id?.[relocation.nodeId], `${relocation.nodeId} index`).coordinates = { ...relocation.after };
  }
}

function applyPostS09Allowlist(chapter, chapterId, includeIndex = false) {
  for (const track of chapter.quest_tracks ?? []) {
    if (!/^qt_ch\d\d_route_\d+$/u.test(track.quest_track_id)) continue;
    if (track.kind !== 'side' || 'route_surface' in track) throw new Error(`unexpected S16 route preimage: ${track.quest_track_id}`);
    track.kind = 'route_marker';
    if (routeTitleRepairs[track.quest_track_id]) track.title = routeTitleRepairs[track.quest_track_id];
    track.route_surface = { label: track.title, note: routeNote };
  }
  for (const [eventId, speakerId] of Object.entries(speakerAllowlist[chapterId] ?? {})) {
    const event = requireValue((chapter.events ?? []).find((entry) => entry.event_id === eventId), eventId);
    requireValue(event.text?.scene_blocks?.[1], `${eventId} scene block`).speaker_id = speakerId;
    if (includeIndex) requireValue(chapter.events_by_id?.[eventId], `${eventId} index`).text.scene_blocks[1].speaker_id = speakerId;
  }
  const bridge = bridgeAllowlist[chapterId];
  if (bridge) {
    const event = requireValue((chapter.events ?? []).find((entry) => entry.event_id === bridge.eventId), bridge.eventId);
    event.text.body[bridge.body] = bridge.text;
    event.text.scene_blocks[bridge.scene].lines[bridge.line] = bridge.text;
    if (includeIndex) {
      const indexed = requireValue(chapter.events_by_id?.[bridge.eventId], `${bridge.eventId} index`);
      indexed.text.body[bridge.body] = bridge.text;
      indexed.text.scene_blocks[bridge.scene].lines[bridge.line] = bridge.text;
    }
  }
}

function differenceCount(left, right) {
  if (typeof left !== typeof right || left === null || right === null) return JSON.stringify(left) === JSON.stringify(right) ? 0 : 1;
  if (typeof left !== 'object') return left === right ? 0 : 1;
  let count = 0;
  for (const key of new Set([...Object.keys(left), ...Object.keys(right)])) {
    if (!(key in left) || !(key in right)) count += 1;
    else count += differenceCount(left[key], right[key]);
  }
  return count;
}

const preGroups = [];
const sourceGroups = [];
const runtimeGroups = [];
const relocationResults = [];
let sourceRuntimeExact = true;
let sourceContentInvariant = true;
let sourceRuntimeSymmetry = true;

for (let chapterNumber = 6; chapterNumber <= 20; chapterNumber += 1) {
  const lowerId = `ch${String(chapterNumber).padStart(2, '0')}`;
  const chapterId = lowerId.toUpperCase();
  const relativePath = `private/content/data/chapters/${lowerId}.json`;
  const source = readJson(root, relativePath);
  const sourcePreimage = readJson(preimageRoot, relativePath);
  const chapterRelocations = relocations.filter((relocation) => relocation.chapterId === chapterId);

  preGroups.push(...duplicateGroups(sourcePreimage).map(([coordinate, nodeIds]) => ({ chapterId, coordinate, nodeIds })));
  sourceGroups.push(...duplicateGroups(source).map(([coordinate, nodeIds]) => ({ chapterId, coordinate, nodeIds })));
  runtimeGroups.push(...duplicateGroups(runtime.chapters[chapterId]).map(([coordinate, nodeIds]) => ({ chapterId, coordinate, nodeIds })));

  for (const relocation of chapterRelocations) {
    const beforeNode = findNode(sourcePreimage, relocation.nodeId);
    const sourceNode = findNode(source, relocation.nodeId);
    const runtimeNode = findNode(runtime.chapters[chapterId], relocation.nodeId);
    const runtimeIndexNode = runtime.chapters[chapterId].nodes_by_id?.[relocation.nodeId];
    const nearest = expectedNearestCoordinate(sourcePreimage, relocation);
    const pass = coordinateKey(beforeNode.coordinates) === coordinateKey(relocation.before)
      && coordinateKey(sourceNode.coordinates) === coordinateKey(relocation.after)
      && coordinateKey(runtimeNode.coordinates) === coordinateKey(relocation.after)
      && coordinateKey(runtimeIndexNode.coordinates) === coordinateKey(relocation.after)
      && coordinateKey(nearest) === coordinateKey(relocation.after);
    relocationResults.push({ ...relocation, nearest, pass });
  }

  const composedSource = structuredClone(sourcePreimage);
  applyCoordinates(composedSource, chapterRelocations);
  applyPostS09Allowlist(composedSource, chapterId);
  if (!isDeepStrictEqual(source, composedSource)) sourceContentInvariant = false;
  if (JSON.stringify(source.nodes) !== JSON.stringify(runtime.chapters[chapterId].nodes)) sourceRuntimeExact = false;
  for (const track of source.quest_tracks.filter((entry) => /^qt_ch\d\d_route_\d+$/u.test(entry.quest_track_id))) {
    const projected = runtime.chapters[chapterId].quest_tracks.find((entry) => entry.quest_track_id === track.quest_track_id);
    if (JSON.stringify(track) !== JSON.stringify(projected)) sourceRuntimeSymmetry = false;
  }
  for (const eventId of Object.keys(speakerAllowlist[chapterId] ?? {})) {
    const sourceEvent = source.events.find((entry) => entry.event_id === eventId);
    const runtimeEvent = runtime.chapters[chapterId].events.find((entry) => entry.event_id === eventId);
    const indexedEvent = runtime.chapters[chapterId].events_by_id?.[eventId];
    if (sourceEvent?.text.scene_blocks?.[1]?.speaker_id !== runtimeEvent?.text.scene_blocks?.[1]?.speaker_id
      || runtimeEvent?.text.scene_blocks?.[1]?.speaker_id !== indexedEvent?.text.scene_blocks?.[1]?.speaker_id) sourceRuntimeSymmetry = false;
  }
  const bridge = bridgeAllowlist[chapterId];
  if (bridge) {
    const sourceEvent = source.events.find((entry) => entry.event_id === bridge.eventId);
    const runtimeEvent = runtime.chapters[chapterId].events.find((entry) => entry.event_id === bridge.eventId);
    const indexedEvent = runtime.chapters[chapterId].events_by_id?.[bridge.eventId];
    if (sourceEvent?.text.body?.[bridge.body] !== bridge.text
      || runtimeEvent?.text.body?.[bridge.body] !== bridge.text
      || indexedEvent?.text.body?.[bridge.body] !== bridge.text) sourceRuntimeSymmetry = false;
  }
}

const composedRuntime = structuredClone(runtimePreimage);
for (let chapterNumber = 6; chapterNumber <= 20; chapterNumber += 1) {
  const chapterId = `CH${String(chapterNumber).padStart(2, '0')}`;
  const chapterRelocations = relocations.filter((relocation) => relocation.chapterId === chapterId);
  applyCoordinates(composedRuntime.chapters[chapterId], chapterRelocations, true);
  applyPostS09Allowlist(composedRuntime.chapters[chapterId], chapterId, true);
}
Object.assign(composedRuntime.stats_registry, registryAllowlist);
const runtimeContentInvariant = isDeepStrictEqual(runtime, composedRuntime);
const restoredRuntime = structuredClone(runtime);
for (let chapterNumber = 6; chapterNumber <= 20; chapterNumber += 1) {
  const chapterId = `CH${String(chapterNumber).padStart(2, '0')}`;
  restoreCoordinates(restoredRuntime.chapters[chapterId], relocations.filter((relocation) => relocation.chapterId === chapterId), true);
}
const runtimeNoncoordinateDifferences = differenceCount(restoredRuntime, runtimePreimage);
const expectedRuntimeNoncoordinateDifferences = 87;
const forgedRuntime = structuredClone(runtime);
forgedRuntime.chapters.CH06.events[0].title = '__S18_FORGED_UNALLOWLISTED_CONTENT__';
const selfTestDetected = !isDeepStrictEqual(forgedRuntime, composedRuntime);
const ch18N06 = findNode(runtime.chapters.CH18, 'CH18_N06');
const ch18N06Preserved = coordinateKey(ch18N06.coordinates) === '26,70'
  && coordinateKey(runtime.chapters.CH18.nodes_by_id.CH18_N06.coordinates) === '26,70';

const auditSource = fs.readFileSync(path.join(root, 'scripts/audit-part2-4-node-map-layout.mjs'), 'utf8');
const noWriteDeclaration = auditSource.indexOf('const noWrite = process.argv.includes("--no-write")');
const noWriteGuard = auditSource.indexOf('if (noWrite)');
const firstWrite = auditSource.indexOf('fs.writeFileSync');
const auditContract = noWriteDeclaration >= 0
  && noWriteGuard > noWriteDeclaration
  && firstWrite > noWriteGuard
  && auditSource.includes('raw_duplicate_pairs.length === 0')
  && auditSource.includes('--self-test-raw-layout')
  && auditSource.includes('--self-test-unlock-all');
const documentSource = fs.readFileSync(path.join(root, 'scripts/story/verify-v001-document-contracts.mjs'), 'utf8');
const documentContract = documentSource.includes('sourceRuntimeAgreement')
  && documentSource.includes('sourceGroups.length === 0 && runtimeGroups.length === 0');

const checks = {
  intendedRelocations: relocations.length,
  relocationPasses: relocationResults.filter((entry) => entry.pass).length,
  preDuplicateGroups: preGroups.length,
  sourceDuplicateGroups: sourceGroups.length,
  runtimeDuplicateGroups: runtimeGroups.length,
  sourceRuntimeExact,
  sourceRuntimeSymmetry,
  sourceContentInvariant,
  runtimeContentInvariant,
  runtimeNoncoordinateDifferences,
  expectedRuntimeNoncoordinateDifferences,
  selfTestDetected,
  ch18N06Preserved,
  auditContract,
  documentContract,
};
const pass = relocations.length === 16
  && relocationResults.every((entry) => entry.pass)
  && preGroups.length === 16
  && sourceGroups.length === 0
  && runtimeGroups.length === 0
  && sourceRuntimeExact
  && sourceRuntimeSymmetry
  && sourceContentInvariant
  && runtimeContentInvariant
  && runtimeNoncoordinateDifferences === expectedRuntimeNoncoordinateDifferences
  && ch18N06Preserved
  && auditContract
  && documentContract;

if (selfTestUnallowlistedContent) {
  if (!pass || !selfTestDetected) process.exit(1);
  console.log('[S18V] negative detected unallowlisted-content');
  process.exit(0);
}

console.log(JSON.stringify({ stage: 'S18V', result: pass ? 'PASS' : 'FAIL', checks, relocations: relocationResults, preGroups, sourceGroups, runtimeGroups }, null, 2));
process.exit(pass ? 0 : 1);
