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
  "route.current": "지나는 길",
};

const ROUTE_VALUE_LABELS: Record<string, string> = {
  force: "강행", careful: "신중", truth: "진실", control: "통제", compassion: "구조", rescue: "구조", underworld: "지하",
  silence: "침묵", pragmatic: "실리", lock: "통제 유지", bypass: "통제 회피", clean: "정식 거래", forge: "위조", service: "대피 통로",
  broker: "복구 거래", dongjak_fast: "빠른 동작선", dongjak_safe: "안전 동작선", suseo_rail: "수서 철로", pangyo_delivery_tunnel: "판교 배송 터널",
};

export function routeAxisLabel(key: string): string | null {
  return ROUTE_AXIS_LABELS[key] ?? null;
}

/** The moved routes as one clause. r296 (r295 evals B and C): 「구조 경로가 「구조」로 바뀌었다」 said one word twice; r270's 「구조 쪽으로」 read easier. Card, result, toast and map share it. */
export function routeShiftText(shifts: ReadonlyArray<{ after: unknown }>, ending = "기울었다"): string {
  return `경로가 ${shifts.map((shift) => routeValueLabel(shift.after)).join("·")} 쪽으로 ${ending}`;
}

export function routeValueLabel(value: unknown): string {
  if (value == null || value === "") return "아직 없음";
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
  return text.replace(/긴장(?=(?:이|가|은|는)?\s*[+-]?\d)/gu, "누적 부담").replace(/지하층 평판/gu, "아래층 평판").replace(/(연민|진실|통제|암시장|지하) 점수/gu, (_, axis: string) =>
    // r270: score, leaning and route are one word on screen, 「경로」, with the four names the map uses (연민 = 구조, 암시장·지하 = 거래).
    `${axis === "연민" ? "구조" : axis === "암시장" || axis === "지하" ? "거래" : axis} 경로`).replace(/정신력/gu, "판단력").replace(/진실 루트/gu, "진실 경로").replace(/부상 누적/gu, "부상").replace(/기력 여분/gu, "기력")
    // r275: 「노선」 of a choice is the same 「경로」. The five strings that name something else with it are said as what they are (a kept broadcast, the sluice way, the record office's standing); the rest take the word with its particle.
    .replace(/방송 노선, 진실·평판 변화/gu, "방송 여부, 진실 경로·평판 변화").replace(/수문 노선/gu, "수문으로 가는 길").replace(/진실·기록국 노선/gu, "진실 경로·기록국 평판").replace(/공개 노선·평판/gu, "진실 경로·평판").replace(/통제 또는 우회 노선이/gu, "통제 경로의 유지 또는 회피가")
    .replace(/연민 노선/gu, "구조 노선").replace(/노선 점수/gu, "경로 횟수").replace(/진실 공개 노선/gu, "진실 노선").replace(/노선(을|이|은|과|으로|도)?(?![가-힣])/gu, (_, particle?: string) => `경로${particle ? { 을: "를", 이: "가", 은: "는", 과: "와", 으로: "로", 도: "도" }[particle] : ""}`)
    .replace(/^잠긴 경로: /u, "잠긴 길: ")
    // r268: the stored record lines begin 「Day 3 새벽: …」; they are drawn with the clock's 「D3 새벽」.
    .replace(/^Day (?=\d+ )/u, "D");
}

/**
 * r234 (rubric 10/27): the one sentence that tells the two kinds of numbers apart. Facts: the chapter-5 ending table reads route.* values and flags only (no injury, infection, contamination or clock term), 부상·감염 위험 at 100% end the record
 * (HUD tooltip), 오염 raises 감염 위험 by a quarter, and the clock counts the deadlines. Long the first time it is opened in this browser, short afterwards.
 */
export const AXIS_VS_STAT_LONG = "결말은 경로(진실·통제·구조·거래)에 따라 갈립니다. 부상과 감염 위험은 100%가 되면 기록이 끝나는 수치입니다. 오염은 감염 위험을 올리고, 시간은 기한을 줄입니다.";
export const AXIS_VS_STAT_SHORT = "결말은 경로에 따라 갈립니다. 부상·감염 위험은 100%면 기록이 끝나고, 오염은 감염 위험을 올립니다.";
export const AXIS_VS_STAT_FIRST_MOVE_TAIL = "부상·감염 위험·오염·시간은 경로와 별개입니다.";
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
    short: "부상은 몸이 다친 정도이고 100%면 기록이 끝납니다. 「누적 부담」은 선택으로 쌓이는 수치입니다. 쉬어도 줄지 않고, 많이 쌓이면 결말이 달라질 수 있습니다.",
    body: ({ strainThreshold }) => `누적 부담은 카드의 「누적 부담 +N」만큼 쌓입니다. 몸의 부상과 따로 기록되며, 휴식·치료·물자로 줄지 않습니다. ${strainThreshold !== null
      ? `${strainThreshold} 이상이면 이 수치를 보는 결말의 조건 하나가 채워집니다. 그 결말에는 다른 조건도 있어서, 이 수치 하나로 결말이 정해지지는 않습니다. 지도 아래 띠에도 같은 수가 「누적 부담 N / ${strainThreshold}」로 표시됩니다.`
      : "결말에 필요한 수는 제5장 자료를 불러오면 이곳에 적힙니다."}`,
  },
  {
    key: "route",
    label: "경로",
    chips: ["진실 경로", "통제 경로", "구조 경로", "거래 경로"],
    short: "경로는 진실·통제·구조·거래 넷입니다. 카드에 「경로가 침묵 쪽으로 기운다」고 적혀 있으면 결말이 달라질 수 있습니다. 뒤에 고른 카드가 다시 바꿀 수 있습니다.",
    body: () => "경로는 진실·통제·구조·거래 넷이고, 넷이 어떻게 정해졌는지에 따라 결말이 갈립니다. 진실 경로는 「진실」이나 「침묵」, 통제 경로는 「통제 유지」나 「통제 회피」로 정해집니다. 결말 글의 「우회 회선」은 「통제 회피」를 고른 자리에서 나옵니다. 뒤에 고른 카드가 다시 바꿀 수 있습니다. 「노리는 길」은 닿고 싶은 결말 하나를 골라 둔 것입니다. 지금 경로는 지도에서 볼 수 있고, 「진실 경로 +1」의 뜻은 설정에 있습니다.",
  },
  {
    key: "pressure",
    label: "압박",
    chips: [],
    short: "",
    body: () => "교전에서 감염체가 얼마나 가까이 왔는지 보여 주는 막대입니다. 압박이 0%가 되면 이탈해 교전이 끝납니다. 카드의 「→ 이탈」은 성공하면 바로 끝난다는 뜻이고, 「→ 이탈 가능」은 압박이 0%까지 내려가면 끝난다는 뜻입니다. 「잘 듣는다」는 위협의 다음 움직임에 맞는 카드로, 성공하면 압박이 더 줄고 실패해도 덜 다칩니다. 카드가 실패하거나 숨을 고르는 동안에는 올라갑니다.",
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
    body: () => `교전 카드의 「치명 N% (부분도 M%)」는 실패했을 때 N%, 부분 성공이어도 M% 확률로 치명 판정이 나온다는 뜻입니다. 접힌 카드에는 위험할 때만 적고, 나머지는 「수치 펼치기」에 있습니다. ${FATAL_LOSS_RECORD_RULE}`,
  },
  {
    key: "stamina",
    label: "기력",
    chips: [],
    short: "",
    body: () => "교전 카드와 무리한 행동을 쓸 때 줄어듭니다. 손패에서 성공률이 가장 낮은 카드보다 4%p 넘게 높은 카드는 성공해도 기력이 더 듭니다(카드에 「기력 −N」, 그 위로 약 3%p마다 1, 6부터는 10%p마다 1, 많아야 8, 기력이 40 아래로 내려가면 줄어 10 이하에서는 없습니다). 가장 낮은 카드는 추가 비용이 없습니다. 「기력 −N」은 성공해도 드는 기력이고, 기본 비용과 추가 비용을 합친 값입니다. 0이 되면 탈진해서 쓸 수 있는 카드가 줄어듭니다. 교전 중 숨 고르기, 은신처 휴식, 장이 바뀔 때의 하룻밤으로 회복합니다.",
  },
];
