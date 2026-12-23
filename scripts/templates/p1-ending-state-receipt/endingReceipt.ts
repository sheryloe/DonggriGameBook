import type { GameState } from "../types/game";

export type EndingReceiptRefKind = "completed_event" | "flag" | "stat" | "failed_quest_count";

export interface EndingReceiptRef {
  kind: EndingReceiptRefKind;
  key: string;
  observed: string | number | boolean;
}

export interface EndingReceiptEvidenceRow {
  label: string;
  text: string;
  refs: EndingReceiptRef[];
}

export interface Part1EndingReceipt {
  schemaVersion: 1;
  endingId: string;
  decisive: EndingReceiptEvidenceRow[];
  humanCost: EndingReceiptEvidenceRow;
  survivingRelationship: EndingReceiptEvidenceRow;
  carryQuestion: EndingReceiptEvidenceRow;
  sourceStateFingerprint: string;
  receiptFingerprint: string;
}

type EndingReceiptInput = Pick<GameState, "completedEvents" | "flags" | "stats" | "failedQuestIds">;

type DecisiveRule = {
  eventId: string;
  alternatives: readonly string[];
  label: string;
  text: string;
};

type EndingReceiptRule = {
  decisive: DecisiveRule[];
  relationship: "kim_ara" | "jung_noah";
  carry: "mirror" | "signal" | "smuggler" | "controlled" | "ashen";
};

const EVENT = {
  archiveOpen: "EV_CH01_AGENCY_OUTCOME_CH01_ARCHIVE_OPEN",
  archiveSkip: "EV_CH01_AGENCY_OUTCOME_CH01_ARCHIVE_SKIP",
  marketTrade: "EV_CH02_AGENCY_OUTCOME_CH02_MARKET_TRADE",
  marketRob: "EV_CH02_AGENCY_OUTCOME_CH02_MARKET_ROB",
  badgeOriginal: "EV_CH04_SECURITY_BADGES_OUTCOME_CH04_BADGE_ORIGINAL",
  badgeForge: "EV_CH04_SECURITY_BADGES_OUTCOME_CH04_BADGE_FORGE",
  araFirst: "EV_CH05_KIM_ARA_OUTCOME_CH05_ARA_FIRST",
  araWait: "EV_CH05_KIM_ARA_OUTCOME_CH05_ARA_WAIT",
  relayLock: "EV_CH05_ARC_RELAY_OUTCOME_CH05_RELAY_LOCK",
  relayBypass: "EV_CH05_ARC_RELAY_OUTCOME_CH05_RELAY_BYPASS",
  dataRecord: "EV_CH05_DATA_ACCESS_OUTCOME_CH05_DATA_RECORD",
  dataLimited: "EV_CH05_DATA_ACCESS_OUTCOME_CH05_DATA_LIMITED",
  dataBroadcast: "EV_CH05_DATA_ACCESS_OUTCOME_CH05_DATA_BROADCAST",
  corePreserve: "EV_CH05_BOSS_LINES_OUTCOME_CH05_CORE_PRESERVE",
  coreBreak: "EV_CH05_BOSS_LINES_OUTCOME_CH05_CORE_BREAK",
} as const;

const groups = {
  archive: [EVENT.archiveOpen, EVENT.archiveSkip],
  market: [EVENT.marketTrade, EVENT.marketRob],
  badge: [EVENT.badgeOriginal, EVENT.badgeForge],
  ara: [EVENT.araFirst, EVENT.araWait],
  relay: [EVENT.relayLock, EVENT.relayBypass],
  data: [EVENT.dataRecord, EVENT.dataLimited, EVENT.dataBroadcast],
  core: [EVENT.corePreserve, EVENT.coreBreak],
} as const;

const rules: Record<string, EndingReceiptRule> = {
  P1_END_MIRROR_WITNESS: {
    decisive: [
      { eventId: EVENT.dataBroadcast, alternatives: groups.data, label: "증거 공개", text: "미러센터 데이터를 전면 송출해 진실을 공공 기록으로 돌렸습니다." },
      { eventId: EVENT.araFirst, alternatives: groups.ara, label: "사람 우선", text: "서버보다 김아라 구조를 먼저 선택했습니다." },
      { eventId: EVENT.relayBypass, alternatives: groups.relay, label: "회선 우회", text: "통제 잠금 대신 오염 위험이 있는 우회 회선을 열었습니다." },
    ],
    relationship: "kim_ara",
    carry: "mirror",
  },
  P1_END_SIGNAL_KEEPERS: {
    decisive: [
      { eventId: EVENT.dataBroadcast, alternatives: groups.data, label: "증거 공개", text: "미러센터 데이터를 전면 송출해 구조 신호의 근거를 남겼습니다." },
      { eventId: EVENT.araFirst, alternatives: groups.ara, label: "사람 우선", text: "서버보다 김아라 구조를 먼저 선택했습니다." },
      { eventId: EVENT.relayLock, alternatives: groups.relay, label: "회선 잠금", text: "중계 회선을 잠가 신호가 탈취되는 것을 막았습니다." },
    ],
    relationship: "kim_ara",
    carry: "signal",
  },
  P1_END_SMUGGLER_TIDE: {
    decisive: [
      { eventId: EVENT.badgeForge, alternatives: groups.badge, label: "위조 통행권", text: "정식 배지 대신 위조 배지로 공식 검문선을 비껴갔습니다." },
      { eventId: EVENT.relayBypass, alternatives: groups.relay, label: "회선 우회", text: "중계 잠금 대신 지하시장과 이어지는 우회 회선을 택했습니다." },
      { eventId: EVENT.dataLimited, alternatives: groups.data, label: "제한 공개", text: "데이터를 판교 생존자에게만 제한 공개했습니다." },
    ],
    relationship: "jung_noah",
    carry: "smuggler",
  },
  P1_END_CONTROLLED_PASSAGE: {
    decisive: [
      { eventId: EVENT.dataRecord, alternatives: groups.data, label: "비공개 보관", text: "센터 데이터를 외부에 송출하지 않고 기록으로만 보존했습니다." },
      { eventId: EVENT.relayLock, alternatives: groups.relay, label: "회선 잠금", text: "중계 회선을 잠가 통행과 정보 흐름을 통제했습니다." },
      { eventId: EVENT.corePreserve, alternatives: groups.core, label: "코어 보존", text: "하강 코어를 파괴하지 않고 다음 통로의 구조를 남겼습니다." },
    ],
    relationship: "kim_ara",
    carry: "controlled",
  },
  P1_END_ASHEN_ESCAPE: {
    decisive: [
      { eventId: EVENT.archiveSkip, alternatives: groups.archive, label: "기록 포기", text: "CH01 방송 자료실을 봉쇄하고 핵심 기록을 현장에 남겼습니다." },
      { eventId: EVENT.araWait, alternatives: groups.ara, label: "구조 지연", text: "김아라 구조보다 서버 접근을 먼저 확인했습니다." },
      { eventId: EVENT.dataLimited, alternatives: groups.data, label: "제한 공개", text: "남은 데이터를 제한 공개해 전면 증언을 미뤘습니다." },
    ],
    relationship: "jung_noah",
    carry: "ashen",
  },
};

function fail(code: string): never {
  throw new Error(`part1_ending_receipt_invalid:${code}`);
}

function finiteStat(input: EndingReceiptInput, key: string): number {
  const raw = input.stats[key];
  if (typeof raw !== "number" || !Number.isFinite(raw)) fail(`stat:${key}`);
  return raw;
}

function flagRef(input: EndingReceiptInput, key: string, expected: boolean): EndingReceiptRef {
  const observed = input.flags[key] === true;
  if (observed !== expected) fail(`flag:${key}:${observed}`);
  return { kind: "flag", key, observed };
}

function statRef(input: EndingReceiptInput, key: string): EndingReceiptRef {
  return { kind: "stat", key, observed: finiteStat(input, key) };
}

function eventRef(input: EndingReceiptInput, eventId: string, alternatives: readonly string[]): EndingReceiptRef {
  const completed = new Set(input.completedEvents);
  const matched = alternatives.filter((candidate) => completed.has(candidate));
  if (matched.length !== 1 || matched[0] !== eventId) fail(`event_group:${eventId}:${matched.join(",") || "none"}`);
  return { kind: "completed_event", key: eventId, observed: true };
}

function stableObject(value: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(value).sort(([left], [right]) => left.localeCompare(right)));
}

function sourceProjection(input: EndingReceiptInput) {
  return {
    completedEvents: [...new Set(input.completedEvents)].sort(),
    failedQuestIds: [...new Set(input.failedQuestIds)].sort(),
    flags: stableObject(input.flags),
    stats: stableObject(input.stats),
  };
}

function fnv1a64(value: string): string {
  let hash = 0xcbf29ce484222325n;
  for (const byte of new TextEncoder().encode(value)) {
    hash ^= BigInt(byte);
    hash = BigInt.asUintN(64, hash * 0x100000001b3n);
  }
  return hash.toString(16).padStart(16, "0");
}

function relationshipRow(input: EndingReceiptInput, kind: EndingReceiptRule["relationship"]): EndingReceiptEvidenceRow {
  if (kind === "kim_ara") {
    const alive = flagRef(input, "ch05_kim_ara_alive", true);
    const trust = statRef(input, "trust.npc_kim_ara");
    return {
      label: "살아남은 관계",
      text: `김아라는 생존했고, 신뢰 ${trust.observed}의 동행 관계가 다음 구역의 공동 책임으로 남았습니다.`,
      refs: [alive, trust],
    };
  }
  const trade = eventRef(input, EVENT.marketTrade, groups.market);
  const trust = statRef(input, "trust.npc_jung_noah");
  return {
    label: "살아남은 관계",
    text: `정노아와 맺은 거래 관계가 신뢰 ${trust.observed}로 남았습니다. 생존을 단정하지 않고, 다음 구역에서 갚아야 할 약속만 기록합니다.`,
    refs: [trade, trust],
  };
}

function carryRow(input: EndingReceiptInput, kind: EndingReceiptRule["carry"]): EndingReceiptEvidenceRow {
  if (kind === "mirror") return {
    label: "P2~P4 이월 질문",
    text: "공개한 증언과 코어에서 꺼낸 숨은 증거를 하항에서 누구에게 맡겨야 다시 선별 명단이 되지 않을까?",
    refs: [flagRef(input, "ch05_data_broadcasted", true), flagRef(input, "part1_hidden_evidence_ch05", true), flagRef(input, "ch05_relay_bypass", true)],
  };
  if (kind === "signal") return {
    label: "P2~P4 이월 질문",
    text: "공개한 신호를 잠근 채 하항에 도착했을 때, 누가 열쇠를 맡고 언제 회선을 다시 열어야 할까?",
    refs: [flagRef(input, "ch05_data_broadcasted", true), flagRef(input, "ch05_relay_locked", true), flagRef(input, "ch05_kim_ara_alive", true)],
  };
  if (kind === "smuggler") return {
    label: "P2~P4 이월 질문",
    text: "위조 배지와 우회 회선으로 진 빚을 하항에서 누구에게 갚아야 비공식 통로가 또 다른 선별권이 되지 않을까?",
    refs: [flagRef(input, "ch04_badges_forged", true), flagRef(input, "ch05_relay_bypass", true), flagRef(input, "ch05_data_limited", true)],
  };
  if (kind === "controlled") return {
    label: "P2~P4 이월 질문",
    text: "잠근 회선과 비공개 기록을 하항에서도 유지한다면, 누가 명단 밖의 이름과 코어 보존의 책임을 질까?",
    refs: [flagRef(input, "ch05_data_record_only", true), flagRef(input, "ch05_relay_locked", true), flagRef(input, "ch05_core_preserved", true)],
  };
  return {
    label: "P2~P4 이월 질문",
    text: "놓친 기록과 미룬 구조를 하항에서 어떻게 다시 증언해야, 제한 공개가 영구한 침묵으로 굳지 않을까?",
    refs: [eventRef(input, EVENT.archiveSkip, groups.archive), flagRef(input, "ch05_ara_delayed", true), flagRef(input, "ch05_data_limited", true)],
  };
}

export function buildPart1EndingReceipt(input: EndingReceiptInput, endingId: string): Part1EndingReceipt {
  const rule = rules[endingId];
  if (!rule) fail(`ending:${endingId}`);
  if (rule.decisive.length < 2 || rule.decisive.length > 3) fail(`decisive_count:${rule.decisive.length}`);

  const decisive = rule.decisive.map((row) => ({
    label: row.label,
    text: row.text,
    refs: [eventRef(input, row.eventId, row.alternatives)],
  }));
  const failedCount = input.failedQuestIds.length;
  const injury = statRef(input, "injury");
  const infection = statRef(input, "infection");
  const contamination = statRef(input, "contamination");
  const strain = statRef(input, "route.strain");
  const humanCost: EndingReceiptEvidenceRow = {
    label: "남은 인적 비용",
    text: `기한 실패 ${failedCount}건, 부상 ${injury.observed}%, 감염 ${infection.observed}%, 오염 ${contamination.observed}%, 누적 부담 ${strain.observed}이 이 결말의 실제 비용으로 남았습니다.`,
    refs: [
      { kind: "failed_quest_count", key: "failedQuestIds.length", observed: failedCount },
      injury,
      infection,
      contamination,
      strain,
    ],
  };
  const sourceStateFingerprint = `fnv1a64:${fnv1a64(JSON.stringify(sourceProjection(input)))}`;
  const unsigned = {
    schemaVersion: 1 as const,
    endingId,
    decisive,
    humanCost,
    survivingRelationship: relationshipRow(input, rule.relationship),
    carryQuestion: carryRow(input, rule.carry),
    sourceStateFingerprint,
  };
  return {
    ...unsigned,
    receiptFingerprint: `fnv1a64:${fnv1a64(JSON.stringify(unsigned))}`,
  };
}

export function tryBuildPart1EndingReceipt(input: EndingReceiptInput, endingId: string): Part1EndingReceipt | null {
  try {
    return buildPart1EndingReceipt(input, endingId);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("part1_ending_receipt_invalid:")) return null;
    throw error;
  }
}
