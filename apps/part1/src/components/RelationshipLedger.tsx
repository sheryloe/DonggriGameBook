import React from "react";
import { useGameStore } from "../store/gameStore";
import { getCarryLedgerEntries, getRelationshipEntries } from "../utils/relationshipLedger";

const TONE_COLOR = {
  hostile: "#ff8f86",
  neutral: "var(--text-muted)",
  forming: "var(--gold-color)",
  cooperative: "var(--accent-color)",
  allied: "#8fe3b1",
} as const;

export const RelationshipLedger: React.FC<{ variant?: "journal" | "result" }> = ({ variant = "journal" }) => {
  const { stats, flags, currentChapterId } = useGameStore();
  const relationships = getRelationshipEntries(stats, currentChapterId);
  const carryRows = getCarryLedgerEntries(flags, currentChapterId);

  return (
    <section className={"relationship-ledger tactical-frame relationship-ledger-" + variant} data-testid="part1-relationship-ledger" style={{ marginTop: "16px", padding: "14px", border: "1px solid rgba(255,176,110,0.2)", background: "rgba(0,0,0,0.24)" }}>
      <header>
        <p className="eyebrow">관계망 · 인계 기록</p>
        <strong>누가 우리 선택을 기억하는가</strong>
      </header>
      <div style={{ marginTop: "12px", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "8px" }}>
        {relationships.map((entry) => (
          <article key={entry.key} data-relation-key={entry.key} data-relation-status={entry.tone} style={{ padding: "10px", background: "rgba(255,255,255,0.025)", borderLeft: "3px solid " + TONE_COLOR[entry.tone] }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: "10px" }}>
              <strong>{entry.label}</strong>
              <span style={{ color: TONE_COLOR[entry.tone], fontSize: "0.72rem" }}>{entry.status}</span>
            </div>
            <small style={{ color: "var(--text-muted)" }}>{entry.affiliation} · 현장에서 확인된 관계</small>
          </article>
        ))}
      </div>
      <div style={{ marginTop: "14px" }}>
        <p className="panel-label">후속 인계 원장</p>
        <ol style={{ listStyle: "none", padding: 0, margin: "8px 0 0", display: "grid", gap: "8px" }}>
          {carryRows.map((row) => (
            <li key={row.id} data-carry-id={row.id} data-carry-resolved={row.resolved ? "true" : "false"} style={{ padding: "10px", background: "rgba(255,255,255,0.02)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: "10px" }}><strong>{row.label}</strong><span className="status-chip">{row.status}</span></div>
              <p style={{ margin: "5px 0 0", color: "var(--text-muted)", fontSize: "0.76rem", lineHeight: 1.45 }}>{row.detail}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
};
