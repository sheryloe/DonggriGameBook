import React from "react";
import { buildPart1DiegeticReplayHints, readPart1ReplayDiscoveries } from "../utils/replayDiscovery";

export const ReplayDiscoveryArchive: React.FC<{ currentEndingId?: string }> = ({ currentEndingId }) => {
  const [entries, setEntries] = React.useState(() => readPart1ReplayDiscoveries());
  const hints = buildPart1DiegeticReplayHints(entries.length);
  // r166: folded on a phone (the final screen was 4,272px at 375); open on wider screens.
  const [openByDefault] = React.useState(() => typeof window === "undefined" || !window.matchMedia || window.matchMedia("(min-width: 721px)").matches);

  React.useEffect(() => {
    const update = () => setEntries(readPart1ReplayDiscoveries());
    window.addEventListener("part1-replay-discovery", update);
    window.addEventListener("storage", update);
    return () => {
      window.removeEventListener("part1-replay-discovery", update);
      window.removeEventListener("storage", update);
    };
  }, []);

  return (
    <section className="objective-panel tactical-frame" data-testid="part1-replay-discovery-archive" data-discovered-count={entries.length} data-spoiler-safe="true" data-hint-level={hints.length} style={{ background: "rgba(0,0,0,0.38)", border: "1px solid rgba(156,207,214,0.28)", marginTop: "16px" }}>
      <details className="replay-archive-fold" open={openByDefault}>
        <summary role="button" className="panel-label">다회차 발견 기록 · {entries.length}/5</summary>
      {entries.length ? (
        <ol style={{ margin: "10px 0 0", paddingLeft: "22px", display: "grid", gap: "10px" }}>
          {entries.map((entry) => (
            <li key={entry.endingId} data-ending-id={entry.endingId}>
              <strong style={{ display: "block", color: "#ffd29d" }}>{entry.title}</strong>
              {/* r290: the clue of the ending on this page is the last line of its scene above. */}
              {entry.endingId === currentEndingId ? <span style={{ color: "var(--text-muted)" }}>이번 결말</span> : <span style={{ color: "var(--text-muted)" }}>{entry.clue}</span>}
            </li>
          ))}
        </ol>
      ) : <p>아직 확인한 결말이 없습니다. 이 목록에서 미발견 결말의 이름과 조건은 공개하지 않습니다.</p>}
      {hints.length ? (
        <div data-testid="part1-diegetic-replay-hints" style={{ marginTop: "14px" }}>
          <p className="panel-label">다음 작전에서 열리는 단서 · {hints.length}/3</p>
          <ol style={{ margin: "8px 0 0", paddingLeft: "22px", display: "grid", gap: "8px" }}>
            {hints.map((hint) => <li key={hint.level} data-hint-level={hint.level}>{hint.text}</li>)}
          </ol>
        </div>
      ) : null}
      </details>
    </section>
  );
};
