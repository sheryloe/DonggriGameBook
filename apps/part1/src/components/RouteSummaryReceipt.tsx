import React from "react";
import { clampRelationshipValue, relationshipTier } from "../utils/relationshipLedger";
import type { GameEvent } from "../types/game";

export const ROUTE_SUMMARY_STAT_KEY = "widget_state.route_summary" as const;

type RouteSummaryEvent = Pick<GameEvent, "presentation"> & Partial<Pick<GameEvent, "event_id" | "event_type">>;

/** r268 (r267 eval C5): the chapter data asks for the box on the entry scene, on the scene that follows each of its choices, and in chapters 2 and 4 on the way out, so one paragraph stood on two or three screens.
 *  It is drawn once, on the entry scene; the data is unchanged. */
function repeatsEntrySummary(event: RouteSummaryEvent): boolean {
  return /_OUTCOME_/u.test(event.event_id ?? "") || event.event_type === "extraction";
}

export function resolveRouteSummary(
  event: RouteSummaryEvent,
  stats: Record<string, unknown>,
): string | null {
  if (!event.presentation?.widget_overrides?.includes("route_summary") || repeatsEntrySummary(event)) return null;
  const value = stats[ROUTE_SUMMARY_STAT_KEY];
  if (typeof value !== "string" || value.trim().length === 0) return null;
  const summary = value.trim().replace("여의도를 곧장 빠져나와 보급은 두고 왔다. 그 서두름은 검문선의 소음 기록으로 남았다.", "야광 화살표를 따라 여의도를 빠져나왔다.");
  if (!summary.includes("누적 부담과 한소명의 불신이 따라왔다.")) return summary;
  const key = "trust.npc_han_somyeong";
  const score = clampRelationshipValue(key, Number(stats[key] ?? 0));
  const { status } = relationshipTier("trust", score);
  return summary.replace("누적 부담과 한소명의 불신이 따라왔다.", `누적 부담도 남았다. 한소명과의 관계는 ${status} 상태다.`);
}

export const RouteSummaryReceipt: React.FC<{
  event: RouteSummaryEvent;
  stats: Record<string, unknown>;
}> = ({ event, stats }) => {
  const summary = resolveRouteSummary(event, stats);
  if (!summary) return null;

  return (
    <section
      className="route-summary-receipt tactical-frame"
      role="status"
      aria-live="polite"
      aria-label="이전 선택의 후폭풍"
      data-testid="p1-route-summary"
    >
      <header className="route-summary-receipt__header">
        <span className="route-summary-receipt__kicker">이전 선택의 후폭풍</span>
        <span className="route-summary-receipt__lock">되돌릴 수 없음</span>
      </header>
      <p>{summary}</p>
    </section>
  );
};
