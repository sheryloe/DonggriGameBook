import React, { useEffect, useRef, useState } from "react";
import { useGameStore } from "../store/gameStore";
import { getPart1SaveState } from "../store/part1SafeStorage";

// Gamer review 92: progress was always saved locally, but nothing on screen said so. A short badge after each
// completed event or chapter entry tells the player the record is safe to close.
export const AutosaveBadge: React.FC = () => {
  const completedCount = useGameStore((state) => state.completedEvents.length);
  const chapterId = useGameStore((state) => state.currentChapterId);
  const [visibleKey, setVisibleKey] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const key = Date.now();
    // Read the storage adapter's last result: a quota or write failure must not flash 「저장됨」.
    const state = getPart1SaveState();
    setFailed(state.status === "degraded" && state.code !== "saved");
    setVisibleKey(key);
    const timer = window.setTimeout(() => setVisibleKey((current) => (current === key ? null : current)), 1400);
    return () => window.clearTimeout(timer);
  }, [completedCount, chapterId]);

  if (visibleKey === null) return null;
  return (
    <div key={visibleKey} className="autosave-badge" role="status" aria-live="polite" data-part1-autosave={failed ? "failed" : "true"}>
      {failed ? "자동 저장 실패 — 기기 저장 공간을 확인하세요" : "기록 자동 저장됨"}
    </div>
  );
};
