import React from "react";
import { useGameStore } from "../store/gameStore";
import { contentLoader } from "../loaders/contentLoader";
import { routeAxisLabel, routeValueLabel } from "../utils/koreanLabels";

// Gamer review 67/18: from the second chapter on, the briefing says what this record is carrying in — the route the
// player has set so far and the gear in the bag — so a chapter opens as a continuation instead of a fresh page.
const AXES = ["route.truth", "route.control", "route.compassion", "route.underworld"] as const;

export const CarryOverPanel: React.FC<{ chapterId: string }> = ({ chapterId }) => {
  const stats = useGameStore((state) => state.stats);
  const inventory = useGameStore((state) => state.inventory);
  if (chapterId === "CH01") return null;
  const axes = AXES.map((key) => ({ key, label: routeAxisLabel(key) ?? key, value: stats[key] })).filter((axis) => axis.value != null && axis.value !== "");
  const items = inventory
    .filter((entry) => Number(entry.quantity ?? 0) > 0)
    .map((entry) => ({ id: entry.item_id, name: contentLoader.getItem(entry.item_id)?.name_ko ?? null, quantity: Number(entry.quantity ?? 0) }))
    .filter((entry): entry is { id: string; name: string; quantity: number } => Boolean(entry.name))
    .slice(0, 6);
  if (!axes.length && !items.length) return null;
  return (
    <section className="objective-panel tactical-frame carry-over-panel" aria-label="이 기록이 가지고 온 것" data-part1-carry-over={chapterId}>
      <p className="panel-label">이 기록이 가지고 온 것</p>
      {axes.length ? (
        <p className="carry-over-row">{axes.map((axis) => <span key={axis.key} className="status-chip">{axis.label} · {routeValueLabel(axis.value)}</span>)}</p>
      ) : null}
      {items.length ? (
        <p className="carry-over-row">{items.map((item) => <span key={item.id} className="status-chip">{item.name}{item.quantity > 1 ? ` ×${item.quantity}` : ""}</span>)}</p>
      ) : null}
    </section>
  );
};
