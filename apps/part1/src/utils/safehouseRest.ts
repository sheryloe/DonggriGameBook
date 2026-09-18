import type { GameState, Item, RestKind } from "../types/game";
import { isMedicalSupply } from "./itemSemantics";

export const SAFEHOUSE_REST_BUDGET_MAX = 2;
export type SafehouseRestAvailability = { allowed: boolean; reason: string; remaining: number };

export function ensureChapterSafehouseRestBudget(value: unknown, chapterId: string): Record<string, number> {
  const normalized = normalizeSafehouseRestBudgets(value);
  return normalized[chapterId] === undefined ? { ...normalized, [chapterId]: SAFEHOUSE_REST_BUDGET_MAX } : normalized;
}

export function initializeLegacySafehouseRestBudgets(currentChapterId: string | null): Record<string, number> {
  return currentChapterId ? { [currentChapterId]: SAFEHOUSE_REST_BUDGET_MAX } : {};
}

export function normalizeSafehouseRestBudgets(value: unknown): Record<string, number> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value as Record<string, unknown>).filter(([chapterId]) => /^CH0[1-5]$/u.test(chapterId)).map(([chapterId, remaining]) => { const numeric = Number(remaining); return [chapterId, Number.isFinite(numeric) ? Math.max(0, Math.min(SAFEHOUSE_REST_BUDGET_MAX, Math.floor(numeric))) : 0]; }));
}

export function getSafehouseRestAvailability(kind: RestKind, state: Pick<GameState, "currentChapterId" | "safehouseRestBudgets" | "pendingDeadlineEvent" | "inventory">, getItem: (itemId: string) => Item | undefined): SafehouseRestAvailability {
  const chapterId = state.currentChapterId;
  const rawRemaining = chapterId ? Number(state.safehouseRestBudgets?.[chapterId] ?? SAFEHOUSE_REST_BUDGET_MAX) : 0;
  const remaining = Number.isFinite(rawRemaining) ? Math.max(0, Math.min(SAFEHOUSE_REST_BUDGET_MAX, Math.floor(rawRemaining))) : 0;
  if (!chapterId) return { allowed: false, reason: "현재 장이 정해지지 않아 쉴 수 없다.", remaining };
  if (state.pendingDeadlineEvent) return { allowed: false, reason: "먼저 기한 실패 결과를 확인해야 한다.", remaining };
  if (remaining <= 0) return { allowed: false, reason: "이 장의 휴식 2회를 모두 사용했다.", remaining };
  if (kind === "medical" && !state.inventory.some((entry) => entry.quantity > 0 && isMedicalSupply(getItem(entry.item_id)))) return { allowed: false, reason: "사용할 의료 물자 1개가 필요하다.", remaining };
  return { allowed: true, reason: "", remaining };
}
