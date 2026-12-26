import React from "react";
import type { OutcomePresentationKind } from "../content/outcomePresentationManifest";

export function outcomeDeltaAnnouncement(summary: string, bodyLines: readonly string[]): string {
  return [summary, ...bodyLines].map((line) => line.trim()).filter(Boolean).join(" ");
}

export const OutcomeAccessibilityStatus: React.FC<{
  summary: string;
  bodyLines: readonly string[];
}> = ({ summary, bodyLines }) => (
  <p className="sr-only outcome-delta-announcement" role="status" aria-live="polite" aria-label={outcomeDeltaAnnouncement(summary, bodyLines)}>
    {outcomeDeltaAnnouncement(summary, bodyLines)}
  </p>
);

export const OutcomeCopyReceipt: React.FC<{
  summary: string;
  bodyLines: readonly string[];
  /** r296: the scene title names this live region; the label below repeats its whole text, and aria-labelledby wins over it. */
  labelledBy?: string;
}> = ({ summary, bodyLines, labelledBy }) => (
  <section className="outcome-copy-receipt" role="status" aria-live="polite" aria-label={outcomeDeltaAnnouncement(summary, bodyLines)} aria-labelledby={labelledBy}>
    {summary ? <strong>{summary}</strong> : null}
    <ul>
      {bodyLines.map((line, index) => <li key={`outcome-receipt-${index}`}>{line}</li>)}
    </ul>
  </section>
);

export const OutcomeProgressionControl: React.FC<{
  kind: OutcomePresentationKind;
  itemChanges?: string;
  opensMap?: boolean;
  nextEventTitle: string | null;
  disabled: boolean;
  /** The text is still typing out: the button looks locked, answers a tap by finishing the text and does not continue (r165). */
  revealing?: boolean;
  autoAdvance?: boolean;
  onContinue: () => void;
}> = ({ kind, itemChanges, opensMap = false, nextEventTitle, disabled, revealing = false, autoAdvance = false, onContinue }) => (
  <section className={`outcome-receipt outcome-receipt-${kind}`} aria-label="결과 확인" data-outcome-affordance="progression-only" data-auto-advance={autoAdvance ? "routine" : "manual"}>
    <div className="outcome-receipt-heading">
      <span className="eyebrow">선택 결과</span>
      <strong>{kind === "unique-emotional-beat" ? "인물 장면" : itemChanges ? "물자 변화" : "이어지는 길"}</strong>
    </div>
    {itemChanges ? <span>{itemChanges}</span> : null}
    <button
      type="button"
      className={`outcome-progression-control fx-choice-enter ${disabled || revealing ? "is-locked" : ""}`}
      onClick={onContinue}
      disabled={disabled}
      aria-disabled={disabled || revealing}
      data-testid="outcome-progression-control"
    >
      <span>{opensMap ? "지도에서 길 선택" : nextEventTitle ? "다음 기록으로" : "계속하기"}</span>
      {nextEventTitle ? <small>{nextEventTitle}</small> : null}
    </button>
    {autoAdvance ? <small role="status" aria-live="polite">{opensMap ? "잠시 뒤 지도가 열립니다. 이동할 곳은 직접 고르세요." : "결과를 읽은 뒤 자동으로 계속합니다."}</small> : null}
  </section>
);
