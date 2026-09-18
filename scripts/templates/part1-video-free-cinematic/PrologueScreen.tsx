import React from "react";
import { useGameStore } from "../store/gameStore";
import { contentLoader } from "../loaders/contentLoader";
import {
  pauseAudioForPageLifecycle,
  playFrameCue,
  playSignalBurst,
  primeAudioForInitialUserGesture,
  resumeAudioAfterUserGesture,
  startEmergencyHum,
  stopActiveVoiceLine,
} from "../utils/audio";
import { startPart1Bgm } from "../utils/bgm";
import { playCh01PrologueVoice } from "../utils/prologueVoice";
import {
  PROLOGUE_BEATS,
  PROLOGUE_TOTAL_DURATION_MS,
  type PrologueBeat,
} from "../content/prologueSequence";

type SequenceState = "ready" | "playing" | "mission" | "exiting";

const PROTAGONIST_NAME = "서지훈";
const OPERATOR_NAME = "윤해인";
const INITIAL_AUDIO_GATE_TIMEOUT_MS = 650;
const PLAYBACK_TICK_MS = 50;

async function waitForInitialAudioBestEffort(attempt: Promise<void>): Promise<void> {
  let timeoutId: number | undefined;
  const safeAttempt = attempt.catch(() => undefined);
  const timeout = new Promise<void>((resolve) => {
    timeoutId = window.setTimeout(resolve, INITIAL_AUDIO_GATE_TIMEOUT_MS);
  });
  try {
    await Promise.race([safeAttempt, timeout]);
  } finally {
    if (timeoutId !== undefined) window.clearTimeout(timeoutId);
  }
}

function resolveBeatArt(beat: PrologueBeat): string {
  return contentLoader.resolveImageUrl("CH01", beat.artKey, beat.fallback) ?? beat.fallback;
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = React.useState(() =>
    typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches,
  );

  React.useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const handleChange = () => setReduced(media.matches);
    handleChange();
    media.addEventListener?.("change", handleChange);
    return () => media.removeEventListener?.("change", handleChange);
  }, []);

  return reduced;
}

function formatArchiveTime(milliseconds: number): string {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  return `00:${String(seconds).padStart(2, "0")}`;
}

export const PrologueScreen: React.FC = () => {
  const { markPrologueSeen, appendSurvivalLog } = useGameStore();
  const [sequenceState, setSequenceState] = React.useState<SequenceState>("ready");
  const [activeBeatIndex, setActiveBeatIndex] = React.useState(0);
  const [beatElapsedMs, setBeatElapsedMs] = React.useState(0);
  const [forcedLineComplete, setForcedLineComplete] = React.useState(false);
  const [userPaused, setUserPaused] = React.useState(false);
  const [documentHidden, setDocumentHidden] = React.useState(
    () => typeof document !== "undefined" && document.hidden,
  );
  const [failedBeatIds, setFailedBeatIds] = React.useState<ReadonlySet<string>>(
    () => new Set<string>(),
  );
  const audioPrimedRef = React.useRef(false);
  const exitedRef = React.useRef(false);
  const transitionLockRef = React.useRef(false);
  const beatElapsedRef = React.useRef(0);
  const exitTimerRef = React.useRef<number | null>(null);
  const prefersReducedMotion = usePrefersReducedMotion();
  const activeBeat = PROLOGUE_BEATS[activeBeatIndex];
  const missionObjectives = contentLoader.getChapter("CH01")?.objectives.filter((objective) => objective.required).map((objective) => objective.text) ?? [];
  const isPlaybackPaused = userPaused || documentHidden;
  const lineComplete =
    prefersReducedMotion || forcedLineComplete || beatElapsedMs >= activeBeat.revealMs;
  const visibleBodyCharacters = lineComplete
    ? activeBeat.body.length
    : Math.min(
        activeBeat.body.length,
        Math.floor((beatElapsedMs / activeBeat.revealMs) * activeBeat.body.length),
      );
  const visibleBody = activeBeat.body.slice(0, visibleBodyCharacters);
  const completedBeforeMs = PROLOGUE_BEATS
    .slice(0, activeBeatIndex)
    .reduce((total, beat) => total + beat.durationMs, 0);
  const timelineElapsedMs = Math.min(
    PROLOGUE_TOTAL_DURATION_MS,
    completedBeforeMs + beatElapsedMs,
  );
  const timelinePercent = Math.round((timelineElapsedMs / PROLOGUE_TOTAL_DURATION_MS) * 100);

  const resetBeatClock = React.useCallback(() => {
    beatElapsedRef.current = 0;
    setBeatElapsedMs(0);
    setForcedLineComplete(false);
    transitionLockRef.current = false;
  }, []);

  const primeSequenceAudio = React.useCallback(() => {
    if (audioPrimedRef.current) return;
    audioPrimedRef.current = true;
    void waitForInitialAudioBestEffort((async () => {
      await primeAudioForInitialUserGesture("prologue-start");
      await Promise.all([
        startPart1Bgm({ chapterId: "CH01", screen: "prologue" }),
        startEmergencyHum(undefined, 0.055),
      ]);
      playFrameCue("scene-enter");
    })());
  }, []);

  const showMission = React.useCallback(() => {
    if (transitionLockRef.current) return;
    transitionLockRef.current = true;
    stopActiveVoiceLine("prologue-mission");
    setActiveBeatIndex(PROLOGUE_BEATS.length - 1);
    beatElapsedRef.current = PROLOGUE_BEATS.at(-1)?.durationMs ?? 0;
    setBeatElapsedMs(beatElapsedRef.current);
    setForcedLineComplete(true);
    setUserPaused(false);
    setSequenceState("mission");
    playSignalBurst();
  }, []);

  const advanceBeat = React.useCallback(() => {
    if (transitionLockRef.current) return;
    transitionLockRef.current = true;
    if (activeBeatIndex >= PROLOGUE_BEATS.length - 1) {
      transitionLockRef.current = false;
      showMission();
      return;
    }
    setActiveBeatIndex((index) => index + 1);
    resetBeatClock();
    playFrameCue("scene-enter");
  }, [activeBeatIndex, resetBeatClock, showMission]);

  React.useEffect(() => {
    const handleVisibilityChange = () => {
      setDocumentHidden(document.hidden);
      if (document.hidden) setUserPaused(true);
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, []);

  React.useEffect(() => {
    if (sequenceState !== "playing" || isPlaybackPaused) return;
    let lastTick = performance.now();
    const timerId = window.setInterval(() => {
      const now = performance.now();
      const delta = Math.max(0, now - lastTick);
      lastTick = now;
      const nextElapsed = Math.min(activeBeat.durationMs, beatElapsedRef.current + delta);
      beatElapsedRef.current = nextElapsed;
      setBeatElapsedMs(nextElapsed);
      if (nextElapsed >= activeBeat.durationMs) advanceBeat();
    }, PLAYBACK_TICK_MS);
    return () => window.clearInterval(timerId);
  }, [activeBeat.durationMs, advanceBeat, isPlaybackPaused, sequenceState]);

  React.useEffect(() => () => {
    if (exitTimerRef.current !== null) window.clearTimeout(exitTimerRef.current);
    stopActiveVoiceLine("prologue-unmount");
  }, []);

  const startSequence = React.useCallback(() => {
    primeSequenceAudio();
    playCh01PrologueVoice();
    setActiveBeatIndex(0);
    setUserPaused(false);
    resetBeatClock();
    setSequenceState("playing");
  }, [primeSequenceAudio, resetBeatClock]);

  const handleAdvance = React.useCallback(() => {
    if (sequenceState !== "playing" || userPaused) return;
    if (!lineComplete) {
      setForcedLineComplete(true);
      return;
    }
    advanceBeat();
  }, [advanceBeat, lineComplete, sequenceState, userPaused]);

  const togglePlayback = React.useCallback(async () => {
    if (!userPaused) {
      pauseAudioForPageLifecycle("prologue-user-pause");
      setUserPaused(true);
      return;
    }
    await resumeAudioAfterUserGesture();
    setUserPaused(false);
  }, [userPaused]);

  const enterBriefing = () => {
    if (exitedRef.current) return;
    exitedRef.current = true;
    stopActiveVoiceLine("prologue-briefing");
    void resumeAudioAfterUserGesture();
    primeSequenceAudio();
    setSequenceState("exiting");
    appendSurvivalLog("프롤로그 확인: 서지훈이 기록국 현장 회수대원으로 여의도 첫 작전에 투입됐다.");
    exitTimerRef.current = window.setTimeout(markPrologueSeen, 360);
  };

  const replaySequence = () => {
    void resumeAudioAfterUserGesture();
    playCh01PrologueVoice();
    setActiveBeatIndex(0);
    setUserPaused(false);
    resetBeatClock();
    setSequenceState("playing");
    playFrameCue("scene-enter");
  };

  const markBeatArtFailed = (beatId: string) => {
    setFailedBeatIds((current) => {
      const next = new Set(current);
      next.add(beatId);
      return next;
    });
  };

  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== " " && event.key !== "Enter") return;
      if (event.repeat) return;
      if (event.target instanceof HTMLElement && event.target.closest("button")) return;
      event.preventDefault();
      if (sequenceState === "ready") {
        startSequence();
        return;
      }
      if (sequenceState === "playing") {
        if (userPaused) void togglePlayback();
        else handleAdvance();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleAdvance, sequenceState, startSequence, togglePlayback, userPaused]);

  return (
    <main
      className={`prologue-screen prologue-screen--sequence is-${sequenceState}${isPlaybackPaused ? " is-playback-paused" : ""}`}
      data-prologue-state={sequenceState}
      data-prologue-playback={isPlaybackPaused ? "paused" : "running"}
      data-prologue-beat={activeBeat.id}
      data-prologue-media="still-fallback"
      data-prologue-video-slot={activeBeat.videoSlot.id}
    >
      <div className="prologue-sequence__media" aria-hidden="true">
        {PROLOGUE_BEATS.map((beat, index) => {
          const failed = failedBeatIds.has(beat.id);
          return (
            <div
              className={`prologue-sequence__art is-${beat.tone} motion-${beat.motionPreset}${index === activeBeatIndex ? " is-active" : ""}${failed ? " is-failed" : ""}`}
              key={beat.id}
              data-media-state={failed ? "signal-lost" : "still-ready"}
            >
              {!failed ? (
                <img
                  src={resolveBeatArt(beat)}
                  alt=""
                  draggable={false}
                  decoding={index === 0 ? "sync" : "async"}
                  onError={() => markBeatArtFailed(beat.id)}
                  style={{
                    "--desktop-position": beat.desktopPosition,
                    "--mobile-position": beat.mobilePosition,
                  } as React.CSSProperties}
                />
              ) : null}
              <span className="prologue-sequence__media-error">영상 신호 손실 · 기록 문자 복구 중</span>
            </div>
          );
        })}
        <div className="prologue-sequence__ink" />
        <div className="prologue-sequence__signal-trace"><span /></div>
      </div>

      <header className="prologue-sequence__header">
        <div className="prologue-sequence__archive-mark">
          <span>서울 중앙 기록국</span>
          <strong>수신 기록 · 214일째</strong>
        </div>
        {sequenceState === "playing" ? (
          <div className="prologue-sequence__controls" aria-label="프롤로그 재생 제어">
            <button
              className="prologue-sequence__pause"
              type="button"
              onClick={togglePlayback}
              aria-pressed={userPaused}
            >
              {userPaused ? "계속 재생" : "일시정지"}
            </button>
            <button className="prologue-sequence__skip" type="button" onClick={showMission}>
              건너뛰기
            </button>
          </div>
        ) : null}
      </header>

      <aside className="prologue-sequence__desktop-rail" aria-label="기록 시간축">
        <p>보존 기록</p>
        <ol>
          {PROLOGUE_BEATS.map((beat, index) => (
            <li key={beat.id} className={index === activeBeatIndex ? "is-current" : index < activeBeatIndex ? "is-past" : ""}>
              <span>{String(index + 1).padStart(2, "0")}</span>
              <strong>{beat.title}</strong>
            </li>
          ))}
        </ol>
        <small>{isPlaybackPaused ? "기록 정지" : "SPACE / ENTER · 기록 진행"}</small>
      </aside>

      {sequenceState === "ready" ? (
        <section className="prologue-sequence__ready" aria-labelledby="prologue-ready-title">
          <p className="prologue-sequence__status">보존 신호 01 // 재생 대기</p>
          <h1 id="prologue-ready-title">죽은 도시에서<br />호출 하나가 돌아왔다.</h1>
          <p>여의도 폐방송동에서 회수된 마지막 28초입니다.</p>
          <button
            className="prologue-sequence__play"
            type="button"
            onClick={startSequence}
            data-part1-initial-audio-gate="true"
            data-part1-initial-audio-gesture="prologue-start"
          >
            기록 재생
          </button>
        </section>
      ) : null}

      {sequenceState === "playing" ? (
        <section className="prologue-sequence__beat" aria-labelledby="prologue-beat-title">
          <button
            className="prologue-sequence__advance-surface"
            type="button"
            onClick={handleAdvance}
            aria-label={lineComplete ? "다음 기록으로 이동" : "현재 문장 바로 표시"}
          />
          <div className="prologue-sequence__beat-content" key={activeBeat.id}>
            <div className="prologue-sequence__beat-index">
              <span>{activeBeat.indexLabel}</span>
              <strong>{activeBeat.signalLabel}</strong>
            </div>
            <div className={`prologue-sequence__copy${lineComplete ? " is-complete" : " is-revealing"}`}>
              <h1 id="prologue-beat-title">{activeBeat.title}</h1>
              <p aria-hidden="true">{visibleBody}</p>
            </div>
            <p className="sr-only" aria-live="polite">{lineComplete ? `${activeBeat.title} ${activeBeat.body}` : ""}</p>
            <div
              className="prologue-sequence__progress"
              role="progressbar"
              aria-label={`기록 ${activeBeatIndex + 1} / ${PROLOGUE_BEATS.length}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={timelinePercent}
            >
              {PROLOGUE_BEATS.map((beat, index) => {
                const fill = index < activeBeatIndex
                  ? 100
                  : index === activeBeatIndex
                    ? Math.round((beatElapsedMs / beat.durationMs) * 100)
                    : 0;
                return (
                  <span key={beat.id}>
                    <i style={{ "--progress-scale": fill / 100 } as React.CSSProperties} />
                  </span>
                );
              })}
            </div>
            <div className="prologue-sequence__transport-readout" aria-hidden="true">
              <span>{formatArchiveTime(timelineElapsedMs)} / 00:28</span>
              <strong>{userPaused ? "정지됨" : lineComplete ? "다음 기록 선택 가능" : "문자 복원 중"}</strong>
            </div>
          </div>
        </section>
      ) : null}

      {sequenceState === "mission" || sequenceState === "exiting" ? (
        <section className="prologue-sequence__mission" aria-labelledby="prologue-mission-title">
          <div className="prologue-sequence__mission-scroll">
            <p className="prologue-sequence__status">기록 종료 // 현장선 연결 가능</p>
            <h1 id="prologue-mission-title">CH01<br />잿빛 개장</h1>
            <dl>
              <div><dt>현장</dt><dd>{PROTAGONIST_NAME} · 기록국 회수대원</dd></div>
              <div><dt>교신</dt><dd>{OPERATOR_NAME} · 여의도 기록국</dd></div>
              <div><dt>목표</dt><dd>{missionObjectives.join(" · ")}</dd></div>
            </dl>
            <blockquote>“기록보다 먼저 숨 쉬는 사람을 발견하면, 네 판단을 믿어.”</blockquote>
            <div className="prologue-sequence__mission-actions">
              <button className="prologue-sequence__enter" type="button" onClick={enterBriefing} disabled={sequenceState === "exiting"}>
                여의도 기록선에 진입
              </button>
              <button className="prologue-sequence__replay" type="button" onClick={replaySequence} disabled={sequenceState === "exiting"}>
                기록 다시 재생
              </button>
            </div>
          </div>
        </section>
      ) : null}
    </main>
  );
};
