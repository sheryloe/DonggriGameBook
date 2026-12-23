import type { Effect, GameState } from "../types/game";
import { checkConditions } from "./conditions";

type EffectConditionState = Pick<GameState, "stats" | "flags" | "inventory">;

export function effectMetaConditions(effect: Effect): string[] | null {
  const rawCondition = effect.meta?.if;
  if (rawCondition === undefined || rawCondition === null) return [];

  const values = Array.isArray(rawCondition) ? rawCondition : [rawCondition];
  const conditions: string[] = [];
  for (const value of values) {
    if (typeof value !== "string") return null;
    conditions.push(...value.split("&").map((part) => part.trim()).filter(Boolean));
  }
  return conditions.length > 0 ? conditions : null;
}

export function shouldApplyEffect(effect: Effect, state: EffectConditionState): boolean {
  const conditions = effectMetaConditions(effect);
  if (conditions === null) return false;
  return checkConditions(conditions, state);
}
