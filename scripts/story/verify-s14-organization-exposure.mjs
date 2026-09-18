import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const recoveryRoot = 'E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-08-29/v001-wave-a/s14-0461519fdf8a';
const resolveInput = (inputPath) => path.isAbsolute(inputPath) ? inputPath : path.join(root, inputPath);
const readJson = (inputPath) => JSON.parse(fs.readFileSync(resolveInput(inputPath), 'utf8'));
const resolverContract = resolveInput('public/runtime-content/game-content-pack.json') === path.join(root, 'public/runtime-content/game-content-pack.json')
  && resolveInput(recoveryRoot) === recoveryRoot;
const targets = [
  { chapter: 'ch08', eventId: 'EV_CH08_ENTRY', bodyIndex: 3, sceneIndex: 2, lineIndex: 1, text: '봉쇄 행정국이라는 이름이 봉쇄 제어실 뒷방에서 처음 입 밖에 나왔다.' },
  { chapter: 'ch12', eventId: 'EV_CH12_ACTION_A_OUTCOME_OWNER', bodyIndex: 2, sceneIndex: 0, lineIndex: 2, text: '가중치 산출 규격의 발신처가 봉쇄 행정국이다.' },
  { chapter: 'ch19', eventId: 'EV_CH19_RESULT', bodyIndex: 3, sceneIndex: 2, lineIndex: 1, text: '차문식이 자기가 그 승인 해시의 주인임을 인정한다.' }
];
const selfTestUnallowlistedContent = process.argv.includes('--self-test-unallowlisted-content');
const routeNote = '이 챕터에서 고른 노선이 남긴 흔적';
const routeTitleRepairs = {
  qt_ch12_route_2: '호출부호 복원 흔적',
  qt_ch13_route_3: '보관 슬롯 재배치 흔적',
  qt_ch15_route_1: '잔류 인수 흔적',
  qt_ch17_route_1: '부식 기록 공개 흔적',
  qt_ch20_route_1: '최종 카메라 라인 흔적',
};
const registryAllowlist = {
  'reputation.blockade_bureau': { key: 'reputation.blockade_bureau', type: 'number', default: 0, polarity: 'gain', label_ko: '봉쇄 행정국 평판', surface_tokens: ['봉쇄 행정국', '평판'] },
  'reputation.harbor_contract': { key: 'reputation.harbor_contract', type: 'number', default: 0, polarity: 'gain', label_ko: '하항 계약망 평판', surface_tokens: ['하항 계약망', '평판'] },
  'reputation.quarantine_line': { key: 'reputation.quarantine_line', type: 'number', default: 0, polarity: 'gain', label_ko: '동해 격리선 관리단 평판', surface_tokens: ['동해 격리선 관리단', '평판'] },
  'reputation.disclosure_bloc': { key: 'reputation.disclosure_bloc', type: 'number', default: 0, polarity: 'gain', label_ko: '기록 공개파 평판', surface_tokens: ['기록 공개파', '평판'] },
  'reputation.gate_control': { key: 'reputation.gate_control', type: 'number', default: 0, polarity: 'gain', label_ko: '차문식 보존파 평판', surface_tokens: ['차문식 보존파', '평판'] },
  'reputation.salt_station': { key: 'reputation.salt_station', type: 'number', default: 0, polarity: 'gain', label_ko: '소금 정거장 자치회 평판', surface_tokens: ['소금 정거장 자치회', '평판'] },
};

const clone = (value) => JSON.parse(JSON.stringify(value));
const applyText = (event, target) => {
  event.text.body.push(target.text);
  event.text.scene_blocks[target.sceneIndex].lines.push(target.text);
  return event;
};
const eventOf = (chapter, eventId) => chapter.events.find((event) => event.event_id === eventId);
const applyRouteAllowlist = (chapter) => {
  for (const track of chapter.quest_tracks ?? []) {
    if (!/^qt_ch\d\d_route_\d+$/u.test(track.quest_track_id)) continue;
    if (track.kind !== 'side' || 'route_surface' in track) throw new Error(`unexpected S16 route preimage: ${track.quest_track_id}`);
    track.kind = 'route_marker';
    if (routeTitleRepairs[track.quest_track_id]) track.title = routeTitleRepairs[track.quest_track_id];
    track.route_surface = { label: track.title, note: routeNote };
  }
};

const runtime = readJson('public/runtime-content/game-content-pack.json');
const expectedRuntime = readJson(`${recoveryRoot}/preimages/public/runtime-content/game-content-pack.json`);
const checks = [];
for (const target of targets) {
  const sourcePath = `private/content/data/chapters/${target.chapter}.json`;
  const source = readJson(sourcePath);
  const before = readJson(`${recoveryRoot}/preimages/${sourcePath}`);
  const currentEvent = eventOf(source, target.eventId);
  const expectedEvent = applyText(eventOf(clone(before), target.eventId), target);
  const runtimeChapter = runtime.chapters[target.chapter.toUpperCase()];
  const expectedRuntimeChapter = expectedRuntime.chapters[target.chapter.toUpperCase()];
  applyText(eventOf(expectedRuntimeChapter, target.eventId), target);
  applyText(expectedRuntimeChapter.events_by_id[target.eventId], target);
  checks.push({
    chapter: target.chapter.toUpperCase(),
    eventId: target.eventId,
    exactText: currentEvent?.text?.body?.[target.bodyIndex] === target.text && currentEvent?.text?.scene_blocks?.[target.sceneIndex]?.lines?.[target.lineIndex] === target.text,
    sourceOnlyApprovedPointersChanged: isDeepStrictEqual(currentEvent, expectedEvent),
    runtimeEventsExact: isDeepStrictEqual(currentEvent, eventOf(runtimeChapter, target.eventId)),
    runtimeEventsByIdExact: isDeepStrictEqual(currentEvent, runtimeChapter.events_by_id[target.eventId]),
    noNewNpc: isDeepStrictEqual(currentEvent?.npc_ids, eventOf(before, target.eventId)?.npc_ids),
  });
}
const sourceFilesExact = targets.every((target) => {
  const sourcePath = `private/content/data/chapters/${target.chapter}.json`;
  const before = readJson(`${recoveryRoot}/preimages/${sourcePath}`);
  applyText(eventOf(before, target.eventId), target);
  applyRouteAllowlist(before);
  return isDeepStrictEqual(before, readJson(sourcePath));
});
for (let chapterNumber = 6; chapterNumber <= 20; chapterNumber += 1) applyRouteAllowlist(expectedRuntime.chapters[`CH${String(chapterNumber).padStart(2, '0')}`]);
Object.assign(expectedRuntime.stats_registry, registryAllowlist);
const runtimeOnlyApprovedPointersChanged = isDeepStrictEqual(expectedRuntime, runtime);
const forgedRuntime = structuredClone(runtime);
forgedRuntime.chapters.CH06.events[0].title = '__S14_FORGED_UNALLOWLISTED_CONTENT__';
const selfTestDetected = !isDeepStrictEqual(forgedRuntime, expectedRuntime);
const documentContract = fs.readFileSync(path.join(root, 'scripts/story/verify-v001-document-contracts.mjs'), 'utf8');
const directiveContract = documentContract.includes("id: 'WORLD-D-ORG'")
  && documentContract.includes("status: worldOrgFulfilled ? 'fulfilled' : 'unfulfilled'")
  && documentContract.includes("id: 'WORLD-D-REPUTATION'")
  && documentContract.includes("status: reputationInitializationFulfilled && reputationMapperStatic ? 'fulfilled' : 'unfulfilled'");
const pass = checks.every((check) => check.exactText && check.sourceOnlyApprovedPointersChanged && check.runtimeEventsExact && check.runtimeEventsByIdExact && check.noNewNpc)
  && sourceFilesExact
  && runtimeOnlyApprovedPointersChanged
  && selfTestDetected
  && directiveContract
  && resolverContract;
if (selfTestUnallowlistedContent) {
  if (!pass || !selfTestDetected) process.exit(1);
  console.log('[S14V] negative detected unallowlisted-content');
  process.exit(0);
}
console.log(JSON.stringify({ stage: 'S14', result: pass ? 'PASS' : 'FAIL', checks, sourceFilesExact, runtimeOnlyApprovedPointersChanged, directiveContract, resolverContract }, null, 2));
process.exit(pass ? 0 : 1);
