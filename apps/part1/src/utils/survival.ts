import type { DeadlineConsequenceEvent, GameState, Item, MapNode, TimeBlock } from "../types/game";
import { hasCompletePart1Evidence } from "@donggrol/app-runtime/campaign-handoff";
import { withAndParticle, withDirectionParticle, withSubjectParticle } from "./koreanLabels";
import { resolvePart1EndingRule, type EndingMatrixRule } from "@donggrol/app-runtime/ending-resolver";
import { checkConditions } from "../engine/conditions";
import { effectiveQuestReceipt } from "./questReceipt";
import { resolveItemUseEffect, type ItemUseEffect } from "./itemSemantics";
import { ch05RelayMissed } from "./endingReceipt";

export type { ItemUseEffect } from "./itemSemantics";

export type DeadlineStatus = "active" | "expired" | "resolved";
export type RestKind = "short" | "medical" | "overnight";

export interface SurvivalDeadline {
  questId: string;
  label: string;
  chapterId: string;
  completionEventId: string;
  /**
   * Hours the player gets **after entering this deadline's chapter**.
   *
   * These were absolute clock hours (8/18/22/34/48/60 from the run start), but
   * every choice costs at least an hour and CH01 alone holds 134 choices, so a
   * CH02 side quest reliably expired while the player was still in CH01 — the
   * quest was failed before it could ever be attempted. The budgets below keep
   * the original spacing between deadlines and now start when the chapter does.
   */
  hoursAfterChapterEntry: number;
  failFlag: string;
  failText: string;
  consequence: DeadlineConsequenceEvent;
}

export interface DeadlineUpdateResult {
  deadlineFlags: Record<string, DeadlineStatus>;
  failedQuestIds: string[];
  flags: Record<string, boolean>;
  survivalLog: string[];
  pendingDeadlineEvent: DeadlineConsequenceEvent | null;
}

export interface EndingVerdict {
  endingId: string;
  title: string;
  summary: string;
  closingScene: string[];
  reasons: string[];
  /** r221: "conditions" = the ending's own conditions held; "closest" = none held and this is the nearest ending; "default" = no ending was near, the default ending applies. */
  basis: "conditions" | "closest" | "default";
  /** r221: one line for the result screen when no ending's conditions were all met (null otherwise): which ending it is and what the record lacked. */
  closestNote: string | null;
  /** r222: the conditions of the chosen ending that did not hold (empty when its own conditions held); the coda reads it to tell a record that did not disclose the truth from one that did. */
  unmetConditions: string[];
}

/** r221: one unmet ending condition as a player reads it (what the record lacked). */
export function unmetEndingConditionText(condition: string): string {
  const text = String(condition);
  if (/part1_evidence_bundle_complete|part1_hidden_evidence_ch05/u.test(text)) return "증거 묶음이나 숨은 증거";
  const table: Record<string, string> = {
    "route.truth=truth": "진실을 공개하는 길",
    "route.truth=silence": "진실을 공개하지 않는 길",
    "route.compassion=rescue": "구조를 먼저 하는 길",
    "route.control=lock": "회선을 잠그는 길",
    "route.control=bypass": "회선을 우회로 여는 길",
    "route.underworld=forge": "위조 통행권",
    "flag:ch05_kim_ara_alive": "김아라 생존",
    "!flag:ch05_kim_ara_alive": "김아라를 잃음",
    "route.strain>=7": "누적 부담 7 이상",
  };
  return table[text] ?? "숨은 조건";
}

export const TIME_BLOCKS: TimeBlock[] = ["새벽", "오전", "오후", "밤"];

// 2026-09-17 USER-20260917-P1-APPROVE-ALL-001: CH01 writer deadline 18h → 24h (gamer review item 44).
// 2026-10-28 USER-20261028-P1-R181-CHAT-APPROVED (rescore r178 row 44, design lane-row44 candidate C): CH03 rescue 17h → 33h, CH04 vendor 15h → 19h; CH05 relay stays 14h (the dispatch's Ara-first plan resolves the relay at hour 21 and must keep failing: a designed loss). Nine natural runs of the old values lost 17 deadlines in six runs.
export const PART1_DEADLINES: SurvivalDeadline[] = [
  {
    questId: "qt_ch01_writer",
    label: "편집실 잔류자 구조 신호",
    chapterId: "CH01",
    completionEventId: "EV_CH01_WRITER_RESCUE",
    hoursAfterChapterEntry: 24,
    failFlag: "deadline_ch01_writer_missed",
    failText: "편집실의 구조 신호가 끊겼다.",
    consequence: {
      questId: "qt_ch01_writer",
      chapterId: "CH01",
      title: "구조 신호 소실",
      body: "무전기 안쪽에서 짧은 숨소리가 한 번 끊겼다. 구조 요청은 되돌아오지 않고, 문틈 아래에는 불빛만 남았다.",
      radioLine: "편집실 채널이 끊겼어. 문 두드리는 소리만 두 번 들리고… 그다음은 발소리야.",
      lostOpportunity: "편집실에 남아 있던 증언과 구조의 기회가 사라졌다.",
    },
  },
  {
    questId: "qt_ch02_scan",
    label: "수몰시장 조류 기록",
    chapterId: "CH02",
    completionEventId: "EV_CH02_TIDE_SCAN",
    hoursAfterChapterEntry: 18,
    failFlag: "deadline_ch02_scan_missed",
    failText: "조류 기록이 검은 물에 잠겼다.",
    consequence: {
      questId: "qt_ch02_scan",
      chapterId: "CH02",
      title: "조류 기록 유실",
      body: "시장 바닥의 물이 한 칸 더 차올랐다. 종이에 남아 있던 안전 우회 표식은 물살에 지워졌다.",
      radioLine: "조류표가 없어졌어. 남은 건 발목 아래에서 바뀌는 물결뿐이야.",
      lostOpportunity: "수몰시장에서 물살을 피해 돌아갈 길이 줄었다.",
    },
  },
  {
    questId: "qt_ch02_sluice",
    label: "배수문 진단",
    chapterId: "CH02",
    completionEventId: "EV_CH02_SLUICE_DIAGNOSTIC",
    hoursAfterChapterEntry: 31,
    failFlag: "deadline_ch02_sluice_missed",
    failText: "배수문 제어실의 예비 전원이 꺼졌다.",
    consequence: {
      questId: "qt_ch02_sluice",
      chapterId: "CH02",
      title: "배수문 전원 차단",
      body: "제어실 천장에서 마지막 녹색 등이 꺼졌다. 아래쪽 수문은 반쯤 열린 채 멈추고 물결은 거칠게 되돌아왔다.",
      radioLine: "수문 반응이 죽었어. 이제 남은 길은 열린 길보다 닫힌 길이 더 많아.",
      lostOpportunity: "수몰 구역의 안전 배수 루트가 잠겼다.",
    },
  },
  {
    questId: "qt_ch03_rescue",
    label: "유리정원 구조 대기",
    chapterId: "CH03",
    completionEventId: "EV_CH03_RESCUE_DETOUR",
    hoursAfterChapterEntry: 33,
    failFlag: "deadline_ch03_rescue_missed",
    failText: "유리정원 구조 대상이 다른 층으로 끌려갔다.",
    consequence: {
      questId: "qt_ch03_rescue",
      chapterId: "CH03",
      title: "빈 의자",
      body: "상층 대기실에는 체온만 흐릿하게 남았다. 안전줄에 묶여 있던 천 조각이 바람에 흔들리고, 아래층에서는 이름 없는 비명이 짧게 사라졌다.",
      radioLine: "대기 위치가 비었어. 우리보다 먼저 누가 데려갔어.",
      lostOpportunity: "유리정원에서 구할 수 있던 사람과 그 증언이 멀어졌다.",
    },
  },
  {
    questId: "qt_ch04_vendor",
    label: "분류센터 거래선",
    chapterId: "CH04",
    completionEventId: "EV_CH04_VENDOR_BARTER",
    hoursAfterChapterEntry: 19,
    failFlag: "deadline_ch04_vendor_missed",
    failText: "분류센터 거래자가 물자를 싣고 사라졌다.",
    consequence: {
      questId: "qt_ch04_vendor",
      chapterId: "CH04",
      title: "거래선 이탈",
      body: "컨베이어 옆에 남은 상자는 비어 있었다. 거래자의 표식은 칼로 긁힌 지퍼와 함께 다른 손에 넘어갔다.",
      radioLine: "거래선이 접혔어. 다음부터는 같은 물자를 몇 배로 치러야 할 거야.",
      lostOpportunity: "보호구와 보급 물자 획득 비용이 오른다.",
    },
  },
  {
    questId: "qt_ch05_relay",
    label: "아크-P 중계 기록",
    chapterId: "CH05",
    completionEventId: "EV_CH05_ARC_RELAY",
    hoursAfterChapterEntry: 18,
    failFlag: "deadline_ch05_relay_missed",
    failText: "아크-P 중계 기록이 봉인 절차에 들어갔다.",
    consequence: {
      questId: "qt_ch05_relay",
      chapterId: "CH05",
      title: "아크-P 봉인 개시",
      body: "서버룸 안쪽에서 봉인 알림이 반복됐다. 기록은 아직 그곳에 있지만, 여는 권한은 더 이상 사람의 이름으로 열리지 않는다.",
      radioLine: "중계 기록이 닫히고 있어. 지금 놓치면 기록은 남아도 증언은 실어 나르지 못해.",
      lostOpportunity: "미러센터의 중계 기록을 증거로 내놓을 길이 닫혔다.",
    },
  },
];

/**
 * r251: the name a player reads for a quest. qt_ch05_relay's chapter title 「김아라 회수」 (locked chapter content) named the
 * rescue, but this quest's clock, failure and receipts are the Arc-P relay record — the rescue itself is the separate
 * flag ch05_kim_ara_alive. Quest-name surfaces (journal, deadline screen, briefing, choice cards) read this, not the raw title.
 */
const QUEST_DISPLAY_TITLES: Record<string, string> = { qt_ch05_relay: "아크-P 중계 기록" };
export function questDisplayTitle(quest: { quest_track_id: string; title: string }): string {
  return QUEST_DISPLAY_TITLES[quest.quest_track_id] ?? quest.title;
}
/** r251: the same rename inside a chapter-authored label (the relay bypass card's 「닫히는 것 · 김아라 회수」). */
export function withQuestDisplayTitles(text: string): string {
  return text.replace("닫히는 것 · 김아라 회수", `닫히는 것 · ${QUEST_DISPLAY_TITLES.qt_ch05_relay}`);
}

export function survivalClockFromElapsedHours(elapsedHours: number): { day: number; timeBlock: TimeBlock } {
  const normalized = Math.max(0, Math.floor(elapsedHours));
  const day = Math.floor(normalized / 24) + 1;
  const hourOfDay = normalized % 24;
  if (hourOfDay < 6) return { day, timeBlock: "새벽" };
  if (hourOfDay < 12) return { day, timeBlock: "오전" };
  if (hourOfDay < 18) return { day, timeBlock: "오후" };
  return { day, timeBlock: "밤" };
}

export function isRestEligibleNode(chapterId: string | null | undefined, node: MapNode | null | undefined): boolean {
  if (!node) return false;
  const tags = node.tags ?? [];
  if (node.node_type === "safehouse") return true;
  if (tags.includes("safe") || tags.includes("hub")) return true;
  return chapterId === "CH01" && node.node_id === "YD-01";
}

type DeadlineClockState = Pick<GameState, "elapsedHours" | "deadlineFlags" | "completedEvents"> & {
  chapterEnteredAt?: Record<string, number>;
};

/**
 * Absolute hour a deadline fires, measured from when its chapter was entered.
 * A chapter the player has not reached yet has no start time, so its deadlines
 * cannot expire — that is the whole point of the chapter-relative model.
 */
export function deadlineAbsoluteHour(deadline: SurvivalDeadline, state: DeadlineClockState): number | null {
  const enteredAt = state.chapterEnteredAt?.[deadline.chapterId];
  if (enteredAt === undefined) return null;
  return enteredAt + deadline.hoursAfterChapterEntry;
}

/** WI-176: every deadline that is still running in the current chapter, soonest first (no 6h cut-off). */
export function getActiveDeadlines(state: DeadlineClockState, chapterId: string | null | undefined): Array<{ deadline: SurvivalDeadline; hoursLeft: number }> {
  return PART1_DEADLINES
    .filter((deadline) => deadline.chapterId === chapterId)
    .filter((deadline) => state.deadlineFlags[deadline.questId] !== "expired" && state.deadlineFlags[deadline.questId] !== "resolved")
    .filter((deadline) => !state.completedEvents.includes(deadline.completionEventId))
    .map((deadline) => ({ deadline, firesAt: deadlineAbsoluteHour(deadline, state) }))
    .filter((row): row is { deadline: SurvivalDeadline; firesAt: number } => row.firesAt !== null && row.firesAt - state.elapsedHours >= 0)
    .map((row) => ({ deadline: row.deadline, hoursLeft: row.firesAt - state.elapsedHours }))
    .sort((left, right) => left.hoursLeft - right.hoursLeft);
}

export function getDeadlineUrgency(state: DeadlineClockState): SurvivalDeadline | null {
  return PART1_DEADLINES.find((deadline) => {
    if (state.deadlineFlags[deadline.questId] === "expired" || state.deadlineFlags[deadline.questId] === "resolved") return false;
    if (state.completedEvents.includes(deadline.completionEventId)) return false;
    const firesAt = deadlineAbsoluteHour(deadline, state);
    if (firesAt === null) return false;
    const hoursLeft = firesAt - state.elapsedHours;
    return hoursLeft >= 0 && hoursLeft <= 6;
  }) ?? null;
}

export function expireDeadlinesForState(state: GameState): DeadlineUpdateResult {
  const deadlineFlags = { ...state.deadlineFlags };
  const flags = { ...state.flags };
  const failedQuestIds = [...state.failedQuestIds];
  const survivalLog = [...state.survivalLog];
  let pendingDeadlineEvent = state.pendingDeadlineEvent ?? null;

  for (const deadline of PART1_DEADLINES) {
    // A late completion cannot undo an already recorded deadline loss.
    if (deadlineFlags[deadline.questId] === "expired") continue;
    if (state.questTerminalStates?.[deadline.questId]?.reason === "deadline" && !effectiveQuestReceipt(deadline.questId, state)) {
      deadlineFlags[deadline.questId] = "expired";
      continue;
    }
    if (state.completedEvents.includes(deadline.completionEventId)) {
      deadlineFlags[deadline.questId] = "resolved";
      continue;
    }
    const firesAt = deadlineAbsoluteHour(deadline, state);
    // A chapter that has not been entered has no clock, so its quests stay open.
    if (firesAt === null) continue;
    if (state.elapsedHours < firesAt || deadlineFlags[deadline.questId] === "expired") continue;

    deadlineFlags[deadline.questId] = "expired";
    flags[deadline.failFlag] = true;
    if (!failedQuestIds.includes(deadline.questId)) failedQuestIds.push(deadline.questId);
    survivalLog.push(`기한 실패: ${deadline.failText}`);
    if (!pendingDeadlineEvent) pendingDeadlineEvent = deadline.consequence;
  }

  return {
    deadlineFlags,
    failedQuestIds,
    flags,
    survivalLog: survivalLog.slice(-30),
    pendingDeadlineEvent,
  };
}

export function describeDeadline(deadline: SurvivalDeadline, elapsedHours: number, chapterEnteredAt?: Record<string, number>): string {
  const enteredAt = chapterEnteredAt?.[deadline.chapterId];
  const firesAt = enteredAt === undefined ? null : enteredAt + deadline.hoursAfterChapterEntry;
  if (firesAt === null) return `${deadline.label} · 이 장에 들어선 뒤 ${deadline.hoursAfterChapterEntry}시간 안`;
  const hoursLeft = Math.max(0, firesAt - elapsedHours);
  return `${deadline.label} · ${hoursLeft}시간 남음`;
}

export function getItemUseEffect(item: Item | undefined): ItemUseEffect | null {
  return resolveItemUseEffect(item);
}

/**
 * Route and faction scores explain who can carry the authored outcome forward.
 * They never select the ending: CH05 `ending_matrix` conditions and priority are
 * the single authority shared by the result screen and campaign handoff.
 */
const ENDING_LANES = [
  {
    endingId: "P1_END_MIRROR_WITNESS",
    title: "거울의 증언",
    summary: "미러센터 기록은 꺼지지 않았고, 사라진 이름들이 증언으로 이어졌다.",
    route: "route.truth_score",
    factions: ["reputation.record_bureau", "reputation.pangyo_survivors"],
    backing: "기록국",
    claim: "공개를 받아 줄 곳이 있어야 증언이 남는다.",
  },
  {
    endingId: "P1_END_SIGNAL_KEEPERS",
    title: "신호의 수호자",
    summary: "모든 사람을 구하지는 못했지만, 끊긴 송출과 구조 신호가 다시 연결됐다.",
    route: "route.compassion_score",
    factions: ["reputation.jamsil_lower", "reputation.pangyo_survivors"],
    backing: "아래층 사람들",
    claim: "중계를 이어받을 사람이 있어야 신호가 살아남는다.",
  },
  {
    endingId: "P1_END_SMUGGLER_TIDE",
    title: "바깥 조류",
    summary: "공식 경로는 닫혔고, 남은 물자와 사람들은 비공식 약속을 따라 살아남았다.",
    route: "route.underworld_score",
    factions: ["reputation.under_market"],
    backing: "지하시장",
    claim: "배를 내줄 시장이 있어야 바깥으로 나간다.",
  },
  {
    endingId: "P1_END_CONTROLLED_PASSAGE",
    title: "통제된 통로",
    summary: "통로는 열렸지만 명단 밖의 이름들은 끝까지 문 앞에 남았다.",
    route: "route.control_score",
    factions: ["reputation.jamsil_upper", "reputation.munjeong_logistics"],
    backing: "상층·물류",
    claim: "명단을 집행할 조직이 있어야 통제가 선다.",
  },
] as const;

/**
 * r220 (gamer review 7): 잿빛 탈출 is both the true outcome of a ruined run and the fallback for every record that fills no other ending, so its authored text
 * (Kim Ara lost, the evidence scattered) was shown over runs that saved Kim Ara or kept the evidence. The authored matrix text stays the base for the
 * record it describes; the three other records read their own summary and first closing line. The other lines of the closing scene hold for all four.
 */
/** r221: the mirror ending reached as the closest ending without the evidence its authored text says the party carries out. */
const MIRROR_WITHOUT_EVIDENCE_TEXT = {
  summary: "김아라와 함께 빠져나왔다. 하지만 증거는 다 챙기지 못했고, 우회 회선에 흔적이 남았다. 쫓기는 일은 피할 수 없다.",
  humanCost: "증거는 끝까지 챙기지 못했다. 그 대가로 우회 회선에 흔적이 남았다. 그 흔적을 따라가면 일행이 어디 있는지, 증언해 줄 사람이 누구인지 드러난다. 누가 따라올지는 아직 아무도 모른다.",
} as const;

/**
 * r222 (USER-20261128-P1-R222-EVAL-GAPS, rubric 7): the closest ending read over a record that did not fill one of its conditions. The authored matrix text is the base for the record it describes;
 * a record that did not disclose the truth (route.truth is not 「공개」) gets a mirror ending that does not promise a testimony, and a record that did disclose it gets a controlled passage / smuggler tide
 * that does not say the truth stayed partly hidden. Only text: the ending, its conditions and its priority are the resolver's.
 */
const MIRROR_WITHOUT_TRUTH_TEXT = {
  summary: "김아라와 함께 빠져나왔다. 하지만 진실은 바깥에 알리지 못했고, 우회 회선에 흔적이 남았다. 쫓기는 일은 피할 수 없다.",
  summaryAndEvidence: "김아라와 함께 빠져나왔다. 하지만 진실은 바깥에 알리지 못했고 증거도 다 챙기지 못했다. 우회 회선에 흔적이 남았다. 쫓기는 일은 피할 수 없다.",
  humanCost: "김아라는 구했지만 진실은 끝내 밖으로 내보내지 못했다. 우회 회선에는 흔적이 남았다. 그 흔적을 따라가면 일행이 어디 있는지 드러난다. 누가 따라올지는 아직 아무도 모른다.",
  humanCostAndEvidence: "김아라는 구했지만 진실은 끝내 밖으로 내보내지 못했고 증거도 다 챙기지 못했다. 우회 회선에는 흔적이 남았다. 그 흔적을 따라가면 일행이 어디 있는지 드러난다. 누가 따라올지는 아직 아무도 모른다.",
  firstRelationship: "김아라는 자신을 구한 서지훈 곁에 남는다. 이제 설계자의 말투 뒤에 숨지 않겠다고 했다. 밖에 알리지 못한 일은 다음에 사람들 앞에서 직접 말하겠다고 했다. 목소리는 낮았지만 한 번도 흔들리지 않았다.",
  carryQuestion: "하항에 닿으면 밖에 알리지 못한 일을 종이에 적어 서지훈과 김아라가 한 부씩 나눠 든다. 누구에게 먼저 보일지는 둘이 함께 정한다.",
} as const;
const CONTROLLED_TRUTH_DISCLOSED_TEXT = {
  summary: "질서를 지켰고 통로도 확보했다. 진실은 이미 바깥으로 나갔지만, 회선은 잠긴 채라 그 뒤의 일은 명단을 쥔 쪽이 먼저 알게 된다.",
  humanCost: "회선을 잠그고 명단을 정리한 덕에 대열은 살았다. 진실은 이미 공개됐지만, 명단 밖에서 기다리던 사람들은 문 바깥에 그대로 남았다. 다음 검문선에도 같은 사정으로 기다리는 사람들이 있을 것이다.",
} as const;
const SMUGGLER_TRUTH_DISCLOSED_TEXT = {
  summary: "위조와 뒷길로 살아남았다. 진실은 이미 알려졌지만, 위조 통행권의 흔적 때문에 그 말을 공식 기록으로 받아 줄 곳이 거의 없다.",
  humanCost: "위조와 우회로 일행은 살았다. 진실을 공개했지만 위조 통행권이 함께 남아, 공식 증거로 내밀 수 있는 기록에도 공동체의 신뢰에도 되돌리기 어려운 흠이 남았다. 살아남은 사람들의 이름은 이제 어느 명단에도 정식으로 오르지 않는다.",
} as const;
/**
 * r252: the controlled passage over a record whose CH05 relay quest failed with neither lock nor bypass chosen (`ch05RelayMissed`, the state the
 * ending receipt reads as 「중계 임무 실패」). route.control=lock came from earlier choices, so these lines do not say the party locked the line.
 */
const CONTROLLED_RELAY_MISSED_TEXT = {
  humanCost: "명단을 정리한 덕에 대열은 살았다. 중계 임무는 완수하지 못했고, 회선을 잠그거나 우회한 기록도 남지 않았다. 명단 밖에서 기다리던 사람들은 문 바깥에 그대로 남았다. 다음 검문선에도 같은 사정으로 기다리는 사람들이 있을 것이다.",
} as const;
const CONTROLLED_RELAY_MISSED_TRUTH_DISCLOSED_TEXT = {
  summary: "질서를 지켰고 통로도 확보했다. 진실은 이미 바깥으로 나갔지만, 그 뒤의 일은 명단을 쥔 쪽이 먼저 알게 된다.",
  humanCost: "명단을 정리한 덕에 대열은 살았다. 진실은 이미 공개됐지만 중계 임무는 완수하지 못했고, 회선을 잠그거나 우회한 기록도 남지 않았다. 명단 밖에서 기다리던 사람들은 문 바깥에 그대로 남았다. 다음 검문선에도 같은 사정으로 기다리는 사람들이 있을 것이다.",
} as const;
/**
 * r253: the signal keepers over a record whose CH05 relay quest failed with neither lock nor bypass chosen (`ch05RelayMissed`). The authored matrix text says the party
 * locked the selection line and carries the key; route.control=lock here came from CH01~CH04. Every line that said so is rewritten around the failed relay; the
 * rescue of Kim Ara and the kept signal (the ending's own conditions) stay, and the lines about who decides next stay with the line instead of the key.
 */
const SIGNAL_RELAY_MISSED_TEXT = {
  summary: "사람을 살렸고 구조 신호도 지켰다. 다만 중계 임무는 끝내지 못했고, 회선을 잠그거나 우회한 기록도 남지 않았다.",
  humanCost: "사람과 신호를 함께 지켰다. 하지만 중계 임무를 끝내지 못했고, 회선을 잠그거나 우회한 기록도 남지 않았다. 구조 요청이 들어오는 회선을 앞으로 어떻게 다룰지는 정하지 못한 채 길을 나섰다.",
  firstRelationship: "김아라는 지켜 낸 신호를 안고 서지훈 일행과 함께 남쪽으로 내려간다. 다시는 한 사람이 구조 순서를 혼자 정하게 두지 않겠다고 했다. 듣던 사람들은 대답 대신 각자 들은 호출부호를 한 번씩 소리 내어 읊었다.",
  secondRelationship: "이들은 아직 서로를 다 믿지 않는다. 그래서 회선을 어떻게 다룰지는 누구 한 사람이 정하지 않고, 조건을 모두가 보는 앞에서 적어 두고 정하기로 한다.",
  carryQuestion: "하항의 통로는 좁다. 일행은 입구에서 끝내지 못한 중계 임무부터 말하고, 회선을 어떻게 할지는 그 자리에서 벽에 적어 정하기로 했다.",
} as const;
// A bypass on the route axis can come from the CH04 sorting line. It does not prove a CH05 relay decision.
const MIRROR_RELAY_MISSED_TEXT = {
  summary: "기록을 들고 김아라와 함께 빠져나왔다. 중계 임무는 끝내지 못했다.",
  humanCost: "김아라는 중계 기록의 빈칸 앞에서 펜을 멈췄다. 회선을 잠그거나 우회한 기록이 없어, 그 뒤로 누구에게 연락이 닿았는지 적을 수 없었다.",
} as const;
const SMUGGLER_RELAY_MISSED_TEXT = {
  summary: "위조 통행권을 들고 뒷길로 살아 나왔다. 중계 임무는 끝내지 못했고 정노아에게 빚이 남았다.",
  humanCost: "위조 통행권으로 검문소는 지났지만, 중계 기록은 끝내 채우지 못했다. 다음 검문소에서도 일행의 이름을 확인하려면 정노아에게 손을 벌려야 했다.",
  firstRelationship: "정노아와는 서로의 약점을 아는 거래 상대로 남았다. 빚이 얼마인지는 정노아의 장부에만 적혀 있다.",
} as const;
interface ClosestEndingText { summary: string; humanCost: string; firstRelationship?: string; secondRelationship?: string; carryQuestion?: string }
const isTruthCondition = (condition: string) => /^route\.truth=/u.test(condition);
const isEvidenceCondition = (condition: string) => /part1_evidence_bundle_complete|part1_hidden_evidence_ch05/u.test(condition);
export function closestEndingText(endingId: string, basis: string, unmetConditions: readonly string[], routeTruth?: unknown): ClosestEndingText | null {
  if (basis !== "closest") return null;
  const unmetTruth = unmetConditions.some(isTruthCondition);
  const unmetEvidence = unmetConditions.some(isEvidenceCondition);
  if (endingId === "P1_END_MIRROR_WITNESS") {
    if (unmetTruth) return unmetEvidence
      ? { summary: MIRROR_WITHOUT_TRUTH_TEXT.summaryAndEvidence, humanCost: MIRROR_WITHOUT_TRUTH_TEXT.humanCostAndEvidence, firstRelationship: MIRROR_WITHOUT_TRUTH_TEXT.firstRelationship, carryQuestion: MIRROR_WITHOUT_TRUTH_TEXT.carryQuestion }
      : { summary: MIRROR_WITHOUT_TRUTH_TEXT.summary, humanCost: MIRROR_WITHOUT_TRUTH_TEXT.humanCost, firstRelationship: MIRROR_WITHOUT_TRUTH_TEXT.firstRelationship, carryQuestion: MIRROR_WITHOUT_TRUTH_TEXT.carryQuestion };
    if (unmetEvidence) return { summary: MIRROR_WITHOUT_EVIDENCE_TEXT.summary, humanCost: MIRROR_WITHOUT_EVIDENCE_TEXT.humanCost };
  }
  // These two say the truth was disclosed, so they only apply when the record says so (an unset axis keeps the authored text).
  if (endingId === "P1_END_CONTROLLED_PASSAGE" && unmetTruth && routeTruth === "truth") return CONTROLLED_TRUTH_DISCLOSED_TEXT;
  if (endingId === "P1_END_SMUGGLER_TIDE" && unmetTruth && routeTruth === "truth") return SMUGGLER_TRUTH_DISCLOSED_TEXT;
  return null;
}

const ASHEN_RECORD_TEXT = {
  lostAraKeptEvidence: {
    summary: "목숨만 겨우 건졌다. 증거는 챙겼지만 김아라는 구하지 못했다. 다음 길은 소문과 후회를 안고 시작한다.",
    humanCost: "증거는 가방에 있었지만 김아라는 끝내 돌아오지 않았다. 누가 더 남았는지 확인할 시간조차 없었다. 명단에는 빈칸만 늘었다.",
  },
  savedAraLostEvidence: {
    summary: "목숨은 건졌고 김아라도 데리고 나왔다. 하지만 증거는 재 속에 흩어졌다. 다음 길은 소문과 후회를 안고 시작한다.",
    humanCost: "김아라를 구했지만 증거는 다 챙기지 못했다. 무엇을 놓쳤는지 확인할 시간조차 없었다. 명단에는 빈칸이 남았다.",
  },
  savedAraKeptEvidence: {
    summary: "김아라도 증거도 지켰다. 하지만 어느 노선도 끝까지 세우지 못해 정해진 결말 없이 빠져나왔다. 다음 길은 소문과 후회를 안고 시작한다.",
    humanCost: "김아라와 증거 묶음은 지켰다. 하지만 어느 쪽 길로 갈지 정하지 못한 채 급히 빠져나왔다. 누구에게 먼저 보일지도 정해 두지 못했다.",
  },
} as const;

export function ashenRecordText(flags: Record<string, boolean>): { summary: string; humanCost: string } | null {
  const alive = flags.ch05_kim_ara_alive === true;
  const evidenceKept = hasCompletePart1Evidence(flags) || flags.part1_hidden_evidence_ch05 === true;
  if (!alive && !evidenceKept) return null;
  if (!alive) return ASHEN_RECORD_TEXT.lostAraKeptEvidence;
  return evidenceKept ? ASHEN_RECORD_TEXT.savedAraKeptEvidence : ASHEN_RECORD_TEXT.savedAraLostEvidence;
}

export function selectPart1Ending(
  state: GameState,
  endingMatrix: readonly EndingMatrixRule[]
): EndingVerdict {
  const stat = (key: string): number => Number(state.stats[key] ?? 0);

  const failedCount = state.failedQuestIds.length;
  const injury = Number(state.stats.injury ?? 0);
  const infection = Number(state.stats.infection ?? state.stats.contamination ?? 0);
  const strain = stat("route.strain");
  const restCount = Number(state.restCount ?? 0);
  const commonReasons = [
    `미러센터에서 고른 것들이 이 결말을 정했다.`,
    `휴식 ${restCount}회, 기한 실패 ${failedCount}건과 부상 ${injury}%, 감염 위험 ${infection}%, ${withSubjectParticle(`누적 부담 ${strain}`)} 후속 상황에 남았다.`,
  ];
  const endingState = {
    ...state,
    flags: {
      ...state.flags,
      part1_evidence_bundle_complete: hasCompletePart1Evidence(state.flags)
    }
  };
  const resolution = resolvePart1EndingRule(
    endingMatrix,
    (condition) => checkConditions([condition], endingState)
  );
  const rule = resolution.rule;
  if (!rule) {
    throw new Error("CH05 ending_matrix에 P1_END_ASHEN_ESCAPE를 포함한 결말 규칙이 없습니다.");
  }

  const lane = ENDING_LANES.find((candidate) => candidate.endingId === rule.ending_id);
  const backingReason = lane
    ? `${withAndParticle(`${lane.backing}의 지지 ${lane.factions.reduce((sum, key) => sum + stat(key), 0)}`)} ${withSubjectParticle(`노선 점수 ${stat(lane.route)}`)} 이후 실행력을 설명한다.`
    : "잃은 증거와 생존 부담이 다음 지역에서 치러야 할 대가를 설명한다.";

  const ashenRecord = rule.ending_id === "P1_END_ASHEN_ESCAPE" ? ashenRecordText(endingState.flags) : null;
  let closestText = closestEndingText(rule.ending_id, resolution.basis, resolution.unmetConditions, state.stats["route.truth"]);
  if (ch05RelayMissed(state)) {
    switch (rule.ending_id) {
      case "P1_END_CONTROLLED_PASSAGE":
        closestText = closestText ? CONTROLLED_RELAY_MISSED_TRUTH_DISCLOSED_TEXT : { summary: rule.summary, ...CONTROLLED_RELAY_MISSED_TEXT };
        break;
      case "P1_END_SIGNAL_KEEPERS":
        closestText = SIGNAL_RELAY_MISSED_TEXT;
        break;
      case "P1_END_MIRROR_WITNESS": {
        const missingTruth = resolution.unmetConditions.some(isTruthCondition);
        const missingEvidence = resolution.unmetConditions.some(isEvidenceCondition);
        const loss = missingTruth
          ? missingEvidence ? "진실은 바깥에 알리지 못했고 증거도 다 챙기지 못했다." : "진실은 바깥에 알리지 못했다."
          : missingEvidence ? "증거는 다 챙기지 못했다." : null;
        closestText = {
          ...closestText,
          ...MIRROR_RELAY_MISSED_TEXT,
          summary: loss ? `김아라와 함께 빠져나왔다. ${loss} 중계 임무도 끝내지 못했다.` : MIRROR_RELAY_MISSED_TEXT.summary,
        };
        break;
      }
      case "P1_END_SMUGGLER_TIDE":
        closestText = closestText ? { ...SMUGGLER_RELAY_MISSED_TEXT, summary: closestText.summary } : SMUGGLER_RELAY_MISSED_TEXT;
        break;
    }
  }
  const unmetText = resolution.unmetConditions.map(unmetEndingConditionText).join(" · ");
  // r221: when no ending's conditions were all met, say so once and name what the record lacked. The closest ending is chosen by the shared resolver (fewest unmet conditions, a person/relay/forgery
  // condition never unmet, ties by priority); the default ending is only taken when none is near.
  const closestNote = resolution.basis === "closest"
    ? `어느 결말의 조건도 다 채우지 못해 가장 가까운 ${withDirectionParticle(`「${rule.title}」`)} 정해졌다. 못 채운 조건: ${unmetText}.${resolution.unmetConditions.length >= 3 ? ` 조건 ${resolution.unmetConditions.length}개가 모두 비어 있어, 이 이름은 가장 덜 어긋난 결말이라는 뜻이다.` : ""}`
    : resolution.basis === "default"
      ? `어느 결말의 조건도 다 채우지 못했고 가까운 결말도 없어 기본 결말로 정해졌다. 못 채운 조건: ${unmetText}.`
      : null;
  return {
    endingId: rule.ending_id,
    title: rule.title,
    basis: resolution.basis,
    closestNote,
    unmetConditions: [...resolution.unmetConditions],
    summary: ashenRecord?.summary ?? closestText?.summary ?? rule.summary,
    closingScene: rule.closing_scene
      ? [ashenRecord?.humanCost ?? closestText?.humanCost ?? rule.closing_scene.human_cost, ...rule.closing_scene.surviving_relationship.map((line, index) => (index === 0 && closestText?.firstRelationship) || (index === 1 && closestText?.secondRelationship) || line), closestText?.carryQuestion ?? rule.closing_scene.carry_question]
      : [],
    reasons: [
      ...commonReasons,
      closestNote ?? "이 결말의 조건을 채웠다.",
      backingReason,
      lane?.claim ?? "P1의 손실은 끝났지만, 선별 체계를 추적할 이유는 남는다.",
    ],
  };
}
