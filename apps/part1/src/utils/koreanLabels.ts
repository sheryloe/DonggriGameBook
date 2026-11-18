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
