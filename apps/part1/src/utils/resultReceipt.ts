import { chapterLabel, routeValueLabel, withObjectParticle, withSubjectParticle } from "./koreanLabels";

export type Part1ResultReceiptRow = {
  stage: "hook" | "decision" | "payoff";
  label: string;
  text: string;
  tone: "warning" | "cost" | "carry";
};

type ReceiptInput = {
  chapterId: string;
  flags: Record<string, boolean>;
  stats: Record<string, unknown>;
  completedEvents: string[];
  // Kept as a compatibility-only input. The capped log must never decide a receipt branch.
  survivalLog?: string[];
};

type ReceiptChoice = {
  outcomeEventId: string;
  text: string;
};

const receiptChoices: Record<string, { hook: ReceiptChoice[]; decision: ReceiptChoice[] }> = {
  CH01: {
    hook: [
      { outcomeEventId: "EV_CH01_AGENCY_OUTCOME_CH01_APPROACH_CAREFUL", text: "발소리를 죽이고 사무실을 훑어 소음을 낮췄지만, 구조 신호 대응이 늦어졌습니다." },
      { outcomeEventId: "EV_CH01_AGENCY_OUTCOME_CH01_APPROACH_FORCE", text: "탄 4발로 셔터를 뚫어 시간을 벌었지만, 총성이 뒤쪽 위협을 깨웠습니다." },
    ],
    decision: [
      { outcomeEventId: "EV_CH01_AGENCY_OUTCOME_CH01_ARCHIVE_OPEN", text: "오염 8을 감수하고 방송 로그를 건져 진실의 계보를 열었습니다." },
      { outcomeEventId: "EV_CH01_AGENCY_OUTCOME_CH01_ARCHIVE_SKIP", text: "자료실을 봉쇄해 소음을 낮췄지만, 방송 증거를 현장에 남겼습니다." },
    ],
  },
  CH02: {
    hook: [
      { outcomeEventId: "EV_CH02_AGENCY_OUTCOME_CH02_MARKET_STORAGE", text: "냉동창고부터 수색해 물자를 확보했지만 오염에 더 노출됐습니다." },
      { outcomeEventId: "EV_CH02_AGENCY_OUTCOME_CH02_MARKET_TENTS", text: "젖은 천막의 생존자를 먼저 확인해 시장의 신뢰를 얻었습니다." },
    ],
    decision: [
      { outcomeEventId: "EV_CH02_AGENCY_OUTCOME_CH02_MARKET_TRADE", text: "정노아와 정식 거래해 위조 통행증과 깨끗한 암시장 경로를 얻었습니다." },
      { outcomeEventId: "EV_CH02_AGENCY_OUTCOME_CH02_MARKET_ROB", text: "천막을 털어 물자를 챙겼지만 신뢰와 평판을 잃고 추적 소음을 남겼습니다." },
    ],
  },
  CH03: {
    hook: [
      { outcomeEventId: "EV_CH03_BASEMENT_MEET_OUTCOME_CH03_BASEMENT_SUPPORT", text: "지하층 배분안을 공개 지지해 아래층의 신뢰를 얻었습니다." },
      { outcomeEventId: "EV_CH03_BASEMENT_MEET_OUTCOME_CH03_BASEMENT_NEUTRAL", text: "양쪽 제안을 더 듣기로 해 즉시 편들지 않았습니다." },
    ],
    decision: [
      { outcomeEventId: "EV_CH03_POWER_ROUTING_OUTCOME_CH03_POWER_ELEVATOR", text: "전력을 승강기에 몰아 이동선을 열었지만 큰 소음을 남겼습니다." },
      { outcomeEventId: "EV_CH03_POWER_ROUTING_OUTCOME_CH03_POWER_LOWER", text: "아래층 급수에 전력을 보내 지하 주민의 생존 여지를 넓혔습니다." },
      { outcomeEventId: "EV_CH03_POWER_ROUTING_OUTCOME_CH03_POWER_UPPER", text: "상층 설비에 전력을 보내 상층 세력의 신뢰를 택했습니다." },
    ],
  },
  CH04: {
    hook: [
      { outcomeEventId: "EV_CH04_COLD_ALLOC_OUTCOME_CH04_COLD_RECORD", text: "기록국에 약품과 수령표를 넘겨 증거와 조직 질서를 우선했습니다." },
      { outcomeEventId: "EV_CH04_COLD_ALLOC_OUTCOME_CH04_COLD_LOCALS", text: "문정 생존자에게 약품을 직접 보내 현장의 생명을 우선했습니다." },
    ],
    decision: [
      { outcomeEventId: "EV_CH04_LINE_DECISION_OUTCOME_CH04_LINE_ON", text: "물류선을 켜 의료품을 먼저 보냈지만 정전 위험과 소음을 키웠습니다." },
      { outcomeEventId: "EV_CH04_LINE_DECISION_OUTCOME_CH04_LINE_OFF", text: "물류선을 끄고 생존자를 먼저 보내 냉동 물자를 포기했습니다." },
    ],
  },
  CH05: {
    hook: [
      { outcomeEventId: "EV_CH05_LOBBY_MAPPING_OUTCOME_CH05_LOBBY_MAP", text: "안전 지도를 내려받아 조용한 접근 경로를 확보했습니다." },
      { outcomeEventId: "EV_CH05_LOBBY_MAPPING_OUTCOME_CH05_LOBBY_LOGS", text: "경비 서버를 열어 로그와 물자를 훔쳤지만 추적 소음을 남겼습니다." },
    ],
    decision: [
      { outcomeEventId: "EV_CH05_DATA_ACCESS_OUTCOME_CH05_DATA_RECORD", text: "데이터 2건을 저장하고 외부 공개를 막아 비공개 증거를 보존했습니다." },
      { outcomeEventId: "EV_CH05_DATA_ACCESS_OUTCOME_CH05_DATA_LIMITED", text: "판교 생존자에게만 제한 공개해 정보와 연대의 균형을 택했습니다." },
      { outcomeEventId: "EV_CH05_DATA_ACCESS_OUTCOME_CH05_DATA_BROADCAST", text: "인증값과 회랑 지도를 전면 송출해 진실을 열었지만 위치도 드러냈습니다." },
    ],
  },
};

function completedChoice(
  chapterId: string,
  stage: "hook" | "decision",
  completedEvents: string[],
  choices: ReceiptChoice[],
): string {
  const completed = new Set(completedEvents);
  const matches = choices.filter((candidate) => completed.has(candidate.outcomeEventId));
  if (matches.length === 1) return matches[0].text;
  if (matches.length === 0) {
    return `${chapterLabel(chapterId)}에서는 이 ${stage === "hook" ? "진입" : "핵심 결정"} 지점을 거치지 않았습니다. 우회로의 비용은 아래 이월 결과에 반영됩니다.`;
  }
  return `${chapterLabel(chapterId)}에 서로 배타적인 ${stage === "hook" ? "진입" : "결정"} 결과가 동시에 기록되었습니다. 저장본 정합성 검사가 필요합니다.`;
}

function bossCallback(input: ReceiptInput): string {
  const { chapterId, flags } = input;
  if (chapterId === "CH01") {
    if (flags.ch01_boss_route_live) return "편집괴 앞에서 방송을 유지해 진실 공개 노선을 남겼습니다.";
    if (flags.ch01_boss_route_direct) return "편집괴의 스피커를 끊어 방송 로그와 퇴로를 지켰습니다.";
  }
  if (chapterId === "CH02") {
    if (flags.ch02_gate_opened) return "수문을 열어 빠른 동작 접근선을 확정했습니다.";
    if (flags.ch02_gate_closed) return "수문을 닫아 안전 동작 접근선을 확정했습니다.";
  }
  if (chapterId === "CH03") {
    if (flags.ch03_boss_route_people) return "유리정원에서 사람을 먼저 끌어낸 뒤 렌즈와 키 파편을 회수했습니다.";
    if (flags.ch03_boss_route_lens) return "유리정원 군락체를 밀어내고 렌즈와 키 파편을 바로 회수했습니다.";
  }
  if (chapterId === "CH04") {
    if (flags.ch04_boss_route_keep_line) return "피커의 분류 라인을 살려 물류 우선 노선을 확정했습니다.";
    if (flags.ch04_boss_route_stop) return "피커의 순서 센서를 끊어 라인과 선별 공식을 함께 멈췄습니다.";
  }
  if (chapterId === "CH05") {
    if (flags.ch05_core_damaged) return "하강 코어를 깨 숨은 증거를 꺼내고 누적 부담 2를 남겼습니다.";
    if (flags.ch05_core_preserved) return "하강 코어를 보존해 다음 관문의 구조를 지켰습니다.";
  }
  return "";
}

function carryoverBase(input: ReceiptInput): string {
  const { chapterId, flags, stats } = input;
  if (chapterId === "CH01") {
    if (flags.ch01_archive_opened) return `방송 로그는 확보됐지만 ${withSubjectParticle(`오염 ${Math.min(100, Number(stats.contamination ?? 0))}`)} 수몰시장 진입 비용으로 남습니다.`;
    if (flags.ch01_archive_skipped) return "자료실은 봉쇄됐고 소음은 줄었지만, 놓친 방송 증거가 수몰시장에서의 정보 공백으로 남습니다.";
  }
  if (chapterId === "CH02") {
    const route = routeValueLabel(stats["route.underworld"]);
    return `시장 관계는 ${route} 경로로 고정됐고, ${withSubjectParticle(`정노아 신뢰 ${Number(stats["trust.npc_jung_noah"] ?? 0)}`)} 다음 거래의 출발점이 됩니다.`;
  }
  if (chapterId === "CH03") {
    if (flags.ch03_water_to_lower) return "지하 급수를 살린 대신 상층 이동 여유를 포기했습니다. 전력 배분은 분류센터의 보급 우선순위로 이어집니다.";
    if (flags.ch03_power_to_upper) return "상층 설비를 살린 대신 지하층 신뢰를 비용으로 남겼습니다. 이 균열은 분류센터의 분배 장면으로 이어집니다.";
    if (flags.ch03_elevator_powered) return `승강기 이동선은 열렸지만 ${withSubjectParticle(`소음 ${Number(stats.noise ?? 0)}`)} 추격 흔적으로 남습니다.`;
  }
  if (chapterId === "CH04") {
    const allocation = flags.ch04_med_to_locals ? "문정 생존자" : flags.ch04_med_to_record ? "기록국" : "미확인 대상";
    const priority = flags.ch04_survivor_priority ? "생존자 우선" : flags.ch04_medical_priority ? "의료품 우선" : "미확인";
    return `${allocation}에게 약품을 보냈고 물류선은 ${priority}으로 정리됐습니다. 이 비용은 미러센터 접근 물자와 신뢰에 반영됩니다.`;
  }
  if (chapterId === "CH05") {
    const access = flags.ch05_data_broadcasted ? "전면 송출" : flags.ch05_data_limited ? "제한 공개" : flags.ch05_data_record_only ? "비공개 보관" : "미확인";
    const lobby = flags.ch05_map_obtained ? "안전 지도" : flags.ch05_logs_stolen ? "경비 로그" : "미확인 로비 기록";
    return `${withObjectParticle(lobby)} 들고 데이터를 ${access}했습니다. 이 선택 기록과 현재 비용은 다음 파트로 이어집니다.`;
  }
  return "현재 선택 계보가 다음 구역의 시작 상태로 저장됐습니다.";
}

function carryover(input: ReceiptInput): string {
  const callback = bossCallback(input);
  const base = carryoverBase(input);
  return callback ? `${callback} ${base}` : base;
}

/** 받침 유무로 을/를을 고른다 (마지막 글자가 한글 음절이 아니면 "를"). */

export function buildPart1ResultReceipt(input: ReceiptInput): Part1ResultReceiptRow[] {
  const choices = receiptChoices[input.chapterId];
  if (!choices) return [];
  return [
    { stage: "hook", label: "진입 때 감수한 위험", text: completedChoice(input.chapterId, "hook", input.completedEvents, choices.hook), tone: "warning" },
    { stage: "decision", label: "되돌릴 수 없는 결정", text: completedChoice(input.chapterId, "decision", input.completedEvents, choices.decision), tone: "cost" },
    { stage: "payoff", label: input.chapterId === "CH05" ? "다음 파트로 넘기는 계보" : "다음 장에 남는 비용", text: carryover(input), tone: "carry" },
  ];
}
