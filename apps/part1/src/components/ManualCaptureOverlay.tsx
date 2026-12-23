import React, { useEffect, useState } from "react";
import { manualCaptureChallenge } from "../generated/manualCaptureChallenge";

const CAPTURE_OVERLAY_SCREENS = new Set<string>([
  "PROLOGUE",
  "BRIEFING",
  "CHAPTER_MAP",
  "EVENT",
  "BATTLE",
  "SAFEHOUSE",
  "DEADLINE_CONSEQUENCE",
]);

function isLocalStorageEnabled(): boolean {
  try {
    const value = window.localStorage.getItem(manualCaptureChallenge.enableLocalStorageKey);
    return value === "1" || value === "true";
  } catch {
    return false;
  }
}

function readManualCaptureOverlayEnabled(): boolean {
  if (typeof window === "undefined") return false;
  const params = new URLSearchParams(window.location.search);
  const queryEnabled = params.get("manualCapture") === "1" || params.get("manualCapture") === "true";
  const localStorageEnabled = isLocalStorageEnabled();
  return queryEnabled || localStorageEnabled;
}

type ManualCaptureOverlayProps = {
  screenId: string | null | undefined;
};

export const ManualCaptureOverlay: React.FC<ManualCaptureOverlayProps> = ({ screenId }) => {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const sync = () => setEnabled(readManualCaptureOverlayEnabled());
    sync();
    window.addEventListener("storage", sync);
    window.addEventListener("part1-manual-capture-overlay-refresh", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("part1-manual-capture-overlay-refresh", sync);
    };
  }, []);

  if (!enabled || !CAPTURE_OVERLAY_SCREENS.has(String(screenId ?? ""))) return null;

  return (
    <aside
      className="manual-capture-overlay tactical-frame"
      aria-label="Manual capture challenge"
      data-part1-manual-capture-overlay="true"
      data-part1-manual-capture-challenge={manualCaptureChallenge.challengePhrase}
      data-part1-manual-capture-source-hash={manualCaptureChallenge.challengeSourceHash}
      data-part1-public-go-allowed={String(manualCaptureChallenge.publicGoAllowed)}
      data-part1-manual-score-autofill-allowed={String(manualCaptureChallenge.manualScoreAutofillAllowed)}
    >
      <span className="manual-capture-overlay__label">MANUAL CAPTURE</span>
      <strong data-part1-manual-capture-visible-text="true">
        {manualCaptureChallenge.requiredVisibleCaptureText}
      </strong>
    </aside>
  );
};
