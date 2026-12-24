import { CHAPTER_HABITS, DEFAULT_HABIT, ENCOUNTER_PATTERNS, THREAT_MOVES, type BossProfile, type EncounterPattern, type LoadoutBonus, type PatternTag, type ThreatMove } from "./encounterPatterns";
export { THREAT_MOVES, type ThreatMove } from "./encounterPatterns";
import type { Item } from "../types/game";
import { exactSacrificeCandidate, resolveRuntimeLoadout } from "./inventoryResourceSafety";

export const BASE_OBSERVATION_PATTERN_IDS = ["watch_cycle", "listen_direction"] as const;
const BASE_OBSERVATION_PATTERN_SET = new Set<string>(BASE_OBSERVATION_PATTERN_IDS);

type InventoryEntry = { item_id: string; quantity: number };
export type PatternOutcome = "success" | "partial" | "failure";
export const BOUNDED_RECOVERY_STAMINA = 15;

type ExposureStat = "injury" | "infection" | "contamination" | "noise" | "mental" | "stamina";

export interface EncounterResolutionContext {
  chapterId: string | null;
  enemyGroupId: string;
  isBoss: boolean;
  isHumanThreat: boolean;
  observedBonus: number;
  noise: number;
  pressurePercent: number;
  injury: number;
  infection: number;
  loadout: LoadoutBonus;
  /** WI-187: current stamina; when it is 0 the exhaustion rule applies. Optional so contract fixtures stay valid. */
  stamina?: number;
  /** r221: how many times each card has already been resolved in this encounter (card id -> count). Optional so contract fixtures stay valid. */
  usedPatterns?: Readonly<Record<string, number>>;
  /** r237: the lowest success chance among the cards of the hand the player can press (see handSureFloor). When it is set the certainty price is measured from it; without it the old fixed line applies (contract fixtures stay valid). */
  sureFloor?: number | null;
}

/**
 * r222 (USER-20261128-P1-R222-EVAL-GAPS, rubric 17/21/20): each boss has a second move. Once its distance is down to SECOND_PHASE_PERCENT the boss has got used to the response that
 * opened it (its own weakness cards lose odds and distance), and a different kind of card is what lands. The kind differs per boss, so the five fights are not one "read, then weak point" solution.
 * The odds, the card face and the applied result all come from these functions (the same path as the repeat rule below).
 */
export const SECOND_PHASE_PERCENT = 55;
export const SECOND_PHASE_WEAKNESS_CHANCE_PENALTY = 0.1;
export const SECOND_PHASE_WEAKNESS_RELIEF = 0.55;
export const SECOND_PHASE_MOVE_CHANCE_BONUS = 0.12;
export const BOSS_SECOND_MOVE: Readonly<Record<BossProfile, { tag: PatternTag; label: string }>> = {
  editing: { tag: "utility", label: "도구·빛으로 장면을 끊는 유인" },
  listening: { tag: "water", label: "물소리로 덮는 대응" },
  glass: { tag: "barrier", label: "빛길을 막는 차단" },
  picker: { tag: "stealth", label: "몸을 숨기는 은신" },
  mirror: { tag: "retreat", label: "거리를 벌리는 이탈" },
};
/** The boss profile of this fight, or null for an ordinary one. */
export function encounterBossProfile(context: { chapterId: string | null; enemyGroupId?: string; isBoss?: boolean }): BossProfile | null {
  return context.isBoss ? bossProfileForContext(context.chapterId, `${context.chapterId ?? ""} ${context.enemyGroupId ?? ""}`.toLowerCase()) : null;
}
export function inBossSecondPhase(context: { isBoss?: boolean; pressurePercent: number }): boolean {
  return Boolean(context.isBoss) && context.pressurePercent <= SECOND_PHASE_PERCENT;
}
/** r284: in a boss's second half the kind of card that lands now is worth what answering the announced move is worth (distance and a lighter miss), not only the odds. */
export function bossSecondMoveCard(pattern: EncounterPattern, context: { chapterId: string | null; enemyGroupId?: string; isBoss?: boolean; pressurePercent: number }): boolean {
  const profile = encounterBossProfile(context);
  return profile !== null && inBossSecondPhase(context) && pattern.bossProfile !== profile && pattern.tags.includes(BOSS_SECOND_MOVE[profile].tag);
}
/** r222: the line a boss card shows in the second half — what stopped working and what lands now (null when this card is neither). */
export function bossSecondPhaseNote(pattern: EncounterPattern, context: { chapterId: string | null; enemyGroupId?: string; isBoss?: boolean; pressurePercent: number }): string | null {
  const profile = encounterBossProfile(context);
  if (!profile || !inBossSecondPhase(context)) return null;
  if (pattern.bossProfile === profile) return "후반 · 보스가 이 대응에 익숙해졌다 · 성공률 -10%p · 압박은 55%만 줄어든다";
  if (pattern.tags.includes(BOSS_SECOND_MOVE[profile].tag)) return `후반 · ${BOSS_SECOND_MOVE[profile].label}이 먹힌다 · 성공률 +12%p · ${THREAT_MOVE_WORTH}`;
  return null;
}

/**
 * r222 (rubric 20): noise had no price once it reached 96 (the odds term stops there). Past that every point of noise makes a failed card hurt more,
 * and a tired body (stamina under STAMINA_TIRED_BELOW) loses odds on the heavy cards (stamina cost of STAMINA_HEAVY_COST or more).
 */
/** r222 (rubric 21): a boss's failed card costs more (injury and infection x this) so a first-time player's boss win rate is not 97-99%. */
export const BOSS_EXPOSURE_FACTOR = 1.4;
/** r222 (rubric 21): a failed or partial card in a boss fight is this much more likely to be the last one (fatal severity x this). */
export const BOSS_FATAL_SEVERITY_FACTOR = 2.5;
export const NOISE_ODDS_CAP_AT = 96;
export const NOISE_FAILURE_INJURY_STEP = 0.004;
export const NOISE_FAILURE_INJURY_CAP = 0.4;
export const STAMINA_TIRED_BELOW = 60;
export const STAMINA_HEAVY_COST = 5;
export const STAMINA_TIRED_DIVISOR = 250;
export const STAMINA_TIRED_CAP = 0.1;
export function noiseInjuryFactor(noise: number): number {
  return 1 + Math.min(NOISE_FAILURE_INJURY_CAP, Math.max(0, noise - NOISE_ODDS_CAP_AT) * NOISE_FAILURE_INJURY_STEP);
}
export function tiredChancePenalty(pattern: EncounterPattern, stamina: number | undefined): number {
  if (stamina === undefined || stamina <= 0 || pattern.staminaCost < STAMINA_HEAVY_COST) return 0;
  return Math.min(STAMINA_TIRED_CAP, Math.max(0, STAMINA_TIRED_BELOW - stamina) / STAMINA_TIRED_DIVISOR);
}

/**
 * r221 (rubric 17/18): a threat gets used to a response. Using the same card again in one encounter costs odds
 * (REPEAT_CHANCE_STEP per earlier use, at most REPEAT_CHANCE_CAP) and shortens the distance it wins
 * (relief factor below). A card that only reads the enemy (observedAfterUse) gives its benefit once: used again it
 * barely moves the distance. At stamina 0 nothing is reduced, so the zero-cost fallback card can still end a fight.
 * The chance, the preview and the applied result all come from these functions, so the card face is the rule.
 */
/** r221: the odds fall with the pressure by pressurePercent / this (650 before r221: -15 points at the start of every fight, -12 now). */
export const PRESSURE_CHANCE_DIVISOR = 850;
/** Every card's odds start this much higher. r283 raised it from 0.06: answering the move pays in distance and in a lighter failure now, not in 16 points of odds. */
export const ENCOUNTER_BASE_BONUS = 0.12;
export const REPEAT_CHANCE_STEP = 0.08;
export const REPEAT_CHANCE_CAP = 0.16;
export const REPEAT_RELIEF_STEP = 0.25;
export const REPEAT_RELIEF_FLOOR = 0.5;
export const READ_REPEAT_RELIEF = 0.4;
/** r221: after this many cards in one encounter the threat's rhythm is read whether or not a read card landed (its weak point opens and every card gets the read bonus), so a failed read cannot stall a fight. */
export const READ_BY_ROUNDS = 3;
export function encounterReadByRounds(usedPatterns: Readonly<Record<string, number>> | undefined): boolean {
  return Object.values(usedPatterns ?? {}).reduce((sum, count) => sum + Number(count || 0), 0) >= READ_BY_ROUNDS;
}
/** The first time one of the two base observation cards lands it shows the threat's rhythm and closes the distance by this factor more (a boss weakness card keeps its own relief on its first use). */
export const READ_FIRST_RELIEF = 1.35;
export function patternRepeatUses(pattern: EncounterPattern, context: { usedPatterns?: Readonly<Record<string, number>>; stamina?: number }): number {
  if (isExhausted(context.stamina)) return 0;
  return Math.max(0, Math.floor(Number(context.usedPatterns?.[pattern.id] ?? 0)) || 0);
}
/** The chance bonus every card gets once a read card has landed (BattleScreen used the literal 0.12 before r221). */
export const OBSERVED_CHANCE_BONUS = 0.12;
/** r221: the card-face line for a card that has already been used in this encounter (null when nothing is reduced). Same constants as the odds and the distance. */
export function repeatNote(pattern: EncounterPattern, uses: number, exhausted = false): string | null {
  if (uses <= 0 || exhausted) return null;
  const drop = Math.round(Math.min(REPEAT_CHANCE_CAP, uses * REPEAT_CHANCE_STEP) * 100);
  const factor = Math.round(repeatReliefFactor(pattern, uses) * 100);
  return `이번 교전에서 ${uses}번 썼습니다 · 성공률 -${drop}%p · 압박은 ${factor}%만 줄어듭니다`;
}
/** r222 (rubric 17/23): the one line the folded card shows for a card already used in this encounter (same constants as the odds and the distance; the odds on the face already include the read bonus). */
export function repeatShortNote(pattern: EncounterPattern, uses: number, observed: boolean, exhausted = false): string | null {
  if (uses <= 0 || exhausted) return null;
  const drop = Math.round(Math.min(REPEAT_CHANCE_CAP, uses * REPEAT_CHANCE_STEP) * 100);
  const factor = Math.round(repeatReliefFactor(pattern, uses) * 100);
  return `되풀이 ${uses}번 · 성공 -${drop}%p · 압박 ${factor}%만${observed ? " (읽은 뒤 +12%p는 이미 반영)" : ""}`;
}
export function repeatReliefFactor(pattern: EncounterPattern, uses: number): number {
  if (uses <= 0) return BASE_OBSERVATION_PATTERN_SET.has(pattern.id) ? READ_FIRST_RELIEF : 1;
  if (pattern.observedAfterUse) return READ_REPEAT_RELIEF;
  return Math.max(REPEAT_RELIEF_FLOOR, 1 - REPEAT_RELIEF_STEP * uses);
}

/**
 * r225: a reason to pick a different card every round. The threat makes one move per card the player has pressed (the chapter's CHAPTER_HABITS order, from a start that depends on the fight)
 * and the move is announced before the card is chosen, together with the next one. Nothing is rolled: the move comes from the fight's own name and the number of cards already pressed
 * (usedPatterns, which the save carries), so the odds, the card face, the auto run and a reload all see the same move.
 * r283: the card that answers the move wins THREAT_MOVE_RELIEF times the distance and its miss costs THREAT_MOVE_EXPOSURE of the injury and infection. The 16 points of odds it used to get
 * made it the highest number of the hand as well, so nobody had to read the move.
 */
export const THREAT_MOVE_RELIEF = 1.35;
export const THREAT_MOVE_EXPOSURE = 0.5;
/** The fatal share of that miss: a player who answered the move should not lose more fights than one who only took the best odds. */
export const THREAT_MOVE_FATAL = 0.25;
/** r283: the odds have a price inside the numbers on the card. Around CHANCE_TRADE_AT a card keeps its table values; above it a success wins less distance and a miss hurts more, below it the other way round. */
export const CHANCE_TRADE_AT = 0.6;
export const CHANCE_RELIEF_SLOPE = 1;
export const CHANCE_RELIEF_RANGE: readonly [number, number] = [0.7, 1.35];
export const CHANCE_EXPOSURE_SLOPE = 2;
export const CHANCE_EXPOSURE_RANGE: readonly [number, number] = [0.5, 1.4];
const within = (value: number, [low, high]: readonly [number, number]) => Math.max(low, Math.min(high, value));
export function chanceReliefFactor(chance: number): number {
  return within(1 - (chance - CHANCE_TRADE_AT) * CHANCE_RELIEF_SLOPE, CHANCE_RELIEF_RANGE);
}
export function chanceExposureFactor(chance: number): number {
  return within(1 + (chance - CHANCE_TRADE_AT) * CHANCE_EXPOSURE_SLOPE, CHANCE_EXPOSURE_RANGE);
}
/** What answering the move is worth, for the card, the hover title and the screen reader (one source: the constants above). */
export const THREAT_MOVE_WORTH = `성공하면 압박이 ${Math.round((THREAT_MOVE_RELIEF - 1) * 100)}% 더 줄고, 실패해도 부상·감염이 ${Math.round((1 - THREAT_MOVE_EXPOSURE) * 100)}% 적다`;
/** r295: the most pressure one card takes off a boss, so no boss ends on its first card (r290 simulator: up to 18.5% of chapter 4 bosses did). */
export const BOSS_RELIEF_CAP = 56;
const habitOf = (chapterId: string | null): readonly ThreatMove[] => CHAPTER_HABITS[chapterId ?? ""] ?? DEFAULT_HABIT;
export function encounterCardsPressed(usedPatterns: Readonly<Record<string, number>> | undefined): number {
  return Object.values(usedPatterns ?? {}).reduce((sum, count) => sum + Math.max(0, Math.floor(Number(count) || 0)), 0);
}
/** The threat's move for the card about to be pressed (ahead = 1: the move after it). */
export function threatMoveFor(context: { chapterId: string | null; enemyGroupId?: string; usedPatterns?: Readonly<Record<string, number>> }, ahead = 0): ThreatMove {
  const seed = [...`${context.chapterId ?? ""}:${context.enemyGroupId ?? ""}`].reduce((sum, character) => sum + (character.codePointAt(0) ?? 0), 0);
  const habit = habitOf(context.chapterId);
  return habit[(seed + encounterCardsPressed(context.usedPatterns) + ahead) % habit.length];
}
export function threatMoveAnswered(pattern: EncounterPattern, move: ThreatMove): boolean {
  return pattern.tags.some((tag) => THREAT_MOVES[move].tags.includes(tag));
}
/** The one line above the hand: this move and the one after the next card (kept short: it sits on the first screen). */
export function threatMoveLine(context: { chapterId: string | null; enemyGroupId?: string; usedPatterns?: Readonly<Record<string, number>> }): string {
  return `위협 움직임: ${THREAT_MOVES[threatMoveFor(context)].label} → 다음 ${THREAT_MOVES[threatMoveFor(context, 1)].label}`;
}
/** What the line's hover title and the screen reader say: which cards answer this move and what that is worth. */
export function threatMoveExplain(context: { chapterId: string | null; enemyGroupId?: string; usedPatterns?: Readonly<Record<string, number>> }): string {
  const now = THREAT_MOVES[threatMoveFor(context)];
  return `이 장의 위협은 카드를 한 장 낼 때마다 ${habitOf(context.chapterId).map((move) => THREAT_MOVES[move].label).join(" → ")} 순으로 움직입니다. 지금은 ${now.label}: ${now.answers}가 잘 듣습니다(${THREAT_MOVE_WORTH}).`;
}
/** The chip on a card that answers this round's move (null when it does not). */
export function threatMoveCardNote(pattern: EncounterPattern, context: { chapterId: string | null; enemyGroupId?: string; usedPatterns?: Readonly<Record<string, number>> }): string | null {
  const move = threatMoveFor(context);
  return threatMoveAnswered(pattern, move) ? `${THREAT_MOVES[move].label}에 맞는 카드 · ${THREAT_MOVE_WORTH}` : null;
}

/**
 * r225 held the first card of an ordinary fight to FIRST_CARD_RELIEF_CAP (22), so every ordinary fight took at least two presses (simulator mean 2.33, one press 0%).
 * r236 (USER-20261204-P1-R236-EVENT-CARDS-BATTLE-RULES, rubric 18): the cap is gone. A first card that opens the whole distance closes the fight (simulator FIRST hand run, ordinary one press 0% -> 34.6%, ordinary mean 2.29 -> 1.89 presses); the
 * threat's announced move (threatMoveAnswered) is still what makes one card better than another in each round.
 */

/**
 * r236 (USER-20261204-P1-R236-EVENT-CARDS-BATTLE-RULES, rubric 17/20): the surest card is not free. A card whose success chance is above SURE_PRICE_FROM leaves a trace even when it works:
 * its success costs extra stamina (SURE_PRICE_PER_POINT points per 1.00 of chance above the line, at most SURE_PRICE_CAP): getting the sure thing exactly right takes focus. The price is part of the card's own success result (statDeltas),
 * so the card face, the preview, the applied result, the settlement and the auto run all read the same number. Stamina is an existing gauge that a night between chapters and the rests give back (the price is a per-chapter pressure,
 * it does not pile up the way noise would), and a tired body already loses odds on the heavy cards (tiredChancePenalty). The surest card of a hand is no longer the free answer: simulator, random hands, share of hands where the highest-odds card
 * is also the lowest expected-harm card 70.5% -> 56.3% (F:/temp/r236/out/hands_*.json). A medical card does not pay it (it is the card that mends).
 */
export const SURE_PRICE_FROM = 0.4;
export const SURE_PRICE_PER_POINT = 30;
export const SURE_PRICE_CAP = 8;
/** r239 (rubric 17): the price ran into its cap 22 points above the hand's line, so an 83% card and a 67% card of one hand both cost 7 and the 67% card was simply worse. Up to SURE_PRICE_KNEE the price climbs as before (SURE_PRICE_PER_POINT),
 *  above it at SURE_PRICE_SLOW_PER_POINT, and the cap is one higher: 20 points above the line cost 6, 30 cost 7, 40 and more cost 8 (r238: 6, 7, 7). Random hands (3,000, seed 30): priced cards standing at the cap 27.5% -> 7.8%, mean price per card 2.57 -> 2.57. */
export const SURE_PRICE_KNEE = 6;
export const SURE_PRICE_SLOW_PER_POINT = 10;
/** r237: inside a hand the price is measured from its lowest-odds card: that card, and any card within this band above it, is free (a hand always has a card with no price). */
export const SURE_PRICE_BAND = 0.04;
export const SURE_PRICE_TAPER_FULL = 40;
export const SURE_PRICE_TAPER_NONE = 10;
export const SURE_PRICE = { stat: "stamina" as ExposureStat, sign: -1 };
export function surePricePoints(pattern: EncounterPattern, chance: number, floor?: number | null, stamina?: number): number {
  if (pattern.tags.includes("medical") || floor === null) return 0;
  const line = floor === undefined ? SURE_PRICE_FROM : Math.max(SURE_PRICE_FROM, floor + SURE_PRICE_BAND);
  const over = Math.max(0, chance - line);
  const steep = over * SURE_PRICE_PER_POINT;
  const raw = Math.min(SURE_PRICE_CAP, steep <= SURE_PRICE_KNEE ? steep : SURE_PRICE_KNEE + (over - SURE_PRICE_KNEE / SURE_PRICE_PER_POINT) * SURE_PRICE_SLOW_PER_POINT);
  // r237: a worn-down body is not charged on top (the price tapers to nothing between SURE_PRICE_TAPER_FULL and SURE_PRICE_TAPER_NONE stamina), so the price is a pressure on the way down, not a spiral at the bottom.
  const taper = stamina === undefined ? 1 : Math.max(0, Math.min(1, (stamina - SURE_PRICE_TAPER_NONE) / (SURE_PRICE_TAPER_FULL - SURE_PRICE_TAPER_NONE)));
  return Math.max(0, Math.round(raw * taper));
}
/** r237: the floor of a hand: the lowest success chance among the cards that can be pressed (medical cards never pay, so they do not set the floor). Null when the hand has nothing to compare (then nothing pays). */
export function handSureFloor(patterns: readonly EncounterPattern[], context: EncounterResolutionContext): number | null {
  const chances = patterns.filter((pattern) => canAffordEncounterPattern(pattern, context.stamina ?? 100) && !pattern.tags.includes("medical")).map((pattern) => resolvePatternChance(pattern, context));
  return chances.length >= 2 ? Math.min(...chances) : null;
}
export function surePriceDeltas(pattern: EncounterPattern, chance: number, floor?: number | null, stamina?: number): Partial<Record<ExposureStat, number>> {
  const points = surePricePoints(pattern, chance, floor, stamina);
  return points > 0 ? { [SURE_PRICE.stat]: SURE_PRICE.sign * points } : {};
}

/**
 * r259: in the first two chapters a missed read in an ordinary fight hurts less. The two base observation cards lead the first hand, and watch_cycle's failure was +33 injury / +17 infection
 * beside +3..5 on the other cards, so a new player's first press could cost a third of the gauge. Injury and infection of their failed or partial result are multiplied by this
 * (watch_cycle failure: CH01 +17 / +8, CH02 +25 / +12). Bosses and chapters 3-5 keep the full price; the fatal severity and noise are untouched.
 * r266 (review S4): the factor is applied to the pattern's raw exposure with Math.ceil, before `exposureDeltas` scales it (injury ×0.55 rounded, infection ×0.32 rounded).
 * r283: the raw exposure of watch_cycle went from 60 / 52 to 42 / 34 (listen_direction 23 / 41 to 24 / 30), because the odds now carry their own price (chanceExposureFactor).
 */
export const EARLY_READ_EXPOSURE_FACTOR: Readonly<Record<string, number>> = { CH01: 0.5, CH02: 0.75 };

/**
 * r259: noise could only be taken off by resting. A card that hides (stealth tag, not a boss weakness card) now takes some off when it succeeds; the long-odds ones
 * (base chance under QUIET_LONG_ODDS_UNDER) take off more, so the quiet card is a choice against the surest card of the hand. It never takes off more than there is.
 * It is part of the success statDeltas, so the card face, the applied result and the settlement read the same number.
 */
export const QUIET_NOISE_RELIEF = 2;
export const QUIET_LONG_ODDS_NOISE_RELIEF = 5;
export const QUIET_LONG_ODDS_UNDER = 0.6;
export function quietNoiseRelief(pattern: EncounterPattern, noise: number): number {
  if (!pattern.tags.includes("stealth") || pattern.bossProfile) return 0;
  return Math.min(Math.max(0, noise || 0), pattern.baseChance < QUIET_LONG_ODDS_UNDER ? QUIET_LONG_ODDS_NOISE_RELIEF : QUIET_NOISE_RELIEF);
}

/** WI-187 (C-20): stamina 0 is a real cost — worse odds and heavier exposure — while listen_direction stays the zero-cost fallback. */
export const EXHAUSTION_CHANCE_PENALTY = 0.1;
export const EXHAUSTION_EXPOSURE_MULTIPLIER = 1.5;
export const EXHAUSTION_NOTE = "[탈진] 기력이 바닥나 몸이 반 박자 늦게 반응했다.";
export function isExhausted(stamina: number | undefined): boolean {
  return stamina !== undefined && Math.max(0, Number(stamina) || 0) <= 0;
}

export interface EncounterResolution {
  patternId: string;
  outcome: PatternOutcome;
  chance: number;
  pressureRelief: number;
  baseStaminaCost: number;
  exposure: EncounterPattern["failExposure"] | null;
  exposureStatDeltas: Partial<Record<ExposureStat, number>>;
  stateOutcome: EncounterPatternStateOutcome;
  statDeltas: Partial<Record<ExposureStat, number>>;
  consumeSacrifice: boolean;
  consumeAmmo: boolean;
  consumeMedical: boolean;
  bossProfile: BossProfile | null;
  bossNote: string | null;
  exhausted: boolean;
  fatalChance: number;
  fatal: boolean;
}

export interface EncounterOutcomePreview {
  outcome: PatternOutcome;
  pressureRelief: [number, number];
  exposureStatDeltas: Partial<Record<ExposureStat, number>>;
  stateOutcome: EncounterPatternStateOutcome;
  statDeltas: Partial<Record<ExposureStat, number>>;
  bossProfile: BossProfile | null;
  bossNote: string | null;
  fatalChance: number;
}

export interface EncounterPatternPreview {
  patternId: string;
  chance: number;
  baseStaminaCost: number;
  success: EncounterOutcomePreview;
  partial: EncounterOutcomePreview;
  failure: EncounterOutcomePreview;
}

export interface EncounterPatternStateOutcome {
  statDeltas: Partial<Record<"injury" | "infection" | "contamination", number>>;
  consumeSacrifice: boolean;
}

export function chapterEncounterHint(chapterId: string | null): string {
  switch (chapterId) {
    case "CH01": return "폐방송동의 스피커가 낮게 끓는다. 잡음이 커질수록 침식자의 고개도 같은 방향으로 기운다.";
    case "CH02": return "발목 아래 검은 물이 길을 바꾼다. 멀리서 천막 끈과 쇠사슬이 같은 박자로 흔들린다.";
    case "CH03": return "깨진 유리 사이로 바람이 들어온다. 반사된 그림자가 실제 몸보다 먼저 움직인다.";
    case "CH04": return "멈춘 컨베이어가 낮게 운다. 묶인 상자와 열린 레일 사이에서 길이 갈라진다.";
    case "CH05": return "서버 랙의 냉각음이 바닥을 타고 오른다. 감시선은 불빛보다 늦게, 그러나 끝까지 따라온다.";
    default: return "소리가 먼저 닿고, 몸은 그 다음에 따라온다.";
  }
}

export function clampChance(value: number): number {
  return Math.max(0.06, Math.min(0.94, value));
}

export function chancePercent(value: number): number {
  return Math.round(clampChance(value) * 100);
}

export function randomInt([min, max]: [number, number]): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}

export function survivalLoadoutBonus(inventory: InventoryEntry[], itemLookup: (itemId: string) => Item | undefined = () => undefined, equippedItems?: Record<string, string>): LoadoutBonus {
  const exact = resolveRuntimeLoadout(inventory, itemLookup, equippedItems);
  const sacrifice = exactSacrificeCandidate(inventory, itemLookup);
  return {
    weaponChance: exact.mainHand?.chanceBonus ?? 0,
    armorReduction: exact.armorReduction,
    utilityChance: exact.utilityChance,
    medicalChance: exact.medicalChance,
    medicalItemId: exact.medicalItemId ?? undefined,
    medicalItemLabel: exact.medicalItemLabel ?? undefined,
    sacrificeItemId: sacrifice?.itemId,
    sacrificeItemLabel: sacrifice?.label,
    mainHandItemId: exact.mainHand?.itemId,
    mainHandAmmoItemId: exact.mainHand?.ammoItemId,
    labels: exact.labels,
  };
}

export function bossProfileForContext(chapterId: string | null, contextKey: string): BossProfile | null {
  if (chapterId === "CH01" && /boss|editing|broadcast/u.test(contextKey)) return "editing";
  if (chapterId === "CH02" && /boss|sluice|cheongeum/u.test(contextKey)) return "listening";
  if (chapterId === "CH03" && /boss|garden|vista/u.test(contextKey)) return "glass";
  if (chapterId === "CH04" && /boss|picker/u.test(contextKey)) return "picker";
  if (chapterId === "CH05" && /boss|mirror|lines/u.test(contextKey)) return "mirror";
  return null;
}

export function bossRuleLabel(chapterId: string | null, enemyGroupId: string): string | null {
  const profile = bossProfileForContext(chapterId, `${chapterId ?? ""} ${enemyGroupId}`.toLowerCase());
  if (profile === "editing") return "편집괴: 관찰로 끊긴 장면을 먼저 맞춰야 한다";
  if (profile === "listening") return "청음낭: 소리가 커질수록 실패 노출이 깊어진다";
  if (profile === "glass") return "유리정원: 빛을 접어야 반사체가 늦게 따라온다";
  if (profile === "picker") return "피커: 레일과 문을 막아 집게선을 늦춘다";
  if (profile === "mirror") return "미러 회선: 감시선의 사각으로만 빠져나갈 수 있다";
  return null;
}

function contextMatches(pattern: EncounterPattern, contextKey: string): boolean {
  return !pattern.contextIncludes?.length || pattern.contextIncludes.some((token) => contextKey.includes(token));
}

function patternChapterWeight(pattern: EncounterPattern, chapterId: string | null, frameTone: string, contextKey: string): number {
  let weight = pattern.weight;
  const profile = bossProfileForContext(chapterId, contextKey);
  if (pattern.bossProfile && pattern.bossProfile === profile && contextMatches(pattern, contextKey)) weight += 18;
  if (pattern.contextIncludes?.some((token) => contextKey.includes(token))) weight += 6;
  if (chapterId === "CH01" && (pattern.id === "freeze_under_static" || pattern.id === "drip_timing")) weight += 6;
  if (chapterId === "CH02" && pattern.tags.includes("water")) weight += 8;
  if (chapterId === "CH03" && (pattern.tags.includes("light") || pattern.id === "service_duct")) weight += 5;
  if (chapterId === "CH04" && (pattern.tags.includes("barrier") || pattern.id === "shelf_block")) weight += 6;
  if (chapterId === "CH05" && (pattern.id === "freeze_under_static" || pattern.tags.includes("light"))) weight += 5;
  if (frameTone === "encounter" && pattern.tags.includes("observe")) weight += 2;
  return Math.max(1, weight);
}

function weightedPick<T>(items: T[], weightOf: (item: T) => number): T {
  const total = items.reduce((sum, item) => sum + weightOf(item), 0);
  let cursor = Math.random() * total;
  for (const item of items) {
    cursor -= weightOf(item);
    if (cursor <= 0) return item;
  }
  return items[items.length - 1];
}

function isIndoorContext(contextKey: string, chapterId: string | null): boolean {
  return chapterId === "CH03" || chapterId === "CH04" || chapterId === "CH05" || /hall|room|door|gate|concourse|building|server|logistics|office|station|floor|basement|interior|broadcast/u.test(contextKey);
}

function isPatternEligible(pattern: EncounterPattern, input: { chapterId: string | null; contextKey: string; injury: number; infection: number; loadout: LoadoutBonus }): boolean {
  const profile = bossProfileForContext(input.chapterId, input.contextKey);
  if (pattern.bossProfile && pattern.bossProfile !== profile) return false;
  if (pattern.contextIncludes?.length && !contextMatches(pattern, input.contextKey)) return false;
  if (pattern.id === "wrap_wound" && (input.loadout.medicalChance <= 0 || (input.injury < 8 && input.infection < 8))) return false;
  if (pattern.id === "sacrifice_pack" && !input.loadout.sacrificeItemId) return false;
  if ((pattern.id === "quiet_door" || pattern.id === "service_duct" || pattern.id === "shelf_block" || pattern.id === "call_and_lock") && !isIndoorContext(input.contextKey, input.chapterId)) return false;
  if (pattern.id === "water_cover_noise" && input.chapterId !== "CH02" && !/water|flood|drain|sluice|canal|river|market|wet/u.test(input.contextKey)) return false;
  if (pattern.id === "drip_timing" && input.chapterId !== "CH01" && input.chapterId !== "CH02" && !/water|flood|wet|basement/u.test(input.contextKey)) return false;
  if (pattern.id === "armor_push" && input.loadout.armorReduction <= 0) return false;
  return true;
}

export function eligibleEncounterPatterns(chapterId: string | null, isObserved: boolean, loadout: LoadoutBonus, contextKey: string, injury: number, infection: number): EncounterPattern[] {
  return ENCOUNTER_PATTERNS
    .filter((pattern) => BASE_OBSERVATION_PATTERN_SET.has(pattern.id) || isObserved || !pattern.observedAfterUse)
    .filter((pattern) => isPatternEligible(pattern, { chapterId, contextKey, injury, infection, loadout }));
}

export function encounterPatternStateOutcome(patternId: string, outcome: PatternOutcome): EncounterPatternStateOutcome {
  if (patternId === "wrap_wound" && outcome === "success") {
    return { statDeltas: { injury: -8, infection: -3, contamination: -3 }, consumeSacrifice: false };
  }
  if (patternId === "wrap_wound" && outcome === "partial") {
    return { statDeltas: { injury: -3, infection: -1, contamination: -1 }, consumeSacrifice: false };
  }
  return { statDeltas: {}, consumeSacrifice: patternId === "sacrifice_pack" && outcome !== "failure" };
}

export function pickEncounterPatterns(chapterId: string | null, frameTone: string, isObserved: boolean, loadout: LoadoutBonus, contextKey: string, injury: number, infection: number, bossSecondPhase = false, move?: ThreatMove): EncounterPattern[] {
  const selected: EncounterPattern[] = [];
  const profile = bossProfileForContext(chapterId, contextKey);
  const baseVisible = (pattern: EncounterPattern) => BASE_OBSERVATION_PATTERN_SET.has(pattern.id) || isObserved || !pattern.observedAfterUse;
  let pool = eligibleEncounterPatterns(chapterId, isObserved, loadout, contextKey, injury, infection);

  if (!isObserved) {
    const observationSeed = [...`${chapterId ?? ""}:${contextKey}`].reduce((sum, character) => sum + (character.codePointAt(0) ?? 0), 0);
    const observationId = BASE_OBSERVATION_PATTERN_IDS[observationSeed % BASE_OBSERVATION_PATTERN_IDS.length] ?? "watch_cycle";
    const observation = pool.find((pattern) => pattern.id === observationId);
    if (observation) selected.push(observation);
    pool = pool.filter((pattern) => !BASE_OBSERVATION_PATTERN_SET.has(pattern.id));
  }

  if (pool.length < 4) {
    const fallbackPool = ENCOUNTER_PATTERNS
      .filter(baseVisible)
      .filter((pattern) => !pattern.bossProfile)
      .filter((pattern) => isPatternEligible(pattern, { chapterId, contextKey, injury, infection, loadout }));
    pool = [...new Map([...pool, ...fallbackPool].map((pattern) => [pattern.id, pattern])).values()];
  }

  if (profile && isObserved) {
    const bossPool = pool.filter((pattern) => pattern.bossProfile === profile && contextMatches(pattern, contextKey));
    if (bossPool.length > 0) {
      const bossPick = weightedPick(bossPool, (pattern) => patternChapterWeight(pattern, chapterId, frameTone, contextKey) + 20);
      selected.push(bossPick);
      pool = pool.filter((pattern) => pattern.id !== bossPick.id);
    }
    // r222: in the boss's second half the hand always carries one card of the kind that lands now (when the pool has one).
    if (bossSecondPhase) {
      const moveTag = BOSS_SECOND_MOVE[profile].tag;
      const movePool = pool.filter((pattern) => pattern.tags.includes(moveTag) && pattern.bossProfile !== profile && !BASE_OBSERVATION_PATTERN_SET.has(pattern.id));
      if (movePool.length > 0) {
        const movePick = weightedPick(movePool, (pattern) => patternChapterWeight(pattern, chapterId, frameTone, contextKey));
        selected.push(movePick);
        pool = pool.filter((pattern) => pattern.id !== movePick.id);
      }
    }
  }

  // r283: the hand always holds one card that answers the announced move (when the pool has one).
  let answerDue = move !== undefined && !selected.some((pattern) => threatMoveAnswered(pattern, move));
  while (selected.length < 4 && pool.length > 0) {
    const answers = answerDue && move !== undefined ? pool.filter((pattern) => threatMoveAnswered(pattern, move)) : [];
    answerDue = false;
    const picked = weightedPick(answers.length > 0 ? answers : pool, (pattern) => {
      let weight = patternChapterWeight(pattern, chapterId, frameTone, contextKey);
      if (pattern.tags.includes("weapon")) weight += loadout.weaponChance > 0 ? 8 : -2;
      if (pattern.tags.includes("armor")) weight += loadout.armorReduction > 0 ? 8 : -2;
      if (pattern.tags.includes("utility")) weight += loadout.utilityChance > 0 ? 8 : 0;
      if (pattern.tags.includes("medical")) weight += loadout.medicalChance > 0 ? 8 : -1;
      return Math.max(1, weight);
    });
    selected.push(picked);
    pool = pool.filter((pattern) => pattern.id !== picked.id);
  }

  return selected;
}

/** r221: cards already used in this encounter go to the end of the hand (stable otherwise), so the first card on the screen is never the one that has just been used.
 */
export function orderOfferedPatterns<T extends { id: string }>(patterns: T[], usedPatterns: Readonly<Record<string, number>> | undefined): T[] {
  if (!usedPatterns) return patterns;
  const rank = (pattern: T) => (Number(usedPatterns[pattern.id] ?? 0) > 0 ? 1 : 0);
  return patterns.map((pattern, index) => ({ pattern, index })).sort((left, right) => rank(left.pattern) - rank(right.pattern) || left.index - right.index).map((row) => row.pattern);
}

export function canAffordEncounterPattern(pattern: EncounterPattern, stamina: number): boolean {
  return Math.max(0, Number(stamina) || 0) >= Math.max(0, pattern.staminaCost);
}

export function ensureAffordableEncounterPatterns(patterns: EncounterPattern[], stamina: number): EncounterPattern[] {
  if (patterns.some((pattern) => canAffordEncounterPattern(pattern, stamina))) return patterns;
  const fallback = ENCOUNTER_PATTERNS.find((pattern) => pattern.id === "listen_direction");
  if (!fallback) return patterns;
  const withoutFallback = patterns.filter((pattern) => pattern.id !== fallback.id);
  return [...withoutFallback.slice(0, 3), fallback];
}

/**
 * r238 (USER-20261204-P1-R238-STAMINA-BALANCE, rubric 20): getting away from a fight gives a breath back. The stamina returned is WIN_BREATHER_FRACTION of what is missing (rounded, nothing at full stamina), so a worn-down body gets more back than a fresh one
 * and the first fights of a chapter keep their price. BattleScreen.finishEncounter writes it into the stats before the settlement is read, so the settlement's 기력 row, the HUD and the event effects that follow all start from the same number. A lost fight gives nothing.
 */
// r239 (rubric 18/20): with the boss start lowered a run presses about 2.4 cards fewer and spends less stamina, so the share given back goes from 0.16 to 0.13 and the pressure stays where r238 left it (simulator, 18-fight route, driver rests: safe strategy chapter-5 entry 70.5 -> 71.5, chapter-entry p5 61 -> 61, runs touching stamina <= 5: 3.3% -> 1.1%).
export const WIN_BREATHER_FRACTION = 0.13;
export function winBreatherGain(stamina: number, maxStamina: number): number {
  const current = Number.isFinite(Number(stamina)) ? Math.max(0, Number(stamina)) : 0;
  const maximum = Number.isFinite(Number(maxStamina)) ? Math.max(current, Number(maxStamina)) : current;
  return Math.max(0, Math.round((maximum - current) * WIN_BREATHER_FRACTION));
}

export function boundedRecoveryGain(stamina: number, maxStamina: number, alreadyUsed: boolean): number {
  if (alreadyUsed) return 0;
  const current = Math.max(0, Number(stamina) || 0);
  const maximum = Math.max(current, Number(maxStamina) || 0);
  return Math.max(0, Math.min(BOUNDED_RECOVERY_STAMINA, maximum - current));
}

export function resolvePatternChance(pattern: EncounterPattern, input: { observedBonus: number; noise: number; pressurePercent: number; loadout: LoadoutBonus; chapterId: string | null; stamina?: number; usedPatterns?: Readonly<Record<string, number>>; isBoss?: boolean; enemyGroupId?: string }): number {
  let chance = pattern.baseChance + ENCOUNTER_BASE_BONUS + input.observedBonus - Math.min(0.16, input.noise / 600) - input.pressurePercent / PRESSURE_CHANCE_DIVISOR;
  if (isExhausted(input.stamina)) chance -= EXHAUSTION_CHANCE_PENALTY;
  chance -= Math.min(REPEAT_CHANCE_CAP, patternRepeatUses(pattern, input) * REPEAT_CHANCE_STEP);
  chance -= tiredChancePenalty(pattern, input.stamina);
  const secondProfile = encounterBossProfile(input);
  if (secondProfile && inBossSecondPhase(input)) {
    if (pattern.bossProfile === secondProfile) chance -= SECOND_PHASE_WEAKNESS_CHANCE_PENALTY;
    else if (pattern.tags.includes(BOSS_SECOND_MOVE[secondProfile].tag)) chance += SECOND_PHASE_MOVE_CHANCE_BONUS;
  }
  if (pattern.tags.includes("stealth")) chance += input.loadout.utilityChance * 0.6;
  if (pattern.tags.includes("utility")) chance += input.loadout.utilityChance;
  if (pattern.tags.includes("weapon")) chance += input.loadout.weaponChance;
  if (pattern.tags.includes("armor")) chance += input.loadout.armorReduction / 260;
  if (pattern.tags.includes("medical")) chance += input.loadout.medicalChance;
  if (pattern.tags.includes("water") && input.chapterId === "CH02") chance += 0.08;
  if (pattern.tags.includes("light") && input.chapterId === "CH03") chance += 0.06;
  if (pattern.tags.includes("barrier") && input.chapterId === "CH04") chance += 0.1;
  if (pattern.tags.includes("retreat") && input.chapterId === "CH05") chance += 0.08;
  if (pattern.bossProfile) {
    chance += 0.05;
    if (pattern.bossProfile === "editing" && pattern.tags.includes("observe")) chance += 0.07;
    if (pattern.bossProfile === "listening") chance += pattern.tags.includes("water") ? 0.1 : -Math.min(0.1, input.noise / 500);
    if (pattern.bossProfile === "glass") chance += pattern.tags.includes("light") ? 0.1 : -0.03;
    if (pattern.bossProfile === "picker") chance += pattern.tags.includes("barrier") ? 0.11 : -0.02;
    if (pattern.bossProfile === "mirror") chance += pattern.tags.includes("light") || pattern.tags.includes("stealth") ? 0.09 : -Math.min(0.08, input.pressurePercent / 900);
  }
  // Even a tired player with a noisy position can still make progress.
  return clampChance(Math.max(0.34, chance));
}

function normalizedRoll(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(0.999999999, value));
}

function rangedValue([min, max]: [number, number], roll: number): number {
  return min + Math.floor(normalizedRoll(roll) * (max - min + 1));
}

/** The roll band just above the success chance that counts as a partial result. */
export const PARTIAL_BAND = 0.18;

/** r219 (rubric 23): the chance of a partial result, from the same band the roll uses (outcomeForRoll), for the card. */
export function partialChancePercent(chance: number): number {
  return Math.round((Math.min(1, chance + PARTIAL_BAND) - chance) * 100);
}

function outcomeForRoll(chance: number, roll: number): PatternOutcome {
  const value = normalizedRoll(roll);
  if (value < chance) return "success";
  if (value < Math.min(1, chance + PARTIAL_BAND)) return "partial";
  return "failure";
}

/**
 * Gamer review 34/38 (2026-10-12): a failure used to lower the pressure a little too, so a bad pick still walked the
 * player out. A failure now closes the distance — a negative relief (pressure rises) — so bad picks make the encounter
 * longer while good ones end an ordinary fight in one or two moves.
 */
export const FAILURE_PRESSURE_RISE_BASE = 7;
export const FAILURE_PRESSURE_RISE_SCALE = 0.12;

function pressureReliefForOutcome(pattern: EncounterPattern, outcome: PatternOutcome, reliefRoll: number, repeatFactor = 1): number {
  if (outcome === "success") return repeatFactor === 1 ? rangedValue(pattern.relief, reliefRoll) : Math.max(4, Math.floor(rangedValue(pattern.relief, reliefRoll) * repeatFactor));
  if (outcome === "partial") return repeatFactor === 1 ? Math.max(6, Math.floor(rangedValue(pattern.relief, reliefRoll) * 0.48)) : Math.max(repeatFactor < 1 ? 3 : 6, Math.floor(rangedValue(pattern.relief, reliefRoll) * 0.48 * repeatFactor));
  return -(FAILURE_PRESSURE_RISE_BASE + Math.floor(pattern.relief[0] * FAILURE_PRESSURE_RISE_SCALE));
}

function scaledExposure(pattern: EncounterPattern, outcome: PatternOutcome): EncounterPattern["failExposure"] | null {
  if (outcome === "success") return null;
  if (outcome === "failure") return { ...pattern.failExposure };
  return {
    ...pattern.failExposure,
    injury: Math.ceil(pattern.failExposure.injury * 0.45),
    infection: Math.ceil(pattern.failExposure.infection * 0.45),
    noise: Math.ceil(pattern.failExposure.noise * 0.55),
    fatalSeverity: Math.ceil(pattern.failExposure.fatalSeverity * 0.5),
  };
}

function bossAdjustedExposure(
  pattern: EncounterPattern,
  context: EncounterResolutionContext,
  exposureInput: EncounterPattern["failExposure"] | null,
): { exposure: EncounterPattern["failExposure"] | null; profile: BossProfile | null; note: string | null } {
  if (!exposureInput || !context.isBoss) return { exposure: exposureInput, profile: null, note: null };
  const profile = pattern.bossProfile ?? bossProfileForContext(context.chapterId, `${context.chapterId ?? ""} ${context.enemyGroupId}`.toLowerCase());
  const exposure = { ...exposureInput };
  if (!profile) return { exposure, profile: null, note: null };

  if (profile === "editing" && !pattern.tags.includes("observe")) {
    exposure.noise += 2;
    exposure.mental = (exposure.mental ?? 0) - 4;
    exposure.fatalSeverity += 1;
    return { exposure, profile, note: "[편집괴 후유증] 틀린 박자가 머릿속에서 한 번 더 재생됐다." };
  }
  if (profile === "listening") {
    exposure.noise += context.noise > 120 ? 4 : context.noise > 70 ? 2 : 1;
    if (!pattern.tags.includes("water")) exposure.infection += 1;
    return { exposure, profile, note: "[청음낭 후유증] 물소리가 발목 아래에서 위치를 다시 불렀다." };
  }
  if (profile === "glass" && !pattern.tags.includes("light")) {
    exposure.injury += 3;
    exposure.mental = (exposure.mental ?? 0) - 2;
    return { exposure, profile, note: "[유리정원 후유증] 반사광이 늦게 꺾이며 어깨를 긁고 지나갔다." };
  }
  if (profile === "picker" && !pattern.tags.includes("barrier")) {
    exposure.injury += 4;
    exposure.stamina = (exposure.stamina ?? 0) - 4;
    exposure.fatalSeverity += 1;
    return { exposure, profile, note: "[피커 후유증] 막지 못한 집게선이 몸의 균형을 빼앗았다." };
  }
  if (profile === "mirror" && !(pattern.tags.includes("stealth") || pattern.tags.includes("signal"))) {
    exposure.infection += context.pressurePercent > 75 ? 5 : 3;
    exposure.noise += 3;
    exposure.mental = (exposure.mental ?? 0) - 4;
    return { exposure, profile, note: "[미러 회선 후유증] 네 그림자가 다음 화면에 한 박자 늦게 남았다." };
  }
  return { exposure, profile, note: null };
}

function exhaustionAdjustedExposure(exposure: EncounterPattern["failExposure"] | null, context: EncounterResolutionContext): EncounterPattern["failExposure"] | null {
  if (!exposure || !isExhausted(context.stamina)) return exposure;
  return {
    ...exposure,
    injury: Math.ceil(exposure.injury * EXHAUSTION_EXPOSURE_MULTIPLIER),
    infection: Math.ceil(exposure.infection * EXHAUSTION_EXPOSURE_MULTIPLIER),
    noise: exposure.noise + 2,
    fatalSeverity: exposure.fatalSeverity + 2,
  };
}

function exposureDeltas(exposure: EncounterPattern["failExposure"] | null, context: EncounterResolutionContext): Partial<Record<ExposureStat, number>> {
  if (!exposure) return {};
  const injury = Math.max(0, Math.round(exposure.injury * 0.55 * noiseInjuryFactor(context.noise) * (context.isBoss ? BOSS_EXPOSURE_FACTOR : 1) - context.loadout.armorReduction));
  const infection = context.isHumanThreat ? 0 : Math.max(0, Math.round(exposure.infection * 0.32 * (context.isBoss ? BOSS_EXPOSURE_FACTOR : 1)));
  return {
    ...(injury ? { injury } : {}),
    ...(infection ? { infection, contamination: infection } : {}),
    ...(exposure.noise ? { noise: exposure.noise } : {}),
    ...(exposure.mental ? { mental: exposure.mental } : {}),
    ...(exposure.stamina ? { stamina: exposure.stamina } : {}),
  };
}

function mergeDeltas(...sources: Array<Partial<Record<ExposureStat, number>>>): Partial<Record<ExposureStat, number>> {
  const result: Partial<Record<ExposureStat, number>> = {};
  for (const source of sources) {
    for (const [key, value] of Object.entries(source) as Array<[ExposureStat, number]>) {
      if (!value) continue;
      result[key] = (result[key] ?? 0) + value;
    }
  }
  return result;
}

export function resolveEncounterPattern(
  pattern: EncounterPattern,
  context: EncounterResolutionContext,
  rolls: { outcome: number; relief: number; fatal: number },
  forcedOutcome?: PatternOutcome,
): EncounterResolution {
  const chance = resolvePatternChance(pattern, context);
  const outcome = forcedOutcome ?? outcomeForRoll(chance, rolls.outcome);
  const answered = threatMoveAnswered(pattern, threatMoveFor(context)) || bossSecondMoveCard(pattern, context);
  const adjusted = bossAdjustedExposure(pattern, context, scaledExposure(pattern, outcome));
  if (adjusted.exposure) {
    const share = chanceExposureFactor(chance) * (answered ? THREAT_MOVE_EXPOSURE : 1);
    adjusted.exposure.injury = Math.ceil(adjusted.exposure.injury * share);
    adjusted.exposure.infection = Math.ceil(adjusted.exposure.infection * share);
    if (answered) adjusted.exposure.fatalSeverity = Math.ceil(adjusted.exposure.fatalSeverity * THREAT_MOVE_FATAL);
  }
  // Keep emergency listening usable as stamina returns, without a sudden jump in exposure.
  if (adjusted.exposure && pattern.id === "listen_direction") {
    adjusted.exposure.infection = Math.min(adjusted.exposure.infection, 4 + Math.max(0, context.stamina ?? 100));
  }
  const earlyRead = !context.isBoss && BASE_OBSERVATION_PATTERN_SET.has(pattern.id) ? EARLY_READ_EXPOSURE_FACTOR[context.chapterId ?? ""] : undefined;
  if (adjusted.exposure && earlyRead !== undefined) {
    adjusted.exposure.injury = Math.ceil(adjusted.exposure.injury * earlyRead);
    adjusted.exposure.infection = Math.ceil(adjusted.exposure.infection * earlyRead);
  }
  adjusted.exposure = exhaustionAdjustedExposure(adjusted.exposure, context);
  const exposureStatDeltas = exposureDeltas(adjusted.exposure, context);
  const stateOutcome = encounterPatternStateOutcome(pattern.id, outcome);
  const statDeltas = mergeDeltas(
    { stamina: -pattern.staminaCost },
    exposureStatDeltas,
    stateOutcome.statDeltas,
    outcome === "success" ? surePriceDeltas(pattern, chance, context.sureFloor, context.stamina) : {},
    outcome === "success" ? { noise: -quietNoiseRelief(pattern, context.noise) } : {},
  );
  const nextInjury = context.injury + (statDeltas.injury ?? 0);
  const nextInfection = context.infection + (statDeltas.infection ?? 0);
  const fatalChance = adjusted.exposure
    ? fatalOutcomeChance({ nextInjury, nextInfection, severity: adjusted.exposure.fatalSeverity * (context.isBoss ? BOSS_FATAL_SEVERITY_FACTOR : 1), isHumanThreat: context.isHumanThreat })
    : 0;
  return {
    patternId: pattern.id,
    outcome,
    chance,
    pressureRelief: Math.min(context.isBoss ? BOSS_RELIEF_CAP : Infinity, pressureReliefForOutcome(pattern, outcome, rolls.relief, repeatReliefFactor(pattern, patternRepeatUses(pattern, context)) * (encounterBossProfile(context) && inBossSecondPhase(context) && pattern.bossProfile === encounterBossProfile(context) ? SECOND_PHASE_WEAKNESS_RELIEF : 1) * chanceReliefFactor(chance) * (answered ? THREAT_MOVE_RELIEF : 1))),
    baseStaminaCost: pattern.staminaCost,
    exposure: adjusted.exposure,
    exposureStatDeltas,
    stateOutcome,
    statDeltas,
    consumeSacrifice: stateOutcome.consumeSacrifice,
    consumeAmmo: outcome !== "failure" && pattern.tags.includes("weapon") && Boolean(context.loadout.mainHandAmmoItemId),
    consumeMedical: outcome !== "failure" && pattern.id === "wrap_wound" && Boolean(context.loadout.medicalItemId),
    bossProfile: adjusted.profile,
    bossNote: adjusted.note,
    exhausted: outcome !== "success" && isExhausted(context.stamina),
    fatalChance,
    fatal: fatalChance > 0 && normalizedRoll(rolls.fatal) < fatalChance,
  };
}

function outcomePreview(pattern: EncounterPattern, context: EncounterResolutionContext, outcome: PatternOutcome): EncounterOutcomePreview {
  const low = resolveEncounterPattern(pattern, context, { outcome: 0, relief: 0, fatal: 1 }, outcome);
  const high = resolveEncounterPattern(pattern, context, { outcome: 0, relief: 0.999999, fatal: 1 }, outcome);
  return {
    outcome,
    pressureRelief: [low.pressureRelief, high.pressureRelief],
    exposureStatDeltas: low.exposureStatDeltas,
    stateOutcome: low.stateOutcome,
    statDeltas: low.statDeltas,
    bossProfile: low.bossProfile,
    bossNote: low.bossNote,
    fatalChance: low.fatalChance,
  };
}

export function previewEncounterPattern(pattern: EncounterPattern, context: EncounterResolutionContext): EncounterPatternPreview {
  return {
    patternId: pattern.id,
    chance: resolvePatternChance(pattern, context),
    baseStaminaCost: pattern.staminaCost,
    success: outcomePreview(pattern, context, "success"),
    partial: outcomePreview(pattern, context, "partial"),
    failure: outcomePreview(pattern, context, "failure"),
  };
}

/**
 * Gamer review 34/38 (2026-10-12): ordinary fights start low so a good pick ends them fast; bosses start high so they
 * stay long. Human threats use the ordinary formula. The internal value may rise above the start (failure) up to
 * PRESSURE_OVERFLOW_RATIO × start; the meter shows at most 100%.
 */
// r236 (USER-20261204-P1-R236-EVENT-CARDS-BATTLE-RULES, rubric 17/18/20): the boss start goes back down to {96,100,112} (r225 {108,112,128}), the first-card cap is gone, a sure card pays stamina: simulator FIRST hand run 15 fights 44.2 -> 38.2 presses (boss mean 4.27 -> 3.87, ordinary 2.29 -> 1.89), fatal per fight 2.2% -> 1.8% (F:/temp/r236/out/press_*.txt).
// r225 (USER-20261202-P1-R225-BATTLE-CHOICE, rubric 16/17/18/20): the ordinary start stays {22,26,30}; the first card of an ordinary fight can no longer close it (FIRST_CARD_RELIEF_CAP), the threat's move gives each round its own best card (THREAT_MOVE_CHANCE_BONUS), and the boss start goes up to {108,112,128} because the move's odds shorten boss fights (a first build with {100,104,120} measured a boss mean of 3.83 presses over 12 real fights): simulator FIRST hand run, ordinary one-press 33.8% -> 0%, ordinary mean 2.02 -> 2.33 presses, boss mean 4.03 -> 4.31, total 40.2 -> 44.8, fatal 2.79% -> 2.50% per fight (F:/temp/r225/sim_final2.txt).
// r223 (USER-20261128-P1-R223-AUTO-BOSS-READING, rubric 18): hand runs took 37-47 presses. Ordinary start {24,28,38} -> {22,26,30}, boss start {100,104,120} -> {92,96,104}, base odds +8 -> +10 points, a failed card adds 7 instead of 10 pressure: simulator hand run (FIRST) 44.7 -> 40.3 presses, ordinary one-press 26% -> 34%, boss mean 4.47 -> 4.03, last boss 5.14 -> 4.54 (F:/temp/r223/sim_w1.txt).
export const ORDINARY_PRESSURE = { base: 22, min: 26, max: 30 } as const;
// r239 (USER-20261204-P1-R239-RELEASE-STEP1, rubric 18): hand runs of the first choice took 41 and 43 presses (r238). The boss start goes down to {76,80,92} (r236 {96,100,112}); simulator (sim_battle_r239.ts, 20 seeds x 100 runs, the 15 fights a first-choice run meets, a lost key fight is tried again):
// FIRST mean 35.8 -> 33.4 presses, p90 41 -> 38, share of runs over 40 presses 11.6% -> 3.1%, boss mean 3.9 -> 3.3 presses a fight. A failed card's pressure rise (7 -> 3) changed nothing (11.6 -> 10.6%) and is left alone.
export const BOSS_PRESSURE = { base: 76, min: 80, max: 92 } as const;
export const PRESSURE_OVERFLOW_RATIO = 1.0; // 2026-10-12: 1.25 let unlucky boss fights run past 20 turns; failures may undo progress but not exceed the start.

export function initialEncounterPressure(noiseResponse: number, isBoss: boolean): number {
  const tier = isBoss ? BOSS_PRESSURE : ORDINARY_PRESSURE;
  const noise = Number.isFinite(noiseResponse) ? noiseResponse : 12;
  return Math.max(tier.min, Math.min(tier.max, tier.base + noise));
}

export function fatalOutcomeChance(input: { nextInjury: number; nextInfection: number; severity: number; isHumanThreat: boolean }): number {
  if (input.nextInjury >= 100 || input.nextInfection >= 100) return 1;
  const base = input.isHumanThreat
    ? Math.max(0, (input.nextInjury - 74) / 120) + input.severity / 190
    : Math.max(0, (input.nextInfection - 72) / 130) + Math.max(0, (input.nextInjury - 90) / 160) + input.severity / 220;
  return Math.max(0, Math.min(0.52, base));
}

/**
 * r229 (rubric 22/23): a fight is settled twice. The settlement screen reads the stat change of the rounds, then eventRunner.finishBattle adds the event's own effects:
 * `combat.defeat_effects` after a loss (CH05 boss: injury +23, contamination +15), the pending choice's effects, `combat.victory_effects` and `on_complete_effects` after an escape (noise +3, injury +2).
 * The settlement used to show only the first part (injury +16 against a map HUD that showed +39). `encounterSettlement` is what the screen shows: the rows are the total the HUD will show once the screen moves on
 * (same arithmetic as eventRunner.applyEffect: hp / injury / infection / contamination, contamination also moving infection by a quarter; same clamps as gameStore.clampStat), and the event's part is returned
 * separately so the screen can name it in one line.
 */
export type SettlementStats = { injury: number; infection: number; noise: number; stamina: number };
export type SettlementFullStats = SettlementStats & { contamination: number };
export type SettlementEffectLike = { op: string; target?: string; value?: unknown; meta?: Record<string, unknown> };
export type SettlementRow = { label: string; value: number };
export type SettlementLimits = { maxInjury?: number; maxInfection?: number; maxNoise?: number; maxStamina?: number };

/** The effects eventRunner.finishBattle applies after the settlement, in its order. */
export function settlementAfterEffects(success: boolean, event: { combat?: { defeat_effects?: ReadonlyArray<SettlementEffectLike>; victory_effects?: ReadonlyArray<SettlementEffectLike> }; on_complete_effects?: ReadonlyArray<SettlementEffectLike> } | undefined, pendingChoiceEffects: ReadonlyArray<SettlementEffectLike> | undefined): SettlementEffectLike[] {
  if (!event) return [];
  if (!success) return [...(event.combat?.defeat_effects ?? [])];
  return [...(pendingChoiceEffects ?? []), ...(event.combat?.victory_effects ?? []), ...(event.on_complete_effects ?? [])];
}

export function effectStatDeltas(
  effects: ReadonlyArray<SettlementEffectLike>,
  from: SettlementFullStats,
  limits: SettlementLimits = {},
  applies: (effect: SettlementEffectLike) => boolean = () => true,
): SettlementFullStats {
  const max = { injury: Number(limits.maxInjury ?? 100), infection: Number(limits.maxInfection ?? 100), noise: Number(limits.maxNoise ?? 200), stamina: Number(limits.maxStamina ?? 100) };
  const now: SettlementFullStats = { ...from };
  // gameStore.criticalFailurePatch: the run ends (turned / killed) the moment injury or infection reaches its maximum, and eventRunner.applyEffectsUntilFailure applies nothing after it.
  let ended = false;
  const bump = (key: keyof SettlementFullStats, delta: number) => {
    const before = now[key];
    const next = before + delta;
    now[key] = key === "contamination" ? Math.max(0, next) : Math.max(0, Math.min(max[key], next));
    if ((key === "injury" || key === "infection") && before < max[key] && now[key] >= max[key]) ended = true;
  };
  for (const effect of effects) {
    if (ended) break;
    if (effect.op !== "add_stat" && effect.op !== "sub_stat") continue;
    if (!applies(effect)) continue;
    const target = String(effect.target ?? "").replace(/^(flag|item|loot|stat):/u, "");
    const amount = Number(effect.value ?? 1);
    if (!Number.isFinite(amount)) continue;
    const sign = effect.op === "add_stat" ? 1 : -1;
    if (target === "hp") bump("injury", effect.op === "add_stat" ? -amount : Math.ceil(amount * 0.65));
    else if (target === "contamination") { bump("contamination", sign * amount); bump("infection", sign * Math.ceil(amount * 0.25)); }
    else if (target === "injury" || target === "infection" || target === "noise" || target === "stamina") bump(target, sign * amount);
  }
  return { injury: now.injury - from.injury, infection: now.infection - from.infection, noise: now.noise - from.noise, stamina: now.stamina - from.stamina, contamination: now.contamination - from.contamination };
}

export function encounterSettlement(input: {
  success: boolean;
  start: SettlementStats;
  now: SettlementFullStats;
  limits?: SettlementLimits;
  afterEffects: ReadonlyArray<SettlementEffectLike>;
  applies?: (effect: SettlementEffectLike) => boolean;
}): { rows: SettlementRow[]; afterLabel: string; afterRows: SettlementRow[]; projected: SettlementStats } {
  const { start, now } = input;
  const after = effectStatDeltas(input.afterEffects, now, input.limits, input.applies);
  const projected = {
    injury: now.injury + after.injury,
    infection: now.infection + after.infection,
    noise: now.noise + after.noise,
    stamina: now.stamina + after.stamina,
  };
  // The rows are the four numbers the HUD chips carry (the 오염 gauge is not a chip); the 오염 part of the event's effects is named in `afterRows` only.
  const rows = [
    { label: "부상", value: Math.ceil(projected.injury - start.injury) },
    { label: "감염 위험", value: Math.ceil(projected.infection - start.infection) },
    { label: "소음", value: Math.ceil(projected.noise - start.noise) },
    { label: "기력", value: Math.ceil(projected.stamina - start.stamina) },
  ].filter((row) => row.value !== 0);
  const afterRows = [
    { label: "부상", value: Math.ceil(after.injury) },
    { label: "감염 위험", value: Math.ceil(after.infection) },
    { label: "오염", value: Math.ceil(after.contamination) },
    { label: "소음", value: Math.ceil(after.noise) },
    { label: "기력", value: Math.ceil(after.stamina) },
  ].filter((row) => row.value !== 0);
  return { rows, afterLabel: input.success ? "이탈 뒤 효과" : "패배 효과", afterRows, projected };
}

/**
 * r235 (USER-20261203-P1-R235-FATAL-LINE-TRUTH, rubric 22/23): what a fatal roll really leaves behind, for the one line under the hand (display only; nothing here is called by the resolver).
 * The r234 line added only the event's defeat effects to the gauges as they stand now. A fatal roll lands on a card that has already been resolved, so the order is the one BattleScreen.applyResolution and
 * eventRunner.finishBattle really use: (1) the card's own deltas for that outcome (`statDeltas`: injury, infection with contamination, noise, stamina ...) go through gameStore.updateStat one key at a time with the store clamps;
 * if injury or infection reaches its maximum there the record ends on the spot (criticalFailurePatch) and nothing after it is applied; (2) otherwise the event's `combat.defeat_effects` apply on top (the same arithmetic as the settlement,
 * effectStatDeltas), and a gauge that reaches its maximum there also ends the record (finishBattle's last check).
 */
export type FatalLossResult = {
  cardOnly: { injury: number; infection: number; contamination: number };
  total: { injury: number; infection: number; contamination: number };
  ended: boolean;
};

export function fatalLossAfterCard(input: { cardDeltas: Partial<Record<ExposureStat, number>>; from: SettlementFullStats; limits?: SettlementLimits; afterEffects: ReadonlyArray<SettlementEffectLike>; applies?: (effect: SettlementEffectLike) => boolean }): FatalLossResult {
  const limits = input.limits ?? {};
  const max = { injury: Number(limits.maxInjury ?? 100), infection: Number(limits.maxInfection ?? 100), noise: Number(limits.maxNoise ?? 200), stamina: Number(limits.maxStamina ?? 100) };
  const now: SettlementFullStats = { ...input.from };
  let ended = false;
  for (const [key, raw] of Object.entries(input.cardDeltas) as Array<[ExposureStat, number]>) {
    const delta = Number(raw ?? 0);
    if (!delta) continue;
    if (key === "injury" || key === "infection") {
      const before = now[key];
      now[key] = Math.max(0, Math.min(max[key], before + delta));
      if (before < max[key] && now[key] >= max[key]) ended = true;
    } else if (key === "contamination") now.contamination = Math.max(0, now.contamination + delta);
    else if (key === "noise" || key === "stamina") now[key] = Math.max(0, Math.min(max[key], now[key] + delta));
  }
  const cardOnly = { injury: now.injury, infection: now.infection, contamination: now.contamination };
  let total = { ...cardOnly };
  if (!ended) {
    const after = effectStatDeltas(input.afterEffects, now, limits, input.applies);
    total = { injury: now.injury + after.injury, infection: now.infection + after.infection, contamination: now.contamination + after.contamination };
    if (total.injury >= max.injury || total.infection >= max.infection) ended = true;
  }
  return { cardOnly, total, ended };
}

export type FatalLineDetail = { id: string; label: string; outcome: "failure" | "partial"; fatalChance: number; cardOnly: { injury: number; infection: number }; total: { injury: number; infection: number; contamination: number }; ended: boolean };

/**
 * The line under the hand: one entry per card that shows 「치명 N%」 (cards = those the hand can afford): the card's own cost for the outcome that went fatal plus the event's defeat effects, and 「기록이 끝납니다」 when the sum reaches the end of the record.
 * `head` says what is added, each `rows` entry is one card (cards with the same result share a row), `text` is head and rows in one sentence. Where the record ends the gauge that reached its maximum is the number that matters, so only it is shown.
 */
export function fatalLoseLine(input: { cards: ReadonlyArray<{ id: string; label: string; preview: EncounterPatternPreview }>; from: SettlementFullStats; limits: SettlementLimits; afterEffects: ReadonlyArray<SettlementEffectLike>; applies?: (effect: SettlementEffectLike) => boolean; compact?: boolean }): { text: string; head: string; rows: string[]; allRows: string[]; details: FatalLineDetail[] } | null {
  const { from, limits } = input;
  const maxInjury = Number(limits.maxInjury ?? 100); const maxInfection = Number(limits.maxInfection ?? 100);
  const details: FatalLineDetail[] = [];
  const shown = (preview: EncounterPatternPreview) => preview.failure.fatalChance >= 0.05 || preview.partial.fatalChance > 0;
  // the partial result is written without the starting numbers (they are the ones just before it): 「(부분이면 부상 43% · 감염 위험 11%)」
  const resultText = (detail: FatalLineDetail, withFrom = true) => {
    const injury = `부상 ${withFrom ? `${Math.ceil(from.injury)}→` : ""}${Math.ceil(detail.total.injury)}%`;
    const infection = `감염 위험 ${withFrom ? `${Math.ceil(from.infection)}→` : ""}${Math.ceil(detail.total.infection)}%`;
    if (!detail.ended) return `${injury} · ${infection}`;
    const reached = [detail.total.injury >= maxInjury ? injury : null, detail.total.infection >= maxInfection ? infection : null].filter(Boolean);
    return `${reached.join(" · ")} · 기록이 끝납니다`;
  };
  const groups = new Map<string, string[]>();
  // r236 (rubric 16/23): `compact` (the first fights of a browser) writes one row, the worst card: a record-ending result first, then the larger injury + infection sum; the other cards are no worse (the sentence says so).
  const worst = { label: "", text: "", score: -1 };
  for (const card of input.cards) {
    if (!shown(card.preview)) continue;
    const rows: FatalLineDetail[] = [];
    for (const outcome of ["failure", "partial"] as const) {
      const preview = card.preview[outcome];
      // the card face names the partial fatal odds only from 0.5% (「부분도 N%」); the line follows the face
      if (outcome === "failure" ? !(preview.fatalChance > 0) : !(preview.fatalChance >= 0.005)) continue;
      const loss = fatalLossAfterCard({ cardDeltas: preview.statDeltas, from, limits, afterEffects: input.afterEffects, applies: input.applies });
      rows.push({ id: card.id, label: card.label, outcome, fatalChance: preview.fatalChance, cardOnly: { injury: loss.cardOnly.injury, infection: loss.cardOnly.infection }, total: loss.total, ended: loss.ended });
    }
    if (rows.length === 0) continue;
    details.push(...rows);
    const [first, second] = rows;
    const text = second && resultText(second) !== resultText(first) ? `${resultText(first)} (부분이면 ${resultText(second, false)})` : resultText(first);
    groups.set(text, [...(groups.get(text) ?? []), `「${card.label}」`]);
    const score = Math.max(...rows.map((row) => (row.ended ? 1000 : 0) + row.total.injury + row.total.infection));
    if (score > worst.score) { worst.label = card.label; worst.text = text; worst.score = score; }
  }
  if (groups.size === 0) return null;
  const effects = effectStatDeltas(input.afterEffects, from, limits, input.applies);
  // r236 (rubric 23/30): the head names the contamination part of the defeat effects, and the rows carry its share: contamination moves 감염 위험 by a quarter (effectStatDeltas), so the head lists that share and says the rows show only it.
  // r239 (rubric 8/23): the head was 4-6 lines on a phone (「…오염은 감염 위험 몫만 아래에 적습니다)를 더하면」). It now names the same parts without the aside: contamination is written with the share it moves into 감염 위험 (「오염 +15 → 감염 위험 +4」), which is the number the rows carry.
  const signed = (value: number) => `${Math.ceil(value) > 0 ? "+" : ""}${Math.ceil(value)}`;
  const contaminated = Math.ceil(effects.contamination) !== 0;
  const effectParts = [Math.ceil(effects.injury) !== 0 ? `부상 ${signed(effects.injury)}` : null, contaminated ? `오염 ${signed(effects.contamination)}${Math.ceil(effects.infection) !== 0 ? ` → 감염 위험 ${signed(effects.infection)}` : ""}` : null].filter((part): part is string => part !== null);
  const head = `치명이 나오면 이 조우를 잃습니다 · ${effectParts.length ? `카드 대가 + 패배 효과(${effectParts.join(" · ")})` : "패배 효과 없음, 카드 대가만"}`;
  const allRows = [...groups.entries()].map(([text, names]) => `${names.join("·")} ${text}`);
  // r239 (rubric 20/22): when the one visible row is the worst card and other cards of the hand would end the record too, the row says how many (simulator: a record-ending press named another card in the visible row in 4-7% of the cases; the pressed card's own row was behind 「다른 카드 보기」).
  const endingCards = new Set(details.filter((detail) => detail.ended).map((detail) => detail.id)).size;
  // r243 (rubric 8): the row ended in two brackets in a row (「… (부분이면 부상 26% · 감염 위험 7%) (가장 나쁜 카드)」). The label now stands in front of the card's name and the count after the numbers, so a row has one bracket at most.
  const rows = input.compact && groups.size > 1 ? [`가장 나쁜 카드 「${worst.label}」 ${worst.text}${endingCards >= 2 ? ` · 기록이 끝나는 카드 ${endingCards}장` : ""}`] : allRows;
  // r237 (rubric 23): `allRows` is the per-card list; the screen writes only the worst card at every fight and opens this list behind 「다른 카드 보기」.
  return { text: `${head} ${rows.join(" / ")}`, head, rows, allRows, details };
}

/**
 * r241 (USER-20261205-P1-R241-PRERELEASE, rubric 43): the four cards on screen are written next to the save every time a hand is drawn, and a fight that is reopened after a reload shows those same cards.
 * Until r240 the reopened fight kept its distance and stats but drew a new hand, so a reload was a free redraw. The record names the fight (chapter, place, event, enemy), the round, the cards used so far,
 * whether the threat is read and whether a boss is in its second half; a record that does not match all of these, or that names a card this build does not have, is ignored and the hand is drawn as before
 * (so a save made before r241, an imported save and a save from another browser draw a new hand). It lives in its own storage item (ENCOUNTER_HAND_STORAGE_KEY), not in the save record.
 */
export const ENCOUNTER_HAND_STORAGE_KEY = "donggri-part1-battle-hand-v1";
export interface EncounterHandMark {
  fight: string;
  rounds: number;
  observed: boolean;
  secondPhase: boolean;
  used: Readonly<Record<string, number>>;
}
const encounterHandUsedKey = (used: Readonly<Record<string, number>> | undefined): string => Object.entries(used ?? {}).filter(([, count]) => Number(count) > 0).map(([id, count]) => `${id}:${Math.floor(Number(count))}`).sort().join(",");
export function encodeEncounterHand(mark: EncounterHandMark, cardIds: readonly string[]): string {
  return JSON.stringify({ v: 1, fight: mark.fight, rounds: mark.rounds, observed: mark.observed, secondPhase: mark.secondPhase, used: encounterHandUsedKey(mark.used), ids: [...cardIds] });
}
export function restoreEncounterHand(raw: string | null | undefined, mark: EncounterHandMark): EncounterPattern[] | null {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > 2000) return null;
  let saved: unknown;
  try { saved = JSON.parse(raw); } catch { return null; }
  if (!saved || typeof saved !== "object") return null;
  const record = saved as { v?: unknown; fight?: unknown; rounds?: unknown; observed?: unknown; secondPhase?: unknown; used?: unknown; ids?: unknown };
  if (record.v !== 1 || record.fight !== mark.fight || record.rounds !== mark.rounds || record.observed !== mark.observed || record.secondPhase !== mark.secondPhase || record.used !== encounterHandUsedKey(mark.used)) return null;
  if (!Array.isArray(record.ids) || record.ids.length < 1 || record.ids.length > 4 || new Set(record.ids).size !== record.ids.length) return null;
  const cards: EncounterPattern[] = [];
  for (const id of record.ids) {
    const card = typeof id === "string" ? ENCOUNTER_PATTERNS.find((pattern) => pattern.id === id) : undefined;
    if (!card) return null;
    cards.push(card);
  }
  return cards;
}
