import React from "react";
import type { GameEvent } from "../types/game";

export const ROUTE_SUMMARY_STAT_KEY = "widget_state.route_summary" as const;

type RouteSummaryEvent = Pick<GameEvent, "presentation">;

export function resolveRouteSummary(
  event: RouteSummaryEvent,
  stats: Record<string, unknown>,
): string | null {
  if (!event.presentation?.widget_overrides?.includes("route_summary")) return null;
  const value = stats[ROUTE_SUMMARY_STAT_KEY];
  if (typeof value !== "string" || value.trim().length === 0) return null;
  return value.trim();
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
