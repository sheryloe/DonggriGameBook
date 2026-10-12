import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useGameStore } from "../store/gameStore";
import { getPart1SaveState } from "../store/part1SafeStorage";
// Always mounted with the HUD, so the shared dock/backdrop rules load on every screen (the screens are lazy chunks).
import "../styles/ending-safehouse-polish.css";
// r124 chrome fixes (HUD deadline chip, scene-sense strip, failed images, Korean line breaks) — loaded after the rules it refines.
import "../styles/chrome-polish.css";

// Dock placement for the 설정·오디오 buttons and this badge (kept in this always-mounted module so the P1 source set
// stays the same file count the STEP-02 toolchain lock pins).
// Gamer review 62 (2026-10-03): on phones the fixed 설정·오디오 buttons came back over the text whenever scrolling paused
// (52 covered lines on the ending screen at 375px; also the result, failure and battle cards), and the autosave toast sat
// on the first card. Below this width both dock into a row that is chrome, not content: the HUD's button row where the
// screen has a HUD, otherwise the scene-sense row at the top of the screen. At 1280px the floating dock still covered map
// nodes, the briefing failure line and the event footnote, so every width docks; the floating layout is only the fallback
// for a screen with neither row.
export const HUD_DOCK_QUERY = "all";

export type DockKind = "hud" | "screen";
export type DockSlot = { element: HTMLElement; kind: DockKind } | null;

// At tablet widths the HUD's stats already take two rows and two more buttons pushed its button row onto a third
// (86 → 127px at 768); there the scene row carries them instead.
const HUD_TOO_NARROW_QUERY = "(min-width: 721px) and (max-width: 1100px)";

function findSlot(): DockSlot {
  if (typeof document === "undefined") return null;
  const hud = document.querySelector<HTMLElement>("[data-part1-hud-dock='true']");
  const screen = document.querySelector<HTMLElement>("[data-part1-screen-dock-slot='true']");
  const hudTooNarrow = typeof window !== "undefined" && window.matchMedia?.(HUD_TOO_NARROW_QUERY).matches;
  if (hud && !(hudTooNarrow && screen)) return { element: hud, kind: "hud" };
  return screen ? { element: screen, kind: "screen" } : null;
}

const sameSlot = (left: DockSlot, right: DockSlot) => left?.element === right?.element;

/** Where the dock renders on this screen, or null when the floating layout applies. */
export function useHudDockSlot(watchKey: unknown): DockSlot {
  const [slot, setSlot] = useState<DockSlot>(null);
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const media = window.matchMedia(HUD_DOCK_QUERY);
    const refresh = () => {
      const next = media.matches ? findSlot() : null;
      setSlot((current) => (sameSlot(current, next) ? current : next));
    };
    const frame = window.requestAnimationFrame(refresh);
    media.addEventListener?.("change", refresh);
    window.addEventListener("resize", refresh);
    // The HUD and the scene row mount and unmount with the screen; follow whichever slot is live.
    const observer = typeof MutationObserver === "function" ? new MutationObserver(refresh) : null;
    observer?.observe(document.body, { childList: true, subtree: true });
    return () => {
      window.cancelAnimationFrame(frame);
      media.removeEventListener?.("change", refresh);
      window.removeEventListener("resize", refresh);
      observer?.disconnect();
    };
  }, [watchKey]);
  return slot && slot.element.isConnected ? slot : null;
}

// Gamer review 92: progress was always saved locally, but nothing on screen said so. A short badge after each
// completed event or chapter entry tells the player the record is safe to close.
export const AutosaveBadge: React.FC = () => {
  const completedCount = useGameStore((state) => state.completedEvents.length);
  const chapterId = useGameStore((state) => state.currentChapterId);
  const screenId = useGameStore((state) => state.currentScreenId);
  const [visibleKey, setVisibleKey] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const first = useRef(true);
  // Gamer review 62 (2026-10-03): on phones the badge shows in the HUD button row instead of over the first card.
  const dockSlot = useHudDockSlot(screenId);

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
  const fullText = failed ? "자동 저장 실패 — 기기 저장 공간을 확인하세요" : "기록 자동 저장됨";
  const badge = (
    // r127 review 51/62 (2026-10-09): docked, the toast used to overlay the 설정·오디오 buttons for 1.4 s. Now it is a short
    // inline chip placed before them (CSS order), with the full sentence left to the live region.
    <div key={visibleKey} className="autosave-badge" role="status" aria-live="polite" aria-label={fullText} data-part1-autosave={failed ? "failed" : "true"} data-docked={dockSlot?.kind}>
      {dockSlot ? (failed ? "저장 실패" : "저장됨") : fullText}
    </div>
  );
  return dockSlot ? createPortal(badge, dockSlot.element) : badge;
};
