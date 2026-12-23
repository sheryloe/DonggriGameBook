import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const preimageRoot = 'E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-08-29/v001-wave-a/s12-7cc3016711fe/preimages';
const targets = [
  ['CH11', 'ch11', 'EV_CH11_RESULT_AUDIT', 'b_wg067k', 'npc_park_isaac'],
  ['CH11', 'ch11', 'EV_CH11_RESULT_EVIDENCE', 'b_hpbmcg', 'npc_park_isaac'],
  ['CH11', 'ch11', 'EV_CH11_RESULT_RESERVE', 'b_vz5eht', 'npc_park_isaac'],
  ['CH17', 'ch17', 'EV_CH17_ROUTE_ORDER', 'b_oi2bwz', 'npc_shin_dogyeom'],
  ['CH17', 'ch17', 'EV_CH17_ROUTE_WITNESS', 'b_hwo9yb', 'npc_shin_dogyeom'],
  ['CH17', 'ch17', 'EV_CH17_ROUTE_SOLIDARITY', 'b_pty2of', 'npc_shin_dogyeom'],
];

const readJson = (base, relativePath) => JSON.parse(fs.readFileSync(path.join(base, relativePath), 'utf8'));
const findBlock = (event, blockId) => (event?.text?.scene_blocks ?? []).find((block) => block.block_id === blockId);
const getEvent = (chapter, eventId) => (chapter.events ?? []).find((event) => event.event_id === eventId);
const restoreSpeaker = (event, blockId, speakerId) => { findBlock(event, blockId).speaker_id = speakerId; };
const selfTestUnallowlistedContent = process.argv.includes('--self-test-unallowlisted-content');
const routeNote = '이 챕터에서 고른 노선이 남긴 흔적';
const routeTitleRepairs = {
  qt_ch12_route_2: '호출부호 복원 흔적',
  qt_ch13_route_3: '보관 슬롯 재배치 흔적',
  qt_ch15_route_1: '잔류 인수 흔적',
  qt_ch17_route_1: '부식 기록 공개 흔적',
  qt_ch20_route_1: '최종 카메라 라인 흔적',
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

function applyPostS12Allowlist(chapter, chapterId, includeIndex = false) {
  for (const track of chapter.quest_tracks ?? []) {
    if (!/^qt_ch\d\d_route_\d+$/u.test(track.quest_track_id)) continue;
    if (track.kind !== 'side' || 'route_surface' in track) throw new Error(`unexpected S16 route preimage: ${track.quest_track_id}`);
    track.kind = 'route_marker';
    if (routeTitleRepairs[track.quest_track_id]) track.title = routeTitleRepairs[track.quest_track_id];
    track.route_surface = { label: track.title, note: routeNote };
  }
  const bridge = bridgeAllowlist[chapterId];
  if (!bridge) return;
  const event = getEvent(chapter, bridge.eventId);
  if (!event) throw new Error(`missing S14 event: ${bridge.eventId}`);
  event.text.body[bridge.body] = bridge.text;
  event.text.scene_blocks[bridge.scene].lines[bridge.line] = bridge.text;
  if (includeIndex) {
    const indexed = chapter.events_by_id?.[bridge.eventId];
    if (!indexed) throw new Error(`missing S14 event index: ${bridge.eventId}`);
    indexed.text.body[bridge.body] = bridge.text;
    indexed.text.scene_blocks[bridge.scene].lines[bridge.line] = bridge.text;
  }
}

function applyS12Speakers(chapter, chapterId, includeIndex = false) {
  for (const [, targetLower, eventId, blockId, speakerId] of targets.filter((target) => target[0] === chapterId || target[1] === chapterId.toLowerCase())) {
    if (targetLower !== chapterId.toLowerCase()) continue;
    restoreSpeaker(getEvent(chapter, eventId), blockId, speakerId);
    if (includeIndex) restoreSpeaker(chapter.events_by_id?.[eventId], blockId, speakerId);
  }
}

const runtimePath = 'public/runtime-content/game-content-pack.json';
const runtime = readJson(root, runtimePath);
const runtimePreimage = readJson(preimageRoot, runtimePath);
const results = [];
let sourceRuntimeExact = true;
let sourceInvariant = true;

for (const [chapterId, lowerId, eventId, blockId, speakerId] of targets) {
  const relativePath = `private/content/data/chapters/${lowerId}.json`;
  const source = readJson(root, relativePath);
  const sourcePreimage = readJson(preimageRoot, relativePath);
  const sourceBlock = findBlock(getEvent(source, eventId), blockId);
  const preimageBlock = findBlock(getEvent(sourcePreimage, eventId), blockId);
  const runtimeChapter = runtime.chapters[chapterId];
  const runtimeBlock = findBlock(getEvent(runtimeChapter, eventId), blockId);
  const runtimeIndexBlock = findBlock(runtimeChapter.events_by_id?.[eventId], blockId);
  const exact = sourceBlock?.speaker_id === speakerId
    && runtimeBlock?.speaker_id === speakerId
    && runtimeIndexBlock?.speaker_id === speakerId
    && String(preimageBlock?.speaker_id ?? '') === '';
  results.push({ chapterId, eventId, blockId, speakerId, exact });
}

for (const lowerId of ['ch11', 'ch17']) {
  const chapterId = lowerId.toUpperCase();
  const relativePath = `private/content/data/chapters/${lowerId}.json`;
  const source = readJson(root, relativePath);
  const sourcePreimage = readJson(preimageRoot, relativePath);
  const composedSource = structuredClone(sourcePreimage);
  applyS12Speakers(composedSource, chapterId);
  applyPostS12Allowlist(composedSource, chapterId);
  if (!isDeepStrictEqual(source, composedSource)) sourceInvariant = false;
  if (!isDeepStrictEqual(source.events, runtime.chapters[chapterId].events)) sourceRuntimeExact = false;
}

const composedRuntime = structuredClone(runtimePreimage);
for (let chapterNumber = 6; chapterNumber <= 20; chapterNumber += 1) {
  const chapterId = `CH${String(chapterNumber).padStart(2, '0')}`;
  applyS12Speakers(composedRuntime.chapters[chapterId], chapterId, true);
  applyPostS12Allowlist(composedRuntime.chapters[chapterId], chapterId, true);
}
Object.assign(composedRuntime.stats_registry, registryAllowlist);
const runtimeInvariant = isDeepStrictEqual(runtime, composedRuntime);
const forgedRuntime = structuredClone(runtime);
forgedRuntime.chapters.CH06.events[0].title = '__S12_FORGED_UNALLOWLISTED_CONTENT__';
const selfTestDetected = !isDeepStrictEqual(forgedRuntime, composedRuntime);

const missing = [];
for (let chapterNumber = 1; chapterNumber <= 20; chapterNumber += 1) {
  const lowerId = `ch${String(chapterNumber).padStart(2, '0')}`;
  const chapter = readJson(root, `private/content/data/chapters/${lowerId}.json`);
  for (const event of chapter.events ?? []) for (const block of event.text?.scene_blocks ?? []) {
    if (block.kind === 'dialogue' && !String(block.speaker_id ?? '').trim()) missing.push(`${lowerId}/${event.event_id}/${block.block_id}`);
  }
}

const voiceGate = fs.readFileSync(path.join(root, 'scripts/story/verify-voice-rules.mjs'), 'utf8');
const gateContract = !voiceGate.includes("if (b.kind !== 'dialogue' || !b.speaker_id) continue;")
  && voiceGate.includes("if (b.kind !== 'dialogue') continue;")
  && voiceGate.includes("if (!b.speaker_id) {")
  && voiceGate.includes("dialogue block has no speaker_id");
const checks = { targetCount: results.length, exactAttributions: results.filter((result) => result.exact).length, missingDialogueBlocks: missing.length, sourceRuntimeExact, sourceInvariant, runtimeInvariant, selfTestDetected, gateContract };
const pass = checks.targetCount === 6 && checks.exactAttributions === 6 && checks.missingDialogueBlocks === 0 && sourceRuntimeExact && sourceInvariant && runtimeInvariant && selfTestDetected && gateContract;
if (selfTestUnallowlistedContent) {
  if (!pass || !selfTestDetected) process.exit(1);
  console.log('[S12V] negative detected unallowlisted-content');
  process.exit(0);
}
console.log(JSON.stringify({ stage: 'S12R', result: pass ? 'PASS' : 'FAIL', checks, results, missing }, null, 2));
process.exit(pass ? 0 : 1);
