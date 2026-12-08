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
}> = ({ summary, bodyLines }) => (
  <section className="outcome-copy-receipt" role="status" aria-live="polite" aria-label={outcomeDeltaAnnouncement(summary, bodyLines)}>
    {summary ? <strong>{summary}</strong> : null}
    <ul>
      {bodyLines.map((line, index) => <li key={`outcome-receipt-${index}`}>{line}</li>)}
    </ul>
  </section>
);

export const OutcomeProgressionControl: React.FC<{
  kind: OutcomePresentationKind;
  nextEventTitle: string | null;
  disabled: boolean;
  /** The text is still typing out: the button looks locked, answers a tap by finishing the text and does not continue (r165). */
  revealing?: boolean;
  autoAdvance?: boolean;
  onContinue: () => void;
}> = ({ kind, nextEventTitle, disabled, revealing = false, autoAdvance = false, onContinue }) => (
  <section className={`outcome-receipt outcome-receipt-${kind}`} aria-label="결과 확인" data-outcome-affordance="progression-only" data-auto-advance={autoAdvance ? "routine" : "manual"}>
    <div className="outcome-receipt-heading">
      <span className="eyebrow">선택 결과</span>
      <strong>{kind === "unique-emotional-beat" ? "인물 장면" : kind === "numeric-only-receipt" ? "달라진 것" : "이어지는 길"}</strong>
    </div>
    <button
      type="button"
      className={`outcome-progression-control fx-choice-enter ${disabled || revealing ? "is-locked" : ""}`}
      onClick={onContinue}
      disabled={disabled}
      aria-disabled={disabled || revealing}
      data-testid="outcome-progression-control"
    >
      <span>{autoAdvance ? "지금 이동" : "다음 기록으로"}</span>
      {nextEventTitle ? <small>{nextEventTitle}</small> : null}
    </button>
    {autoAdvance ? <small role="status" aria-live="polite">결과를 읽은 뒤 자동으로 다음 기록으로 이동합니다.</small> : null}
  </section>
);
