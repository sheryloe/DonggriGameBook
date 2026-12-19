import type { CSSProperties } from "react";
import type { AtmosphereSnapshot } from "../narrative/atmosphere";

export function ChapterAtmosphereLayer({
  atmosphere,
}: {
  atmosphere: AtmosphereSnapshot;
}) {
  return (
    <div
      className="chapter-atmosphere"
      data-environment={atmosphere.environmentId}
      data-motion={atmosphere.motion}
      data-light={atmosphere.light}
      data-intensity={atmosphere.intensity}
      data-state={atmosphere.state}
      data-stage={atmosphere.stage}
      data-visual-signature={atmosphere.visualSignature.signatureId}
      style={
        {
          "--atmosphere-hue": `${atmosphere.visualSignature.hueShift}deg`,
          "--atmosphere-angle": `${atmosphere.visualSignature.signalAngle}deg`,
          "--atmosphere-grain": `${atmosphere.visualSignature.grainSize}px`,
          "--atmosphere-hotspot-x": `${atmosphere.visualSignature.hotspotX}%`,
          "--atmosphere-hotspot-y": `${atmosphere.visualSignature.hotspotY}%`,
        } as CSSProperties
      }
      aria-hidden="true"
    >
      <span className="chapter-atmosphere-depth" />
      <span className="chapter-atmosphere-weather" />
      <span className="chapter-atmosphere-signal" />
    </div>
  );
}

export function ChapterAtmosphereReadout({
  atmosphere,
}: {
  atmosphere: AtmosphereSnapshot;
}) {
  const stateLabel =
    atmosphere.state === "aftermath"
      ? "결과 잔향"
      : atmosphere.state === "breach"
        ? "붕괴 압력"
        : atmosphere.state === "strained"
          ? "불안정"
          : "현장 감시";
  const stageLabel =
    atmosphere.stage === "payoff"
      ? "후폭풍"
      : atmosphere.stage === "pressure"
        ? "압박"
        : "진입";

  return (
    <section
      className="chapter-atmosphere-readout"
      data-state={atmosphere.state}
      data-stage={atmosphere.stage}
      data-atmosphere-readout="true"
      aria-label={`${atmosphere.place} 현장 환경`}
    >
      <span className="chapter-atmosphere-eyebrow">
        현장 감각 · {stageLabel} · {stateLabel}
      </span>
      <strong>{atmosphere.place}</strong>
      <p>{atmosphere.sensoryReadback}</p>
      <small>{atmosphere.soundscape}</small>
    </section>
  );
}
