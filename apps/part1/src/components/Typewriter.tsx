import React, { useEffect, useRef, useState } from "react";
import { playTextTick } from "../utils/audio";
import { prefersReducedMotion } from "../utils/frameFx";
import { getPlayerSettings, textSpeedMultiplier } from "../utils/playerSettings";

interface TypewriterProps {
  text: string;
  speed?: number;
  delay?: number;
  onComplete?: () => void;
  className?: string;
  /** WI-188: when true the full text is shown at once (player skipped the reveal). */
  instant?: boolean;
  /** r219: while true the line waits (nothing typed, nothing counted) so paragraphs type one after another; instant / reduced motion still show it at once. */
  hold?: boolean;
}

export const Typewriter: React.FC<TypewriterProps> = ({
  text,
  speed = 30,
  delay = 0,
  onComplete,
  className = "",
  instant = false,
  hold = false,
}) => {
  const [displayedText, setDisplayedText] = useState("");
  const [isComplete, setIsComplete] = useState(false);
  // r219: onComplete fires once per text when the effect restarts (hold released after an instant reveal). A line that only finished
  // because it was instant is typed again if the instant flag goes away (the parent's reset after a stale render), and counts then.
  const completedRef = useRef<{ text: string; viaInstant: boolean } | null>(null);

  useEffect(() => {
    let frameId: number | undefined;
    let cancelled = false;
    let completed = false;
    let displayedCount = 0;
    const settings = getPlayerSettings();
    const charMs = Math.max(1, speed * textSpeedMultiplier(settings));
    const startAt = performance.now() + Math.max(0, delay);

    const complete = (viaInstant = false) => {
      if (cancelled || completed) return;
      completed = true;
      setDisplayedText(text);
      setIsComplete(true);
      completedRef.current = { text, viaInstant };
      onComplete?.();
    };

    const instantNow = !text || instant || settings.textSpeed === "instant" || prefersReducedMotion();
    const counted = completedRef.current?.text === text;
    if (counted && !(completedRef.current?.viaInstant && !instantNow)) {
      // Already counted once: show the whole line and stay quiet.
      completed = true;
      setDisplayedText(text);
      setIsComplete(true);
      return () => {
        cancelled = true;
      };
    }
    if (counted) completedRef.current = null;

    setDisplayedText("");
    setIsComplete(false);

    if (instantNow) {
      complete(true);
      return () => {
        cancelled = true;
      };
    }

    // Waiting for the paragraph before it: stay empty (pending) and start when released.
    if (hold) {
      return () => {
        cancelled = true;
      };
    }

    const tick = (now: number) => {
      if (cancelled) return;

      if (document.hidden) {
        complete();
        return;
      }

      if (now < startAt) {
        frameId = window.requestAnimationFrame(tick);
        return;
      }

      const nextCount = Math.min(text.length, Math.floor((now - startAt) / charMs) + 1);
      if (nextCount > displayedCount) {
        const nextChar = text.charAt(nextCount - 1);
        if (nextChar.trim() && nextCount % 6 === 0) {
          playTextTick();
        }
        displayedCount = nextCount;
        setDisplayedText(text.slice(0, nextCount));
      }

      if (displayedCount >= text.length) {
        complete();
        return;
      }

      frameId = window.requestAnimationFrame(tick);
    };

    const handleVisibilityChange = () => {
      if (document.hidden) complete();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    frameId = window.requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (frameId) window.cancelAnimationFrame(frameId);
    };
  }, [text, speed, delay, onComplete, instant, hold]);

  return (
    <span className={`typing-container ${className}${!isComplete && displayedText.length === 0 ? " is-pending" : ""}`}>
      {/* a11y: screen readers get the whole line at once; the per-frame reveal is visual only (it used to stream
          a few characters at a time into the scene's live region). */}
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {displayedText}
        {/* One cursor where the text is being typed — lines still waiting their turn no longer each blink one. */}
        {!isComplete && displayedText.length > 0 && <span className="typing-cursor" />}
        {/* Gamer review 65: the untyped rest holds its place (invisible), so lines no longer re-wrap and the panel no
            longer grows under the reader's eye while a sentence types out. */}
        {!isComplete && displayedText.length < text.length ? <span className="typing-rest">{text.slice(displayedText.length)}</span> : null}
      </span>
    </span>
  );
};
