import React, { useEffect, useMemo, useState } from "react";
import { contentLoader } from "../loaders/contentLoader";
import { useGameStore } from "../store/gameStore";
import { describeConditions } from "../engine/conditions";
import { buildLastChoiceSelectorModel, type LastChoiceSelectorRow } from "../utils/lastChoiceSelector";
import { resolveChoiceTargetLabel } from "../utils/choiceEconomy";
import { choiceCardLabel } from "../utils/deadlineEventPolicy";
import { routeAxisLabel, routeValueLabel } from "../utils/koreanLabels";
import { questDisplayTitle } from "../utils/survival";
import { Part1AtmosphereFoldLine } from "./AmbientFX";
import "../styles/receipt-polish.css";

function signed(value: number | undefined): string {
  if (value === undefined) return "변경";
  return value > 0 ? `+${value}` : String(value);
}

/** A stat that had no prior value reads as 0, never as the literal "null". */
function axisValue(value: unknown, key: string): string {
  if (["route.current", "route.truth", "route.control", "route.compassion", "route.underworld"].includes(key) && (value == null || typeof value === "string")) {
    if (value == null || value === "") return "미정";
    const labels: Record<string, string> = { force: "강행", careful: "신중", truth: "진실", control: "통제", compassion: "구조", rescue: "구조", underworld: "지하", silence: "침묵", pragmatic: "실리", lock: "통제 유지", bypass: "우회", clean: "정식 거래", forge: "위조", service: "대피 통로", broker: "복구 거래", dongjak_fast: "빠른 동작선", dongjak_safe: "안전 동작선", suseo_rail: "수서 철로", pangyo_delivery_tunnel: "판교 배송 터널" };
    return labels[String(value)] ?? "변경됨";
  }
  if (value === null || value === undefined) return "0";
  return String(value);
}

const QUEST_STATUS_LABEL: Record<string, string> = {
  locked: "잠김",
  active: "진행 중",
  completed: "완료",
  declined: "포기",
  missed: "놓침",
  failed: "실패",
};

function questStatusLabel(status: string): string {
  return QUEST_STATUS_LABEL[status] ?? status;
}

export function ReceiptRow({ row, itemLabel = (itemId) => contentLoader.getItem(itemId)?.name_ko ?? null }: { row: LastChoiceSelectorRow; itemLabel?: (itemId: string) => string | null }) {
  if (row.kind === "axes") {
    const visible = row.mutations.map((mutation) => ({ mutation, label: resolveChoiceTargetLabel(mutation.key) })).filter((entry): entry is { mutation: (typeof row.mutations)[number]; label: string } => Boolean(entry.label));
    if (visible.length === 0) return null;
    return (
    <li data-selector-row="axes">
      <b>즉시 변화</b>
      <ul>{visible.map(({ mutation, label }, index) => <li key={`${mutation.key}:${index}`}>{label} {mutation.delta === undefined ? "" : signed(mutation.delta) + " "}<small>{axisValue(mutation.before, mutation.key)} → {axisValue(mutation.after, mutation.key)}</small></li>)}</ul>
    </li>
    );
  }
  if (row.kind === "items") {
    const visible = row.mutations.map((mutation) => ({ mutation, label: itemLabel(mutation.itemId) })).filter((entry): entry is { mutation: (typeof row.mutations)[number]; label: string } => Boolean(entry.label));
    if (visible.length === 0) return null;
    return (
    <li data-selector-row="items">
      <b>물자 변화</b>
      <ul>{visible.map(({ mutation, label }, index) => <li key={`${mutation.itemId}:${index}`}>{label} {signed(mutation.delta)} <small>{mutation.beforeQty} → {mutation.afterQty}</small></li>)}</ul>
    </li>
    );
  }
  if (row.kind === "relation_gate") return (
    <li data-selector-row="relation-gate">
      <b>{row.distance}단계 내 인물 분기</b>
      <span>{describeConditions(row.conditions, (itemId) => contentLoader.getItem(itemId)?.name_ko ?? "필수 물자")}</span>
    </li>
  );
  const { quest, status, completedObjectives, totalObjectives, resolutionOutcome } = row.quest;
  const completedByReceipt = status === "completed" && resolutionOutcome === "successful";
  const riverExit = completedByReceipt && quest.quest_track_id === "qt_ch02_main";
  const displayTitle = riverExit ? "검은 수로 탈출" : questDisplayTitle(quest);
  return (
    <li data-selector-row="quest" data-quest-kind={quest.kind}>
      <b>{quest.kind === "main" ? "주 임무" : "인근 의뢰"}</b>
      <span>{displayTitle} · {questStatusLabel(status)}{riverExit ? ` · 필수 목표 ${completedObjectives}/${totalObjectives}` : !completedByReceipt && totalObjectives > 0 ? ` ${completedObjectives}/${totalObjectives}` : ""}</span>
    </li>
  );
}

export const LastChoiceReceiptPanel: React.FC = () => {
  const state = useGameStore();
  const [expanded, setExpanded] = useState(false);
  // Collapsed one-line summary by default; the receipt re-collapses whenever a new choice lands.
  const [collapsed, setCollapsed] = useState(true);
  const chapter = contentLoader.getChapter(state.currentChapterId ?? "");
  const model = useMemo(() => buildLastChoiceSelectorModel(chapter, state, 7, contentLoader), [chapter, state]);
  const receiptSequence = model.receipt?.sequence ?? null;
  useEffect(() => { setCollapsed(true); setExpanded(false); }, [receiptSequence]);
  if (!model.receipt || model.stale) return null;
  const choiceLabel = model.receipt.choiceId === "ch02_finish" ? "회수 기록을 봉인하고 수로를 떠난다" : choiceCardLabel(model.receipt.choiceId, model.receipt.choiceLabel);
  const rows = expanded ? model.allRows : model.rows;
  const open = collapsed === false;
  const axisRow = model.allRows.find((row) => row.kind === "axes");
  // S3: the receipt records item mutations, so the collapsed line can say what the choice cost or gave without opening it.
  const statSummary = model.receipt.itemMutations
    .filter((mutation) => mutation.delta !== 0)
    .slice(0, 3)
    .map((mutation) => `${contentLoader.getItem(mutation.itemId)?.name_ko ?? "물자"} ${mutation.delta > 0 ? "+" : ""}${mutation.delta}`)
    .join(" · ");
  // Row 28: the one-line summary named the items and the route but not what the choice cost the body — 「소음 +3」 or
  // 「부상 +4」 only showed after 「자세히」. Survival changes lead, since they are usually the price.
  const survivalSummary = model.receipt.axisMutations
    .filter((mutation) => mutation.kind === "survival" && typeof mutation.before === "number" && typeof mutation.after === "number" && mutation.after !== mutation.before)
    .map((mutation) => ({ label: resolveChoiceTargetLabel(mutation.key), delta: Math.round(Number(mutation.after) - Number(mutation.before)) }))
    .filter((entry): entry is { label: string; delta: number } => Boolean(entry.label) && entry.delta !== 0)
    .slice(0, 2)
    .map((entry) => `${entry.label} ${entry.delta > 0 ? "+" : ""}${entry.delta}`)
    .join(" · ");
  const axisSummary = axisRow && axisRow.kind === "axes"
    ? axisRow.mutations
      .filter((mutation) => routeAxisLabel(mutation.key) && mutation.before !== mutation.after && typeof mutation.after === "string")
      .slice(0, 2)
      .map((mutation) => `${routeAxisLabel(mutation.key)} ${routeValueLabel(mutation.before)}→${routeValueLabel(mutation.after)}`)
      .join(" · ")
    : "";
  return (
    <aside className="last-choice-receipt receipt-panel tactical-frame" data-testid="part1-last-choice-receipt" data-selector-input-hash={model.inputHash} data-collapsed={open ? undefined : "true"} aria-label="방금 선택 결과">
      <header>
        <div><p className="eyebrow">방금 선택</p><strong title={choiceLabel}>{choiceLabel}</strong>{!open && (axisSummary || statSummary || survivalSummary) ? <small className="receipt-axis-summary" data-receipt-axis-summary="true"><span className="receipt-summary-survival">{survivalSummary}</span>{statSummary ? <span className="receipt-summary-items">{survivalSummary ? " · " : ""}{statSummary}</span> : null}{axisSummary ? <span className="receipt-summary-route">{survivalSummary || statSummary ? " · " : ""}{axisSummary}</span> : null}</small> : null}</div>
        <button type="button" className="receipt-toggle" aria-expanded={open} onClick={() => setCollapsed((value) => !value)}>{open ? "접기" : model.allRows.length > 1 ? `자세히 ${model.allRows.length}줄` : "자세히"}</button>
      </header>
      {/* r219 (rubric 26): on a phone's event screen the 「현장 감각」 strip is folded away (CSS) and shows here, in the opened panel. */}
      {state.currentScreenId === "EVENT" ? <div className="receipt-scene-sense-wrap" hidden={!open}><Part1AtmosphereFoldLine /></div> : null}
      <ol hidden={!open}>{rows.map((row) => <ReceiptRow key={row.id} row={row} />)}</ol>
      {open && (model.hiddenCount > 0 || expanded) ? <button type="button" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>{expanded ? "핵심만 보기" : `${model.hiddenCount}개 더 있음`}</button> : null}
    </aside>
  );
};
