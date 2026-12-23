import type { GameState } from "../types/game";
import { hasCompletePart1Evidence } from "@donggrol/app-runtime/campaign-handoff";
import { P1_RELATION_AXES } from "./relationshipLedger";
import { withAndParticle, withDirectionParticle, withObjectParticle, withSubjectParticle, withTopicParticle } from "./koreanLabels";

export type EndingReceiptRefKind = "completed_event" | "flag" | "stat" | "failed_quest_count" | "failed_quest";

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

// Keep replay fingerprints stable. The CH04 forged badges are distinct from the CH02 quarantine pass.
export function endingChoiceLabel(row: EndingReceiptEvidenceRow): string {
  return row.refs[0]?.key === EVENT.badgeForge ? "위조 배지" : row.label;
}

const groups = {
  archive: [EVENT.archiveOpen, EVENT.archiveSkip],
  market: [EVENT.marketTrade, EVENT.marketRob],
  badge: [EVENT.badgeOriginal, EVENT.badgeForge],
  ara: [EVENT.araFirst, EVENT.araWait],
  relay: [EVENT.relayLock, EVENT.relayBypass],
  data: [EVENT.dataRecord, EVENT.dataLimited, EVENT.dataBroadcast],
  core: [EVENT.corePreserve, EVENT.coreBreak],
} as const;

type GroupKey = keyof typeof groups;

/**
 * 2026-09-06 (APR-DGB-P1-DEC-003 / APR-DGB-REM-002): every ending receipt cites the choice the player actually made
 * inside each decisive group (data / companion / relay / badge / core / archive) instead of one fixed trio, so a receipt
 * never goes missing when an ending is reached through a sibling choice or through the no-match fallback. The refs
 * cite completed-event witnesses or an exact failed-quest witness; the text names the actual state honestly.
 */
type DecisiveGroupRule = { group: GroupKey; label: string; texts: Partial<Record<string, string>> };

type EndingReceiptRule = {
  decisive: DecisiveGroupRule[];
  /** kim_ara: the ending's own condition guarantees the companion survived, so the receipt must prove it; dynamic: cite whatever relationship survived. */
  relationship: "kim_ara" | "dynamic";
  carry: "mirror" | "signal" | "smuggler" | "controlled" | "ashen";
};

const DATA_TEXT_MIRROR: Partial<Record<string, string>> = {
  [EVENT.dataBroadcast]: "미러센터 데이터를 전면 송출해 진실을 공공 기록으로 돌렸습니다.",
  [EVENT.dataRecord]: "센터 데이터를 송출 없이 기록으로만 남겼습니다.",
  [EVENT.dataLimited]: "데이터를 판교 생존자에게만 제한 공개했습니다.",
};
const ARA_TEXT: Partial<Record<string, string>> = {
  [EVENT.araFirst]: "서버보다 김아라 구조를 먼저 선택했습니다.",
  [EVENT.araWait]: "김아라 구조보다 서버 접근을 먼저 확인했습니다.",
};
const RELAY_TEXT_OPEN: Partial<Record<string, string>> = {
  [EVENT.relayBypass]: "통제 잠금 대신 오염 위험이 있는 우회 회선을 열었습니다.",
  [EVENT.relayLock]: "중계 회선을 잠가 신호가 탈취되는 것을 막았습니다.",
};
const RELAY_TEXT_CONTROL: Partial<Record<string, string>> = {
  [EVENT.relayLock]: "중계 회선을 잠가 통행과 정보 흐름을 통제했습니다.",
  [EVENT.relayBypass]: "잠금 대신 우회 회선을 열어 통행을 흘려보냈습니다.",
};
const RELAY_TEXT_SMUGGLER: Partial<Record<string, string>> = {
  [EVENT.relayBypass]: "중계 잠금 대신 지하시장과 이어지는 우회 회선을 택했습니다.",
  [EVENT.relayLock]: "중계 회선은 잠갔지만 통행권은 지하시장에서 왔습니다.",
};
const BADGE_TEXT: Partial<Record<string, string>> = {
  [EVENT.badgeForge]: "정식 배지 대신 위조 배지로 공식 검문선을 비껴갔습니다.",
  [EVENT.badgeOriginal]: "정식 배지로 공식 검문선을 통과했습니다.",
};
const DATA_TEXT_CONTROL: Partial<Record<string, string>> = {
  [EVENT.dataRecord]: "센터 데이터를 외부에 송출하지 않고 기록으로만 보존했습니다.",
  [EVENT.dataLimited]: "데이터를 판교 생존자에게만 제한 공개해 바깥으로는 침묵했습니다.",
  [EVENT.dataBroadcast]: "미러센터 데이터를 전면 송출했습니다.",
};
const CORE_TEXT: Partial<Record<string, string>> = {
  [EVENT.corePreserve]: "하강 코어를 파괴하지 않고 다음 통로의 구조를 남겼습니다.",
  [EVENT.coreBreak]: "하강 코어를 부숴 숨긴 증거를 꺼냈고, 그 아래 길은 상했습니다.",
};
const ARCHIVE_TEXT: Partial<Record<string, string>> = {
  [EVENT.archiveOpen]: "방송 자료실을 열어 기록을 챙겼지만, 그 기록이 결말의 문을 열지는 못했습니다.",
  [EVENT.archiveSkip]: "여의도 방송 자료실을 봉쇄하고 핵심 기록을 현장에 남겼습니다.",
};
const DATA_TEXT_ASHEN: Partial<Record<string, string>> = {
  [EVENT.dataRecord]: "센터 데이터를 송출 없이 기록으로만 남겼습니다.",
  [EVENT.dataLimited]: "남은 데이터를 제한 공개해 전면 증언을 미뤘습니다.",
  [EVENT.dataBroadcast]: "미러센터 데이터를 전면 송출했지만 나머지 조건이 닫혀 있었습니다.",
};

// Result review 4: the four route endings put a fixed label (「위조 통행권」, 「회선 잠금」…) over the text of whichever
// choice the player made in that group, so a player who used the official badge read 「위조 통행권 · 정식 배지로 통과」.
// Their labels follow the choice; the ashen ending keeps its thematic labels (its 「코어 처리」 fallback is tested).
const CHOICE_LABELS: Partial<Record<string, string>> = {
  [EVENT.dataBroadcast]: "전면 공개",
  [EVENT.dataRecord]: "비공개 보관",
  [EVENT.dataLimited]: "제한 공개",
  [EVENT.araFirst]: "사람 우선",
  [EVENT.araWait]: "서버 우선",
  [EVENT.relayLock]: "회선 잠금",
  [EVENT.relayBypass]: "회선 우회",
  [EVENT.badgeForge]: "위조 통행권",
  [EVENT.badgeOriginal]: "정식 배지",
  [EVENT.corePreserve]: "코어 보존",
  [EVENT.coreBreak]: "코어 파괴",
};

const rules: Record<string, EndingReceiptRule> = {
  P1_END_MIRROR_WITNESS: {
    decisive: [
      { group: "data", label: "증거 공개", texts: DATA_TEXT_MIRROR },
      { group: "ara", label: "사람 우선", texts: ARA_TEXT },
      { group: "relay", label: "회선 우회", texts: RELAY_TEXT_OPEN },
    ],
    relationship: "kim_ara",
    carry: "mirror",
  },
  P1_END_SIGNAL_KEEPERS: {
    decisive: [
      { group: "data", label: "증거 공개", texts: { ...DATA_TEXT_MIRROR, [EVENT.dataBroadcast]: "미러센터 데이터를 전면 송출해 구조 신호의 근거를 남겼습니다." } },
      { group: "ara", label: "사람 우선", texts: ARA_TEXT },
      { group: "relay", label: "회선 잠금", texts: RELAY_TEXT_OPEN },
    ],
    relationship: "kim_ara",
    carry: "signal",
  },
  P1_END_SMUGGLER_TIDE: {
    decisive: [
      { group: "badge", label: "위조 통행권", texts: BADGE_TEXT },
      { group: "relay", label: "회선 우회", texts: RELAY_TEXT_SMUGGLER },
      { group: "data", label: "제한 공개", texts: { ...DATA_TEXT_MIRROR, [EVENT.dataLimited]: "데이터를 판교 생존자에게만 제한 공개했습니다." } },
    ],
    relationship: "dynamic",
    carry: "smuggler",
  },
  P1_END_CONTROLLED_PASSAGE: {
    decisive: [
      { group: "data", label: "비공개 보관", texts: DATA_TEXT_CONTROL },
      { group: "relay", label: "회선 잠금", texts: RELAY_TEXT_CONTROL },
      { group: "core", label: "코어 보존", texts: CORE_TEXT },
    ],
    relationship: "dynamic",
    carry: "controlled",
  },
  P1_END_ASHEN_ESCAPE: {
    decisive: [
      { group: "ara", label: "부담과 동행", texts: ARA_TEXT },
      { group: "archive", label: "기록", texts: ARCHIVE_TEXT },
      { group: "data", label: "데이터 처리", texts: DATA_TEXT_ASHEN },
    ],
    relationship: "dynamic",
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

/** The single completed event inside a mutually exclusive group, or receipt failure. */
function completedInGroup(input: EndingReceiptInput, alternatives: readonly string[]): string {
  const completed = new Set(input.completedEvents);
  const matched = alternatives.filter((candidate) => completed.has(candidate));
  if (matched.length !== 1) fail(`event_group_witness:${matched.join(",") || "none"}`);
  return matched[0];
}

function groupRef(input: EndingReceiptInput, group: GroupKey): { eventId: string; ref: EndingReceiptRef } {
  const eventId = completedInGroup(input, groups[group]);
  return { eventId, ref: eventRef(input, eventId, groups[group]) };
}

function ashenVerdict(input: EndingReceiptInput): { strain: number; alive: boolean; ruleMatched: boolean } {
  const strain = finiteStat(input, "route.strain");
  const alive = input.flags.ch05_kim_ara_alive === true;
  return { strain, alive, ruleMatched: strain >= 7 && !alive };
}

/**
 * r252: the CH05 relay quest failed and neither the lock nor the bypass was chosen. route.control can still read "lock"
 * from earlier chapters; ending text that says the party locked the line reads this instead of the route axis.
 */
export function ch05RelayMissed(input: Pick<GameState, "completedEvents" | "failedQuestIds">): boolean {
  return input.failedQuestIds.includes("qt_ch05_relay") && !groups.relay.some((eventId) => input.completedEvents.includes(eventId));
}

/** What the party did at the server hall: the relay's own record, never the route axis (route.control also moves in CH01-CH04 and in other CH05 scenes). */
export type RelayAct = "lock" | "bypass" | "missed" | null;
export function ch05RelayAct(input: Pick<GameState, "completedEvents" | "failedQuestIds">): RelayAct {
  if (input.completedEvents.includes(EVENT.relayLock)) return "lock";
  if (input.completedEvents.includes(EVENT.relayBypass)) return "bypass";
  return ch05RelayMissed(input) ? "missed" : null;
}

/**
 * r277: the authored ending lines take the route axis for the act at the server hall (「우회 회선에 흔적」, 「잠긴 회선」). An axis moved by another scene can hold the opposite value of what
 * was done there, so the screen reads the act. Only lines that name the line are rewritten; the verdict, its conditions and the hand-over record are the resolver's.
 */
const SIGNAL_RELAY_BYPASSED_TEXT = {
  summary: "사람을 살렸고 구조 신호도 지켰다. 서버홀에는 우회 회선을 열어 둔 채 떠난다.",
  closingScene: [
    "사람과 신호를 함께 지켰다. 서버홀에서는 우회 회선을 열었다. 그 회선으로 들어오는 구조 요청을 누가 받을지는 정하지 못한 채 길을 나섰다.",
    "김아라는 지켜 낸 신호를 안고 서지훈 일행과 함께 남쪽으로 내려간다. 다시는 한 사람이 구조 순서를 혼자 정하게 두지 않겠다고 했다. 듣던 사람들은 대답 대신 우회 회선을 밤에는 누가 지켜볼지 물었다.",
    "이들은 아직 서로를 다 믿지 않는다. 그래서 우회 회선을 언제 닫을지는 누구 한 사람이 정하지 않고, 조건을 모두가 보는 앞에서 적는다.",
    "하항의 통로는 좁다. 일행은 입구에서 우회 회선의 접속 번호를 한 번 넘겨 보고, 회선을 닫을 날짜는 그 자리에서 벽에 적기로 했다.",
  ],
} as const;
const RELAY_LINE_REWRITES: Record<string, Partial<Record<"lock" | "bypass", ReadonlyArray<readonly [string, string]>>>> = {
  P1_END_MIRROR_WITNESS: { lock: [["우회 회선에 흔적이 남았다", "통제를 피해 온 길에 흔적이 남았다"], ["우회 회선에는 흔적이 남았다", "통제를 피해 온 길에는 흔적이 남았다"]] },
  P1_END_SMUGGLER_TIDE: { lock: [["위조와 우회로 일행은 살았다", "위조와 뒷길로 일행은 살았다"]] },
  P1_END_CONTROLLED_PASSAGE: { bypass: [["회선은 잠긴 채라 그 뒤의 일은", "그 뒤의 일은"], ["회선을 잠그고 명단을 정리한 덕에 대열은 살았다.", "명단을 정리한 덕에 대열은 살았다. 서버홀에서는 우회 회선을 열었다."]] },
};
export function endingScreenText<T extends { endingId: string; basis: string; summary: string; closingScene: string[]; closestNote?: string | null; reasons: string[] }>(verdict: T, input: Pick<GameState, "completedEvents" | "failedQuestIds">): T {
  const act = ch05RelayAct(input);
  // 「못 채운 조건: 김아라를 잃음」 read as an accusation over a run that saved her: the default ending names no unmet condition.
  const closestNote = verdict.basis === "default" ? "어느 결말의 조건도 다 채우지 못했고 가까운 결말도 없어 기본 결말로 정해졌다." : verdict.closestNote;
  const ending: T = { ...verdict, closestNote, reasons: verdict.reasons.map((reason) => (reason === verdict.closestNote ? closestNote ?? reason : reason)) };
  if (ending.endingId === "P1_END_SIGNAL_KEEPERS" && act === "bypass") return { ...ending, summary: SIGNAL_RELAY_BYPASSED_TEXT.summary, closingScene: [...SIGNAL_RELAY_BYPASSED_TEXT.closingScene] };
  const pairs = act === "lock" || act === "bypass" ? RELAY_LINE_REWRITES[ending.endingId]?.[act] ?? [] : [];
  const read = (line: string) => pairs.reduce((text, [from, to]) => text.replace(from, to), line);
  return { ...ending, summary: read(ending.summary), closingScene: ending.closingScene.map(read) };
}

// The lobby skip goes straight to the relay room, so the companion choice never opens. The visited lobby with no
// lobby outcome and no companion event is the witness; a missing ara record on any other route is still rejected.
const LOBBY_EVENT = "EV_CH05_LOBBY_MAPPING";

function skippedAraRef(input: EndingReceiptInput): EndingReceiptRef | null {
  const skipped = input.completedEvents.includes(LOBBY_EVENT)
    && !input.completedEvents.some((id) => id.startsWith(`${LOBBY_EVENT}_OUTCOME_`) || id.startsWith("EV_CH05_KIM_ARA"))
    && input.flags.ch05_kim_ara_alive !== true;
  return skipped ? { kind: "completed_event", key: LOBBY_EVENT, observed: true } : null;
}

// A recorded quest failure is an actual state witness, not a synthetic relay choice.
// All other missing/duplicate event groups retain their existing rejection.
function failedRelayRef(input: EndingReceiptInput): EndingReceiptRef | null {
  return ch05RelayMissed(input) ? { kind: "failed_quest", key: "qt_ch05_relay", observed: true } : null;
}

function decisiveRows(input: EndingReceiptInput, endingId: string, rule: EndingReceiptRule): EndingReceiptEvidenceRow[] {
  return rule.decisive.map((row, index) => {
    const relayFailure = row.group === "relay" ? failedRelayRef(input) : null;
    if (relayFailure) {
      return {
        label: "중계 임무 실패",
        text: "중계 임무를 완수하지 못했습니다. 회선 잠금이나 우회를 선택했다는 기록은 남아 있지 않습니다.",
        refs: [relayFailure],
      };
    }
    const araSkip = row.group === "ara" && endingId === "P1_END_ASHEN_ESCAPE" ? skippedAraRef(input) : null;
    const { eventId, ref } = araSkip ? { eventId: LOBBY_EVENT, ref: araSkip } : groupRef(input, row.group);
    const text = araSkip ? "로비 수색을 접고 중계실로 직행해 김아라와 마주치지 않았습니다." : row.texts[eventId];
    if (!text) fail(`decisive_text:${endingId}:${eventId}`);
    if (endingId === "P1_END_ASHEN_ESCAPE" && index === 0) {
      const { strain, alive, ruleMatched } = ashenVerdict(input);
      const verdict = ruleMatched
        ? `누적 부담 ${withSubjectParticle(String(strain))} 한계선 7 이상이었고, 김아라를 구하지 못했습니다.`
        : alive
          ? `누적 부담 ${strain}, 김아라 생존. 어느 결말의 조건도 완전히 채우지 못해 기본 결말로 판정됐습니다.`
          : `누적 부담 ${withTopicParticle(String(strain))} 한계선 아래였지만 김아라를 구하지 못했고, 다른 결말의 조건도 채우지 못했습니다.`;
      return { label: row.label, text: `${verdict} ${text}`, refs: [ref] };
    }
    return { label: endingId === "P1_END_ASHEN_ESCAPE" ? row.label : CHOICE_LABELS[eventId] ?? row.label, text, refs: [ref] };
  });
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

function relationshipRow(input: EndingReceiptInput, mode: EndingReceiptRule["relationship"], endingId = ""): EndingReceiptEvidenceRow {
  if (mode === "kim_ara" || input.flags.ch05_kim_ara_alive === true) {
    const alive = flagRef(input, "ch05_kim_ara_alive", true);
    const trust = statRef(input, "trust.npc_kim_ara");
    return {
      label: "살아남은 관계",
      text: `김아라는 생존했고, 신뢰 ${trust.observed}의 동행 관계가 다음 파트의 공동 책임으로 남았습니다.`,
      refs: [alive, trust],
    };
  }
  const market = completedInGroup(input, groups.market);
  const trust = statRef(input, "trust.npc_jung_noah");
  if (market === EVENT.marketTrade) {
    return {
      label: "살아남은 관계",
      text: `정노아와 맺은 거래 관계가 신뢰 ${withDirectionParticle(String(trust.observed))} 남았습니다. 생존을 단정하지 않고, 다음 파트에서 갚아야 할 약속만 기록합니다.`,
      refs: [eventRef(input, EVENT.marketTrade, groups.market), trust],
    };
  }
  // Result review 3: in the smuggler ending Noah's network carries the escape (closing scene, coda radio call) even after
  // the market was robbed, so 「관계가 남지 않았습니다」 contradicted the same screen.
  if (endingId === "P1_END_SMUGGLER_TIDE") {
    return {
      label: "살아남은 관계",
      text: `정노아의 시장을 털고도(신뢰 ${trust.observed}) 그의 지하망이 통로를 넘겨줬습니다. 김아라는 잃었고, 정노아와는 갚을 빚이 남은 거래 관계로 다음 파트에 이어집니다.`,
      refs: [eventRef(input, market, groups.market), trust],
    };
  }
  // r215 (gap #8): the people whose trust the record still holds (the ledger's trust axes, besides the two named above) are read from the state instead of ruled out by a fixed sentence.
  const kept = P1_RELATION_AXES.filter((axis) => axis.kind === "trust" && axis.key !== "trust.npc_kim_ara" && axis.key !== "trust.npc_jung_noah" && typeof input.stats[axis.key] === "number" && Number(input.stats[axis.key]) > 0);
  if (kept.length > 0) {
    const names = kept.map((axis) => `${axis.label}(신뢰 ${Number(input.stats[axis.key])})`).join(", ");
    return {
      label: "살아남은 관계",
      text: `정노아와의 거래는 성립하지 않았고(신뢰 ${trust.observed}) 김아라도 잃었습니다. 다음 파트로 이어지는 것은 ${withAndParticle(names)}의 관계입니다.`,
      refs: [eventRef(input, market, groups.market), trust, ...kept.map((axis) => statRef(input, axis.key))],
    };
  }
  return {
    label: "살아남은 관계",
    text: `정노아와의 거래는 성립하지 않았고(신뢰 ${trust.observed}) 김아라도 잃었습니다. 신뢰가 남은 사람도 기록에 없어 다음 파트로 이어지는 관계가 없습니다.`,
    refs: [eventRef(input, market, groups.market), trust],
  };
}

const CARRY_TEXT: Record<EndingReceiptRule["carry"], string> = {
  mirror: "공개한 증언과 코어에서 꺼낸 숨은 증거를 하항에서 누구에게 맡겨야 다시 선별 명단이 되지 않을까?",
  signal: "공개한 신호를 잠근 채 하항에 도착했을 때, 누가 열쇠를 맡고 언제 회선을 다시 열어야 할까?",
  smuggler: "위조 배지와 우회 회선으로 진 빚을 하항에서 누구에게 갚아야 비공식 통로가 또 다른 선별권이 되지 않을까?",
  controlled: "잠근 회선과 비공개 기록을 하항에서도 유지한다면, 누가 명단 밖의 이름과 코어 보존의 책임을 질까?",
  ashen: "놓친 기록과 미룬 구조를 하항에서 어떻게 다시 증언해야, 제한 공개가 영구한 침묵으로 굳지 않을까?",
};

function carryRow(input: EndingReceiptInput, rule: EndingReceiptRule): EndingReceiptEvidenceRow {
  const relayFailure = rule.decisive.some((row) => row.group === "relay") ? failedRelayRef(input) : null;
  const refs = rule.decisive.map((row) => row.group === "relay" && relayFailure
    ? relayFailure
    : (row.group === "ara" && rule.carry === "ashen" ? skippedAraRef(input) : null) ?? groupRef(input, row.group).ref);
  let text = relayFailure
    ? "기록에 남은 선택과 완수하지 못한 중계 임무를 하항으로 가져갑니다. 끝내 결정하지 못한 회선의 향방을 누구와 다시 논의해야 할까?"
    : CARRY_TEXT[rule.carry];
  // A-14: the carry question names what was actually chosen at the core/data decision, not a fixed premise.
  const corePreserved = input.completedEvents.includes(EVENT.corePreserve);
  const dataRecorded = input.completedEvents.includes(EVENT.dataRecord);
  if (rule.carry === "mirror" && !relayFailure) {
    // r221: the mirror ending can now be the closest ending (truth not opened, or no evidence), so the question names only what this record holds.
    const opened = input.stats["route.truth"] === "truth";
    const evidenceHeld = hasCompletePart1Evidence(input.flags) || input.flags.part1_hidden_evidence_ch05 === true;
    const second = corePreserved ? "보존한 코어" : evidenceHeld ? "코어에서 꺼낸 숨은 증거" : null;
    const first = opened ? "공개한 증언" : "아직 공개하지 않은 증언";
    text = `${withObjectParticle(second ? `${withAndParticle(first)} ${second}` : first)} 하항에서 누구에게 맡겨야 다시 선별 명단이 되지 않을까?`;
  }
  const bypassedHere = input.completedEvents.includes(EVENT.relayBypass);
  if (rule.carry === "controlled" && !relayFailure) {
    // r277: the line and the data as this record left them; a record with the lock, the kept data and the kept core reads the fixed text.
    const data = dataRecorded ? "비공개 기록" : input.completedEvents.includes(EVENT.dataLimited) ? "제한 공개한 기록" : "공개한 기록";
    text = `${bypassedHere ? "우회 회선" : "잠근 회선"}과 ${data}을 하항에서도 유지한다면, 누가 명단 밖의 이름과 ${corePreserved ? "코어 보존" : "부서진 코어"}의 책임을 질까?`;
  }
  if (rule.carry === "controlled" && relayFailure) {
    // r252: no line was locked; the question names the failed relay and the data and core this record actually holds.
    const data = dataRecorded ? "비공개로 둔 기록" : input.completedEvents.includes(EVENT.dataLimited) ? "제한 공개한 기록" : "공개한 기록";
    text = `완수하지 못한 중계 임무와 ${data}을 하항으로 가져갑니다. 누가 명단 밖의 이름과 ${corePreserved ? "보존한" : "부서진"} 코어의 책임을 질까?`;
  }
  if (rule.carry === "smuggler" && !relayFailure) {
    const forged = input.completedEvents.includes(EVENT.badgeForge);
    const bypassed = input.completedEvents.includes(EVENT.relayBypass);
    if (!forged || !bypassed) {
      const debt = `${forged ? "위조 배지" : "정식 배지 뒤의 뒷거래"}${bypassed ? "와 우회 회선" : "와 지하시장 통행권"}`;
      text = `${debt}으로 진 빚을 하항에서 누구에게 갚아야 비공식 통로가 또 다른 선별권이 되지 않을까?`;
    }
  }
  if (rule.carry === "signal" && dataRecorded && !relayFailure) {
    text = "송출하지 않고 보관한 신호를 하항에 가져갔을 때, 누가 열쇠를 맡고 언제 회선을 다시 열어야 할까?";
  }
  if (rule.carry === "signal" && bypassedHere) {
    text = `${dataRecorded ? "보관한" : "공개한"} 신호와 우회 회선을 들고 하항에 도착했을 때, 누가 회선을 맡고 언제 닫아야 할까?`;
  }
  if (rule.carry === "ashen") {
    // r215 (gap #10): the question names only what this record holds: a missed record (the archive left behind or the evidence bundle incomplete), a rescue put off or not made, and how the data was handled.
    const missedRecord = input.completedEvents.includes(EVENT.archiveSkip) || !hasCompletePart1Evidence(input.flags);
    const rescue = input.completedEvents.includes(EVENT.araWait) ? "미룬 구조" : input.flags.ch05_kim_ara_alive === true ? null : "구하지 못한 구조";
    const subject = [missedRecord ? "놓친 기록" : null, rescue].filter((part): part is string => Boolean(part));
    const subjectText = subject.length === 2 ? `${withAndParticle(subject[0])} ${subject[1]}` : subject[0] ?? "남은 기록";
    const tail = input.completedEvents.includes(EVENT.dataLimited)
      ? "제한 공개가 영구한 침묵으로 굳지 않을까?"
      : input.completedEvents.includes(EVENT.dataRecord)
        ? "비공개로 둔 기록이 영구한 침묵으로 굳지 않을까?"
        : input.completedEvents.includes(EVENT.dataBroadcast)
          ? "이미 내보낸 기록을 하항에서 누가 다시 확인해 줄까?"
          : "닫아 둔 기록이 영구한 침묵으로 굳지 않을까?";
    text = `${withObjectParticle(subjectText)} 하항에서 어떻게 다시 증언해야, ${tail}`;
  }
  if (rule.carry === "ashen" && rule.decisive.some((row) => row.group === "core")) {
    text = "남은 데이터와 코어에서 내린 결정을 하항에서 어떻게 다시 설명해야 할까?";
  }
  if (rule.carry === "ashen" && !ashenVerdict(input).ruleMatched) {
    text = "어느 결말의 조건도 채우지 못한 채 판교를 빠져나왔습니다. 하항에서는 어느 경로부터 정해야 이 탈출이 선택이 될까?";
  }
  return { label: "다음 파트로 넘기는 질문", text, refs };
}

export function buildPart1EndingReceipt(input: EndingReceiptInput, endingId: string): Part1EndingReceipt {
  const fixedRule = rules[endingId];
  if (!fixedRule) fail(`ending:${endingId}`);
  // A legitimate route may finish without visiting the archive. Cite its
  // actual core choice instead; duplicate archives and absent/duplicate cores fail.
  const rule = endingId === "P1_END_ASHEN_ESCAPE" && !groups.archive.some((eventId) => input.completedEvents.includes(eventId))
    ? { ...fixedRule, decisive: fixedRule.decisive.map((row) => row.group === "archive" ? { group: "core" as const, label: "코어 처리", texts: CORE_TEXT } : row) }
    : fixedRule;
  if (rule.decisive.length < 2 || rule.decisive.length > 3) fail(`decisive_count:${rule.decisive.length}`);

  const decisive = decisiveRows(input, endingId, rule);
  const failedCount = input.failedQuestIds.length;
  const injury = statRef(input, "injury");
  const infection = statRef(input, "infection");
  const contamination = statRef(input, "contamination");
  const strain = statRef(input, "route.strain");
  const humanCost: EndingReceiptEvidenceRow = {
    label: "남은 인적 비용",
    text: `의뢰 실패 ${failedCount}건, 부상 ${injury.observed}%, 감염 위험 ${infection.observed}%, 오염 ${contamination.observed}, 누적 부담 ${withSubjectParticle(String(strain.observed))} 이 결말의 실제 비용으로 남았습니다.`,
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
    survivingRelationship: relationshipRow(input, rule.relationship, endingId),
    carryQuestion: carryRow(input, rule),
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
