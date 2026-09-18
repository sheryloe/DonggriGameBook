import type { EndingId, EndingMatrixRule } from "../types/game";
export type { EndingMatrixRule } from "../types/game";

export const PART1_FALLBACK_ENDING_ID: EndingId = "P1_END_ASHEN_ESCAPE";

export interface AuthoredEndingResolution {
  rule: EndingMatrixRule | null;
  usedFallback: boolean;
}

/**
 * Resolve an ending from the authored chapter matrix.
 *
 * Condition evaluation stays with the caller because the standalone P1 app
 * and the shared runtime keep different state shapes. Priority and fallback
 * policy live here so both surfaces still select the same authored rule.
 */
export function resolvePart1EndingRule(
  rules: readonly EndingMatrixRule[],
  matchesCondition: (condition: string) => boolean
): AuthoredEndingResolution {
  const orderedRules = [...rules].sort(
    (left, right) => Number(right.priority ?? 0) - Number(left.priority ?? 0)
  );
  const matched = orderedRules.find((rule) =>
    rule.conditions.every((condition) => matchesCondition(String(condition)))
  );
  if (matched) {
    return { rule: matched, usedFallback: false };
  }

  return {
    rule: orderedRules.find((rule) => rule.ending_id === PART1_FALLBACK_ENDING_ID) ?? null,
    usedFallback: true
  };
}
