import type { GameState } from "../types/game";
import type { ItemUseEffect } from "./itemSemantics";

/**
 * Gamer review 61: `useInventoryItem` silently refuses a use that would change nothing (a bandage at 부상 0, the
 * charger at battery 100). That refusal protects the item, but an enabled button that does nothing when clicked
 * reads as broken — so the button asks the same question first and says why it is disabled.
 *
 * The store stays the authority: it re-checks before consuming anything, so this helper can only ever be wrong
 * about a *label*, never about spending an item. It deliberately lives outside gameStore.ts because that file is
 * pinned by PART1_SEMANTIC_PATH_DISTRIBUTION_AUTHORITY (the frozen 512-path ending count), and a button hint is
 * not worth reopening that authority. Keep the bounds below in step with `clampStat` in gameStore.ts.
 */
function clampToStatBounds(key: string, value: number, stats: GameState["stats"]): number {
  if (key === "injury") return Math.max(0, Math.min(Number(stats.maxInjury ?? 100), value));
  if (key === "infection") return Math.max(0, Math.min(Number(stats.maxInfection ?? 100), value));
  if (key === "stamina") return Math.max(0, Math.min(Number(stats.maxStamina ?? 100), value));
  if (key === "mental") return Math.max(0, Math.min(Number(stats.maxMental ?? 100), value));
  if (key === "noise") return Math.max(0, Math.min(Number(stats.maxNoise ?? 200), value));
  if (key === "contamination" || key === "heat" || key === "temporary_resistance" || key === "stagger") return Math.max(0, value);
  if (key === "battery_charge" || key === "filter_integrity") return Math.max(0, Math.min(100, value));
  return value;
}

const LOWER_IS_BETTER = new Set(["injury", "infection", "contamination", "noise", "heat", "stagger"]);
const HIGHER_IS_BETTER = new Set(["stamina", "mental", "battery_charge", "filter_integrity"]);
const HEAL_KEYS = new Set(["injury", "infection", "contamination", "stamina", "mental"]);
const SETTLED_LABEL: Record<string, string> = {
  injury: "부상이 0", infection: "감염 위험이 0", contamination: "오염이 0", noise: "소음이 0", heat: "열이 0",
  stamina: "기력이 가득", mental: "판단력이 가득", battery_charge: "배터리가 가득", filter_integrity: "필터가 온전",
};
const STAT_LABEL: Record<string, string> = { noise: "소음", heat: "열", injury: "부상", infection: "감염 위험", contamination: "오염" };

function nextStats(stats: GameState["stats"], effect: ItemUseEffect): Record<string, number> {
  const next: Record<string, number> = {};
  for (const [key, delta] of Object.entries(effect.statDeltas)) next[key] = clampToStatBounds(key, Number(stats[key] ?? 0) + Number(delta), stats);
  for (const [key, value] of Object.entries(effect.statSets)) next[key] = clampToStatBounds(key, Number(value), stats);
  return next;
}

/** True when using the item now improves at least one number that matters (heals, refills, quiets). `healOnly` limits it to 부상·감염·오염·기력·판단력. */
export function itemUseHelpsNow(stats: GameState["stats"], effect: ItemUseEffect, healOnly = false): boolean {
  const next = nextStats(stats, effect);
  return Object.entries(next).some(([key, value]) => {
    if (healOnly && !HEAL_KEYS.has(key)) return false;
    const now = Number(stats[key] ?? 0);
    return (LOWER_IS_BETTER.has(key) && value < now) || (HIGHER_IS_BETTER.has(key) && value > now);
  });
}

/** Why a use would be wasted right now, in the player's terms. */
export function itemUseWasteReason(stats: GameState["stats"], effect: ItemUseEffect): string {
  const next = nextStats(stats, effect);
  const settled = Object.keys(next).filter((key) => (LOWER_IS_BETTER.has(key) || HIGHER_IS_BETTER.has(key)) && SETTLED_LABEL[key]
    && ((LOWER_IS_BETTER.has(key) && Number(effect.statDeltas[key] ?? 0) < 0) || (HIGHER_IS_BETTER.has(key) && Number(effect.statDeltas[key] ?? 0) > 0)));
  if (settled.length > 0) return `지금은 ${settled.map((key) => SETTLED_LABEL[key]).join("·")}이라 써도 달라지는 것이 없습니다.`;
  const harms = Object.entries(effect.statDeltas).filter(([key, delta]) => LOWER_IS_BETTER.has(key) && Number(delta) > 0).map(([key, delta]) => `${STAT_LABEL[key] ?? key} +${delta}`);
  return harms.length > 0 ? `혼자 쓰면 ${harms.join(", ")}만 늘어납니다. 필요한 사건에서 쓰입니다.` : "지금 써도 도움이 되는 수치가 없습니다.";
}

/** True when using the item right now would leave every stat it touches exactly where it already is. */
export function itemUseChangesNothing(stats: GameState["stats"], effect: ItemUseEffect): boolean {
  const next: Record<string, number> = {};
  for (const [key, delta] of Object.entries(effect.statDeltas)) {
    next[key] = clampToStatBounds(key, Number(stats[key] ?? 0) + Number(delta), stats);
  }
  for (const [key, value] of Object.entries(effect.statSets)) {
    next[key] = clampToStatBounds(key, Number(value), stats);
  }
  return Object.keys(next).every((key) => next[key] === Number(stats[key] ?? 0));
}
