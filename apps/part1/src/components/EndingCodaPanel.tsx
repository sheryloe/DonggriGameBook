import React from "react";
import { FoldWord } from "./EndingCompass";
import type { Part1EndingCoda } from "../content/part1EndingCoda";
import { contentLoader } from "../loaders/contentLoader";
import { prefersReducedMotion } from "../utils/frameFx";
import { getPlayerSettings, subscribePlayerSettings } from "../utils/playerSettings";

type CameraStop = readonly [originX: number, originY: number, scale: number];

// gamer review row 88: the 60-second coda held one still image for all four beats. Each beat now eases the camera
// toward the part of the cut that beat talks about (the named person, the list, the far light), so the image moves
// with the words. Stops are percentages of the image; scale stays under 1.35, so the 1672px cut is still drawn at
// native sharpness or better in the widest (about 900px) result column.
const CODA_CAMERA: Record<string, readonly [CameraStop, CameraStop, CameraStop, CameraStop]> = {
  P1_END_MIRROR_WITNESS: [[18, 22, 1.1], [62, 58, 1.3], [20, 48, 1.3], [88, 38, 1.28]],
  P1_END_SIGNAL_KEEPERS: [[70, 24, 1.12], [55, 66, 1.28], [18, 62, 1.32], [94, 24, 1.3]],
  P1_END_SMUGGLER_TIDE: [[50, 40, 1.06], [50, 28, 1.3], [16, 60, 1.3], [62, 20, 1.28]],
  P1_END_CONTROLLED_PASSAGE: [[50, 45, 1.08], [16, 60, 1.32], [62, 55, 1.26], [74, 30, 1.24]],
  P1_END_ASHEN_ESCAPE: [[50, 55, 1.08], [18, 55, 1.32], [56, 50, 1.22], [45, 26, 1.28]],
};
const CAMERA_REST: CameraStop = [50, 50, 1];
const CODA_BEAT_MS = 15_000;

// r216 (gap #18): the beats used to open every 15 seconds no matter what the player had set, with no way to stop or step, and the whole list was a live region, so each new line was read out over whatever the reader was on.
// Now: 「자동 진행」 (the app's own setting) and the system's 「동작 줄이기」 turn the timer off, 「다음 문단」 steps by hand, 「멈춤」 holds the timer, and only a step the player takes is announced.
// The sentences, their order, the slot ids and the camera stops are unchanged; this is only how the same four beats are shown.
// r218: only the first of the four paragraphs is open; the other three sit behind 「후일담 이어 읽기 (3문단)」 (closed), so the page does not grow while it is read and the new-game action stays about two screens down.
// Opening the fold shows the second paragraph and starts the r216 controls and timer exactly as before; the timer does not run while the fold is closed. 「후일담·최종 기록 전체 보기」 opens it and shows all four.
// r183 (row 96): `ownSkip={false}` hides the panel's own 「후일담 전체 보기」 button; the result screen then drives it through `revealAll` from its single 「후일담·최종 기록 전체 보기」 button.
export const EndingCodaPanel: React.FC<{ coda: Part1EndingCoda; revealAll?: boolean; ownSkip?: boolean }> = ({ coda, revealAll = false, ownSkip = true }) => {
  const [visibleBeat, setVisibleBeat] = React.useState(0);
  const [seen, setSeen] = React.useState(false);
  const [paused, setPaused] = React.useState(false);
  const [foldOpen, setFoldOpen] = React.useState(false);
  const [announcement, setAnnouncement] = React.useState("");
  const [autoAdvanceSetting, setAutoAdvanceSetting] = React.useState(() => getPlayerSettings().autoAdvance);
  const [reducedMotion, setReducedMotion] = React.useState(() => prefersReducedMotion());
  const rootRef = React.useRef<HTMLElement | null>(null);
  const visibleRef = React.useRef(0);
  visibleRef.current = visibleBeat;
  const visual = contentLoader.resolveImageUrl("CH05", coda.visualSlot);
  const [originX, originY, scale] = seen ? CODA_CAMERA[coda.endingId]?.[visibleBeat] ?? CAMERA_REST : CAMERA_REST;
  const lastBeat = coda.beats.length - 1;
  const autoOn = autoAdvanceSetting && !reducedMotion;
  const moreToShow = visibleBeat < lastBeat;

  React.useEffect(() => subscribePlayerSettings((settings) => setAutoAdvanceSetting(settings.autoAdvance)), []);
  React.useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return undefined;
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReducedMotion(query.matches);
    query.addEventListener?.("change", onChange);
    return () => query.removeEventListener?.("change", onChange);
  }, []);

  // WI-180: the beats start when the panel is actually in view, not when the result mounts.
  React.useEffect(() => {
    setVisibleBeat(0);
    setSeen(false);
    setPaused(false);
    setFoldOpen(false);
    setAnnouncement("");
    const node = rootRef.current;
    if (!node || typeof IntersectionObserver === "undefined") { setSeen(true); return; }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) { setSeen(true); observer.disconnect(); }
    }, { threshold: 0.25 });
    observer.observe(node);
    return () => observer.disconnect();
  }, [coda.endingId]);
  React.useEffect(() => {
    if (!revealAll) return;
    // 「후일담·최종 기록 전체 보기」 is a step the player took: say the lines that just opened.
    if (visibleRef.current < lastBeat) setAnnouncement(coda.beats.slice(visibleRef.current + 1).join(" "));
    setFoldOpen(true);
    setVisibleBeat(lastBeat);
  }, [revealAll, coda.endingId, coda.beats, lastBeat]);
  // One 15-second timer for the next beat, only while the timer is on, not held, and the panel has been seen; every step (timer or hand) schedules a new one.
  // A beat that came from the timer is not announced; the text is in the page for anyone reading it.
  React.useEffect(() => {
    if (!seen || !foldOpen || !autoOn || paused || visibleBeat >= lastBeat) return undefined;
    const timer = window.setTimeout(() => setVisibleBeat((current) => Math.min(lastBeat, Math.max(current, visibleBeat + 1))), CODA_BEAT_MS);
    return () => window.clearTimeout(timer);
  }, [seen, foldOpen, autoOn, paused, visibleBeat, lastBeat, coda.endingId]);

  const stepByHand = () => {
    const next = Math.min(lastBeat, visibleBeat + 1);
    setVisibleBeat(next);
    setAnnouncement(coda.beats[next] ?? "");
  };
  const onFoldToggle = (event: React.SyntheticEvent<HTMLDetailsElement>) => {
    const open = event.currentTarget.open;
    if (open === foldOpen) return;
    setFoldOpen(open);
    if (open && visibleBeat < 1) { setVisibleBeat((current) => Math.max(current, 1)); setAnnouncement(coda.beats[1] ?? ""); }
  };
  const showAll = () => {
    setFoldOpen(true);
    setAnnouncement(coda.beats.slice(visibleBeat + 1).join(" "));
    setVisibleBeat(lastBeat);
  };

  return (
    <section
      ref={rootRef}
      className="objective-panel tactical-frame"
      data-testid="part1-ending-coda"
      data-ending-id={coda.endingId}
      data-duration-seconds={coda.durationSeconds}
      data-visual-slot={coda.visualSlot}
      data-audio-slot={coda.audioSlot}
      data-slot-state={coda.slotState}
      data-coda-auto={autoOn && !paused ? "on" : "off"}
      style={{ background: "rgba(0,0,0,0.48)", border: "1px solid rgba(255,176,110,0.28)", marginBottom: "20px" }}
    >
      {visual ? (
        <div className="ending-coda-frame" data-coda-camera-beat={seen ? visibleBeat : "rest"}>
          <img
            alt="선택한 결말 이후의 생존자 장면"
            data-testid="part1-ending-coda-visual"
            src={visual}
            className="ending-coda-visual"
            style={{ transformOrigin: `${originX}% ${originY}%`, transform: `scale(${scale})` }}
          />
          <span className="ending-coda-beat-mark" aria-hidden="true">{seen ? `후일담 ${visibleBeat + 1}/${coda.beats.length}문단` : ""}</span>
        </div>
      ) : null}
      <p className="panel-label">결말 후일담</p>
      {/* Row 75 named the playing coda track here; r205: the result header already says 「♪ 결말 테마 「…」」 with the replay button, so the card no longer repeats it. */}
      <p data-testid="part1-ending-named-reaction" style={{ color: "#ffd29d", marginTop: "10px" }}>{coda.namedHumanReaction}</p>
      <div style={{ display: "grid", gap: "12px", lineHeight: 1.75 }}>
        {coda.beats.slice(0, 1).map((beat, index) => <p key={`${coda.endingId}-coda-${index}`} style={{ margin: 0 }}>{beat}</p>)}
      </div>
      {/* Only what the player steps to is spoken; the timer's beats are not (a polite region that grew by itself every 15 seconds read over the reader). */}
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true" data-testid="part1-ending-coda-announce">{announcement}</div>
      {lastBeat > 0 ? (
        <details className="ending-coda-fold" data-testid="part1-ending-coda-fold" data-part1-coda-fold={foldOpen ? "open" : "closed"} open={foldOpen} onToggle={onFoldToggle}>
          <summary role="button">후일담 이어 읽기 ({lastBeat}문단)<FoldWord /></summary>
          {foldOpen ? (
            <div className="ending-coda-fold__beats" style={{ display: "grid", gap: "12px", lineHeight: 1.75, marginTop: "10px" }}>
              {coda.beats.slice(1, visibleBeat + 1).map((beat, index) => <p key={`${coda.endingId}-coda-${index + 1}`} style={{ margin: 0 }}>{beat}</p>)}
            </div>
          ) : null}
      {moreToShow && foldOpen ? (
        <div className="ending-coda-controls" data-part1-coda-controls="true">
          <button className="secondary-action tactical-frame" type="button" data-part1-coda-next="true" onClick={stepByHand}>다음 문단</button>
          {autoOn ? (
            <button className="secondary-action tactical-frame" type="button" data-part1-coda-pause="true" aria-pressed={paused} onClick={() => setPaused((value) => !value)}>
              {paused ? "자동 넘김 다시 시작" : "자동 넘김 멈춤"}
            </button>
          ) : (
            <span className="ending-coda-controls__note" data-part1-coda-auto-off="true">{reducedMotion && autoAdvanceSetting ? "동작 줄이기 설정으로 자동 넘김을 껐습니다." : "자동 진행 설정이 꺼져 있어 직접 넘깁니다."}</span>
          )}
          {ownSkip ? <button className="secondary-action tactical-frame" type="button" onClick={showAll}>후일담 전체 보기</button> : null}
        </div>
      ) : null}
        </details>
      ) : null}
    </section>
  );
};
