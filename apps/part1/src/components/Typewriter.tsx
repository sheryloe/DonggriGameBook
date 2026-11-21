import React, { useEffect, useState } from "react";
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
}

export const Typewriter: React.FC<TypewriterProps> = ({
  text,
  speed = 30,
  delay = 0,
  onComplete,
  className = "",
  instant = false,
}) => {
  const [displayedText, setDisplayedText] = useState("");
  const [isComplete, setIsComplete] = useState(false);

  useEffect(() => {
    let frameId: number | undefined;
    let cancelled = false;
    let completed = false;
    let displayedCount = 0;
    const settings = getPlayerSettings();
    const charMs = Math.max(1, speed * textSpeedMultiplier(settings));
    const startAt = performance.now() + Math.max(0, delay);

    const complete = () => {
      if (cancelled || completed) return;
      completed = true;
      setDisplayedText(text);
      setIsComplete(true);
      onComplete?.();
    };

    setDisplayedText("");
    setIsComplete(false);

    if (!text || instant || settings.textSpeed === "instant" || prefersReducedMotion()) {
      complete();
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
  }, [text, speed, delay, onComplete, instant]);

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
