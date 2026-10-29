import React from "react";
import type { Part1EndingCoda } from "../content/part1EndingCoda";
import { contentLoader } from "../loaders/contentLoader";
import { PART1_ENDING_CODA_TRACKS } from "../utils/bgm";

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

// r183 (row 96): `ownSkip={false}` hides the panel's own 「후일담 전체 보기」 button; the result screen then drives it through `revealAll` from its single 「후일담·최종 기록 전체 보기」 button.
export const EndingCodaPanel: React.FC<{ coda: Part1EndingCoda; revealAll?: boolean; ownSkip?: boolean }> = ({ coda, revealAll = false, ownSkip = true }) => {
  const [visibleBeat, setVisibleBeat] = React.useState(0);
  const [seen, setSeen] = React.useState(false);
  const rootRef = React.useRef<HTMLElement | null>(null);
  const visual = contentLoader.resolveImageUrl("CH05", coda.visualSlot);
  const codaTrackTitle = coda.audioSlot in PART1_ENDING_CODA_TRACKS ? PART1_ENDING_CODA_TRACKS[coda.audioSlot as keyof typeof PART1_ENDING_CODA_TRACKS].title : null;
  const [originX, originY, scale] = seen ? CODA_CAMERA[coda.endingId]?.[visibleBeat] ?? CAMERA_REST : CAMERA_REST;

  // WI-180: the 15-second beats start when the panel is actually in view, not when the result mounts.
  React.useEffect(() => {
    setVisibleBeat(0);
    setSeen(false);
    const node = rootRef.current;
    if (!node || typeof IntersectionObserver === "undefined") { setSeen(true); return; }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) { setSeen(true); observer.disconnect(); }
    }, { threshold: 0.25 });
    observer.observe(node);
    return () => observer.disconnect();
  }, [coda.endingId]);
  React.useEffect(() => {
    if (revealAll) setVisibleBeat(coda.beats.length - 1);
  }, [revealAll, coda.endingId, coda.beats.length]);
  React.useEffect(() => {
    if (!seen) return;
    // Never step back: 「후일담 전체 보기」 jumps to the last beat and the pending timers must not fold it again.
    const timers = [1, 2, 3].map((beat) => window.setTimeout(() => setVisibleBeat((current) => Math.max(current, beat)), beat * 15_000));
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [seen, coda.endingId]);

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
          <span className="ending-coda-beat-mark" aria-hidden="true">{seen ? `${visibleBeat + 1} / ${coda.beats.length}` : ""}</span>
        </div>
      ) : null}
      <p className="panel-label">결말 후일담</p>
      {/* Row 75: each ending has its own coda track; name the one that is playing so the music reads as this ending's. */}
      {codaTrackTitle ? <p className="ending-coda-track" data-part1-coda-track={coda.audioSlot}>♪ 결말 테마 「{codaTrackTitle}」</p> : null}
      <p data-testid="part1-ending-named-reaction" style={{ color: "#ffd29d", marginTop: "10px" }}>{coda.namedHumanReaction}</p>
      <div aria-live="polite" style={{ display: "grid", gap: "12px", lineHeight: 1.75 }}>
        {coda.beats.slice(0, visibleBeat + 1).map((beat, index) => <p key={`${coda.endingId}-coda-${index}`} style={{ margin: 0 }}>{beat}</p>)}
      </div>
      {ownSkip && visibleBeat < coda.beats.length - 1 ? (
        <button className="secondary-action tactical-frame" type="button" onClick={() => setVisibleBeat(coda.beats.length - 1)} style={{ marginTop: "14px" }}>
          후일담 전체 보기
        </button>
      ) : null}
    </section>
  );
};
