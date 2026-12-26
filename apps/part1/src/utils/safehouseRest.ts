import type { GameState, Item, RestKind } from "../types/game";
import { isMedicalSupply } from "./itemSemantics";

export const SAFEHOUSE_REST_BUDGET_MAX = 2;
/** r221 (rubric 20): the stamina a run gets back when it enters chapter 2-5 (a night between chapters). Before r221 runs reached chapter 4 and 5 at stamina 0. */
export const CHAPTER_ENTRY_STAMINA_GAIN = 35;
export const LOW_STAMINA_WARNING = 30;
// Mirrors gameStore.restAtSafehouse (moved here in r270 so the map's rest line and the rest cards read one table).
export const REST_OPTIONS = [
  { kind: "short", label: "짧은 휴식", hours: 2, injury: 12, infection: 0, stamina: 24, mental: 8, noise: 4 },
  { kind: "medical", label: "응급 처치", hours: 3, injury: 25, infection: 10, stamina: 12, mental: 6, noise: 2 },
  { kind: "overnight", label: "하룻밤 쉼", hours: 10, injury: 35, infection: 8, stamina: 48, mental: 28, noise: 15 },
] as const;
export type RestOption = (typeof REST_OPTIONS)[number];

/** What a rest really changes: every amount is cut at the stat's own limit. */
export function restGains(option: RestOption, stats: Record<string, unknown>): Array<{ label: string; delta: number }> {
  const now = (key: string, fallback = 0) => Number(stats[key] ?? fallback);
  return [
    { label: "부상", delta: -Math.min(now("injury"), option.injury) },
    { label: "감염 위험", delta: -Math.min(now("infection"), option.infection) },
    { label: "오염", delta: -Math.min(now("contamination"), option.infection) },
    { label: "기력", delta: Math.min(now("maxStamina", 100) - now("stamina"), option.stamina) },
    { label: "판단력", delta: Math.min(now("maxMental", 100) - now("mental"), option.mental) },
    { label: "소음", delta: -Math.min(now("noise"), option.noise) },
  ].filter((row) => row.delta !== 0);
}

/** When the map suggests a rest (and when a lost fight says to rest before the next try). r284: 60 and 50, was 70 and 60; one bad boss round costs up to 40. */
export const REST_ADVICE_AT = { injury: 60, infection: 50 } as const;
export type RestAdvice = { cause: string; option: RestOption; gains: string; hours: number; hoursLeftAfter: number | null };

/** r270: the rest worth walking to now, or null. The longest useful rest that keeps the nearest deadline; when none keeps it, the shortest one, and the line says the deadline fails.
 *  r276: `deadlineNeed` is what the way from the rest to that deadline still takes. */
export function restAdvice(stats: Record<string, unknown>, allowed: ReadonlySet<RestKind>, travelHours: number, deadlineHoursLeft: number | null, deadlineNeed = 0): RestAdvice | null {
  const injury = Math.round(Number(stats.injury ?? 0));
  const infection = Math.round(Number(stats.infection ?? stats.contamination ?? 0));
  const stamina = Math.max(0, Math.round(Number(stats.stamina ?? 100)));
  const hurt = injury >= REST_ADVICE_AT.injury;
  const sick = infection >= REST_ADVICE_AT.infection;
  const tired = stamina < LOW_STAMINA_WARNING;
  if (!hurt && !sick && !tired) return null;
  const wanted = (option: RestOption) => (hurt ? option.injury : 0) + (sick ? option.infection * 2 : 0) + (tired ? option.stamina / 2 : 0);
  const usable = REST_OPTIONS.filter((option) => allowed.has(option.kind) && wanted(option) > 0 && restGains(option, stats).length > 0);
  if (usable.length === 0) return null;
  const keeps = usable.filter((option) => deadlineHoursLeft === null || option.hours + travelHours + deadlineNeed < deadlineHoursLeft);
  const option = keeps.length > 0 ? [...keeps].sort((left, right) => wanted(right) - wanted(left))[0] : [...usable].sort((left, right) => left.hours - right.hours)[0];
  const hours = Number((option.hours + travelHours).toFixed(1));
  return {
    cause: [hurt ? `부상 ${injury}%` : "", sick ? `감염 위험 ${infection}%` : "", tired ? `기력 ${stamina}` : ""].filter(Boolean).join(" · "),
    option,
    gains: restGains(option, stats).filter((row) => ["부상", "감염 위험", "기력"].includes(row.label)).map((row) => `${row.label} ${row.delta > 0 ? "+" : "−"}${Math.abs(Math.round(row.delta))}`).join(" · "),
    hours,
    hoursLeftAfter: deadlineHoursLeft === null ? null : Number((deadlineHoursLeft - hours).toFixed(1)),
  };
}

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
