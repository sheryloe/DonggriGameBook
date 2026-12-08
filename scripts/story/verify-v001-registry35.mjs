// Read-only terminal check for WI-112's exact 35 registry rows.
// Usage: node scripts/story/verify-v001-registry35.mjs

import fs from 'node:fs';
import crypto from 'node:crypto';

if (process.argv.length > 2) {
  console.error('verify-v001-registry35 is verify-only; arguments are not supported');
  process.exit(2);
}

const REGISTRY = 'private/story/world/story-bible/CANON_VERSION_REGISTRY.csv';
const RECONCILIATION = 'docs/story/CANON_RECONCILIATION.md';
const DEFECT_REGISTER = 'docs/story/DEFECT_REGISTER.csv';
const HISTORICAL = 'private/story/world/story-bible/CANON_VERSION_REGISTRY.hashed.csv';
const HISTORICAL_SHA256 = 'bc93f22afa08c7bc5e68cfa4380275afbfa2167b6de484355ce93762d0de7c7a';

const supportPaths = [
  'private/story/world/common-npc-reappearance-matrix.md',
  'private/story/world/design/items-defense-recovery-50.md',
  'private/story/world/design/prompt-link-contract.md',
  'private/story/world/design/sidequest-expansion-p1-p4.md',
  'private/story/world/design/story-pipeline-master.md',
  'private/story/world/infected-lineage-matrix.md',
  'private/story/world/presentation/KEYART_SELECTION.md',
  'private/story/world/story-bible/CHAPTER_IMPLEMENTATION_CONTRACT.md',
  'private/story/world/story-bible/CHARACTER_NETWORK_01_20.md',
  'private/story/world/story-bible/PART_BIBLE_P1.md',
  'private/story/world/story-bible/PART_BIBLE_P2.md',
  'private/story/world/story-bible/PART_BIBLE_P3.md',
  'private/story/world/story-bible/PART_BIBLE_P4.md',
  'private/story/world/story-bible/PROMPT_PACK_IMAGE_VIDEO.md',
  'private/story/world/story-bible/README.md'
];
const chapterPaths = Array.from({ length: 20 }, (_, index) =>
  `private/story/world/story-bible/chapters/CHAPTER_BLUEPRINT_CH${String(index + 1).padStart(2, '0')}.md`);
const targetPaths = [...supportPaths, ...chapterPaths];

const titles = [
  '잿빛 개장', '검은 수로', '유리정원', '상자들의 도시', '미러센터',
  '하강 관문', '적색 회랑', '브로커 심야시장', '연기 저장고', '침하 항만',
  '천 개의 차선', '편향 기지', '백색 기록', '해무 변전소', '봉인 중계선',
  '균열 항만', '파편 수문', '소금 정거장', '외해 전초', '독도의 문'
];
const bosses = [
  '편집괴', '수문 포낭체 청음', '전망 접합체 유리정원', '자동분류 접합체 피커', '미러코어 접합체 회선',
  '관문 압쇄체 차단봉', '적색 추적자 점등', '인장 수호체 압인', '연기 창고군 배기', '침하 하역귀 계류',
  '레일 인도자 분기', '편향기지 접합체 잔향', '백색 견인체 갈고리', '해무 변압수 접지', '파수 사령체 차단기',
  '항만 회수체 인양', '수문 분쇄체 방류', '염정 배급체 순번', '외해 파고체 갑판', '독도관문 접합체 집행'
];
const sidequestTitles = [
  ['마지막 멘트', '지워진 명단'], ['떠오른 이름표', '위조 스탬프'],
  ['빈 펜트하우스', '멈춘 엘리베이터 기록'], ['퇴근 기록', '분실 화물 71-B'],
  ['억제제 샘플', '복구되지 않은 음성'], ['대기열 17번', '관문 로그북'],
  ['끊긴 라디오', '붉은 신호탄'], ['반송된 이름', '잠긴 인장실'],
  ['필터 카트리지', '마지막 배송표'], ['남재욱의 서명란', '침수된 선적 명부'],
  ['당직이 없는 밤', '의약 전용 차선'], ['원점수표', '지워진 접근좌표'],
  ['냉동보관실의 이름표', '백색 상차증'], ['네 번째 스위치', '변전 일지'],
  ['잔류 인수대', '허위 검역 기록'], ['완장과 가방', '떠내려온 구명함'],
  ['찢긴 자리', '부식된 수문 열쇠'], ['대조 원고', '지워진 증언'],
  ['인증권의 가격', '파도 위 방송'], ['마지막 수신자', '봉인 기록']
];
const chapterTokens = [
  ['itm_news_opening_tape', 'part1_evidence_ch01', '진실', 'reputation.record_bureau', '마지막 오프닝 원고·문장', '정노아', '강민재', 'P1 전 구간에서 무언', 'CH18 청문', '기록 보조·연락책'],
  ['구금', '축출', '조직이 아니다', 'itm_counterfeit_quarantine_pass', 'p2_selection_prefix_clue', 'baek_ledger_seized', '증거로만 남는다'],
  ['윤해인', '한예지', '사고 직전 엘리베이터 운행 로그', '취소 9건', 'flag:part1_evidence_ch03=true', '후방 생존자 축으로 퇴장', '안보경 신뢰가 오르고 류세온 협상 카드가 줄며'],
  ['배경 정보로만', '완장 회수조', '윤해인', '손으로 그은 취소선', '지워진 이름 3개', 'flag:part1_evidence_ch04=true', 'CH08 「반송된 이름」'],
  ['익명 승인', 'CH19까지 보류', '오태식', '실패 23건', 'p1_blockade_bureau_named=true', '기록국에 남아 생존', 'flag:ch05_kim_ara_alive', 'CH20 부재자 기록'],
  ['도재윤', '유민하', '한소명', '하강 검문소', '잔해 차선', '배수관 우회로', '넷째 칸을 사람이 정한다'],
  ['완장 유통 흔적', '인물·조직은 현장에 등장하지 않는다', '도재윤', '유민하', '적색 비상 회랑', '붕괴 고가 하부', '중계선 펌프실', '장태훈이 이미 팔려 있었다'],
  ['개인이 아닌 기관', '봉쇄 행정국', '한소명', '반송된 이름', '서버실 열쇠', '사망', '무장 해제', '첫째 칸만 복제'],
  ['연료 탱크 구역', '배기 제어실', '유민하', '현장을 이탈', '배터리 적재장 붕괴와 함께 실종', '외해 플랫폼 예비 승선분', '연료 팔레트의 봉인 번호', '사람의 손목띠 번호', '같은 명부에서 배정'],
  ['장부·위조 패스', 'capacity_slot', '구현된 상태가 아니', '계약 무장조', '남재욱의 서명란', '침수된 선적 명부', '도재윤은 마지막 배차', '유민하는 부상자 수용', '구금 또는 추방', '남재욱은 계약실 협상 결렬 뒤 도주', '외해 쪽에서 내려온 방송', 'CH05·CH08의 것과 같은 승인 해시', '중계했을 뿐', '기록/언급: 정노아', '온스테이지가 아니라'],
  ['엇갈린 17초 대조', '이름 공개', '빈칸 퇴로', '의약 전용 차선에서 중계 앵커', '천 개 중 세 개', '상자는 통과하고 사람은 밖에'],
  ['익명 승인 해시', '개인 신원은 공개하지 않', '세 차선이 같은 순서로 고정', '배포 목록 12거점', '나머지에는 삭제 명령', 'itm_witness_audio_capsule'],
  ['오경태', '남수련', '냉동보관실의 이름표', '수령 자격 코드', 'CH11 우선 이동 집단 값', '전용 비축분'],
  ['전투 없이', 'CH15에서는 부재', '네 번째 스위치', '변전 제어벙커', '오경태', '반대 논리를 유지한 채 생존', '전력 공급 시각의 회차표', 'CH12 원점수표와 같', '전력 라인 분배', '차단기 우선순위', '희생 구간', '스위치야드에서 앵커'],
  ['안보경 본인은 등장하지 않는다', '류세온', 'CH15에서 종결', '박이삭은 편향 기지에 잔류한 채 후방 좌표 송신 유지를 선언한다', '인수 항목 11점', '배선도 1장', '검사 접수보다 먼저 찍힌 29건'],
  ['균열 항만', '다른 거점의 승선 명단', 'p4.ch16_shared_manifest_format', '서진서는 권한 이양 뒤 생존 퇴장', 'p4.successor_mandate', '남길 장비 목록', '사람 순서로 번역', '기준은 멈추지 않았'],
  ['파편 수문', '여길 열면 다 같이 몰려온다', '찢긴 자리', '부식된 수문 열쇠', '수문 통제 라인', '펌프실 수문 코어', '정격 120', '명단 120', '실인원 152', '명단 밖 32명', 'capacity_pressure', '120칸 중 19칸', '품목 번호'],
  ['강민재', '처음 발화', 'CH15에서 종결', '이번엔 안 지워지게.', '그 말을 오늘 어떻게 집행할지는 외해 전초에서 정한다', '대조 원고', 'flag:rescued_writer', 'flag:left_writer', '등대 청문 플랫폼', '정노아', '남재욱의 부재 기록', '판결 씨앗', 'campaign.P1.axis.record>=4', '그 미만이면 표지만', 'P3 물증 4건과 P4 물증 1건', '입력이 0건이면 증거대가 빈다'],
  ['문라희', '논리를 계승', '공개 대조에서 패배', '외해 플랫폼 운영단', '오경태', '부재 기록으로만 회수', '승인 해시의 주인', '판결문 초안', '숫자는 맞다', '내가 계산했다', '신호 규격은 윤해인의 것', '가중치는 차문식의 것', '최종 집행은 CH20', '판결문은 잠겼다. 남은 것은 그것을 문 앞에서 집행하는 일뿐이다'],
  ['정치 결과 3종', '누적 메타 렌즈 2종', 'priority `100`', 'priority `96`', '권력을 잃고', '통제실에 격리', '강민재 증언 원고', '판결문 부속서', '4칸 인증', 'P1·P2·P3 결말 회상 3종', '최종 명단 절단선', '최종 카메라 라인', 'CH01 옥상과 같은 형식의 응답 요구 신호', 'capacity_slot` 한 칸', '정원은 늘지 않으며 누가 정했는지만']
];

const supportTokens = new Map([
  [supportPaths[0], ['CH02', '종결', '장부', '패스', '피해 기록', '생존과 CH20 최종 방송은 고정']],
  [supportPaths[1], ['50', '128', 'crafting', '미구현']],
  [supportPaths[2], ['서사 의미 키', 'variant/output 키', '레코드 ID', 'manifest 32', '고유 `chapter_id` 20', 'basename에서 파생', '`public/runtime-content`', '`public/generated`', '`public/audio`']],
  [supportPaths[3], ['인물형 1', '세계관형 1', '정본 target 34 + route track 26 + 그 밖의 live side 18(P1 17 + CH06 1)', 'qt_ch01_side_roster', 'qt_ch06_side_queue17']],
  [supportPaths[4], ['CH01', 'CH20', '20/20', '비정본 지원 인덱스']],
  [supportPaths[5], ['CH04', 'CH05', 'CH12', 'CH20', '편향기지 접합체 잔향']],
  [supportPaths[6], ['poster ID/category/target `9/9`', 'target 실파일: `0/9`', 'private/story/world/presentation/generated/posters']],
  [supportPaths[7], ['capacity_slot', '미구현', '인물형 1', '세계관형 1', '`34/40`', 'qt_ch01_side_roster', '그 밖의 live side 18(P1 17 + CH06 1)', '`player_surface?`', '`27/27`', '`0/71`', '`slug?`', '`reading_name?`', '`quest_receipts?`', '`76/113`', 'P1 choice 55개', 'canonical chapter schema enum에는 없고', 'live ch01~20 사용도 0회', 'canonical schema·P1 type·live에서 필수 20/20', 'schema·shared·P1 type에서는 optional이지만 현행 live에는 20/20', 'choice에는 별도 node 연결 필드가 없다', '`demo_route`의 값 타입', '`string`', '`EventId[]` 선언은 현행 권위와 충돌하는 code drift']],
  [supportPaths[8], ['CH14 희생', 'CH15', '류세온', '| 모은재 | CH17 |', '| 문라희 | CH17 |', 'CH19 패배 후 CH20 통제실 격리']],
  [supportPaths[9], ['백도형 개인', '완장 유통망', '조직이 아니라']],
  [supportPaths[10], ['CH02', '장부', '패스']],
  [supportPaths[11], ['CH14', 'CH15', '류세온', 'P4']],
  [supportPaths[12], ['P4_END_ORDERED_SELECTION', 'P4_END_LAST_RECEIVER', 'capacity_slot', '미구현', '봉쇄 행정국', '서지훈', '강민재', 'V1 목표 설계', '서진서가 넘기는 완장']],
  [supportPaths[13], ['순녹색 크로마키', '후광', '사용하지 않는다', '독도관문 접합체 집행', 'story_hook', 'art_key']],
  [supportPaths[14], ['v1.0-reconciled-source', '비정본 지원 자료', '7대 정본']]
]);

const failures = [];
const check = (condition, message) => { if (!condition) failures.push(message); };
const read = (path) => fs.readFileSync(path, 'utf8');
const sha256 = (path) => crypto.createHash('sha256').update(fs.readFileSync(path)).digest('hex');
const splitCsvLine = (line) => {
  const fields = [];
  let field = '';
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (quoted && char === '"' && line[index + 1] === '"') { field += '"'; index += 1; }
    else if (char === '"') quoted = !quoted;
    else if (char === ',' && !quoted) { fields.push(field); field = ''; }
    else field += char;
  }
  fields.push(field);
  return fields;
};

for (const path of targetPaths) check(fs.existsSync(path), `missing target: ${path}`);
check(targetPaths.length === 35 && new Set(targetPaths).size === 35, 'target denominator must be 35 unique paths');
check(sha256(HISTORICAL) === HISTORICAL_SHA256, 'historical registry snapshot changed');

const defectLines = read(DEFECT_REGISTER).replace(/^﻿/, '').split(/\r?\n/).filter((line) => line.trim());
const defectHeader = splitCsvLine(defectLines[0]);
const defectAt = Object.fromEntries(defectHeader.map((name, index) => [name, index]));
const defectRows = defectLines.slice(1).map(splitCsvLine);
const wi113 = defectRows.find((row) => row[defectAt.item_id] === 'WI-113');
check(wi113?.[defectAt.state] === 'Open', 'WI-113 demo_route drift owner missing or not Open');

const registryLines = read(REGISTRY).replace(/^﻿/, '').split(/\r?\n/).filter((line) => line.trim());
const header = splitCsvLine(registryLines[0]);
const at = Object.fromEntries(header.map((name, index) => [name, index]));
const rows = registryLines.slice(1).map(splitCsvLine);
const scoped = rows.filter((row) => row[at.data_scope] === '★검증대상');
const reconciled = scoped.filter((row) => row[at.status] === 'v1.0-reconciled-source');
const superseded = scoped.filter((row) => row[at.status] === 'superseded-by-v1.0');
const open = scoped.filter((row) => ['pending-reconcile', 'conflict-review'].includes(row[at.status]));

check(rows.length === 150, `registry rows ${rows.length}/150`);
check(scoped.length === 37, `★검증대상 ${scoped.length}/37`);
check(reconciled.length === 35, `reconciled ${reconciled.length}/35`);
check(superseded.length === 2, `superseded ${superseded.length}/2`);
check(open.length === 0, `registry-open ${open.length}/0`);

for (const path of targetPaths) {
  const row = rows.find((candidate) => candidate[at.path].replaceAll('\\', '/') === path);
  check(Boolean(row), `registry target missing: ${path}`);
  if (!row) continue;
  check(row[at.status] === 'v1.0-reconciled-source', `${path}: status ${row[at.status]}`);
  check(row[at.conflicts].trim() === '', `${path}: conflicts not blank`);
  check(row[at.source_of_truth].trim() !== '', `${path}: source_of_truth blank`);
  const buffer = fs.readFileSync(path);
  check(Number(row[at.bytes]) === buffer.length, `${path}: bytes mismatch`);
  check(row[at.sha256_16] === crypto.createHash('sha256').update(buffer).digest('hex').slice(0, 16), `${path}: sha16 mismatch`);
  const text = buffer.toString('utf8');
  check(text.includes('v1.0-reconciled-source'), `${path}: status banner missing`);
  for (const token of supportTokens.get(path) ?? []) check(text.includes(token), `${path}: missing ${token}`);
}

for (let index = 0; index < chapterPaths.length; index += 1) {
  const text = read(chapterPaths[index]);
  check(text.includes(titles[index]), `${chapterPaths[index]}: title ${titles[index]} missing`);
  check(text.includes(bosses[index]), `${chapterPaths[index]}: boss ${bosses[index]} missing`);
  for (const token of chapterTokens[index]) check(text.includes(token), `${chapterPaths[index]}: missing ${token}`);
  const observedSidequests = [...text.matchAll(/^### [12]\. (.+)$/gm)].map((match) => match[1].trim());
  check(observedSidequests.length === 2 && sidequestTitles[index].every((title) => observedSidequests.includes(title)),
    `${chapterPaths[index]}: sidequest title set mismatch`);
}

const between = (text, start, end) => text.split(start)[1]?.split(end)[0] ?? '';
const ch19NpcBlock = between(read(chapterPaths[18]), '## 등장 NPC / 적대 세력', '## 메인 진행 5비트');
check(!ch19NpcBlock.includes('정노아') && !ch19NpcBlock.includes('서진서'), `${chapterPaths[18]}: retired NPC remains onstage`);
const ch20NpcBlock = between(read(chapterPaths[19]), '## 등장 NPC / 적대 세력', '## 메인 진행 5비트');
for (const name of ['신도겸', '모은재', '문라희']) check(ch20NpcBlock.includes(name), `${chapterPaths[19]}: final cast ${name} missing`);

const forbidden = new Map([
  [chapterPaths[1], ['낙원회', '백도형 도주']],
  [chapterPaths[2], ['유리 보행자', '박진태']],
  [chapterPaths[3], ['낙원회', '거대 피커', '도은석', '완장 회수망']],
  [chapterPaths[4], ['차문식']],
  [chapterPaths[5], ['강도윤', '유민재']],
  [chapterPaths[6], ['백도형 잔당', '낙원회']],
  [chapterPaths[7], ['죽은 행정실', '차문식', '미반송 문서함']],
  [chapterPaths[9], ['백도형 생포', '백도형의 증언', '계약상인 무장조', '부서진 신호부표']],
  [chapterPaths[10], ['철의 우회', '백도형 증언']],
  [chapterPaths[11], ['잔향 기지', '차문식']],
  [chapterPaths[12], ['백색 야적장', '류세온', '냉동보관실 아이']],
  [chapterPaths[13], ['안개 속 전선']],
  [chapterPaths[14], ['격리 파수', '차문식']],
  [chapterPaths[15], ['균열 사구', '사구 절개체', '보급함 또는 유품', '소모품, 신뢰 변화']]
]);
for (const [path, tokens] of forbidden) {
  const text = read(path);
  for (const token of tokens) check(!text.includes(token), `${path}: forbidden ${token}`);
}
check(!read(supportPaths[13]).includes('#00ff00'), `${supportPaths[13]}: forbidden #00ff00`);

const residualForbidden = new Map([
  [supportPaths[0], ['생존 여부는 리캡 선택']],
  [supportPaths[2], ['runtime은 `public/runtime-content`만 소비', 'generated media는 `public/generated`만 소비']],
  [supportPaths[3], ['| P1 한정 목표 | 12 |', '40개를 모두 기존 track']],
  [supportPaths[7], ['챕터당 정본 사이드 2개를 기존 track에', '그 밖의 P1 side 18']],
  [supportPaths[8], ['| 모은재 | CH16 |', '| 문라희 | CH16 |', 'CH20 격리 또는 패배']],
  [supportPaths[12], ['신도겸의 완장']],
  [chapterPaths[0], ['마지막 오프닝 테이프를 회수한다', '고립 생존자 한예지']],
  [chapterPaths[1], ['식량 소량, 허브 신뢰 +1']],
  [chapterPaths[2], ['사고 직전 CCTV 로그', '빠른 승강 우회 루트 해금', '식량, 응급약, 도구 세트']],
  [chapterPaths[3], ['컨베이어 속도 제어 권한', '회복 아이템, 허브 안정도 +1']],
  [chapterPaths[4], ['오염 저감 소모품 설계안', '미러센터 보안문 추가 개방']],
  [chapterPaths[5], ['남하 관문 검문소', '버려진 차량 잔해 지대', '비공식 배수관 우회로', '식량, 사기 +1', '통행 코드 조각']],
  [chapterPaths[6], ['붉은 비상 회랑', '부분 붕괴 고가 하부', '중계선 출구 펌프실', '플레어, 야간 시야 보정 소모품', '자원 교환 슬롯']],
  [chapterPaths[7], ['허브 주민 대사 변화, 신뢰 +1', '특정 봉쇄문 우회 권한']],
  [chapterPaths[8], ['연료 저장 탱크 구역', '연기 배출 제어실', '오염 저항 소모품', '항만 교섭 정보, 자원 +1']],
  [chapterPaths[10], ['CH02에서 압수한 장부·패스']],
  [chapterPaths[11], ['다음 챕터 정보 보너스']],
  [chapterPaths[12], ['게임 보상: 추가 증거 플래그']],
  [chapterPaths[13], ['변전소 제어벙커', '파수선 검문 기준 보강', '전체 복구와 일부 응급 복구']],
  [chapterPaths[14], ['박이삭도 봉인 중계선에 남아', '게임 보상: 추가 선택지 해금']],
  [chapterPaths[15], ['이후 파트는 `무엇을 남길지`의 연속']],
  [chapterPaths[16], ['여길 열면 다 같이 몰려와요', '염분 측정지', '수문 관리 잔당', '누군가는 사람보다 장비를 우선시하고 있었다']],
  [chapterPaths[17], ['이번엔 지워지지 않게 하자', '차문식 앞에서', '남은 배급표', '구조된 강민재가 P1 이후', '등대 플랫폼', '본인의 회차별 대조 원고를 확보', '게임 보상: 청문 증거 플래그']],
  [chapterPaths[18], ['외해 플랫폼 관리단', '최종 선택은 `선별 유지`', '윤해인과 남수련의 공개 방송 축 강화', '남은 것은 어떤 기록을 열고 어떤 질서를 남길지 선택']],
  [chapterPaths[19], ['게임 보상: 에필로그 대사 변화', '게임 보상: 선택지 정보 확장']]
]);
for (const [path, tokens] of residualForbidden) {
  const text = read(path);
  for (const token of tokens) check(!text.includes(token), `${path}: residual forbidden ${token}`);
}

const index = JSON.parse(read('private/content/data/chapters.index.json'));
check(index.chapters?.length === 20, `chapters.index ${index.chapters?.length ?? 0}/20`);
for (let position = 0; position < 20; position += 1) {
  const row = index.chapters[position];
  const id = `CH${String(position + 1).padStart(2, '0')}`;
  check(row?.chapter_id === id && row?.title === titles[position], `chapters.index mismatch: ${id}`);
  const chapter = JSON.parse(read(`private/content/data/chapters/ch${String(position + 1).padStart(2, '0')}.json`));
  check(chapter.chapter_id === id, `live chapter_id mismatch: ${id}`);
}

const chapterManifestRoot = 'private/prompts/antigravity/chapters';
const chapterManifestDirs = fs.readdirSync(chapterManifestRoot, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && fs.existsSync(`${chapterManifestRoot}/${entry.name}/chapter_manifest.json`));
const chapterManifests = chapterManifestDirs.map((entry) => ({
  ...JSON.parse(read(`${chapterManifestRoot}/${entry.name}/chapter_manifest.json`)), chapter_dir: entry.name
}));
const bossTracks = JSON.parse(read('private/prompts/gemini-lyria3/boss-intro/manifest.json')).tracks ?? [];
check(chapterManifests.length === 32 && new Set(chapterManifests.map((row) => row.chapter_id)).size === 20, 'Antigravity manifest denominator drift');
check(bossTracks.length === 32 && new Set(bossTracks.map((row) => row.chapter_id)).size === 20 && new Set(bossTracks.map((row) => row.chapter_dir)).size === 32 && new Set(bossTracks.map((row) => row.track_id)).size === 32, 'boss-intro key semantics drift');

const posters = [2, 3, 4].flatMap((part) => JSON.parse(read(`private/prompts/antigravity/part${part}-poster-prompts/manifest.json`)).posters ?? []);
check(posters.length === 9 && new Set(posters.map((row) => row.poster_id)).size === 9, 'poster manifest denominator drift');
check(posters.every((row) => row.target_path.startsWith('private/story/world/presentation/generated/posters/')), 'poster target boundary drift');
check(posters.filter((row) => fs.existsSync(row.target_path)).length === 0, 'KEYART_SELECTION 0/9 observation is stale');

const reconciliation = read(RECONCILIATION);
for (const path of targetPaths) check(reconciliation.includes(`\`${path}\``), `${RECONCILIATION}: target missing ${path}`);
check(reconciliation.includes('| **합계** | **35** | **35** | **100.0%** |'), `${RECONCILIATION}: terminal progress missing`);

console.log(JSON.stringify({
  schema: 'donggrol.v001.registry35.verify.v1',
  target_rows: targetPaths.length,
  scoped_rows: scoped.length,
  reconciled_rows: reconciled.length,
  superseded_rows: superseded.length,
  registry_open: open.length,
  checks: failures.length === 0 ? 'PASS' : 'FAIL',
  failures
}, null, 2));
process.exit(failures.length ? 1 : 0);
