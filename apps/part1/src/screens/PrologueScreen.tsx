import React from "react";
import { useGameStore } from "../store/gameStore";
import { contentLoader } from "../loaders/contentLoader";
import {
  pauseAudioForPageLifecycle,
  playFrameCue,
  playSignalBurst,
  primeAudioForInitialUserGesture,
  prepareAudioForInitialUserGesture,
  resumeAudioAfterUserGesture,
  startEmergencyHum,
  stopActiveVoiceLine,
  stopStoryBgm,
  choosePlayerSilence,
  clearPlayerSilence,
} from "../utils/audio";
import { startPart1Bgm } from "../utils/bgm";
import { playCh01PrologueVoice } from "../utils/prologueVoice";
import { approvedVoiceCueForPrologueBeat } from "../content/approvedVoiceManifest";
import { PART1_ENDING_CODAS } from "../content/part1EndingCoda";
import { markRunStarted } from "../utils/runClock";
import {
  PROLOGUE_BEATS,
  PROLOGUE_TOTAL_DURATION_MS,
  type PrologueBeat,
} from "../content/prologueSequence";
import { getPlayerSettings, textSpeedMultiplier } from "../utils/playerSettings";

type SequenceState = "ready" | "playing" | "mission" | "exiting";
type InitialAudioGateState = "idle" | "pending" | "accepted" | "failed" | "silent";

const PROTAGONIST_NAME = "서지훈";
const OPERATOR_NAME = "윤해인";
const INITIAL_AUDIO_GATE_TIMEOUT_MS = 650;
const PLAYBACK_TICK_MS = 50;

async function resolveInitialAudioGate(attempt: Promise<boolean>): Promise<InitialAudioGateState> {
  let timeoutId: number | undefined;
  const settled = attempt.then((accepted) => accepted ? "accepted" as const : "failed" as const).catch(() => "failed" as const);
  const timeout = new Promise<"pending">((resolve) => { timeoutId = window.setTimeout(() => resolve("pending"), INITIAL_AUDIO_GATE_TIMEOUT_MS); });
  try { return await Promise.race([settled, timeout]); }
  finally { if (timeoutId !== undefined) window.clearTimeout(timeoutId); }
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

// Gamer review 95/96: endings found in this browser are only visible after a run ends. The title says how many of the
// five are still out there, so a returning player sees the reason to start again.
function endingsFoundSummary(): { found: number; total: number } | null {
  try {
    const found = (JSON.parse(localStorage.getItem("donggri-part1-endings-seen-v1") ?? "[]") as string[]).length;
    const total = Object.keys(PART1_ENDING_CODAS).length; // the five P1 endings, available before CH05 content loads
    return found > 0 && total > 0 ? { found: Math.min(found, total), total } : null;
  } catch {
    return null;
  }
}

export const PrologueScreen: React.FC<{ releaseLabel: string; saveNotice: string | null }> = ({ releaseLabel, saveNotice }) => {
  const { markPrologueSeen, appendSurvivalLog } = useGameStore();
  const endingsFound = React.useMemo(endingsFoundSummary, []);
  React.useEffect(() => { markRunStarted(); }, []);
  const [sequenceState, setSequenceState] = React.useState<SequenceState>("ready");
  const [activeBeatIndex, setActiveBeatIndex] = React.useState(0);
  const [beatElapsedMs, setBeatElapsedMs] = React.useState(0);
  const [forcedLineComplete, setForcedLineComplete] = React.useState(false);
  const [userPaused, setUserPaused] = React.useState(false);
  const [initialAudioGate, setInitialAudioGate] = React.useState<InitialAudioGateState>("idle");
  const [documentHidden, setDocumentHidden] = React.useState(
    () => typeof document !== "undefined" && document.hidden,
  );
  const [failedBeatIds, setFailedBeatIds] = React.useState<ReadonlySet<string>>(
    () => new Set<string>(),
  );
  const audioPrimedRef = React.useRef(false);
  const silentRef = React.useRef(false);
  const readyHeadingRef = React.useRef<HTMLHeadingElement | null>(null);
  const exitedRef = React.useRef(false);
  const transitionLockRef = React.useRef(false);
  const beatElapsedRef = React.useRef(0);
  const exitTimerRef = React.useRef<number | null>(null);
  const prefersReducedMotion = usePrefersReducedMotion();
  const activeBeat = PROLOGUE_BEATS[activeBeatIndex];
  const activeVoiceCue = approvedVoiceCueForPrologueBeat(activeBeat.id);
  const missionObjectives = contentLoader.getChapter("CH01")?.objectives.filter((objective) => objective.required).map((objective) => objective.text) ?? [];
  const isPlaybackPaused = userPaused || documentHidden;
  const playerSettings = getPlayerSettings();
  const revealMs = activeBeat.revealMs * textSpeedMultiplier(playerSettings);
  // A slow reveal must finish before the beat moves on; with 자동 진행 off the beat waits for a tap at its end.
  const beatLengthMs = Math.max(activeBeat.durationMs, revealMs + 800);
  const lineComplete =
    prefersReducedMotion || playerSettings.textSpeed === "instant" || forcedLineComplete || beatElapsedMs >= revealMs;
  const waitingForTap = !playerSettings.autoAdvance && sequenceState === "playing" && beatElapsedMs >= beatLengthMs;
  const visibleBodyCharacters = lineComplete
    ? activeBeat.body.length
    : Math.min(
        activeBeat.body.length,
        Math.floor((beatElapsedMs / revealMs) * activeBeat.body.length),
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

  React.useLayoutEffect(() => {
    prepareAudioForInitialUserGesture();
  }, []);

  React.useEffect(() => {
    readyHeadingRef.current?.focus({ preventScroll: true });
  }, []);

  const resetBeatClock = React.useCallback(() => {
    beatElapsedRef.current = 0;
    setBeatElapsedMs(0);
    setForcedLineComplete(false);
    transitionLockRef.current = false;
  }, []);

  const primeSequenceAudio = React.useCallback((force = false) => {
    if (audioPrimedRef.current && !force) return;
    audioPrimedRef.current = true;
    if (force) {
      silentRef.current = false;
      clearPlayerSilence();
    }
    setInitialAudioGate("pending");
    const attempt = (async () => {
      const unlocked = await primeAudioForInitialUserGesture(force ? "prologue-retry" : "prologue-start");
      if (!unlocked || silentRef.current) return false;
      await Promise.all([startPart1Bgm({ chapterId: "CH01", screen: "prologue" }), startEmergencyHum(undefined, 0.055)]);
      playFrameCue("scene-enter");
      return true;
    })();
    // A late unlock result must not overrule 「소리 없이 계속」: once the player chose silence, it stays.
    void attempt.then((accepted) => { if (!silentRef.current) setInitialAudioGate(accepted ? "accepted" : "failed"); }).catch(() => { if (!silentRef.current) setInitialAudioGate("failed"); });
    void resolveInitialAudioGate(attempt).then((gate) => { if (!silentRef.current) setInitialAudioGate(gate); });
  }, []);

  const showMission = React.useCallback(() => {
    if (transitionLockRef.current) return;
    transitionLockRef.current = true;
    stopActiveVoiceLine("prologue-mission");
    if (!silentRef.current) void resumeAudioAfterUserGesture();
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
      const nextElapsed = Math.min(beatLengthMs, beatElapsedRef.current + delta);
      beatElapsedRef.current = nextElapsed;
      setBeatElapsedMs(nextElapsed);
      if (nextElapsed >= beatLengthMs && getPlayerSettings().autoAdvance) advanceBeat();
    }, PLAYBACK_TICK_MS);
    return () => window.clearInterval(timerId);
  }, [beatLengthMs, advanceBeat, isPlaybackPaused, sequenceState]);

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
    if (!silentRef.current) playCh01PrologueVoice();
    setActiveBeatIndex(0);
    setUserPaused(false);
    resetBeatClock();
    setSequenceState("playing");
    playFrameCue("scene-enter");
  };

  const retryInitialAudio = () => { primeSequenceAudio(true); playCh01PrologueVoice(); };

  const continueWithoutAudio = () => {
    silentRef.current = true;
    stopStoryBgm();
    choosePlayerSilence();
    setInitialAudioGate("silent");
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
      // a11y: Enter on the content-warning link (or any control) must do that control's job, not start playback.
      if (event.target instanceof HTMLElement && event.target.closest("a, button, input, select, textarea, summary, [role='button']")) return;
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

      {(initialAudioGate === "pending" || initialAudioGate === "failed") ? (
        <section className="prologue-audio-fallback tactical-frame" data-part1-initial-audio-state={initialAudioGate} role="status" aria-live="polite">
          <p>{initialAudioGate === "pending" ? "소리 연결을 확인하고 있습니다. 기록은 계속 재생됩니다." : "소리를 시작하지 못했습니다. 기록은 멈추지 않습니다."}</p>
          <div>
            <button type="button" onClick={retryInitialAudio}>다시 시도</button>
            <button type="button" onClick={continueWithoutAudio}>소리 없이 계속</button>
          </div>
        </section>
      ) : null}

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
          <h1 ref={readyHeadingRef} id="prologue-ready-title" tabIndex={-1}>죽은 도시에서<br />호출 하나가 돌아왔다.</h1>
          <p>여의도 폐방송동에서 회수된 마지막 {Math.floor(PROLOGUE_TOTAL_DURATION_MS / 1000)}초입니다.</p>
          {/* r180 (rescore row 100, user decision 2026-10-28) put 100 min / 15-25 min a chapter here. r216 (gap #24) re-measured it on the six driver runs of r215: the screens each run really showed (scene lines, 70% of the choice-card text,
              3 s a choice, 6 s a battle press, 6 s a map step, 10 s any other screen) at 400 chars a minute gives 94 min for the five chapters (79-119 at 500-300 chars a minute) and, per chapter, 17 / 14 / 28 / 20 / 15 min.
              The chapter files' estimated_first_run_minutes (10/10/10/10/12) is a different, shorter number and is left as it is. */}
          <p className="prologue-sequence__run-length" data-part1-run-length="94">처음 끝까지 약 1시간 30분, 한 장에 15~20분입니다. 제3장만 30분 가까이 걸립니다.</p>
          {endingsFound ? (
            <p className="prologue-endings-progress" data-part1-endings-progress={endingsFound.found}>
              이 브라우저에서 찾은 결말 {endingsFound.found}/{endingsFound.total}
              {endingsFound.found < endingsFound.total ? ` · ${endingsFound.total - endingsFound.found}개는 다른 선택에서 열린다` : " · 전부 찾았다"}
            </p>
          ) : null}
          {saveNotice ? <p role="status" data-part1-save-recovery="true">{saveNotice}</p> : null}
          <button
            className="prologue-sequence__play"
            type="button"
            onClick={startSequence}
            data-part1-initial-audio-gate="true"
            data-part1-initial-audio-gesture="prologue-start"
          >
            기록 재생
          </button>
          <a className="prologue-sequence__service-info" href="/service-info.html">서비스 정보 · 화면 버전 {releaseLabel}</a>
          <p className="prologue-sequence__ai-media-notice" data-ai-media-notice="bgm+voice">배경음악·결말 음원과 등장인물·내레이션 음성은 AI로 생성한 음원입니다.</p>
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
              {waitingForTap ? <p className="prologue-sequence__tap-hint" data-prologue-tap-hint="true">자동 진행 꺼짐 · 누르면 다음 장면</p> : null}
            </div>
            {activeVoiceCue ? (
              <div
                className="prologue-sequence__voice-subtitle"
                aria-label={`${OPERATOR_NAME} 송신 자막`}
                aria-live="polite"
                aria-atomic="true"
              >
                <span>{OPERATOR_NAME} 송신</span>
                <p>{activeVoiceCue.transcript}</p>
              </div>
            ) : null}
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
              <span>{formatArchiveTime(timelineElapsedMs)} / {formatArchiveTime(PROLOGUE_TOTAL_DURATION_MS)}</span>
              <strong>{userPaused ? "정지됨" : lineComplete ? "다음 기록 선택 가능" : "문자 복원 중"}</strong>
            </div>
          </div>
        </section>
      ) : null}

      {sequenceState === "mission" || sequenceState === "exiting" ? (
        <section className="prologue-sequence__mission" aria-labelledby="prologue-mission-title">
          <div className="prologue-sequence__mission-scroll">
            <p className="prologue-sequence__status">기록 종료 // 현장선 연결 가능</p>
            <h1 id="prologue-mission-title">제1장<br />잿빛 개장</h1>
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
