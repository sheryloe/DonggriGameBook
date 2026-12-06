import type { EndingId, EndingMatrixRule } from "../types/game";
export type { EndingMatrixRule } from "../types/game";

export const PART1_FALLBACK_ENDING_ID: EndingId = "P1_END_ASHEN_ESCAPE";

export interface AuthoredEndingResolution {
  rule: EndingMatrixRule | null;
  /** True when no ending's own conditions held, so the rule below is the closest ending or the default one (it was true for the default ending only before r221). */
  usedFallback: boolean;
  /** r221: "conditions" = the rule's own conditions held; "closest" = none held and this is the nearest ending; "default" = no ending was near enough, the default ending applies. */
  basis: "conditions" | "closest" | "default";
  /** r221: the conditions of the chosen rule that did not hold (empty when basis is "conditions"). */
  unmetConditions: string[];
}

/**
 * r221 (USER-20261127-P1-R221-UNLOCK-BATTLE-ENDING): conditions an ending's text states as fact about the run (Kim Ara alive or lost, the relay locked or bypassed, a forged
 * pass or not). An ending with one of these unmet is never chosen as the "closest" ending: its summary and closing scene would say something the run did not do.
 * The truth, compassion and evidence conditions may be unmet; the result screen names them.
 */
export const PART1_ENDING_FACT_CONDITION = /^!?flag:ch05_kim_ara_alive$|^route\.control=|^route\.underworld=/u;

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
    return { rule: matched, usedFallback: false, basis: "conditions", unmetConditions: [] };
  }

  // r221: nothing matched. The ending with the fewest unmet conditions wins (ties go to the higher priority; `orderedRules` is already in priority order and the sort is stable),
  // unless one of its unmet conditions is a fact condition. The default ending is only taken when no ending is near enough; it is never "closest" by itself.
  const unmetOf = (rule: EndingMatrixRule) => rule.conditions.map(String).filter((condition) => !matchesCondition(condition));
  const near = orderedRules
    .filter((rule) => rule.ending_id !== PART1_FALLBACK_ENDING_ID)
    .map((rule) => ({ rule, unmet: unmetOf(rule) }))
    .filter((row) => !row.unmet.some((condition) => PART1_ENDING_FACT_CONDITION.test(condition)))
    .sort((left, right) => left.unmet.length - right.unmet.length);
  if (near.length > 0) {
    return { rule: near[0].rule, usedFallback: true, basis: "closest", unmetConditions: near[0].unmet };
  }

  const fallbackRule = orderedRules.find((rule) => rule.ending_id === PART1_FALLBACK_ENDING_ID) ?? null;
  return { rule: fallbackRule, usedFallback: true, basis: "default", unmetConditions: fallbackRule ? unmetOf(fallbackRule) : [] };
}
