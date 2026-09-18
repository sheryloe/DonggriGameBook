import React, { useEffect, useState } from "react";
import { useGameStore } from "../store/gameStore";
import { routeAxisLabel, routeValueLabel } from "../utils/koreanLabels";

// Gamer review 27: a route axis change used to be visible only inside the folded receipt. Say it once, briefly, when it happens.
export const AxisShiftToast: React.FC = () => {
  const receipt = useGameStore((state) => state.lastChoiceReceipt);
  const [message, setMessage] = useState<{ key: number; text: string } | null>(null);
  // The receipt restored from a save is the previous session's choice; announcing it again after 「작전 계속」 made an
  // old route shift look new. Only receipts committed after this mount are announced.
  const mountedSequenceRef = React.useRef(receipt?.sequence ?? null);

  const hideTimerRef = React.useRef<number | null>(null);
  useEffect(() => () => { if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current); }, []);

  useEffect(() => {
    if (!receipt || receipt.sequence === mountedSequenceRef.current) return;
    const shifts = receipt.axisMutations
      .filter((mutation) => mutation.kind === "route" && routeAxisLabel(mutation.key) && mutation.before !== mutation.after && typeof mutation.after === "string")
      .map((mutation) => `${routeAxisLabel(mutation.key)} → ${routeValueLabel(mutation.after)}`);
    if (!shifts.length) return;
    setMessage({ key: receipt.sequence, text: shifts.slice(0, 2).join(" · ") });
    if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current);
    hideTimerRef.current = window.setTimeout(() => { hideTimerRef.current = null; setMessage(null); }, 2600);
  }, [receipt?.sequence]);

  if (!message) return null;
  return (
    <div key={message.key} className="axis-shift-toast tactical-frame" role="status" aria-live="polite" data-part1-axis-shift="true">
      <span className="eyebrow">경로가 기울었다</span>
      <strong>{message.text}</strong>
    </div>
  );
};
