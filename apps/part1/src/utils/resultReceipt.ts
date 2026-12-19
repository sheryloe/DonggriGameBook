import { chapterLabel, routeValueLabel, withAndParticle, withObjectParticle, withSubjectParticle } from "./koreanLabels";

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
  // Required objectives of the chapter with their state (optional; the chapter-1 fallback line names the missed ones).
  requiredObjectives?: { id: string; done: boolean }[];
  // Kept as a compatibility-only input. The capped log must never decide a receipt branch.
  survivalLog?: string[];
  // The stats the chapter began with (its checkpoint). Optional: a cost is told as lost only when the record shows it moved down since then.
  startStats?: Record<string, unknown> | null;
};

type ReceiptChoice = {
  outcomeEventId: string;
  text: string;
};

// 2026-10-03 (gamer review 13/16/19): these lines surface on the result screen under 「사람에게 남은 결과」 and in the
// receipt fold. They used to read like a system log (「…지점을 거치지 않았습니다. 우회로의 비용은 아래 이월 결과에
// 반영됩니다」, 「진실의 계보」, 「접근선을 확정」, 「미확인 대상」). Same branches and data; plain spoken Korean that says what
// happened and to whom, numbers written as they are said.
const receiptChoices: Record<string, { hook: ReceiptChoice[]; decision: ReceiptChoice[] }> = {
  CH01: {
    hook: [
      { outcomeEventId: "EV_CH01_AGENCY_OUTCOME_CH01_APPROACH_CAREFUL", text: "발소리를 죽이고 사무실을 훑느라 소리는 줄였지만, 구조 신호를 보낸 사람에게는 늦게 닿았습니다." },
      { outcomeEventId: "EV_CH01_AGENCY_OUTCOME_CH01_APPROACH_FORCE", text: "탄 네 발로 셔터를 뚫어 시간을 벌었지만, 총소리에 뒤쪽에 있던 것들이 깨어났습니다." },
    ],
    decision: [
      { outcomeEventId: "EV_CH01_AGENCY_OUTCOME_CH01_ARCHIVE_OPEN", text: "오염을 무릅쓰고 방송 로그를 건져, 그날 무슨 일이 있었는지 밝힐 길을 열었습니다." },
      { outcomeEventId: "EV_CH01_AGENCY_OUTCOME_CH01_ARCHIVE_SKIP", text: "자료실 문을 막아 소리는 줄였지만, 방송 증거는 그 자리에 두고 나왔습니다." },
    ],
  },
  CH02: {
    hook: [
      { outcomeEventId: "EV_CH02_AGENCY_OUTCOME_CH02_MARKET_STORAGE", text: "냉동창고부터 뒤져 물자는 챙겼지만, 그만큼 오염을 더 뒤집어썼습니다." },
      { outcomeEventId: "EV_CH02_AGENCY_OUTCOME_CH02_MARKET_TENTS", text: "젖은 천막의 생존자부터 살펴, 시장 사람들이 마음을 열었습니다." },
    ],
    decision: [
      { outcomeEventId: "EV_CH02_AGENCY_OUTCOME_CH02_MARKET_TRADE", text: "정노아에게서 위조 검역 패스를 받고 암시장 사람들의 신뢰를 얻었습니다." },
      { outcomeEventId: "EV_CH02_AGENCY_OUTCOME_CH02_MARKET_ROB", text: "천막을 털어 물자는 챙겼지만, 시장 사람들의 믿음을 잃고 뒤쫓을 흔적을 남겼습니다." },
    ],
  },
  CH03: {
    hook: [
      { outcomeEventId: "EV_CH03_BASEMENT_MEET_OUTCOME_CH03_BASEMENT_SUPPORT", text: "아래층 배분안을 사람들 앞에서 편들어, 아래층 사람들의 믿음을 얻었습니다." },
      { outcomeEventId: "EV_CH03_BASEMENT_MEET_OUTCOME_CH03_BASEMENT_NEUTRAL", text: "양쪽 말을 더 듣기로 하고, 어느 편도 바로 들지 않았습니다." },
    ],
    decision: [
      { outcomeEventId: "EV_CH03_POWER_ROUTING_OUTCOME_CH03_POWER_ELEVATOR", text: "전력을 승강기에 몰아 길을 열었지만, 건물 안에 큰 소리를 남겼습니다." },
      { outcomeEventId: "EV_CH03_POWER_ROUTING_OUTCOME_CH03_POWER_LOWER", text: "아래층 급수에 전력을 보내, 지하 사람들이 조금 더 버틸 수 있게 됐습니다." },
      { outcomeEventId: "EV_CH03_POWER_ROUTING_OUTCOME_CH03_POWER_UPPER", text: "상층 설비에 전력을 보내 류세온의 신뢰를 얻었습니다." },
    ],
  },
  CH04: {
    hook: [
      { outcomeEventId: "EV_CH04_COLD_ALLOC_OUTCOME_CH04_COLD_RECORD", text: "약품과 수령표를 기록국에 넘겨, 증거와 조직의 질서를 먼저 챙겼습니다." },
      { outcomeEventId: "EV_CH04_COLD_ALLOC_OUTCOME_CH04_COLD_LOCALS", text: "약품을 문정 생존자에게 바로 보내, 눈앞의 목숨부터 붙잡았습니다." },
    ],
    decision: [
      { outcomeEventId: "EV_CH04_LINE_DECISION_OUTCOME_CH04_LINE_ON", text: "처음에는 물류선을 켜 의료품부터 보냈습니다." },
      { outcomeEventId: "EV_CH04_LINE_DECISION_OUTCOME_CH04_LINE_OFF", text: "처음에는 물류선을 끄고 생존자에게 길을 내줬습니다." },
    ],
  },
  CH05: {
    hook: [
      { outcomeEventId: "EV_CH05_LOBBY_MAPPING_OUTCOME_CH05_LOBBY_MAP", text: "안전 지도를 내려받아, 들키지 않고 다가갈 길을 찾았습니다." },
      { outcomeEventId: "EV_CH05_LOBBY_MAPPING_OUTCOME_CH05_LOBBY_LOGS", text: "경비 서버를 열어 로그와 물자를 훔쳤지만, 뒤쫓을 흔적을 남겼습니다." },
    ],
    decision: [
      { outcomeEventId: "EV_CH05_DATA_ACCESS_OUTCOME_CH05_DATA_RECORD", text: "데이터 두 건만 저장하고 바깥에는 알리지 않아, 증거를 조용히 지켰습니다." },
      { outcomeEventId: "EV_CH05_DATA_ACCESS_OUTCOME_CH05_DATA_LIMITED", text: "판교 생존자에게만 알려, 숨길 것과 나눌 것 사이에서 균형을 잡았습니다." },
      { outcomeEventId: "EV_CH05_DATA_ACCESS_OUTCOME_CH05_DATA_BROADCAST", text: "인증값과 회랑 지도를 모두 내보내 진실을 알렸지만, 우리 위치도 함께 드러났습니다." },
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
    if (chapterId === "CH05" && stage === "hook") {
      if (completed.has("EV_CH05_ENTRY_OUTCOME_BADGE")) return "배지와 진입권을 내고 미러센터에 들어갔습니다.";
      if (completed.has("EV_CH05_ENTRY_OUTCOME_DUCT")) return "판독기 옆 정비 덕트로 미러센터에 들어갔습니다.";
    }
    if (chapterId === "CH05" && stage === "decision") {
      const decisions = [
        completed.has("EV_CH05_ARC_RELAY_OUTCOME_CH05_RELAY_LOCK") && "중계 회선을 잠갔습니다.",
        completed.has("EV_CH05_ARC_RELAY_OUTCOME_CH05_RELAY_BYPASS") && "중계 회선을 우회했습니다.",
        completed.has("EV_CH05_KIM_ARA_OUTCOME_CH05_ARA_FIRST") && "김아라를 먼저 구했습니다.",
      ].filter(Boolean);
      return [...decisions, "공개 자료의 처리 방식은 선택하지 않았습니다."].join(" ");
    }
    return stage === "hook"
      ? `${chapterLabel(chapterId)}에 들어설 때는 따로 위험을 고를 갈림길을 만나지 않았습니다.`
      : `${chapterLabel(chapterId)}의 큰 갈림길까지 가지 않고 다른 길로 빠져나왔습니다. 그 대가는 아래 줄에 적혀 있습니다.`;
  }
  return `${chapterLabel(chapterId)} 기록에 함께 일어날 수 없는 두 선택이 같이 남아 있습니다. 저장된 기록이 꼬였을 수 있습니다.`;
}

/** True when this chapter's own turning point was actually played (the receipt row is a real choice, not the bypass line). */
export function part1ReceiptDecisionReached(chapterId: string, completedEvents: string[]): boolean {
  const choices = receiptChoices[chapterId]?.decision ?? [];
  const completed = new Set(completedEvents);
  return choices.filter((candidate) => completed.has(candidate.outcomeEventId)).length === 1;
}

function bossCallback(input: ReceiptInput): string {
  const { chapterId, flags } = input;
  if (chapterId === "CH01") {
    if (flags.ch01_boss_route_live) return "편집괴 앞에서 방송을 유지해, 진실을 알릴 길을 남겼습니다.";
    if (flags.ch01_boss_route_direct) return "편집괴의 스피커를 끊어 방송 로그와 빠져나갈 길을 지켰습니다.";
  }
  if (chapterId === "CH02") {
    if (flags.ch02_gate_opened) return "수문을 열어 동작으로 빨리 가는 길을 텄습니다.";
    if (flags.ch02_gate_closed) return "수문을 닫아 동작으로 안전하게 가는 길을 골랐습니다.";
  }
  if (chapterId === "CH03") {
    if (flags.ch03_boss_route_people) return "유리정원에서 사람을 먼저 끌어낸 뒤 렌즈와 키 파편을 회수했습니다.";
    if (flags.ch03_boss_route_lens) return "유리정원을 밀어내고 렌즈와 키 파편을 바로 회수했습니다.";
  }
  if (chapterId === "CH04") {
    const kept = flags.ch04_boss_route_keep_line || input.completedEvents.includes("EV_CH04_BOSS_PICKER_OUTCOME_KEEP");
    const stopped = flags.ch04_boss_route_stop || input.completedEvents.includes("EV_CH04_BOSS_PICKER_OUTCOME_CUT");
    if (kept !== stopped) return kept
      ? "피커의 분류 라인을 물류 우선으로 가동해 물자를 빼냈습니다."
      : "피커의 순서 센서를 끊어 라인과 선별 공식을 함께 멈췄습니다.";
  }
  if (chapterId === "CH05") {
    if (flags.ch05_core_damaged) return "하강 코어를 깨 숨은 증거를 꺼냈지만, 짊어질 부담도 둘 늘었습니다.";
    if (flags.ch05_core_preserved) return "하강 코어를 보존해 다음 관문으로 가는 구조를 지켰습니다.";
  }
  return "";
}

// Short names for the required goals of chapters 1-3 (the objective text in the data is a full sentence). r210 (final review N3): chapters 2 and 3 name their misses too.
const OBJECTIVE_SHORT_NAMES: Record<string, string> = {
  obj_ch01_01: "옥상 단파 증폭기",
  obj_ch01_02: "침수 자료실의 방송 로그",
  obj_ch01_03: "편집실 잔류자 확인",
  obj_ch02_01: "냉동 창고의 강변 중계배터리",
  obj_ch02_02: "폐선착장의 수로 지도",
  obj_ch02_03: "배수문 개폐 결정",
  obj_ch03_01: "상층 라운지의 축전기 주인 결정",
  obj_ch03_02: "송신정원의 중계 렌즈",
  obj_ch03_03: "두 대피소 중 인정할 규칙 결정",
  // r214: 「판교」 stood in all three names (「판교 물류 진입선 통과와 판교 진입권 확보, 그리고 판교행 길 결정」); it stays in the one that names the destination.
  obj_ch04_01: "물류 진입선 통과",
  obj_ch04_02: "판교 진입권 확보",
  obj_ch04_03: "철로·터널 중 길 결정",
};

/** 「A입니다」 / 「A와 B입니다」 / 「A와 B, 그리고 C입니다」: a list of nouns joined by commas alone read as one long noun. */
function missedGoalList(names: string[]): string {
  if (names.length < 2) return names[0] ?? "";
  const [first, second, ...rest] = names;
  return `${withAndParticle(first)} ${second}${rest.map((name) => `, 그리고 ${name}`).join("")}`;
}

/** The line that stands where a chapter's branch flags are all empty: how many required goals the chapter closed and which it left. Null when nothing names a miss. */
function requiredObjectiveLine(chapterId: string, required: { id: string; done: boolean }[] | undefined): string | null {
  if (!required || required.length === 0) return null;
  const done = required.filter((entry) => entry.done).length;
  const missed = required.filter((entry) => !entry.done).map((entry) => OBJECTIVE_SHORT_NAMES[entry.id]).filter(Boolean);
  if (done === required.length) return chapterId === "CH01" ? `필수 목표 ${required.length}개를 모두 채우고 수몰시장으로 갑니다.` : `필수 목표 ${required.length}개를 모두 채웠습니다.`;
  if (missed.length === 0) return null;
  return done === 0
    ? `필수 목표 ${required.length}개를 하나도 채우지 못하고 나왔습니다. 놓친 것은 ${missedGoalList(missed)}입니다.`
    : `필수 목표는 ${done}/${required.length}만 채우고 나왔습니다. 놓친 것은 ${missedGoalList(missed)}입니다.`;
}

// The first line switch, the picker and the loading order are independent decisions.
function ch04Departure({ flags, completedEvents }: ReceiptInput) {
  const medicine = flags.ch04_medical_crates_first || completedEvents.includes("EV_CH04_EXTRACTION_PREP_OUTCOME_CH04_EXTRACT_SORT");
  const people = flags.ch04_survivors_first || completedEvents.includes("EV_CH04_EXTRACTION_PREP_OUTCOME_CH04_EXTRACT_RUN");
  if (medicine === people) return null;
  return medicine
    ? { choice: "떠날 때는 의료 상자를 먼저 실었습니다.", cost: "치료 물자를 지키는 동안 대피 줄이 멈췄습니다." }
    : { choice: "떠날 때는 명단 순서대로 생존자를 먼저 태웠습니다.", cost: "대피를 서두르다 냉장 상자 두 개가 깨졌습니다." };
}

function carryoverBase(input: ReceiptInput, departureCost?: string): string {
  const { chapterId, flags, stats } = input;
  if (chapterId === "CH01") {
    if (flags.ch01_archive_opened) return `방송 로그는 챙겼지만, 몸에 밴 ${withSubjectParticle(`오염 ${Math.min(100, Number(stats.contamination ?? 0))}`)} 수몰시장까지 따라갑니다.`;
    if (flags.ch01_archive_skipped) return "자료실을 막아 소리는 줄였지만, 두고 온 방송 증거 탓에 수몰시장에서는 모르는 것이 많은 채로 움직입니다.";
  }
  if (chapterId === "CH02") {
    const raw = stats["route.underworld"];
    const market = raw == null || raw === "" ? "시장 사람들과의 관계는 아직 정해지지 않았습니다" : `시장 사람들과는 ${routeValueLabel(raw)} 쪽으로 관계가 굳었습니다`;
    return `${market}. 정노아에게 쌓은 신뢰는 ${Number(stats["trust.npc_jung_noah"] ?? 0)}이고, 다음 거래는 그 값에서 시작합니다.`;
  }
  if (chapterId === "CH03") {
    if (flags.ch03_water_to_lower) return "지하 급수를 살린 대신 상층에서 움직일 여유는 포기했습니다. 이 전력 배분은 분류센터에서 누가 먼저 보급을 받느냐로 이어집니다.";
    if (flags.ch03_power_to_upper) {
      // r215 (gap #14): the power routing choice gives the upper floors trust and reputation and takes none from the lower floors; the loss is told only when the lower-floor numbers actually fell this chapter.
      const start = input.startStats ?? null;
      const fell = (key: string) => start !== null && Number(stats[key] ?? 0) < Number(start[key] ?? 0);
      return fell("reputation.jamsil_lower") || fell("trust.npc_ahn_bogyeong")
        ? "상층 설비를 살린 대신 아래층 사람들의 믿음을 잃었습니다. 그 틈은 분류센터에서 물자를 나누는 자리까지 이어집니다."
        : "상층 설비를 살린 대신 지하 급수는 돌리지 못했습니다. 이 전력 배분은 분류센터에서 물자를 나누는 자리까지 이어집니다.";
    }
    if (flags.ch03_elevator_powered) return `승강기 길은 열렸지만, ${withSubjectParticle(`소음 ${Number(stats.noise ?? 0)}`)} 뒤쫓을 흔적으로 남습니다.`;
  }
  if (chapterId === "CH04") {
    const allocation = Boolean(flags.ch04_med_to_locals) === Boolean(flags.ch04_med_to_record) ? ""
      : flags.ch04_med_to_locals ? "앞서 약품은 문정 생존자에게 보냈습니다." : "앞서 약품은 기록국에 보냈습니다.";
    return [allocation, departureCost, "남은 물자와 사람들의 신뢰는 미러센터까지 이어집니다."].filter(Boolean).join(" ");
  }
  if (chapterId === "CH05") {
    const access = flags.ch05_data_broadcasted ? "데이터를 모두에게 내보냈습니다" : flags.ch05_data_limited ? "데이터를 판교 생존자에게만 알렸습니다" : flags.ch05_data_record_only ? "데이터를 바깥에 알리지 않고 보관했습니다" : "데이터는 손대지 않았습니다";
    const lobby = flags.ch05_map_obtained ? "안전 지도" : flags.ch05_logs_stolen ? "경비 로그" : null;
    return `${lobby ? `${withObjectParticle(lobby)} 들고 ` : ""}${access}. 여기서 고른 것과 치른 값은 다음 파트로 그대로 이어집니다.`;
  }
  // r210: a chapter whose branch flags are all empty used to end on the same sentence for every chapter (chapter 3 after skipping the power routing).
  return requiredObjectiveLine(chapterId, input.requiredObjectives) ?? "여기서 고른 것들이 다음 구역의 출발점이 됩니다.";
}

function carryover(input: ReceiptInput, callback: string, departureCost?: string): string {
  const base = carryoverBase(input, departureCost);
  // r211 (E5): chapters 2 and 4 always end on their own sentence (market trust, medicine and line priority), so a missing required goal was named only in the panel below. The same 「놓친 것은 …」 line follows it.
  const missLine = (input.chapterId === "CH02" || input.chapterId === "CH04") && input.requiredObjectives?.some(goal => !goal.done)
    ? requiredObjectiveLine(input.chapterId, input.requiredObjectives) : null;
  const tail = missLine ? ` ${missLine}` : "";
  return `${callback ? `${callback} ` : ""}${base}${tail}`;
}

/** 받침 유무로 을/를을 고른다 (마지막 글자가 한글 음절이 아니면 "를"). */

export function buildPart1ResultReceipt(input: ReceiptInput): Part1ResultReceiptRow[] {
  const choices = receiptChoices[input.chapterId];
  if (!choices) return [];
  let decision = input.chapterId === "CH01" && !choices.decision.some((choice) => input.completedEvents.includes(choice.outcomeEventId)) && input.requiredObjectives?.some((goal) => goal.id === "obj_ch01_02" && goal.done)
    ? "방송 로그를 확보해 여의도에서 무슨 일이 있었는지 확인할 단서를 남겼습니다."
    : completedChoice(input.chapterId, "decision", input.completedEvents, choices.decision);
  // The generator routes power. The separate lounge negotiation sets the shelters' rules.
  if (input.chapterId === "CH03" && input.requiredObjectives?.some(goal => goal.id === "obj_ch03_03" && !goal.done)
    && part1ReceiptDecisionReached(input.chapterId, input.completedEvents)) {
    decision += " 상층 라운지에서 정할 대피소 규칙은 미정입니다.";
  }
  // ResultScreen highlights the decision when reached, otherwise the payoff. Tell the sequence once.
  const departure = input.chapterId === "CH04" ? ch04Departure(input) : null;
  const callback = [bossCallback(input), departure?.choice].filter(Boolean).join(" ");
  const showInDecision = input.chapterId === "CH04" && part1ReceiptDecisionReached(input.chapterId, input.completedEvents);
  return [
    { stage: "hook", label: "진입 때 감수한 위험", text: completedChoice(input.chapterId, "hook", input.completedEvents, choices.hook), tone: "warning" },
    { stage: "decision", label: "되돌릴 수 없는 결정", text: showInDecision && callback ? `${decision} ${callback}` : decision, tone: "cost" },
    { stage: "payoff", label: input.chapterId === "CH05" ? "다음 파트로 넘어가는 것" : "다음 장에 남는 비용", text: carryover(input, showInDecision ? "" : callback, departure?.cost), tone: "carry" },
  ];
}
