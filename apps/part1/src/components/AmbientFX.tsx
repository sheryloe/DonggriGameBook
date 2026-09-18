import React from "react";
import { useGameStore } from "../store/gameStore";
import { derivePart1Atmosphere } from "../utils/atmosphere";
import { prefersReducedMotion } from "../utils/frameFx";

interface ParticleSeed {
  left: number;
  top: number;
  delay: number;
  duration: number;
}

function particleCount(intensity: number): number {
  if (typeof window === "undefined") return 12;
  if (prefersReducedMotion()) return 0;
  const base = window.innerWidth <= 560 ? 6 : 12;
  return Math.min(window.innerWidth <= 560 ? 12 : 22, base + intensity * 2);
}

function seededRandom(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function makeParticles(count: number, seedText: string): ParticleSeed[] {
  const seed = [...seedText].reduce(
    (value, character) => (value * 31 + character.charCodeAt(0)) >>> 0,
    2166136261,
  );
  const random = seededRandom(seed);
  return Array.from({ length: count }, () => ({
    left: random() * 100,
    top: random() * 100,
    delay: random() * 5,
    duration: 3 + random() * 5,
  }));
}

function usePart1Atmosphere() {
  const { currentChapterId, currentScreenId, currentEventId, stats } = useGameStore();
  return React.useMemo(
    () =>
      derivePart1Atmosphere({
        chapterId: currentChapterId,
        screenId: currentScreenId,
        currentEventId,
        stats,
      }),
    [currentChapterId, currentEventId, currentScreenId, stats],
  );
}

export const AmbientFX: React.FC = () => {
  const atmosphere = usePart1Atmosphere();
  const { currentChapterId } = useGameStore();
  const [count, setCount] = React.useState(() =>
    particleCount(atmosphere?.intensity ?? 1),
  );
  const particles = React.useMemo(
    () =>
      makeParticles(
        count,
        `${currentChapterId ?? "none"}:${atmosphere?.intensity ?? 1}`,
      ),
    [atmosphere?.intensity, count, currentChapterId],
  );

  React.useEffect(() => {
    const update = () => setCount(particleCount(atmosphere?.intensity ?? 1));
    update();
    window.addEventListener("resize", update);
    const media = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    media?.addEventListener?.("change", update);
    return () => {
      window.removeEventListener("resize", update);
      media?.removeEventListener?.("change", update);
    };
  }, [atmosphere?.intensity]);

  if (!atmosphere) return null;

  return (
    <div
      className={`ambient-container ${atmosphere.motion}`}
      data-environment={atmosphere.environmentId}
      data-light={atmosphere.light}
      data-intensity={atmosphere.intensity}
      data-state={atmosphere.state}
      data-stage={atmosphere.stage}
      data-visual-signature={atmosphere.visualSignature.signatureId}
      style={
        {
          position: "fixed",
          inset: 0,
          pointerEvents: "none",
          zIndex: 5,
          "--part1-atmosphere-hue": `${atmosphere.visualSignature.hueShift}deg`,
          "--part1-atmosphere-angle": `${atmosphere.visualSignature.signalAngle}deg`,
          "--part1-atmosphere-grain": `${atmosphere.visualSignature.grainSize}px`,
        } as React.CSSProperties
      }
      aria-hidden="true"
    >
      <div className="ambient-field">
        {count > 0
          ? particles.map((particle, i) => (
              <div
                key={`${currentChapterId}-${i}`}
                className="particle"
                style={{
                  left: `${particle.left}%`,
                  top: `${particle.top}%`,
                  animationDelay: `${particle.delay}s`,
                  animationDuration: `${particle.duration}s`,
                }}
              />
            ))
          : null}
      </div>
    </div>
  );
};

export const Part1AtmosphereReadout: React.FC = () => {
  const atmosphere = usePart1Atmosphere();
  const { currentScreenId } = useGameStore();
  if (!atmosphere || currentScreenId === "PROLOGUE") return null;

  const stageLabel =
    atmosphere.stage === "payoff"
      ? "후폭풍"
      : atmosphere.stage === "pressure"
        ? "압박"
        : "진입";

  return (
    <aside
      className="part1-atmosphere-readout"
      data-environment={atmosphere.environmentId}
      data-state={atmosphere.state}
      data-stage={atmosphere.stage}
      data-visual-signature={atmosphere.visualSignature.signatureId}
      aria-label={`${atmosphere.place} 현장 환경`}
      title={`${atmosphere.sensoryReadback} ${atmosphere.soundscape}`}
    >
      <span>현장 감각 · {stageLabel}</span>
      <strong>{atmosphere.place}</strong>
      <p>{atmosphere.sensoryReadback}</p>
      <small>{atmosphere.soundscape}</small>
    </aside>
  );
};
