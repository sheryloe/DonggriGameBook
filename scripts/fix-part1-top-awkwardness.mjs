import fs from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const chapterDir = path.join(root, "private", "content", "data", "chapters");
const outDir = path.join(root, "docs", "ops");
const reportJson = path.join(outDir, "PART1_TOP_AWKWARDNESS_FIX.json");
const reportMd = path.join(outDir, "PART1_TOP_AWKWARDNESS_FIX.md");
const chapters = ["ch01", "ch02", "ch03", "ch04", "ch05"];

const manualLabels = new Map(
  [
    ["EV_CH01_WRITER_SAFEHOUSE/ch01_writer_safe_skip", "대피처를 포기하고 복도로 나간다"],
    ["EV_CH01_ESCAPE_BACKTRACK/ch01_escape_skip", "샛강 잔해를 두고 철수한다"],
    ["EV_CH01_EXTRACTION_PREP/ch01_extract_immediate", "끊긴 주파수 복도로 조용히 빠져나간다"],
    ["EV_CH01_ARCHIVE_KEYPAD/ch01_archive_emergency", "녹슨 송출 장비를 품고 키패드를 우회한다"],
    ["EV_CH01_STAIRWELL_AMBUSH/ch01_corridor_break", "송출 장비만 챙기고 계단실을 벗어난다"],
    ["EV_CH01_CACHE_SEARCH/ch01_cache_skip", "젖은 표식을 지우고 은닉 물자를 지나친다"],
    ["EV_CH01_CONCOURSE_SCAVENGE/ch01_scavenge_skip", "송출 장비만 챙기고 회랑을 떠난다"],
    ["EV_CH01_SECURITY_LOCKER/ch01_locker_archive_open", "녹슨 송출 장비를 품고 락커를 연다"],
    ["EV_CH01_SECURITY_LOCKER/ch01_locker_writer_skip", "젖은 표식을 지우고 보안실을 떠난다"],
    ["EV_CH02_SLUICE_OVERRIDE/ch02_sluice_bypass", "배수문 키를 들고 우회한다"],
    ["EV_CH02_PIER_ENGINE/ch02_pier_engine_skip", "부두 엔진을 포기하고 빠진다"],
    ["EV_CH02_SLUICE_BOSS/ch02_sluice_open", "청음의 빈틈을 재고 수문을 연다"],
    ["EV_CH02_SLUICE_BOSS/ch02_sluice_close", "청음이 넘기 전 수문 문턱을 걸어 잠근다"],
    ["EV_CH02_SLUICE_DIAGNOSTIC/ch02_sluice_bypass", "배수문 점검을 피하고 낮은 배수로로 빠진다"],
    ["EV_CH02_SLUICE_OVERRIDE/ch02_sluice_bypass", "뒤돌아보지 않고 배수문 키를 들고 빠져나간다"],
    ["EV_CH02_PIER_ENGINE/ch02_pier_engine_skip", "엔진 점검을 포기하고 선착장 안쪽으로 빠진다"],
    ["EV_CH02_BARGE_REPAIR/ch02_barge_rebuild", "바지선 바닥의 물방울 박자로 균열을 찾는다"],
    ["EV_CH02_MARKET_LOCKDOWN/ch02_market_bypass", "물밑 울림이 잦아들 때 잔해 옆길로 빠진다"],
    ["EV_CH02_COLD_SEAL/ch02_cold_thaw", "냉동창고 앞 천막의 물방울 박자를 듣는다"],
    ["EV_CH02_COLD_SEAL/ch02_cold_manual", "냉동창고 옆 천막 아래로 발자국을 지운다"],
    ["EV_CH02_MARKET_BACKALLEY_LOOP/ch02_backalley_more", "젖은 상인 장부를 품 안쪽에 접어 넣는다"],
    ["EV_CH02_MARKET_BACKALLEY_LOOP/ch02_backalley_exit", "천막 끝 물방울 박자를 세고 시장을 빠져나간다"],
    ["EV_CH02_PIER_ENGINE/ch02_pier_engine_fix", "부두 엔진 아래 남은 물자를 조용히 건진다"],
    ["EV_CH02_SLUICE_PREP/ch02_sluice_prep", "배수문 방벽 옆 물자를 조용히 건진다"],
    ["EV_CH02_SLUICE_PREP/ch02_sluice_rush", "물밑 파문이 꺼질 때 배수문 방벽으로 달린다"],
    ["EV_CH03_UPPER_NEGOTIATION/ch03_upper_side", "류세온의 조건을 받아 상층 전력을 안정시킨다"],
    ["EV_CH03_UPPER_NEGOTIATION/ch03_lower_side", "안보경과 하층 대열을 먼저 끌어올린다"],
    ["EV_CH03_UPPER_NEGOTIATION/ch03_negotiate_both", "류세온과 안보경 사이에 남은 이름을 부른다"],
    ["EV_CH03_RESCUE_DETOUR/ch03_rescue_help", "구조 신호 쪽의 넘어진 사람을 일으킨다"],
    ["EV_CH03_BASEMENT_CACHE/ch03_cache_skip", "불빛 바깥으로 물러나 돌아보지 않는다"],
    ["EV_CH03_UPPER_SUPPLY/ch03_upper_supply_skip", "보급 라운지를 지나 유리벽으로 빠진다"],
    ["EV_CH03_EXTRACTION_PRESSURE/ch03_extract_push", "죽은 계단을 따라 우회한다"],
    ["EV_CH04_LOBBY_MEET/ch04_lobby_help", "넘어진 작업자를 팔레트 그림자 안쪽으로 끌어낸다"],
    ["EV_CH04_VENDOR_BARTER/ch04_vendor_skip", "거래를 접고 통로로 빠진다"],
    ["EV_CH04_LINE_PREP/ch04_line_ready", "무전기 음량을 낮추고 라인 재가동 간격을 잰다"],
    ["EV_CH04_LINE_DECISION/ch04_line_off", "분류 라인을 끄고 낮은 길로 빠진다"],
    ["EV_CH04_TUNNEL_CACHE/ch04_cache_skip", "분류표를 포기하고 젖은 레일선을 따라 빠진다"],
    ["EV_CH05_KIM_ARA/ch05_ara_wait", "김아라의 끊긴 호흡을 대열 안으로 끌어들인다"],
    ["EV_CH05_SERVER_PURGE/ch05_server_diag_loop", "김아라의 음성 인증값을 서버 로그에 대조한다"],
    ["EV_CH05_CORE_PREP/ch05_core_prep", "김아라의 목소리로 코어 방호값을 낮춘다"],
    ["EV_CH05_LOBBY_CHECKPOINT/ch05_lobby_bypass", "체크포인트를 비켜 젖은 선을 따라간다"],
    ["EV_CH01_ARCHIVE_AMBUSH/ch01_archive_fight", "윤해인의 이름을 내밀어 길을 연다"],
    ["EV_CH02_SLUICE_OVERRIDE/ch02_sluice_reset", "정노아의 이름으로 수문 키를 맞춘다"],
    ["EV_CH03_PREP_GLASS/ch03_prep_ready", "안보경의 표식으로 유리문을 연다"],
    ["EV_CH04_COLD_ALLOC/ch04_cold_record", "한소명의 기록으로 냉장 라인을 통과한다"],
    ["EV_CH05_CONTAINMENT_BREACH/ch05_breach_clear", "김아라의 인증으로 격리선을 넘는다"],
  ],
);

const manualPreviews = new Map(
  [
    ["EV_CH04_LOBBY_MEET/ch04_lobby_help", "작업자의 무릎이 팔레트 모서리에 걸린다. 서지훈은 대열을 늦추고, 한소명이 가리킨 그림자 안으로 사람을 끌어낸다."],
    ["EV_CH04_LINE_DECISION/ch04_line_off", "불 꺼진 라인을 밟지 않고 케이블 덕트 옆으로 몸을 낮춘다. 시간은 잃지만 피커의 감지선은 한 박자 늦게 따라온다."],
    ["EV_CH04_LINE_PREP/ch04_line_ready", "무전 잡음을 손으로 막고 모터의 끊기는 박자를 센다. 피커가 고개를 돌리기 전, 한 번만 라인을 밀어 넣을 틈이 보인다."],
    ["EV_CH02_SLUICE_BOSS/ch02_sluice_open", "수문 쇠사슬이 잠깐 느슨해지는 방향을 읽는다. 그 틈에 손잡이를 밀면 마른 발판 하나가 드러난다."],
    ["EV_CH02_SLUICE_OVERRIDE/ch02_sluice_bypass", "키를 쥔 손을 숨기고 통제실을 벗어난다. 빠져나가는 길은 짧아지지만, 확인하지 못한 문 하나가 뒤에서 닫힌다."],
    ["EV_CH02_PIER_ENGINE/ch02_pier_engine_skip", "엔진 덮개를 닫지 않은 채 통로로 물러난다. 시간은 벌지만, 뒤쪽 선착장에는 오래 울릴 소음이 남는다."],
    ["EV_CH02_BARGE_REPAIR/ch02_barge_rebuild", "바지선 밑판을 두드려 빈 울림을 가른다. 젖은 천과 철사를 덧대면 새는 물이 잠시 늦어진다."],
    ["EV_CH02_MARKET_LOCKDOWN/ch02_market_bypass", "뒤집힌 천막 그림자에 몸을 붙인다. 수로의 파문이 멀어질 때, 수몰시장 뒤편의 좁은 틈이 드러난다."],
    ["EV_CH02_COLD_SEAL/ch02_cold_thaw", "천막 끝 물방울이 얼음판 위에 찍히는 간격을 센다. 서지훈은 미끄러운 바닥의 빈칸에만 발을 올린다."],
    ["EV_CH02_COLD_SEAL/ch02_cold_manual", "젖은 천막을 낮게 들고 창고 옆면으로 붙는다. 돌아가는 동안 손전등 불빛은 한 번 더 물 위를 훑는다."],
    ["EV_CH02_MARKET_BACKALLEY_LOOP/ch02_backalley_more", "번진 잉크 아래 남은 거래 표식을 확인한다. 장부는 젖었지만, 어느 문을 두드려야 할지는 아직 읽힌다."],
    ["EV_CH02_MARKET_BACKALLEY_LOOP/ch02_backalley_exit", "출구 쪽 밧줄이 흔들리는 간격을 센다. 박자가 비는 순간에 빠져나가면 시장의 눈도 한 박자 늦는다."],
    ["EV_CH02_SLUICE_PREP/ch02_sluice_prep", "방벽 틈에 낀 공구와 마른 천을 빼낸다. 준비는 조용하지만, 방벽 너머 물소리가 한 박자 빨라진다."],
    ["EV_CH02_SLUICE_PREP/ch02_sluice_rush", "검은 수면의 둥근 파문이 먼저 사라진다. 그 틈을 밟고 달리면 방벽은 가까워지지만, 뒤쪽 물살도 같이 일어난다."],
    ["EV_CH05_KIM_ARA/ch05_ara_wait", "김아라가 넘어진 자리의 불빛이 느리게 깜박인다. 서지훈은 속도를 버리고, 끊기려는 무전음을 사람의 호흡 쪽으로 되돌린다."],
    ["EV_CH05_SERVER_PURGE/ch05_server_diag_loop", "김아라의 끊긴 목소리를 인증값 옆에 맞춘다. 문은 조용히 열리지만, 서버는 그 이름이 쓰인 시간을 또렷하게 남긴다."],
    ["EV_CH05_CORE_PREP/ch05_core_prep", "무전의 잔향을 코어 문 앞에 얹는다. 방호값은 한 단계 내려가지만, 김아라의 이름이 결전 로그에 깊게 박힌다."],
  ],
);

const manualChips = new Map(
  [
    ["EV_CH04_LINE_DECISION/ch04_line_off", ["정비 통로 우회", "느려진 이탈", "좁아진 퇴로"]],
    ["EV_CH04_LINE_PREP/ch04_line_ready", ["재가동 박자 확인", "짧아진 준비 시간", "무전 잡음 노출"]],
    ["EV_CH02_SLUICE_BOSS/ch02_sluice_open", ["수문 개방 각도", "청음에게 붙잡힌 시선", "깨어난 포낭체"]],
    ["EV_CH02_SLUICE_BOSS/ch02_sluice_close", ["늦춰진 추격", "탁해진 숨", "부서질 문"]],
    ["EV_CH02_SLUICE_DIAGNOSTIC/ch02_sluice_bypass", ["배수문 옆 우회각", "좁은 배수로 침묵", "막힌 뒷길"]],
    ["EV_CH02_SLUICE_OVERRIDE/ch02_sluice_bypass", ["배수문 키 확보", "버려 둔 확인 절차", "뒤따라온 죄책감"]],
    ["EV_CH02_PIER_ENGINE/ch02_pier_engine_skip", ["짧아진 체류", "버려 둔 엔진", "뒤쪽에서 커진 소음"]],
    ["EV_CH02_BARGE_REPAIR/ch02_barge_rebuild", ["찾아낸 균열", "젖은 손끝", "다시 벌어질 틈"]],
    ["EV_CH02_MARKET_LOCKDOWN/ch02_market_bypass", ["찾아낸 옆길", "늦춘 호흡", "뒤따른 파문"]],
    ["EV_CH02_COLD_SEAL/ch02_cold_thaw", ["얼음판의 빈칸", "느려진 진입", "울린 창고문"]],
    ["EV_CH02_COLD_SEAL/ch02_cold_manual", ["차가운 우회로", "늘어난 거리", "훑고 간 불빛"]],
    ["EV_CH02_MARKET_BACKALLEY_LOOP/ch02_backalley_more", ["남은 거래 표식", "젖은 장부 무게", "시장 쪽 의심"]],
    ["EV_CH02_MARKET_BACKALLEY_LOOP/ch02_backalley_exit", ["비어 있는 박자", "놓친 수색물", "뒤늦은 발소리"]],
    ["EV_CH02_PIER_ENGINE/ch02_pier_engine_fix", ["엔진 밑 물자", "기름 묻은 손", "깨어난 선착장 소음"]],
    ["EV_CH02_SLUICE_PREP/ch02_sluice_prep", ["방벽 보강 도구", "늦어진 진입", "빨라진 물소리"]],
    ["EV_CH02_SLUICE_PREP/ch02_sluice_rush", ["가까워진 방벽", "거칠어진 호흡", "뒤집힌 물살"]],
    ["EV_CH05_KIM_ARA/ch05_ara_wait", ["호흡 안정 확보", "진입 시간 소모", "김아라 상태 악화"]],
    ["EV_CH05_SERVER_PURGE/ch05_server_diag_loop", ["인증 경로 확보", "김아라 로그 노출", "추적값 누적"]],
    ["EV_CH05_CORE_PREP/ch05_core_prep", ["방호값 완화", "신뢰 부채 증가", "김아라 식별 노출"]],
  ],
);

const chapterTone = {
  CH01: {
    place: "폐방송동",
    sense: "스피커 잡음",
    route: "끊긴 복도",
    risk: "스피커 반응",
    evidence: "송출 기록",
  },
  CH02: {
    place: "검은 수로",
    sense: "물비린내",
    route: "배수로 가장자리",
    risk: "수면 반향",
    evidence: "수문 기록",
  },
  CH03: {
    place: "유리정원",
    sense: "반사광",
    route: "깨진 난간",
    risk: "반사 노출",
    evidence: "전력 흔적",
  },
  CH04: {
    place: "문정 물류",
    sense: "컨베이어 소음",
    route: "분류 라인 뒤편",
    risk: "분류기 소음",
    evidence: "물류 장부",
  },
  CH05: {
    place: "미러센터",
    sense: "냉각 팬",
    route: "서버랙 그림자",
    risk: "회선 감청",
    evidence: "인증 로그",
  },
};

const actionByIntent = [
  [["구조", "신뢰"], "손을 내밀어 호흡을 맞춘다"],
  [["수색", "단서"], "남은 흔적을 조용히 챙긴다"],
  [["관찰", "판단"], "움직임의 간격을 먼저 읽는다"],
  [["우회", "거리 확보"], "낮은 길로 돌아 나간다"],
  [["숨기"], "그림자 아래서 숨을 낮춘다"],
  [["강행", "노출"], "짧은 틈에 몸을 밀어 넣는다"],
  [["미끼", "교란"], "소리를 다른 쪽으로 던진다"],
  [["협상"], "조건을 듣고 표식을 내민다"],
  [["포기", "절단"], "미련을 끊고 몸을 가볍게 한다"],
  [["봉쇄", "버티기"], "문턱을 막고 숨을 고른다"],
];

const labelVerbByIntent = [
  [["구조", "신뢰"], "손을 내민다"],
  [["수색", "단서"], "흔적을 챙긴다"],
  [["관찰", "판단"], "간격을 읽는다"],
  [["우회", "거리 확보"], "낮은 길로 돈다"],
  [["숨기"], "그림자에 숨는다"],
  [["강행", "노출"], "틈으로 밀고 간다"],
  [["미끼", "교란"], "소리를 던진다"],
  [["협상"], "조건을 끝까지 듣는다"],
  [["포기", "절단"], "미련을 끊고 떠난다"],
  [["봉쇄", "버티기"], "문을 걸어 잠근다"],
];

const previewCosts = {
  CH01: ["잡음이 한 박자 늦게 따라온다", "재 묻은 발소리가 벽 뒤로 죽는다", "꺼진 스피커가 짧게 떨린다"],
  CH02: ["수면의 울림이 늦게 번진다", "물살이 지나간 자리를 천천히 덮는다", "수문 아래의 압력이 낮게 흔들린다"],
  CH03: ["반사광이 뒤늦게 방향을 잃는다", "유리 난간의 그림자가 한 걸음 늦는다", "깨진 표면이 다른 얼굴을 비춘다"],
  CH04: ["분류기가 뒤늦게 방향을 바꾼다", "컨베이어 소음이 빈 상자 사이로 흩어진다", "젖은 분류표가 손끝에 들러붙는다"],
  CH05: ["회선이 늦게 이쪽을 듣는다", "냉각 팬의 박자가 낮게 끊긴다", "서버랙 불빛이 한 줄 늦게 따라온다"],
};

function key(event, choice) {
  return `${event.event_id}/${choice.choice_id}`;
}

function normalizeText(value) {
  return String(value ?? "").replace(/\s+/gu, " ").trim();
}

function shortTitle(title = "") {
  return normalizeText(title)
    .replace(/을 살릴 것인가/u, "분류 라인")
    .replace(/미러 회선 결전/u, "회선")
    .replace(/[^가-힣A-Za-z0-9 ]/gu, "")
    .split(/\s+/u)
    .slice(0, 2)
    .join(" ")
    .slice(0, 9);
}

function hasAny(tags = [], needles = []) {
  return needles.some((needle) => tags.includes(needle));
}

function pickByIntent(tags = [], table, fallback) {
  for (const [needles, value] of table) {
    if (hasAny(tags, needles)) return value;
  }
  return fallback;
}

function labelNeedsRewrite(label) {
  const text = normalizeText(label);
  return (
    text.length <= 4 ||
    /^(녹슨|돌아보지|넘어진|목소리를)(\s+(불빛 바깥에서|물소리 뒤에서|문턱을 낮춰|숨 아래에서))*$/u.test(text) ||
    /(불빛 바깥에서|물소리 뒤에서|문턱을 낮춰|숨 아래에서)$/u.test(text) ||
    /(계단를|것인가을|뒤편는|시야이|방어이|목소리은)/u.test(text)
  );
}

function cleanLabel(label) {
  return normalizeText(label)
    .replace(/\s+(불빛 바깥에서|물소리 뒤에서|문턱을 낮춰|숨 아래에서)$/gu, "")
    .replace(/계단를/gu, "계단을")
    .replace(/것인가을/gu, "것인가를")
    .replace(/뒤편는/gu, "뒤편은")
    .replace(/시야이/gu, "시야가")
    .replace(/방어이/gu, "방어가")
    .replace(/목소리은/gu, "목소리는")
    .replace(/청음낭/gu, "청음")
    .replace(/류선/gu, "류세온");
}

function makeLabel(chapterId, event, choice, ordinal = 0) {
  const tone = chapterTone[chapterId];
  const verb = pickByIntent(choice.intent_tags ?? [], labelVerbByIntent, "상황을 살핀다");
  const anchor = shortTitle(event.title) || tone.place;
  const label = `${anchor}에서 ${verb}`;
  if ([...label].length <= 30 && ordinal === 0) return label;
  if ([...`${anchor} ${verb}`].length <= 30) return `${anchor} ${verb}`;
  return `${tone.route.split(" ")[0]} ${verb}`;
}

function effectTargets(choice) {
  return (choice.effects ?? []).map((effect) => `${effect.op ?? ""}:${effect.target ?? ""}:${effect.value ?? ""}`);
}

function makeChips(chapterId, choice) {
  const tags = choice.intent_tags ?? [];
  const effects = effectTargets(choice);
  const tone = chapterTone[chapterId];

  let gain = "상황 파악";
  if (effects.some((effect) => /grant_item|grant_loot/u.test(effect))) gain = "물자 확보";
  else if (effects.some((effect) => /add_trust.*:2|add_reputation/u.test(effect))) gain = "동행 신뢰";
  else if (effects.some((effect) => /sub_stat:(noise|injury|contamination)/u.test(effect))) gain = "부담 완화";
  else if (hasAny(tags, ["수색", "단서"])) gain = tone.evidence;
  else if (hasAny(tags, ["관찰", "판단"])) gain = "움직임 파악";
  else if (hasAny(tags, ["우회", "거리 확보", "숨기"])) gain = "시선 회피";
  else if (hasAny(tags, ["미끼", "교란"])) gain = "추격 분산";
  else if (hasAny(tags, ["구조"])) gain = "구조 신뢰";
  else if (hasAny(tags, ["협상"])) gain = "협상 여지";
  else if (hasAny(tags, ["포기", "절단"])) gain = "체류 단축";
  else if (hasAny(tags, ["강행"])) gain = "시간 절약";
  else if (hasAny(tags, ["봉쇄", "버티기"])) gain = "문턱 봉쇄";

  let cost = "시간 지연";
  if (effects.some((effect) => /add_stat:noise/u.test(effect))) cost = "소리 잔향";
  else if (effects.some((effect) => /add_stat:injury/u.test(effect))) cost = "거친 호흡";
  else if (effects.some((effect) => /add_stat:contamination/u.test(effect))) cost = "오염 접촉";
  else if (effects.some((effect) => /add_trust.*:-/u.test(effect))) cost = "멀어진 신뢰";
  else if (hasAny(tags, ["수색", "단서"])) cost = "손길 지연";
  else if (hasAny(tags, ["관찰", "판단"])) cost = "늦은 발걸음";
  else if (hasAny(tags, ["우회", "거리 확보"])) cost = "먼 길";
  else if (hasAny(tags, ["미끼", "교란"])) cost = "도구 상실";
  else if (hasAny(tags, ["구조"])) cost = "대열 지연";
  else if (hasAny(tags, ["포기", "절단"])) cost = "놓친 단서";
  else if (hasAny(tags, ["강행"])) cost = "시선 집중";
  else if (hasAny(tags, ["협상"])) cost = "드러난 패";

  let risk = tone.risk;
  if (effects.some((effect) => /add_stat:contamination/u.test(effect))) risk = "오염 노출";
  else if (effects.some((effect) => /add_stat:injury/u.test(effect))) risk = "부상 압박";
  else if (effects.some((effect) => /add_stat:noise/u.test(effect))) risk = tone.risk;
  else if (hasAny(tags, ["강행", "노출"])) risk = "시선 집중";
  else if (hasAny(tags, ["숨기", "우회"])) risk = "길목 상실";
  else if (hasAny(tags, ["협상"])) risk = "정보 누수";
  else if (hasAny(tags, ["포기", "절단"])) risk = "후회 잔향";
  else if (hasAny(tags, ["구조"])) risk = "추격 접근";

  return { gain_label: gain, cost_label: cost, risk_label: risk };
}

function previewNeedsRewrite(preview) {
  const text = normalizeText(preview);
  return (
    [...text].length > 115 ||
    /(돌아갈 길은 보였지만|다음 문 앞의 망설임|다음 걸음은 빠르지 않아도|버린 이름은 뒤에서 오래 젖는다|공기는 조금 더 무거워졌다|앞의 길은 둘로 갈라졌다|네가 남긴 온기도 함께 기록된다|무전이 한 번 더 끊겼다|분류표는 젖지 않았다|길은 보였지만|길은 열렸고)/u.test(text) ||
    /(목소리은|방어이|시야이|뒤편는|계단를|것인가을|자료 정리 자료 정리|청음 청음|김아라 김아라)/u.test(text)
  );
}

function makePreview(chapterId, event, choice, index) {
  const tone = chapterTone[chapterId];
  const action = pickByIntent(choice.intent_tags ?? [], actionByIntent, "상황을 먼저 살핀다");
  const costs = previewCosts[chapterId] ?? previewCosts.CH01;
  const cost = costs[index % costs.length];
  const anchor = shortTitle(event.title) || tone.place;
  return `${anchor}의 ${tone.sense}이 낮아질 때 ${action}. ${cost}.`;
}

function dedupeSentences(text) {
  const parts = normalizeText(text).split(/(?<=[.!?])\s+/u).filter(Boolean);
  const seen = new Set();
  const kept = [];
  for (const sentence of parts) {
    const keyValue = sentence.replace(/\s+/gu, " ").trim();
    if (seen.has(keyValue)) continue;
    seen.add(keyValue);
    kept.push(sentence);
  }
  return kept.join(" ");
}

function cleanNarrativeText(value, chapterId, eventTitle) {
  let text = normalizeText(value)
    .replace(/청음낭/gu, "청음")
    .replace(/류선/gu, "류세온")
    .replace(/목소리은/gu, "목소리는")
    .replace(/방어이/gu, "방어가")
    .replace(/시야이/gu, "시야가")
    .replace(/뒤편는/gu, "뒤편은")
    .replace(/계단를/gu, "계단을")
    .replace(/것인가을/gu, "것인가를")
    .replace(/자료 정리 자료 정리/gu, "자료 정리")
    .replace(/라인을 살릴 라인을 살릴/gu, "라인을 살릴")
    .replace(/청음 청음/gu, "청음")
    .replace(/김아라 김아라/gu, "김아라")
    .replace(/자료 정리 자료 정리/gu, "자료 정리")
    .replace(/피커 피커/gu, "피커")
    .replace(/유리정원 유리정원/gu, "유리정원")
    .replace(/피커의 피커의/gu, "피커의")
    .replace(/감시음의 낮은/gu, "감시음 낮은")
    .replace(/다음 냉각음/gu, chapterId === "CH02" ? "다음 물살" : "다음 냉각음");

  if (chapterId === "CH02") {
    text = text.replace(/한소명/gu, "정노아");
  }

  const anchor = shortTitle(eventTitle);
  text = text
    .replace(/공기는 조금 더 무거워졌다\./gu, `${anchor}의 숨결이 한 박자 낮아졌다.`)
    .replace(/앞의 길은 둘로 갈라졌다\./gu, `${anchor} 앞의 표식이 서로 다른 방향을 가리켰다.`)
    .replace(/네가 남긴 온기도 함께 기록된다\./gu, `${anchor}의 기록은 손끝의 체온까지 붙잡았다.`)
    .replace(/[^.?!]*쪽 무전이 한 번 더 끊겼다\./gu, `${anchor}의 잡음이 짧게 꺼졌다.`)
    .replace(/미러 회선 결전/gu, "미러코어 접합체 '회선'");

  return dedupeSentences(text);
}

function walkEventText(chapterId, event) {
  if (event.title) event.title = cleanNarrativeText(event.title, chapterId, event.title);
  if (event.text?.summary) event.text.summary = cleanNarrativeText(event.text.summary, chapterId, event.title);
  if (event.text?.carry_line) event.text.carry_line = cleanNarrativeText(event.text.carry_line, chapterId, event.title);
  if (Array.isArray(event.text?.body)) {
    event.text.body = event.text.body.map((line) => cleanNarrativeText(line, chapterId, event.title));
  }
  for (const block of event.text?.scene_blocks ?? []) {
    if (block.speaker_label) block.speaker_label = cleanNarrativeText(block.speaker_label, chapterId, event.title);
    if (Array.isArray(block.lines)) {
      block.lines = block.lines.map((line) => cleanNarrativeText(line, chapterId, event.title));
    }
  }
}

await fs.mkdir(outDir, { recursive: true });
const report = {
  generatedAt: new Date().toISOString(),
  changedChoices: [],
  changedTextFields: 0,
  changedChipSets: 0,
};

for (const slug of chapters) {
  const file = path.join(chapterDir, `${slug}.json`);
  const before = await fs.readFile(file, "utf8");
  const chapter = JSON.parse(before);
  const labelCounts = new Map();

  for (const event of chapter.events ?? []) {
    walkEventText(chapter.chapter_id, event);
    for (const choice of event.choices ?? []) {
      const original = {
        label: choice.label,
        preview: choice.preview,
        gain_label: choice.gain_label,
        cost_label: choice.cost_label,
        risk_label: choice.risk_label,
      };

      const manual = manualLabels.get(key(event, choice));
      const cleaned = cleanLabel(choice.label);
      let nextLabel = manual ?? cleaned;
      const labelCountKey = nextLabel;
      const duplicateIndex = labelCounts.get(labelCountKey) ?? 0;
      if (!manual && (labelNeedsRewrite(nextLabel) || duplicateIndex > 0)) {
        nextLabel = makeLabel(chapter.chapter_id, event, choice, duplicateIndex);
      }
      labelCounts.set(labelCountKey, duplicateIndex + 1);
      choice.label = nextLabel;

      if (previewNeedsRewrite(choice.preview)) {
        choice.preview = makePreview(chapter.chapter_id, event, choice, report.changedChoices.length);
      } else {
        choice.preview = cleanNarrativeText(choice.preview, chapter.chapter_id, event.title);
      }

      const chips = makeChips(chapter.chapter_id, choice);
      choice.gain_label = chips.gain_label;
      choice.cost_label = chips.cost_label;
      choice.risk_label = chips.risk_label;

      if (
        original.label !== choice.label ||
        original.preview !== choice.preview ||
        original.gain_label !== choice.gain_label ||
        original.cost_label !== choice.cost_label ||
        original.risk_label !== choice.risk_label
      ) {
        report.changedChoices.push({
          chapterId: chapter.chapter_id,
          eventId: event.event_id,
          choiceId: choice.choice_id,
          before: original,
          after: {
            label: choice.label,
            preview: choice.preview,
            gain_label: choice.gain_label,
            cost_label: choice.cost_label,
            risk_label: choice.risk_label,
          },
        });
      }

      if (
        original.gain_label !== choice.gain_label ||
        original.cost_label !== choice.cost_label ||
        original.risk_label !== choice.risk_label
      ) {
        report.changedChipSets += 1;
      }
    }
  }

  const after = `${JSON.stringify(chapter, null, 2)}\n`;
  if (before !== after) {
    await fs.writeFile(file, after, "utf8");
  }
}

await fs.writeFile(reportJson, `${JSON.stringify(report, null, 2)}\n`, "utf8");
const md = [
  "# Part 1 Top Awkwardness Fix",
  "",
  `- generatedAt: ${report.generatedAt}`,
  `- changedChoices: ${report.changedChoices.length}`,
  `- changedChipSets: ${report.changedChipSets}`,
  "",
  "## Sample Changes",
  "",
  ...report.changedChoices.slice(0, 60).map((item, index) => {
    return `${index + 1}. ${item.chapterId} ${item.eventId}/${item.choiceId}: ${item.before.label} -> ${item.after.label}`;
  }),
  "",
].join("\n");
await fs.writeFile(reportMd, md, "utf8");

console.log(
  JSON.stringify(
    {
      changedChoices: report.changedChoices.length,
      changedChipSets: report.changedChipSets,
      outputs: {
        json: path.relative(root, reportJson),
        markdown: path.relative(root, reportMd),
      },
    },
    null,
    2,
  ),
);
