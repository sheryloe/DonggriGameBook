export function chapterLabel(chapterId: string | null | undefined): string {
  const match = /^CH(\d+)$/u.exec(String(chapterId ?? ""));
  if (!match) {
    return chapterId ?? "장 정보 없음";
  }
  return `제${Number(match[1])}장`;
}

export function categoryLabel(category: string | null | undefined): string {
  switch (category) {
    case "weapon":
      return "전투 장비";
    case "ammo":
      return "탄약";
    case "consumable":
      return "응급 물자";
    case "gear":
      return "보호 장비";
    case "quest":
      return "작전 기록";
    case "crafting":
      return "제작 재료";
    case "utility":
      return "현장 도구";
    case "barter":
      return "교환 물자";
    default:
      return "전체 물자";
  }
}

export function categoryShortLabel(category: string | null | undefined): string {
  switch (category) {
    case "weapon":
      return "전투";
    case "ammo":
      return "탄약";
    case "consumable":
      return "응급";
    case "gear":
      return "보호";
    case "quest":
      return "기록";
    case "crafting":
      return "재료";
    case "utility":
      return "도구";
    case "barter":
      return "교환";
    default:
      return "전체";
  }
}

export function rarityLabel(rarity: string | null | undefined): string {
  switch (rarity) {
    case "legendary":
      return "전설";
    case "epic":
      return "고급";
    case "rare":
      return "희귀";
    case "uncommon":
      return "보급";
    case "common":
      return "일반";
    default:
      return "미분류";
  }
}

/** Player-facing names of the ending route axes (`route.*` stats). */
export const ROUTE_AXIS_LABELS: Record<string, string> = {
  "route.truth": "진실 경로",
  "route.control": "통제 경로",
  "route.compassion": "구조 경로",
  "route.underworld": "거래 경로",
  "route.current": "현재 노선",
};

const ROUTE_VALUE_LABELS: Record<string, string> = {
  force: "강행", careful: "신중", truth: "진실", control: "통제", compassion: "구조", rescue: "구조", underworld: "지하",
  silence: "침묵", pragmatic: "실리", lock: "통제 유지", bypass: "우회", clean: "정식 거래", forge: "위조", service: "대피 통로",
  broker: "복구 거래", dongjak_fast: "빠른 동작선", dongjak_safe: "안전 동작선", suseo_rail: "수서 철로", pangyo_delivery_tunnel: "판교 배송 터널",
};

export function routeAxisLabel(key: string): string | null {
  return ROUTE_AXIS_LABELS[key] ?? null;
}

/** One route shift as a player reads it. 「진실 경로 → 진실」 repeated itself; when the value names the axis, say 「진실 쪽으로」. */
export function routeShiftText(key: string, after: unknown): string {
  const axis = routeAxisLabel(key) ?? "경로";
  const value = routeValueLabel(after);
  return axis.includes(value) ? `${value} 쪽으로` : `${axis} → ${value}`;
}

export function routeValueLabel(value: unknown): string {
  if (value == null || value === "") return "미정";
  return ROUTE_VALUE_LABELS[String(value)] ?? "변경됨";
}

/** r211 (E11): a closing quote or bracket carries no sound; 「거울의 증언」 takes its particle from 언, not from 」. */
function withoutClosers(text: string): string {
  return String(text ?? "").trim().replace(/[」』)）\]］】〉》"'”’]+$/u, "").trim();
}

function lastSyllableHasBatchim(text: string): boolean | null {
  const trimmed = withoutClosers(text);
  if (!trimmed) return null;
  const last = trimmed[trimmed.length - 1];
  const code = last.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 !== 0;
  // Digits read as Korean numerals: 0(영) 1(일) 3(삼) 6(육) 7(칠) 8(팔) end in a consonant.
  if (/[0-9]/u.test(last)) return "013678".includes(last);
  // Latin letters/symbols: treat as vowel-final (no batchim) so the softer particle is used.
  return false;
}

/** 을/를 */
export function withObjectParticle(noun: string): string {
  const batchim = lastSyllableHasBatchim(noun);
  return `${noun}${batchim === null ? "" : batchim ? "을" : "를"}`;
}
/** 이/가 */
export function withSubjectParticle(noun: string): string {
  const batchim = lastSyllableHasBatchim(noun);
  return `${noun}${batchim === null ? "" : batchim ? "이" : "가"}`;
}
/** 은/는 */
export function withTopicParticle(noun: string): string {
  const batchim = lastSyllableHasBatchim(noun);
  return `${noun}${batchim === null ? "" : batchim ? "은" : "는"}`;
}
/** 와/과 */
export function withAndParticle(noun: string): string {
  const batchim = lastSyllableHasBatchim(noun);
  return `${noun}${batchim === null ? "" : batchim ? "과" : "와"}`;
}
/** 으로/로 (ㄹ 받침은 '로') */
export function withDirectionParticle(noun: string): string {
  const trimmed = String(noun ?? "").trim();
  const batchim = lastSyllableHasBatchim(trimmed);
  if (batchim === null) return trimmed;
  const sounded = withoutClosers(trimmed);
  const code = sounded.charCodeAt(sounded.length - 1);
  const isRieul = (code >= 0xac00 && code <= 0xd7a3 && (code - 0xac00) % 28 === 8) || "178".includes(sounded[sounded.length - 1]);
  return `${trimmed}${batchim && !isRieul ? "으로" : "로"}`;
}

/**
 * r217: the same number has one name on screen. The chapter files write route.strain as 「긴장 +1」 in a few choice labels and previews, while the card chip, the 용어 풀이, the map bar,
 * 내 정보 and the ending screen say 「누적 부담」. Display only: a 「긴장」 that is followed by an amount (「긴장 +2」, 「긴장이 1」, 「긴장 2가」) reads 「누적 부담」; prose without an amount is untouched,
 * and the stored text (chapter JSON, saved log lines) is not rewritten.
 */
export function strainDisplayName(text: string): string {
  // r245 (rubric 30): two chapter-3 previews call reputation.jamsil_lower 「지하층 평판」 while every card chip, 내 정보 and the other 20 chapter lines call it 「(잠실) 아래층 평판」 (PART1_NAME_CONCORDANCE_R220.md: 화면 표기 「아래층」).
  // Display only, like the line above: the stored text is not rewritten, and 「지하층」 as the name of a floor (without 「평판」) is left alone.
  return text.replace(/긴장(?=(?:이|가|은|는)?\s*[+-]?\d)/gu, "누적 부담").replace(/지하층 평판/gu, "아래층 평판").replace(/(연민|진실) (?:점수|성향)([가와는를])?/gu, (_, axis: string, particle: string) => {
    const suffix: Record<string, string> = { 가: "이", 와: "과", 는: "은", 를: "을" };
    return (axis === "연민" ? "구조 성향" : "진실 성향") + (suffix[particle] ?? "");
  }).replace(/정신력/gu, "판단력").replace(/진실 루트/gu, "진실 경로").replace(/부상 누적/gu, "부상").replace(/기력 여분/gu, "기력")
    // r268: the stored record lines begin 「Day 3 새벽: …」; they are drawn with the clock's 「D3 새벽」.
    .replace(/^Day (?=\d+ )/u, "D");
}

/**
 * r234 (rubric 10/27): the one sentence that tells the two kinds of numbers apart. Facts: the chapter-5 ending table reads route.* values and flags only (no injury, infection, contamination or clock term), 부상·감염 위험 at 100% end the record
 * (HUD tooltip), 오염 raises 감염 위험 by a quarter, and the clock counts the deadlines. Long the first time it is opened in this browser, short afterwards.
 */
export const AXIS_VS_STAT_LONG = "경로 축(진실·통제·구조·거래)은 결말 조건이 읽는 값입니다. 부상·감염 위험·오염·시간은 기록의 끝과 기한을 정하는 수치이고, 결말 조건에는 쓰이지 않습니다.";
export const AXIS_VS_STAT_SHORT = "결말은 경로 축을 읽고, 부상·감염 위험·오염·시간은 따로 움직이는 수치입니다.";
export const AXIS_VS_STAT_FIRST_MOVE_TAIL = "부상·감염 위험·오염·시간은 결말 조건과 별개입니다.";
/**
 * r245 (USER-20261206-P1-R245-LARGE-TEXT-TERMS, rubric 27): three short cause -> effect examples that follow the note above wherever it is opened (the phone HUD's opened bar, the map's 「이동 규칙 더 보기」). Engine facts:
 * contamination +N raises 감염 위험 by ceil(N x 0.25) (eventRunner.applyEffect add_stat contamination; the travel cost does the same), stamina 0 is 탈진: -10%p success (EXHAUSTION_CHANCE_PENALTY) and a card whose stamina cost is above
 * the stamina left cannot be pressed (canAffordEncounterPattern), and a deadline that runs out marks its quest failed (survival.expireDeadlinesForState: deadline flag "expired", fail flag, failedQuestIds, 「기한 실패」 log line).
 * r250 (boss/HUD/image lane): the sentence is about 12 characters shorter (「교전」 once, in the noise example that the following 「성공률」 refers to; 「기력 쓰는 카드」; 「그 기한 의뢰 실패」) - one line less in about half of the opened phone HUDs and map rule folds; all four examples and their numbers are kept.
 * r250 continuation: 소음 +6 → 교전 성공률 −1%p (the HUD chip's 「−N%p」, encounterResolver.resolvePatternChance, stops at −16%p from noise 96; 내 정보 has the whole rule) - the phone widths and the large text that do not draw the chip's line can read it here.
 */
export const STAT_CAUSE_EXAMPLES = "예: 오염 +4 → 감염 위험 +1 · 소음 +6 → 교전 성공률 −1%p · 기력 0 → 탈진(성공률 −10%p, 기력 쓰는 카드 잠김) · 기한 0시간 → 그 기한 의뢰 실패";

/** r216: the smallest 「route.strain>=N」 an ending of the chapter 5 table asks for (one calculation for the map bar and the 용어 풀이); null while the table is not loaded. */
export function strainThresholdFromEndingTable(matrix: ReadonlyArray<{ conditions?: ReadonlyArray<unknown> }> | null | undefined): number | null {
  const values = (matrix ?? []).flatMap((rule) => (rule.conditions ?? []).map((condition) => /^route\.strain>=(\d+)$/u.exec(String(condition))?.[1]).filter((value): value is string => Boolean(value)).map(Number));
  return values.length > 0 ? Math.min(...values) : null;
}

/**
 * r216 (gap #15·#16): the words a first-time player meets before anything explains them, in one place. `body` is the 「내 정보」 › 「용어 풀이」 text; `short` is the one line
 * shown the first time a card carries one of the `chips` labels. Numbers that belong to the data (the strain threshold) come in through the context, they are not typed here.
 * Facts follow the engine: eventRunner/gameStore never lower route.strain on rest, set_value overwrites a route, the ending table reads route values, and the battle meter is named 「접근 압박 · 0이면 이탈」.
 */
/**
 * r243 (USER-20261206-P1-R243-NARROW-READING, rubric 30): one sentence for how 치명 / 조우 손실(패배 효과) / 기록 끝 and 오염 / 감염 위험 hang together, written once and used by the first-fight note (BattleScreen) and the
 * 「용어 풀이」 entry below. Facts: a fatal roll ends the encounter as lost and the event's defeat effects, when it has any, are applied (BattleScreen finishBattle, encounterResolver settlementAfterEffects); the record ends when 부상 or 감염 위험
 * reaches its maximum (gameStore failure check, FailureScreen); contamination moves 감염 위험 by a quarter, rounded up (eventRunner.applyEffect, encounterResolver effectStatDeltas).
 */
export const FATAL_LOSS_RECORD_RULE = "치명이 나오면 그 조우를 잃어 「조우 손실」이 되고, 사건에 패배 효과가 있으면 그것도 받습니다. 기록이 끝나는 것은 부상이나 감염 위험이 100%가 될 때이고, 오염은 오를 때마다 그 4분의 1만큼 감염 위험을 올립니다.";

export interface TermGuideEntry {
  key: string;
  label: string;
  /** Card chip labels (resolveChoiceEconomyChips) that make this term appear on a screen; empty when the screen itself already names and explains it. */
  chips: readonly string[];
  short: string;
  body: (context: { strainThreshold: number | null }) => string;
}

export const TERM_GUIDE: readonly TermGuideEntry[] = [
  {
    key: "strain",
    label: "누적 부담",
    chips: ["누적 부담"],
    short: "「누적 부담」은 선택으로 쌓이는 경로 수치입니다. 몸의 부상과 별개이며 휴식으로 줄지 않습니다. 쌓인 값은 결말 조건에도 쓰입니다. 풀이는 「내 정보」의 「용어 풀이」에 있습니다.",
    body: ({ strainThreshold }) => `누적 부담은 결말에 쓰이는 경로 수치입니다. 몸의 부상과 따로 기록되며 카드의 「누적 부담 +N」만큼 쌓입니다. 휴식·치료·물자는 이 수치를 줄이지 않습니다. ${strainThreshold !== null
      ? `${strainThreshold} 이상이면 이 값을 요구하는 결말의 조건 하나가 채워집니다. 그 결말은 같은 조건표의 다른 조건도 함께 채워져야 하므로, 이 값 하나로 결말이 정해지지는 않습니다. 지도 아래 띠에도 같은 수가 「누적 부담 N / ${strainThreshold}」로 표시됩니다.`
      : "결말이 요구하는 값은 제5장 자료를 불러오면 이곳에 적힙니다."}`,
  },
  {
    key: "route",
    label: "경로 축과 성향 점수",
    chips: ["진실 경로", "통제 경로", "구조 경로", "거래 경로", "진실 성향", "통제 성향", "구조 성향", "거래 성향"],
    short: "「…성향 +1」은 그 방향을 고른 횟수의 점수이고, 「…경로」는 선택으로 정해지는 이름 붙은 값입니다. 결말 조건은 경로 값을 읽고 성향 점수는 읽지 않습니다. 풀이는 「내 정보」의 「용어 풀이」에 있습니다.",
    body: () => "경로(진실·통제·구조·거래)는 이름이 붙은 값입니다. 진실 경로라면 「진실」이나 「침묵」이고, 뒤의 선택이 덮어씁니다. 성향은 같은 방향을 고를 때 +1, 반대로 고를 때 -1이 되는 점수입니다. 결말 조건이 읽는 것은 경로 값이고, 성향 점수는 결말 조건에 쓰이지 않습니다. 그 방향으로 얼마나 기울었는지 남긴 기록입니다. 지도 위쪽 띠에 네 경로의 지금 값이 한 줄로 적혀 있습니다.",
  },
  {
    key: "pressure",
    label: "압박",
    chips: [],
    short: "",
    body: () => "교전에서 감염체가 얼마나 가까이 왔는지 보여 주는 막대입니다. 압박이 0%가 되면 이탈해 교전이 끝납니다. 카드가 실패하거나 숨을 고르는 동안에는 올라갑니다.",
  },
  {
    key: "contamination",
    label: "오염과 감염 위험",
    chips: ["오염"],
    short: "「오염」이 오르면 그 4분의 1만큼 감염 위험도 따라 오릅니다(오염 +4 → 감염 위험 +1). 감염 위험이 100%가 되면 기록이 끝납니다.",
    body: () => "카드의 「오염 +N」만큼 오염이 오르고, 오를 때마다 그 4분의 1만큼 감염 위험도 오릅니다(오염 +4 → 감염 위험 +1). 감염 위험이 100%가 되면 부상 100%와 같이 기록이 끝납니다. 은신처에 처음 도착하면 줄어들고, 휴식으로도 회복할 수 있지만 기한을 씁니다.",
  },
  {
    key: "fatal",
    label: "치명·조우 손실·기록 끝",
    chips: [],
    short: "",
    body: () => `교전 카드의 「실패하면 치명 N%」는 실패했을 때 그 확률로 치명 판정이 나온다는 뜻입니다. ${FATAL_LOSS_RECORD_RULE}`,
  },
  {
    key: "stamina",
    label: "기력",
    chips: [],
    short: "",
    body: () => "교전 카드와 무리한 행동을 쓸 때 줄어듭니다. 손패에서 성공률이 가장 낮은 카드보다 4%p 넘게 높은 카드는 성공해도 기력이 더 듭니다(카드에 「성공해도 기력 −N」, 그 위로 약 3%p마다 1, 6부터는 10%p마다 1, 많아야 8, 기력이 40 아래로 내려가면 줄어 10 이하에서는 없습니다). 가장 낮은 카드는 추가 비용이 없습니다. 「성공해도 기력 −N」은 기본 비용과 추가 비용을 합친 값입니다. 0이 되면 탈진해서 쓸 수 있는 카드가 줄어듭니다. 교전 중 숨 고르기, 은신처 휴식, 장이 바뀔 때의 하룻밤으로 회복합니다.",
  },
];
