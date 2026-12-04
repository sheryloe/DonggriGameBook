import type { GameState, Item, RestKind } from "../types/game";
import { isMedicalSupply } from "./itemSemantics";

export const SAFEHOUSE_REST_BUDGET_MAX = 2;
/** r221 (rubric 20): the stamina a run gets back when it enters chapter 2-5 (a night between chapters). Before r221 runs reached chapter 4 and 5 at stamina 0. */
export const CHAPTER_ENTRY_STAMINA_GAIN = 35;
export const LOW_STAMINA_WARNING = 30;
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
  if (!chapterId) return { allowed: false, reason: "현재 장이 정해지지 않아 쉴 수 없습니다.", remaining };
  if (state.pendingDeadlineEvent) return { allowed: false, reason: "먼저 기한 실패 결과를 확인해야 합니다.", remaining };
  if (remaining <= 0) return { allowed: false, reason: "이 장의 휴식 2회를 모두 사용했습니다.", remaining };
  if (kind === "medical" && !state.inventory.some((entry) => entry.quantity > 0 && isMedicalSupply(getItem(entry.item_id)))) return { allowed: false, reason: "사용할 의료 물자 1개가 필요합니다.", remaining };
  return { allowed: true, reason: "", remaining };
}

/** r211 (B2): the line the map and the safehouse keep while the body is near its limit (부상 80% or more, 기력 0). Before this only the death screen said to recover first.
 *  `means` are the ways to recover that exist right now; with none, the line says so instead of naming one. */
export function recoveryWarningText(stats: Record<string, unknown>, means: string[]): string | null {
  const injury = Math.round(Number(stats.injury ?? 0));
  const stamina = Number(stats.stamina ?? 100);
  // r238 (USER-20261204-P1-R238-STAMINA-BALANCE): the line also comes up while stamina is low (under LOW_STAMINA_WARNING, the number the battle's 「숨 고르기」 card turns urgent at), so 「쉬면 회복」 is on the map before the next fight, not only at 0.
  const parts = [injury >= 80 ? `부상 ${injury}%` : null, stamina < LOW_STAMINA_WARNING ? `기력 ${Math.max(0, Math.round(stamina))}` : null].filter((part): part is string => part !== null);
  if (parts.length === 0) return null;
  return means.length > 0
    ? `${parts.join(" · ")} — 다음 교전 전에 회복: ${means.join(" · ")}`
    : injury < 80 ? `${parts.join(" · ")} — 쉴 곳이 없어도 교전 중 「숨 고르기」로 기력을 조금 되찾을 수 있습니다.`
      : `${parts.join(" · ")} — 지금 쓸 수 있는 회복 수단이 없습니다. 다음 교전이 위험합니다.`;
}
