import { resolvePart1RuntimeAssetUrl } from "@donggrol/app-runtime/part1-assets";

let audioContext: AudioContext | null = null;
let bgmElement: HTMLAudioElement | null = null;
let humElement: HTMLAudioElement | null = null;
let lastTickAt = 0;
let activeVoiceLine: HTMLAudioElement | null = null;
// r170: a voice line stopped while its play() is still pending (file not buffered yet) made play() reject with an AbortError, once per call. The element is silenced at once
// and paused when play() settles, so nothing is audible and nothing rejects.
const voicePlayPending = new WeakMap<HTMLAudioElement, Promise<void>>();
const oneShotPools = new Map<string, HTMLAudioElement[]>();
const oneShotLastPlayedAt = new Map<string, number>();
let audioLifecycleInstalled = false;
let bgmPausedByLifecycle = false;
let humPausedByLifecycle = false;
let voicePausedByLifecycle = false;
let bgmBaseVolume = 0.22;
let humBaseVolume = 0.12;
let voiceBaseVolume = 0.86;
const bgmDuckReasons = new Map<string, { factor: number; sequence: number }>();
const bgmFadeVersions = new WeakMap<HTMLAudioElement, number>();
const fadingBgmElements = new Set<HTMLAudioElement>();
const ownedBgmElements = new Set<HTMLAudioElement>();
/** r229: the start (the play() call and its retries) of each BGM element that has not finished yet. Nothing pauses an element, and no second element is made for the same track, while its start is in here. */
const bgmPlayInFlight = new WeakMap<HTMLAudioElement, Promise<void>>();
/** r229: elements a newer start request of the same track took over (the older request must not retire them). */
const bgmAdoptedElements = new WeakSet<HTMLAudioElement>();
let choiceDuckTimer: number | null = null;
let voiceDuckGeneration = 0;
let bgmDuckSequence = 0;
let bgmStartGeneration = 0;

type PendingLoopRequest = { src: string; volume: number };
let pendingStoryBgm: PendingLoopRequest | null = null;
let pendingEmergencyHum: PendingLoopRequest | null = null;

export type AudioChannel = "bgm" | "sfx" | "voice";
export type AudioMix = Record<AudioChannel, number>;

const AUDIO_MIX_STORAGE_KEY = "part1-audio-mix-v1";
const DEFAULT_AUDIO_MIX: AudioMix = { bgm: 1, sfx: 1, voice: 1 };
let audioMix: AudioMix = { ...DEFAULT_AUDIO_MIX };
let audioMixLoaded = false;

declare global {
  interface Window {
    __part1AudioDebug?: {
      bgmStarts: number;
      humStarts: number;
      voiceLines: number;
      textTicks: number;
      signalBursts: number;
    choiceSelects: number;
    oneShots: string[];
    failures: number;
    ignoredFailures?: number;
    blockingFailures?: number;
    unlockAttempts: number;
    unlockSuccesses: number;
    initialGestureAttempts?: number;
    initialGestureSuccesses?: number;
    initialGestureRequired?: boolean;
    lastInitialGestureAt?: number;
    lastInitialGestureSource?: string;
    audioMixer?: AudioMix;
    contextState?: AudioContextState;
    lastUnlockAt?: number;
    currentBgmSrc?: string;
    lastBgmStartedAt?: number;
    lastError?: string;
    lastErrorSrc?: string;
    lifecyclePauses?: number;
    lifecycleResumePrompts?: number;
    lifecycleGestureResumes?: number;
    requiresUserResume?: boolean;
    lifecycleState?: "active" | "hidden" | "pagehide" | "resume-required";
    lastLifecycleReason?: string;
    pageHiddenAt?: number;
    pageVisibleAt?: number;
    bgmPausedByLifecycle?: boolean;
    humPausedByLifecycle?: boolean;
    voicePausedByLifecycle?: boolean;
    pendingBgmSrc?: string;
    pendingHumSrc?: string;
    bgmDuckFactor?: number;
    bgmDuckReasons?: string[];
    bgmDuckEvents?: number;
    bgmTransitions?: number;
    /** r219: how many times a BGM play() that WebKit aborted (AbortError) was started again. */
    bgmAbortRetries?: number;
    /** r222: how many times the BGM watchdog found no music playing 3 s after a start request and asked for the track again. */
    bgmWatchdogRestarts?: number;
    activeVoiceGeneration?: number;
  };
  }
}

// r100 (audio review #1): "does playback need a user gesture to come back" used to live only on the DEV debug object,
// which is null in production — so after a tab/app switch nothing asked the player to tap and music, hum and voice
// stayed silent. The flag is module state now; the debug object only mirrors it.
let lifecycleResumeRequired = false;

function setResumeRequired(value: boolean): void {
  lifecycleResumeRequired = value;
  const debug = ensureAudioDebug();
  if (!value) {
    if (debug) debug.requiresUserResume = false;
    return;
  }
  if (debug) debug.requiresUserResume = true;
}

export function isAudioResumeRequired(): boolean {
  return lifecycleResumeRequired;
}

function ensureAudioDebug(): NonNullable<Window["__part1AudioDebug"]> | null {
  if ((typeof import.meta.env !== "undefined" && import.meta.env.DEV === false) || typeof window === "undefined") {
    return null;
  }
  window.__part1AudioDebug ??= {
    bgmStarts: 0,
    humStarts: 0,
    voiceLines: 0,
    textTicks: 0,
    signalBursts: 0,
      choiceSelects: 0,
      oneShots: [],
      failures: 0,
      unlockAttempts: 0,
      unlockSuccesses: 0,
    };
  window.__part1AudioDebug.failures ??= 0;
  window.__part1AudioDebug.ignoredFailures ??= 0;
  window.__part1AudioDebug.blockingFailures ??= 0;
  window.__part1AudioDebug.unlockAttempts ??= 0;
  window.__part1AudioDebug.unlockSuccesses ??= 0;
  window.__part1AudioDebug.initialGestureAttempts ??= 0;
  window.__part1AudioDebug.initialGestureSuccesses ??= 0;
  window.__part1AudioDebug.initialGestureRequired ??= false;
  window.__part1AudioDebug.audioMixer = ensureAudioMix();
  window.__part1AudioDebug.lifecyclePauses ??= 0;
  window.__part1AudioDebug.lifecycleResumePrompts ??= 0;
  window.__part1AudioDebug.lifecycleGestureResumes ??= 0;
  window.__part1AudioDebug.requiresUserResume ??= false;
  window.__part1AudioDebug.bgmDuckEvents ??= 0;
  window.__part1AudioDebug.bgmTransitions ??= 0;
  window.__part1AudioDebug.bgmDuckFactor = currentBgmDuckFactor();
  window.__part1AudioDebug.bgmDuckReasons = [...bgmDuckReasons.keys()];
  window.__part1AudioDebug.activeVoiceGeneration = voiceDuckGeneration;
  if (audioContext) {
    window.__part1AudioDebug.contextState = audioContext.state;
  }
  return window.__part1AudioDebug;
}

function clampMixerValue(value: unknown): number {
  const numberValue = Number(value);
  if (!Number.isFinite(numberValue)) return 1;
  return Math.max(0, Math.min(1, numberValue));
}

function normalizeAudioMix(value: Partial<AudioMix> | null | undefined): AudioMix {
  return {
    bgm: clampMixerValue(value?.bgm ?? DEFAULT_AUDIO_MIX.bgm),
    sfx: clampMixerValue(value?.sfx ?? DEFAULT_AUDIO_MIX.sfx),
    voice: clampMixerValue(value?.voice ?? DEFAULT_AUDIO_MIX.voice),
  };
}

function ensureAudioMix(): AudioMix {
  if (typeof window === "undefined" || audioMixLoaded) return audioMix;
  audioMixLoaded = true;
  try {
    audioMix = normalizeAudioMix(JSON.parse(window.localStorage.getItem(AUDIO_MIX_STORAGE_KEY) ?? "null") as Partial<AudioMix> | null);
  } catch {
    audioMix = { ...DEFAULT_AUDIO_MIX };
  }
  return audioMix;
}

function channelVolume(channel: AudioChannel, volume: number): number {
  return Math.max(0, Math.min(1, volume * ensureAudioMix()[channel]));
}

// r295: iPhone Safari keeps HTMLMediaElement.volume at 1 whatever is assigned, so music, hum and voice all played at file level: no ducking, no fades, dead sliders.
// An element whose volume did not take the value is routed through a gain node of the shared context. Everywhere else only element.volume is used, as before.
const lockedLevels = new WeakMap<HTMLAudioElement, number>();
const levelGains = new WeakMap<HTMLAudioElement, GainNode>();
function setLevel(element: HTMLAudioElement, level: number): void {
  element.volume = level;
  if (!lockedLevels.has(element) && Math.abs(element.volume - level) < 0.01) return;
  lockedLevels.set(element, level);
  let gain = levelGains.get(element);
  // Only on a running context: a source routed into a suspended one would be silent.
  if (!gain && audioContext?.state === "running") {
    gain = audioContext.createGain();
    gain.connect(audioContext.destination);
    audioContext.createMediaElementSource(element).connect(gain);
    levelGains.set(element, gain);
    audioContext.onstatechange = askResumeWhenContextStops;
  }
  if (gain) gain.gain.value = level;
}

/** A call or Siri can stop the context while the page stays visible; routed elements then play in silence. The next press resumes it, as after a hidden page. */
function askResumeWhenContextStops(): void {
  if (!audioContext || audioContext.state === "running" || audioContext.state === "closed" || document.hidden || lifecycleResumeRequired) return;
  setResumeRequired(true);
  promptLifecycleResume("context-stopped");
}

/** The level the app asked for; element.volume cannot tell it on iPhone. */
export function audioLevel(element: HTMLAudioElement): number {
  return lockedLevels.get(element) ?? element.volume;
}

function currentBgmDuckFactor(): number {
  let latest = { factor: 1, sequence: -1 };
  for (const entry of bgmDuckReasons.values()) {
    if (entry.sequence > latest.sequence) latest = entry;
  }
  return latest.factor;
}

function currentBgmVolume(): number {
  return channelVolume("bgm", bgmBaseVolume) * currentBgmDuckFactor();
}

function syncBgmDuckDebug(): void {
  const debug = ensureAudioDebug();
  if (!debug) return;
  debug.bgmDuckFactor = currentBgmDuckFactor();
  debug.bgmDuckReasons = [...bgmDuckReasons.keys()];
  debug.activeVoiceGeneration = voiceDuckGeneration;
}

function setBgmDuck(reason: string, factor: number): void {
  bgmDuckReasons.set(reason, { factor: Math.max(0, Math.min(1, factor)), sequence: ++bgmDuckSequence });
  applyBgmAuthorityToActiveElements();
  const debug = ensureAudioDebug();
  if (debug) debug.bgmDuckEvents = (debug.bgmDuckEvents ?? 0) + 1;
  syncBgmDuckDebug();
}

function clearBgmDuck(reason: string): void {
  if (!bgmDuckReasons.delete(reason)) return;
  applyBgmAuthorityToActiveElements();
  const debug = ensureAudioDebug();
  if (debug) debug.bgmDuckEvents = (debug.bgmDuckEvents ?? 0) + 1;
  syncBgmDuckDebug();
}

function applyBgmAuthorityToActiveElements(): void {
  const ceiling = currentBgmVolume();
  for (const element of ownedBgmElements) {
    if (element === bgmElement) setLevel(element, ceiling);
    if (element !== bgmElement) setLevel(element, Math.min(audioLevel(element), ceiling));
  }
}

function cancelBgmFade(element: HTMLAudioElement): void {
  bgmFadeVersions.set(element, (bgmFadeVersions.get(element) ?? 0) + 1);
  fadingBgmElements.delete(element);
}

// Where each looping track was when it was replaced, so coming back to the map within a few minutes picks the theme up
// where it stopped instead of restarting it after every encounter or event.
const bgmResumePositions = new Map<string, { time: number; at: number }>();
const BGM_RESUME_WINDOW_MS = 180_000;

/** r298: WebKit keeps a stopped element, and its player, for as long as it has a source: a run of 200 steps ended with 160 of them. Dropping the source lets it go.
 *  A second later, because the listeners of "pause" and "ended" still read the element and load() cancels events that are not delivered yet. */
function releaseMediaElement(element: HTMLAudioElement): void {
  window.setTimeout(() => {
    if (!element.paused || element === activeVoiceLine || element === bgmElement || ownedBgmElements.has(element)) return;
    element.removeAttribute("src");
    element.load();
  }, 1000);
}

function retireBgmElement(element: HTMLAudioElement): void {
  cancelBgmFade(element);
  if (element.src && Number.isFinite(element.currentTime) && element.currentTime > 2) {
    bgmResumePositions.set(element.src, { time: element.currentTime, at: Date.now() });
  }
  ownedBgmElements.delete(element);
  const starting = bgmPlayInFlight.get(element);
  const halt = () => {
    element.pause();
    try { element.currentTime = 0; } catch { /* not seekable */ }
    releaseMediaElement(element);
  };
  if (starting) {
    // r229 (rubric 42/47): pause() on an element whose play() has not settled rejects that promise with an AbortError (the media spec; WebKit shows it on a slow load). The element is made silent at once and stopped when its start settles.
    setLevel(element, 0);
    void starting.then(halt, halt);
    return;
  }
  halt();
}

function fadeAudioElement(
  element: HTMLAudioElement,
  targetVolume: number | (() => number),
  durationMs: number,
  onDone?: () => void,
  ceiling?: () => number,
): void {
  const version = (bgmFadeVersions.get(element) ?? 0) + 1;
  bgmFadeVersions.set(element, version);
  fadingBgmElements.add(element);
  const initialVolume = audioLevel(element);
  const startedAt = typeof performance !== "undefined" ? performance.now() : Date.now();
  const step = () => {
    if (bgmFadeVersions.get(element) !== version) return;
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    const progress = Math.min(1, Math.max(0, (now - startedAt) / Math.max(1, durationMs)));
    const currentTarget = typeof targetVolume === "function" ? targetVolume() : targetVolume;
    let nextVolume = initialVolume + (currentTarget - initialVolume) * progress;
    if (ceiling) nextVolume = Math.min(nextVolume, ceiling());
    setLevel(element, Math.max(0, Math.min(1, nextVolume)));
    if (progress >= 1) {
      fadingBgmElements.delete(element);
      onDone?.();
      return;
    }
    window.setTimeout(step, 16);
  };
  step();
}

function syncAudioMixerDebug(): void {
  const debug = ensureAudioDebug();
  if (!debug) return;
  debug.audioMixer = { ...ensureAudioMix() };
}

function applyAudioMixerToActiveElements(): void {
  applyBgmAuthorityToActiveElements();
  if (humElement) setLevel(humElement, channelVolume("sfx", humBaseVolume));
  if (activeVoiceLine) setLevel(activeVoiceLine, channelVolume("voice", voiceBaseVolume));
}

export function getAudioMix(): AudioMix {
  return { ...ensureAudioMix() };
}

export function setAudioMix(next: Partial<AudioMix>): AudioMix {
  audioMix = normalizeAudioMix({ ...ensureAudioMix(), ...next });
  audioMixLoaded = true;
  if (typeof window !== "undefined") {
    try { window.localStorage.setItem(AUDIO_MIX_STORAGE_KEY, JSON.stringify(audioMix)); } catch { /* storage blocked: the mix applies to this page only */ }
    window.dispatchEvent(new CustomEvent("part1-audio-state", { detail: { kind: "audio-mixer-updated", mixer: audioMix } }));
  }
  applyAudioMixerToActiveElements();
  syncAudioMixerDebug();
  return getAudioMix();
}

function updateAudioContextState(): void {
  const debug = ensureAudioDebug();
  if (!debug || !audioContext) return;
  debug.contextState = audioContext.state;
}

function markAudioEvent(key: "bgmStarts" | "humStarts" | "voiceLines" | "textTicks" | "signalBursts" | "choiceSelects", src?: string): void {
  const debug = ensureAudioDebug();
  if (!debug) return;
  debug[key]++;
  if (src) {
    debug.oneShots.push(src);
  }
}

function recordAudioFailure(error: unknown, src: string): void {
  const debug = ensureAudioDebug();
  if (!debug) return;
  const message = error instanceof DOMException ? error.name : error instanceof Error ? error.message : String(error);
  // r148: AbortError means our own pause() or a new load cancelled a play() that was still waiting for its file (a scene left within a
  // moment of its first line, a BGM swapped mid-load). Nothing is blocked, so it is not a failure and must not raise 「브라우저가 오디오 재생을 막았습니다」.
  if (message === "AbortError") return;
  const ignored = message === "NotAllowedError" && Number(debug.unlockSuccesses ?? 0) > 0 && (audioContext?.state === "running" || debug.contextState === "running");
  debug.failures++;
  if (ignored) {
    debug.ignoredFailures = (debug.ignoredFailures ?? 0) + 1;
  } else {
    debug.blockingFailures = (debug.blockingFailures ?? 0) + 1;
  }
  debug.lastError = message;
  debug.lastErrorSrc = src;
  updateAudioContextState();
  if (ignored) return;
  window.dispatchEvent(new CustomEvent("part1-audio-state", { detail: { src, message } }));
}

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioContext) {
    const audioWindow = window as typeof window & { webkitAudioContext?: typeof AudioContext };
    const AudioContextCtor = window.AudioContext ?? audioWindow.webkitAudioContext;
    if (!AudioContextCtor) return null;
    audioContext = new AudioContextCtor();
    updateAudioContextState();
  }
  return audioContext;
}

// Construct the suspended context before the entry button is painted. Opening the
// audio device took ~86ms on the first click; resume/play still require that click.
export function prepareAudioForInitialUserGesture(): boolean {
  if (typeof window === "undefined" || document.hidden) return false;
  try { return getAudioContext() !== null; }
  catch { return false; } // A later real gesture can retry construction.
}

export async function unlockAudio(): Promise<void> {
  const debug = ensureAudioDebug();
  if (debug) {
    debug.unlockAttempts++;
  }
  const context = getAudioContext();
  if (context && context.state !== "running" && context.state !== "closed") {
    await context.resume().catch((error) => recordAudioFailure(error, "AudioContext.resume"));
  }
  updateAudioContextState();
  if (debug && context?.state === "running") {
    debug.unlockSuccesses++;
    debug.lastUnlockAt = Math.round(performance.now());
  }
}

export async function primeAudioForInitialUserGesture(source = "initial-entry"): Promise<boolean> {
  if (typeof window === "undefined") return false;
  const debug = ensureAudioDebug();
  if (debug) {
    debug.initialGestureAttempts = (debug.initialGestureAttempts ?? 0) + 1;
    debug.initialGestureRequired = true;
    debug.lastInitialGestureSource = source;
  }
  await unlockAudio();
  const context = getAudioContext();
  const unlocked = !context || context.state === "running";
  if (debug && unlocked) {
    debug.initialGestureSuccesses = (debug.initialGestureSuccesses ?? 0) + 1;
    debug.initialGestureRequired = false;
    debug.lastInitialGestureAt = Math.round(performance.now());
  }
  window.dispatchEvent(
    new CustomEvent("part1-audio-state", {
      detail: {
        kind: unlocked ? "initial-audio-gesture-accepted" : "initial-audio-gesture-pending",
        source,
        unlocked,
      },
    }),
  );
  return unlocked;
}

function markLifecycleState(
  state: NonNullable<Window["__part1AudioDebug"]>["lifecycleState"],
  reason: string,
): void {
  const debug = ensureAudioDebug();
  if (!debug) return;
  debug.lifecycleState = state;
  debug.lastLifecycleReason = reason;
  debug.bgmPausedByLifecycle = bgmPausedByLifecycle;
  debug.humPausedByLifecycle = humPausedByLifecycle;
  debug.voicePausedByLifecycle = voicePausedByLifecycle;
  updateAudioContextState();
}

export function pauseAudioForPageLifecycle(reason = "page-hidden"): void {
  if (typeof window === "undefined") return;
  const debug = ensureAudioDebug();
  const bgmPlayingNow = Boolean(bgmElement && !bgmElement.paused && !bgmElement.ended);
  const humPlayingNow = Boolean(humElement && !humElement.paused && !humElement.ended);
  const voicePlayingNow = Boolean(activeVoiceLine && !activeVoiceLine.paused && !activeVoiceLine.ended);
  bgmPausedByLifecycle = bgmPausedByLifecycle || bgmPlayingNow;
  humPausedByLifecycle = humPausedByLifecycle || humPlayingNow;
  voicePausedByLifecycle = voicePausedByLifecycle || voicePlayingNow;
  const contextWasRunning = audioContext?.state === "running";

  if (bgmPlayingNow) bgmElement?.pause();
  if (humPlayingNow) humElement?.pause();
  if (voicePlayingNow) activeVoiceLine?.pause();
  for (const element of [...ownedBgmElements]) {
    cancelBgmFade(element);
    element.pause();
    if (element !== bgmElement) {
      element.currentTime = 0;
      ownedBgmElements.delete(element);
    }
  }
  if (audioContext?.state === "running") {
    void audioContext.suspend().catch((error) => recordAudioFailure(error, "AudioContext.suspend"));
  }

  setResumeRequired(lifecycleResumeRequired
    || bgmPausedByLifecycle
    || humPausedByLifecycle
    || voicePausedByLifecycle
    || contextWasRunning
    || Boolean(pendingStoryBgm)
    || Boolean(pendingEmergencyHum));
  if (debug) {
    debug.lifecyclePauses = (debug.lifecyclePauses ?? 0) + 1;
    debug.pageHiddenAt = Math.round(performance.now());
  }
  markLifecycleState(reason === "pagehide" ? "pagehide" : "hidden", reason);
  window.dispatchEvent(
    new CustomEvent("part1-audio-state", {
      detail: { kind: "lifecycle-paused", reason, requiresUserResume: lifecycleResumeRequired },
    }),
  );
}

function promptLifecycleResume(reason: string): void {
  if (typeof window === "undefined") return;
  const debug = ensureAudioDebug();
  if (debug) {
    debug.pageVisibleAt = Math.round(performance.now());
    if (lifecycleResumeRequired) {
      debug.lifecycleResumePrompts = (debug.lifecycleResumePrompts ?? 0) + 1;
    }
  }
  markLifecycleState(lifecycleResumeRequired ? "resume-required" : "active", reason);
  if (lifecycleResumeRequired) {
    window.dispatchEvent(
      new CustomEvent("part1-audio-state", {
        detail: { kind: "lifecycle-resume-required", reason },
      }),
    );
  }
}

export async function resumeAudioAfterUserGesture(): Promise<void> {
  if (typeof window === "undefined") return;
  await unlockAudio();
  const pendingBgmRequest = pendingStoryBgm;
  const pendingHumRequest = pendingEmergencyHum;
  pendingStoryBgm = null;
  pendingEmergencyHum = null;
  let resumeFailed = false;

  if (pendingBgmRequest) {
    await startStoryBgm(pendingBgmRequest.src, pendingBgmRequest.volume);
    const expected = new URL(pendingBgmRequest.src, window.location.href).href;
    if (!bgmElement || bgmElement.src !== expected || bgmElement.paused || bgmElement.ended) {
      pendingStoryBgm = pendingBgmRequest;
      resumeFailed = true;
    }
  }
  if (pendingHumRequest) {
    await startEmergencyHum(pendingHumRequest.src, pendingHumRequest.volume);
    const expected = new URL(pendingHumRequest.src, window.location.href).href;
    if (!humElement || humElement.src !== expected || humElement.paused || humElement.ended) {
      pendingEmergencyHum = pendingHumRequest;
      resumeFailed = true;
    }
  }

  const resumeTargets: Array<[boolean, HTMLAudioElement | null, string]> = [
    [!pendingBgmRequest && bgmPausedByLifecycle, bgmElement, "lifecycle-bgm-resume"],
    [!pendingHumRequest && humPausedByLifecycle, humElement, "lifecycle-hum-resume"],
    [voicePausedByLifecycle, activeVoiceLine, "lifecycle-voice-resume"],
  ];
  for (const [shouldResume, element, src] of resumeTargets) {
    if (shouldResume && element && element.paused && !element.ended) {
      try {
        await element.play();
      } catch (error) {
        recordAudioFailure(error, src);
        resumeFailed = true;
      }
      if (element.paused || element.ended) resumeFailed = true;
    }
  }
  if (resumeFailed) {
    bgmPausedByLifecycle = Boolean(bgmElement && bgmElement.paused && !bgmElement.ended);
    humPausedByLifecycle = Boolean(humElement && humElement.paused && !humElement.ended);
    voicePausedByLifecycle = Boolean(activeVoiceLine && activeVoiceLine.paused && !activeVoiceLine.ended);
    setResumeRequired(true);
    markLifecycleState("resume-required", "user-gesture-resume-failed");
    window.dispatchEvent(new CustomEvent("part1-audio-state", { detail: { kind: "lifecycle-resume-failed" } }));
    return;
  }
  bgmPausedByLifecycle = false;
  humPausedByLifecycle = false;
  voicePausedByLifecycle = false;
  setResumeRequired(false);
  const debug = ensureAudioDebug();
  if (debug) {
    debug.lifecycleGestureResumes = (debug.lifecycleGestureResumes ?? 0) + 1;
  }
  markLifecycleState("active", "user-gesture-resume");
  window.dispatchEvent(new CustomEvent("part1-audio-state", { detail: { kind: "lifecycle-resumed" } }));
}

export function installPart1AudioLifecycleHandlers(): () => void {
  if (typeof window === "undefined" || audioLifecycleInstalled) return () => undefined;
  audioLifecycleInstalled = true;

  const handleVisibilityChange = () => {
    if (document.hidden) {
      pauseAudioForPageLifecycle("visibilitychange-hidden");
      return;
    }
    promptLifecycleResume("visibilitychange-visible");
  };
  const handlePageHide = () => pauseAudioForPageLifecycle("pagehide");
  const handlePageShow = () => promptLifecycleResume("pageshow");

  document.addEventListener("visibilitychange", handleVisibilityChange);
  window.addEventListener("pagehide", handlePageHide);
  window.addEventListener("pageshow", handlePageShow);
  markLifecycleState(document.hidden ? "hidden" : "active", "install");

  return () => {
    document.removeEventListener("visibilitychange", handleVisibilityChange);
    window.removeEventListener("pagehide", handlePageHide);
    window.removeEventListener("pageshow", handlePageShow);
    audioLifecycleInstalled = false;
  };
}

// A loop queued while the tab was hidden keeps its already-resolved URL. Resolving that object URL a second time is
// rejected by the immutable-media guard in production, so the tap-to-resume threw and the music never came back.
const resolvedLoopSources = new Set<string>();
function resolveLoopSrc(src: string): string {
  if (resolvedLoopSources.has(src)) return src;
  const resolved = resolvePart1RuntimeAssetUrl(src);
  resolvedLoopSources.add(resolved);
  return resolved;
}

let playerChoseSilence = false;

/** The player picked 「소리 없이 계속」: stop music and keep later screens from starting it. */
export function choosePlayerSilence(): void {
  playerChoseSilence = true;
  stopStoryBgm();
  publishPlayerSilence();
}

/** An explicit sound action (audio retry, mixer) ends the silent session. */
export function clearPlayerSilence(): void {
  if (!playerChoseSilence) return;
  playerChoseSilence = false;
  publishPlayerSilence();
}

/** r301: whether the player is in a session started with 「소리 없이 계속」 (no recording plays in it). */
export function isPlayerSilent(): boolean {
  return playerChoseSilence;
}

function publishPlayerSilence(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("part1-audio-state", { detail: { kind: "player-silence-changed", silent: playerChoseSilence } }));
}

/**
 * r219 (rubric 47): WebKit (iPhone Safari) rejects a BGM play() with AbortError when the element's own load restarts (volume, currentTime or preload settled right after play()); the music then stayed
 * silent until the next screen change. The same element is asked to play again while its start request is still the current one (same generation, page visible, element still owned): no second
 * element, so nothing can overlap. A rejection of any other kind goes to recordAudioFailure as before; an AbortError that ends the retries is still not counted as a failure (see recordAudioFailure).
 */
const BGM_ABORT_RETRIES = 3;
function playBgmElement(element: HTMLAudioElement, src: string, generation: number): Promise<void> {
  const run = playBgmElementOnce(element, src, generation);
  bgmPlayInFlight.set(element, run);
  void run.then(() => { if (bgmPlayInFlight.get(element) === run) bgmPlayInFlight.delete(element); });
  return run;
}
async function playBgmElementOnce(element: HTMLAudioElement, src: string, generation: number): Promise<void> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      await element.play();
      return;
    } catch (error) {
      const aborted = error instanceof DOMException && error.name === "AbortError";
      const stillWanted = generation === bgmStartGeneration && !document.hidden && ownedBgmElements.has(element) && element.paused;
      if (!aborted || !stillWanted || attempt >= BGM_ABORT_RETRIES) { recordAudioFailure(error, src); return; }
      const debug = ensureAudioDebug();
      if (debug) debug.bgmAbortRetries = (debug.bgmAbortRetries ?? 0) + 1;
      await new Promise<void>((resolve) => window.setTimeout(resolve, 120 * (attempt + 1)));
      if (generation !== bgmStartGeneration || document.hidden || !ownedBgmElements.has(element) || !element.paused) return;
    }
  }
}

/**
 * r222 (rubric 47): the WebKit run (preview 5bd99467, iPhone profile) showed silent stretches after a BGM play() was aborted: 2 of 36 periodic readings had no music element playing, and after the
 * fifth AbortError none was playing 1.5 s and 4 s later (the next screen change started music again). The per-element retry above cannot see that case (the request was already superseded, or the
 * old track had been faded out). This watchdog looks again 3 s after every start request: when the request is still the current one, the page is visible, the player has not chosen silence, music
 * is audible by the mixer and no owned BGM element is playing, the same track is asked once more (at most BGM_WATCHDOG_MAX_RESTARTS times in a row for one track).
 */
const BGM_WATCHDOG_MS = 3000;
const BGM_WATCHDOG_MAX_RESTARTS = 2;
let bgmWatchdogTimer: number | null = null;
let bgmWatchdogTrack: { src: string; restarts: number } = { src: "", restarts: 0 };
function armBgmWatchdog(src: string, volume: number, generation: number): void {
  if (typeof window === "undefined") return;
  if (bgmWatchdogTimer !== null) window.clearTimeout(bgmWatchdogTimer);
  bgmWatchdogTimer = window.setTimeout(() => {
    bgmWatchdogTimer = null;
    if (generation !== bgmStartGeneration || document.hidden || playerChoseSilence || lifecycleResumeRequired || currentBgmVolume() <= 0) return;
    const audible = [...ownedBgmElements].some((element) => !element.paused && !element.ended && audioLevel(element) > 0);
    if (audible) { if (bgmWatchdogTrack.src === src) bgmWatchdogTrack = { src, restarts: 0 }; return; }
    if (bgmWatchdogTrack.src !== src) bgmWatchdogTrack = { src, restarts: 0 };
    if (bgmWatchdogTrack.restarts >= BGM_WATCHDOG_MAX_RESTARTS) return;
    bgmWatchdogTrack.restarts += 1;
    const debug = ensureAudioDebug();
    if (debug) debug.bgmWatchdogRestarts = (debug.bgmWatchdogRestarts ?? 0) + 1;
    void startStoryBgm(src, volume);
  }, BGM_WATCHDOG_MS);
}

export async function startStoryBgm(src = "/audio/story1.mp3", volume = 0.22): Promise<void> {
  if (typeof window === "undefined" || playerChoseSilence) return;
  src = resolveLoopSrc(src);
  const requestGeneration = ++bgmStartGeneration;
  if (document.hidden) {
    pendingStoryBgm = { src, volume };
    const debug = ensureAudioDebug();
    if (debug) {
      debug.currentBgmSrc = src;
      debug.pendingBgmSrc = src;
    }
    setResumeRequired(true);
    markLifecycleState("resume-required", "hidden-start-blocked");
    return;
  }
  pendingStoryBgm = null;
  armBgmWatchdog(src, volume, requestGeneration);
  await unlockAudio();
  if (requestGeneration !== bgmStartGeneration || document.hidden) return;
  const resolvedSrc = new URL(src, window.location.href).href;
  const trackChanged = !bgmElement || bgmElement.src !== resolvedSrc;
  // r229 (rubric 42/47): the same track asked again while its own start is still pending (a screen and the button on it both ask, the watchdog asks, 「다시 듣기」) took a second element; the first, superseded, was then
  // paused with its play() unsettled (AbortError) and the music started twice. The newer request now takes over the element that is already starting and waits for the same start.
  const adopted = trackChanged ? [...ownedBgmElements].find((element) => element.src === resolvedSrc && bgmPlayInFlight.has(element)) : undefined;
  const activeBgmElement = adopted ?? (trackChanged ? new Audio(src) : bgmElement);
  if (!activeBgmElement) return;
  if (adopted) {
    bgmAdoptedElements.add(adopted);
    await bgmPlayInFlight.get(adopted);
  } else if (trackChanged) {
    activeBgmElement.loop = true;
    activeBgmElement.preload = "auto";
    ownedBgmElements.add(activeBgmElement);
    const resume = bgmResumePositions.get(resolvedSrc);
    if (resume && Date.now() - resume.at < BGM_RESUME_WINDOW_MS) {
      try { activeBgmElement.currentTime = resume.time; } catch { /* not seekable yet: start from the top */ }
    }
  }
  bgmBaseVolume = volume;
  if (!adopted) setLevel(activeBgmElement, trackChanged ? 0 : currentBgmVolume());
  const shouldPlay = activeBgmElement.paused || activeBgmElement.ended;
  if (shouldPlay) {
    await playBgmElement(activeBgmElement, src, requestGeneration);
  }
  if (requestGeneration !== bgmStartGeneration || document.hidden) {
    if (bgmAdoptedElements.has(activeBgmElement)) { /* a newer request of the same track took this element over and owns it */ }
    else if (trackChanged) retireBgmElement(activeBgmElement);
    if (document.hidden && requestGeneration === bgmStartGeneration) pendingStoryBgm = { src, volume };
    return;
  }
  const nextTrackStarted = !activeBgmElement.paused && !activeBgmElement.ended;
  if (trackChanged && !nextTrackStarted) {
    retireBgmElement(activeBgmElement);
    return;
  }
  if (trackChanged) bgmElement = activeBgmElement;
  const debug = ensureAudioDebug();
  if (debug) {
    debug.currentBgmSrc = src;
    delete debug.pendingBgmSrc;
  }
  if (trackChanged || shouldPlay) {
    markAudioEvent("bgmStarts", src);
    if (debug) {
      debug.lastBgmStartedAt = Math.round(performance.now());
      if (trackChanged) debug.bgmTransitions = (debug.bgmTransitions ?? 0) + 1;
    }
  }
  if (trackChanged && nextTrackStarted) {
    fadeAudioElement(activeBgmElement, () => currentBgmVolume(), 320, undefined, () => currentBgmVolume());
  }
  if (trackChanged && nextTrackStarted) {
    for (const previousBgm of [...ownedBgmElements]) {
      if (previousBgm === activeBgmElement) continue;
      if (previousBgm.paused || previousBgm.ended) {
        retireBgmElement(previousBgm);
        continue;
      }
      fadeAudioElement(previousBgm, 0, 220, () => retireBgmElement(previousBgm), () => currentBgmVolume());
    }
  }
}

export async function startEmergencyHum(src = "/generated/audio/sfx/P1/CH01/P1_CH01_LOW_EMERGENCY_HUM_LOOP.mp3", volume = 0.12): Promise<void> {
  if (typeof window === "undefined" || playerChoseSilence) return;
  src = resolveLoopSrc(src);
  if (document.hidden) {
    pendingEmergencyHum = { src, volume };
    const debug = ensureAudioDebug();
    if (debug) {
      debug.pendingHumSrc = src;
    }
    setResumeRequired(true);
    markLifecycleState("resume-required", "hidden-hum-blocked");
    return;
  }
  await unlockAudio();
  pendingEmergencyHum = null;
  const resolvedSrc = new URL(src, window.location.href).href;
  if (!humElement || humElement.src !== resolvedSrc) {
    humElement?.pause();
    humElement = new Audio(src);
    humElement.loop = true;
    humElement.preload = "auto";
  }
  humBaseVolume = volume;
  setLevel(humElement, channelVolume("sfx", volume));
  const debug = ensureAudioDebug();
  if (debug) delete debug.pendingHumSrc;
  markAudioEvent("humStarts", src);
  await humElement.play().catch((error) => recordAudioFailure(error, src));
}

/** Stop only the low emergency hum (safehouse, chapter result, death screen); the next briefing starts it again. */
export function stopEmergencyHum(): void {
  humElement?.pause();
  pendingEmergencyHum = null;
  humPausedByLifecycle = false;
}

/** Gamer review 75: 「다시 듣기」 — restart the current (or given) looping track from the top, forgetting its resume point. */
export async function restartStoryBgm(src: string, volume?: number): Promise<void> {
  if (typeof window === "undefined") return;
  const resolvedSrc = new URL(resolveLoopSrc(src), window.location.href).href;
  bgmResumePositions.delete(resolvedSrc);
  if (bgmElement && bgmElement.src === resolvedSrc) {
    cancelBgmFade(bgmElement);
    // r229: a seek while the element's own play() is still settling restarts its load in WebKit; the start is waited for first.
    const starting = bgmPlayInFlight.get(bgmElement);
    if (starting) await starting;
    if (!bgmElement || bgmElement.src !== resolvedSrc) { await startStoryBgm(src, volume ?? bgmBaseVolume); return; }
    try { bgmElement.currentTime = 0; } catch { /* not seekable yet: the play() below starts from the top */ }
    setLevel(bgmElement, currentBgmVolume());
    if (bgmElement.paused || bgmElement.ended) await bgmElement.play().catch((error) => recordAudioFailure(error, src));
    markAudioEvent("bgmStarts", resolvedSrc);
    return;
  }
  await startStoryBgm(src, volume ?? bgmBaseVolume);
}

export function stopStoryBgm(): void {
  bgmStartGeneration += 1;
  humElement?.pause();
  for (const element of [...ownedBgmElements]) retireBgmElement(element);
  bgmElement = null;
  pendingStoryBgm = null;
  pendingEmergencyHum = null;
  bgmPausedByLifecycle = false;
  humPausedByLifecycle = false;
  voicePausedByLifecycle = false;
  if (choiceDuckTimer !== null) {
    window.clearTimeout(choiceDuckTimer);
    choiceDuckTimer = null;
  }
  bgmDuckReasons.clear();
  stopActiveVoiceLine("story-stop");
  setResumeRequired(false);
  const debug = ensureAudioDebug();
  if (debug) {
    delete debug.pendingBgmSrc;
    delete debug.pendingHumSrc;
  }
}

function playTone(frequency: number, duration: number, volume: number, type: OscillatorType = "square"): void {
  const context = getAudioContext();
  if (!context || context.state === "suspended") return;
  const adjustedVolume = channelVolume("sfx", volume);
  if (adjustedVolume <= 0) return;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0.0001, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(adjustedVolume, context.currentTime + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + duration);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start();
  oscillator.stop(context.currentTime + duration + 0.02);
}

function playNoise(duration: number, volume: number, filterFrequency = 1800): void {
  const context = getAudioContext();
  if (!context || context.state === "suspended") return;
  const adjustedVolume = channelVolume("sfx", volume);
  if (adjustedVolume <= 0) return;
  const buffer = context.createBuffer(1, Math.max(1, context.sampleRate * duration), context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < data.length; index++) {
    data[index] = (Math.random() * 2 - 1) * (1 - index / data.length);
  }
  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const gain = context.createGain();
  source.buffer = buffer;
  filter.type = "bandpass";
  filter.frequency.value = filterFrequency;
  filter.Q.value = 4;
  gain.gain.setValueAtTime(adjustedVolume, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + duration);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(context.destination);
  source.start();
}

function playOneShot(src: string, volume: number, key?: "signalBursts" | "choiceSelects" | "voiceLines" | "textTicks"): HTMLAudioElement | null {
  if (typeof window === "undefined" || playerChoseSilence) return null;
  if (document.hidden) return null;
  src = resolvePart1RuntimeAssetUrl(src);
  const now = performance.now();
  const minInterval = key === "textTicks" ? 55 : key === "voiceLines" ? 180 : 90;
  const lastPlayedAt = oneShotLastPlayedAt.get(src) ?? 0;
  if (now - lastPlayedAt < minInterval) {
    return oneShotPools.get(src)?.[0] ?? null;
  }
  oneShotLastPlayedAt.set(src, now);
  const pool = oneShotPools.get(src) ?? [];
  let audio = pool.find((entry) => entry.paused || entry.ended);
  if (!audio) {
    audio = new Audio(src);
    audio.preload = "auto";
    if (pool.length < 6) {
      pool.push(audio);
      oneShotPools.set(src, pool);
    }
  }
  audio.currentTime = 0;
  const adjustedVolume = channelVolume(key === "voiceLines" ? "voice" : "sfx", volume);
  setLevel(audio, adjustedVolume);
  if (key) {
    markAudioEvent(key, src);
  } else {
    ensureAudioDebug()?.oneShots.push(src);
  }
  if (adjustedVolume > 0) {
    void audio.play().catch((error) => recordAudioFailure(error, src));
  }
  return audio;
}

export function playTextTick(): void {
  const now = typeof performance !== "undefined" ? performance.now() : Date.now();
  if (now - lastTickAt < 70) return;
  lastTickAt = now;
  playOneShot("/generated/audio/sfx/P1/CH01/P1_CH01_TEXT_TICK.mp3", 0.22, "textTicks");
}

export function playSignalBurst(): void {
  playOneShot("/generated/audio/sfx/P1/CH01/P1_CH01_CORRUPTED_SIGNAL_BURST.mp3", 0.32, "signalBursts");
  playNoise(0.22, 0.035, 1250);
  playTone(190, 0.08, 0.015, "sawtooth");
}

export function playChoiceSelect(): void {
  setBgmDuck("choice", 0.28);
  if (choiceDuckTimer !== null) window.clearTimeout(choiceDuckTimer);
  choiceDuckTimer = window.setTimeout(() => {
    choiceDuckTimer = null;
    clearBgmDuck("choice");
  }, 1400);
  playOneShot("/generated/audio/sfx/P1/CH01/P1_CH01_CHOICE_SIGNAL_CUT.mp3", 0.42, "choiceSelects");
  playTone(420, 0.05, 0.025, "triangle");
  window.setTimeout(() => playNoise(0.12, 0.018, 2300), 20);
}

export type FrameAudioCue = "scene-enter" | "choice" | "encounter-start" | "encounter-impact" | "encounter-resolve" | "encounter-watch";

export function playFrameCue(cue: FrameAudioCue): void {
  if (cue === "choice") {
    playChoiceSelect();
    return;
  }
  if (cue === "scene-enter") {
    playOneShot("/generated/audio/sfx/P1/CH01/P1_CH01_RADIO_STATIC_CHIRP.mp3", 0.1, "signalBursts");
    window.setTimeout(() => playNoise(0.16, 0.014, 1500), 40);
    return;
  }
  if (cue === "encounter-start") {
    playNoise(0.24, 0.028, 860);
    window.setTimeout(() => playTone(115, 0.12, 0.018, "sawtooth"), 80);
    return;
  }
  if (cue === "encounter-impact") {
    playTone(150, 0.08, 0.032, "sawtooth");
    window.setTimeout(() => playNoise(0.18, 0.024, 620), 30);
    return;
  }
  if (cue === "encounter-resolve") {
    playOneShot("/generated/audio/sfx/P1/CH01/P1_CH01_ARCHIVE_CONFIRM_BEEP.mp3", 0.2);
    window.setTimeout(() => playTone(520, 0.08, 0.016, "triangle"), 40);
    return;
  }
  playOneShot("/generated/audio/sfx/P1/CH01/P1_CH01_RADIO_STATIC_CHIRP.mp3", 0.12);
  window.setTimeout(() => playTone(880, 0.05, 0.012, "sine"), 50);
}

export function playPanelToggle(open: boolean): void {
  playOneShot("/generated/audio/sfx/P1/CH01/P1_CH01_ARCHIVE_CONFIRM_BEEP.mp3", open ? 0.26 : 0.18);
  playTone(open ? 760 : 460, 0.05, 0.02, "triangle");
  if (open) {
    window.setTimeout(() => playOneShot("/generated/audio/sfx/P1/CH01/P1_CH01_RADIO_STATIC_CHIRP.mp3", 0.08), 20);
  }
}

export function playInventoryGain(): void {
  playOneShot("/generated/audio/sfx/P1/CH01/P1_CH01_ARCHIVE_CONFIRM_BEEP.mp3", 0.28);
  playTone(920, 0.06, 0.024, "triangle");
}

export function playInventoryRemove(): void {
  playTone(260, 0.05, 0.02, "triangle");
  window.setTimeout(() => playNoise(0.08, 0.01, 900), 10);
}

export function playBattleAction(action: "attack" | "guard" | "scan" | "retreat"): void {
  if (action === "attack") {
    playTone(180, 0.06, 0.03, "sawtooth");
    window.setTimeout(() => playTone(120, 0.05, 0.02, "triangle"), 40);
    return;
  }
  if (action === "guard") {
    playTone(420, 0.05, 0.018, "square");
    window.setTimeout(() => playTone(320, 0.07, 0.016, "triangle"), 30);
    return;
  }
  if (action === "scan") {
    playOneShot("/generated/audio/sfx/P1/CH01/P1_CH01_RADIO_STATIC_CHIRP.mp3", 0.16);
    playTone(880, 0.04, 0.016, "sine");
    window.setTimeout(() => playTone(1040, 0.05, 0.012, "sine"), 60);
    return;
  }
  playTone(240, 0.05, 0.02, "triangle");
  window.setTimeout(() => playTone(180, 0.06, 0.012, "sine"), 40);
}

export function playResultReveal(): void {
  playOneShot("/generated/audio/sfx/P1/CH01/P1_CH01_RADIO_STATIC_CHIRP.mp3", 0.12);
  playTone(560, 0.06, 0.018, "triangle");
}

// ---- lane 28 (gamer review 76): a small procedural palette for moments that had no sound of their own —
// travel footsteps by surface, taking a wound, infection creeping up, recovering, the deadline alarm,
// clearing a chapter and a run ending. Synthesised on the shared context so it adds nothing to the media closure.
type SynthPart = { type: OscillatorType; from: number; to?: number; at?: number; duration: number; volume: number; detune?: number; lowpass?: number };
type NoisePart = { at?: number; duration: number; volume: number; filter: BiquadFilterType; frequency: number; frequencyTo?: number; q?: number };

function synthContext(tag: string): { context: AudioContext; master: number } | null {
  if (typeof window === "undefined" || document.hidden || playerChoseSilence) return null;
  const context = getAudioContext();
  if (!context || context.state === "suspended") return null;
  const master = channelVolume("sfx", 1);
  if (master <= 0) return null;
  ensureAudioDebug()?.oneShots.push(`synth:${tag}`);
  return { context, master };
}

function playSynthParts(tag: string, parts: SynthPart[], noise: NoisePart[] = []): void {
  const target = synthContext(tag);
  if (!target) return;
  const { context, master } = target;
  const start = context.currentTime + 0.005;
  for (const part of parts) {
    const t0 = start + (part.at ?? 0);
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = part.type;
    oscillator.frequency.setValueAtTime(part.from, t0);
    if (part.to) oscillator.frequency.exponentialRampToValueAtTime(part.to, t0 + part.duration);
    if (part.detune) oscillator.detune.value = part.detune;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, part.volume * master), t0 + Math.min(0.02, part.duration / 4));
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + part.duration);
    let output: AudioNode = oscillator;
    if (part.lowpass) {
      const filter = context.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = part.lowpass;
      oscillator.connect(filter);
      output = filter;
    }
    output.connect(gain);
    gain.connect(context.destination);
    oscillator.start(t0);
    oscillator.stop(t0 + part.duration + 0.03);
  }
  for (const part of noise) {
    const t0 = start + (part.at ?? 0);
    const buffer = context.createBuffer(1, Math.max(1, Math.floor(context.sampleRate * part.duration)), context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < data.length; index++) data[index] = Math.random() * 2 - 1;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    source.buffer = buffer;
    filter.type = part.filter;
    filter.frequency.setValueAtTime(part.frequency, t0);
    if (part.frequencyTo) filter.frequency.exponentialRampToValueAtTime(part.frequencyTo, t0 + part.duration);
    filter.Q.value = part.q ?? 1;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, part.volume * master), t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + part.duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(context.destination);
    source.start(t0);
  }
}

export type FootstepSurface = "concrete" | "water" | "glass" | "metal";

export function footstepSurfaceForChapter(chapterId: string | null | undefined): FootstepSurface {
  if (chapterId === "CH02") return "water";
  if (chapterId === "CH03") return "glass";
  if (chapterId === "CH04" || chapterId === "CH05") return "metal";
  return "concrete";
}

export function playFootsteps(surface: FootstepSurface): void {
  const steps = [0, 0.21, 0.42];
  if (surface === "water") {
    playSynthParts("footsteps-water", steps.map((at) => ({ type: "sine" as OscillatorType, from: 520, to: 240, at: at + 0.02, duration: 0.07, volume: 0.02 })),
      steps.map((at) => ({ at, duration: 0.16, volume: 0.05, filter: "bandpass" as BiquadFilterType, frequency: 1500, frequencyTo: 500, q: 0.9 })));
    return;
  }
  if (surface === "glass") {
    playSynthParts("footsteps-glass", steps.map((at, index) => ({ type: "triangle" as OscillatorType, from: 2600 + index * 180, at: at + 0.01, duration: 0.035, volume: 0.006 })),
      steps.map((at) => ({ at, duration: 0.06, volume: 0.05, filter: "lowpass" as BiquadFilterType, frequency: 700, q: 0.7 })));
    return;
  }
  if (surface === "metal") {
    playSynthParts("footsteps-metal", steps.map((at) => ({ type: "triangle" as OscillatorType, from: 340, to: 300, at, duration: 0.09, volume: 0.012, lowpass: 1400 })),
      steps.map((at) => ({ at, duration: 0.05, volume: 0.04, filter: "bandpass" as BiquadFilterType, frequency: 2200, q: 3 })));
    return;
  }
  playSynthParts("footsteps-concrete", steps.map((at) => ({ type: "sine" as OscillatorType, from: 95, to: 60, at, duration: 0.07, volume: 0.05 })),
    steps.map((at) => ({ at, duration: 0.05, volume: 0.045, filter: "lowpass" as BiquadFilterType, frequency: 900, q: 0.8 })));
}

export function playWoundTaken(amount: number): void {
  const weight = Math.min(1.6, 0.7 + amount / 20);
  playSynthParts("wound", [
    { type: "sine", from: 120, to: 48, duration: 0.24, volume: 0.07 * weight },
    { type: "sawtooth", from: 180, to: 70, at: 0.01, duration: 0.14, volume: 0.012 * weight, lowpass: 700 },
  ], [{ duration: 0.12, volume: 0.05 * weight, filter: "lowpass", frequency: 500, q: 0.8 }]);
}

export function playInfectionCreep(): void {
  playSynthParts("infection", [
    { type: "sine", from: 233, to: 174, duration: 0.7, volume: 0.022 },
    { type: "sine", from: 233, to: 174, duration: 0.7, volume: 0.018, detune: 38 },
    { type: "triangle", from: 466, to: 330, at: 0.12, duration: 0.5, volume: 0.006 },
  ], [{ at: 0.05, duration: 0.5, volume: 0.012, filter: "highpass", frequency: 3200, frequencyTo: 1800, q: 0.6 }]);
}

export function playRecovery(): void {
  playSynthParts("recovery", [523.25, 659.25, 783.99].map((from, index) => ({ type: "triangle" as OscillatorType, from, at: index * 0.08, duration: 0.22, volume: 0.02 })));
}

export function playDeadlineAlarm(urgent: boolean): void {
  const tones = urgent ? [880, 660, 880, 660] : [740, 554];
  playSynthParts("deadline-alarm", tones.map((from, index) => ({ type: "square" as OscillatorType, from, at: index * 0.13, duration: 0.1, volume: 0.012, lowpass: 2400 })));
}

export function playChapterClear(): void {
  playSynthParts("chapter-clear", [
    { type: "triangle", from: 392, at: 0, duration: 0.16, volume: 0.022 },
    { type: "triangle", from: 523.25, at: 0.12, duration: 0.16, volume: 0.022 },
    { type: "triangle", from: 659.25, at: 0.24, duration: 0.18, volume: 0.022 },
    { type: "sine", from: 783.99, at: 0.38, duration: 0.9, volume: 0.024 },
    { type: "sine", from: 392, at: 0.38, duration: 0.9, volume: 0.014 },
  ], [{ at: 0.36, duration: 0.3, volume: 0.01, filter: "bandpass", frequency: 2600, q: 2 }]);
}

export function playQuestResolved(outcome: "completed" | "failed"): void {
  if (outcome === "failed") {
    playSynthParts("quest-failed", [
      { type: "triangle", from: 392, to: 294, duration: 0.42, volume: 0.02 },
      { type: "sine", from: 196, to: 147, at: 0.06, duration: 0.5, volume: 0.03 },
    ]);
    return;
  }
  playSynthParts("quest-completed", [
    { type: "triangle", from: 587.33, at: 0, duration: 0.16, volume: 0.02 },
    { type: "triangle", from: 880, at: 0.11, duration: 0.3, volume: 0.022 },
    { type: "sine", from: 1174.66, at: 0.2, duration: 0.34, volume: 0.01 },
  ], [{ at: 0.18, duration: 0.22, volume: 0.008, filter: "bandpass", frequency: 3200, q: 2 }]);
}

export function playDeadlineExpired(): void {
  playSynthParts("deadline-expired", [
    { type: "square", from: 622, at: 0, duration: 0.18, volume: 0.016, lowpass: 2000 },
    { type: "square", from: 466, at: 0.2, duration: 0.18, volume: 0.016, lowpass: 2000 },
    { type: "sine", from: 110, to: 70, at: 0.34, duration: 0.7, volume: 0.045 },
  ], [{ at: 0.34, duration: 0.5, volume: 0.016, filter: "lowpass", frequency: 700, frequencyTo: 220, q: 0.7 }]);
}

export function playBossReveal(): void {
  playSynthParts("boss-reveal", [
    { type: "sawtooth", from: 82, at: 0, duration: 1.2, volume: 0.035, lowpass: 420 },
    { type: "sawtooth", from: 82, at: 0, duration: 1.2, volume: 0.025, detune: 14, lowpass: 420 },
    { type: "sine", from: 41, at: 0.02, duration: 1.1, volume: 0.05 },
    { type: "triangle", from: 1320, to: 660, at: 0.1, duration: 0.5, volume: 0.006 },
  ], [{ at: 0.05, duration: 0.9, volume: 0.02, filter: "bandpass", frequency: 240, frequencyTo: 90, q: 0.8 }]);
}

export function playRunLost(): void {
  playSynthParts("run-lost", [
    { type: "sawtooth", from: 196, to: 82, duration: 1.1, volume: 0.03, lowpass: 600 },
    { type: "sawtooth", from: 196, to: 82, duration: 1.1, volume: 0.022, detune: -24, lowpass: 600 },
    { type: "sine", from: 55, at: 0.05, duration: 0.9, volume: 0.05 },
  ], [{ duration: 0.8, volume: 0.02, filter: "lowpass", frequency: 400, frequencyTo: 120, q: 0.7 }]);
}

// Sound review 76: a choice that made a lot of noise, and a recovered record, were silent — the two moments the
// fiction says are loud (something heard us) and quiet (a page kept).
export function playNoiseSpike(danger: boolean): void {
  playSynthParts("noise-spike", [
    { type: "triangle", from: 310, to: 290, at: 0, duration: 0.12, volume: 0.014, lowpass: 1600 },
    { type: "triangle", from: 310, to: 290, at: 0.34, duration: 0.1, volume: 0.007, lowpass: 1200 },
    { type: "sine", from: danger ? 62 : 74, to: danger ? 44 : 58, at: 0.02, duration: danger ? 0.9 : 0.55, volume: danger ? 0.05 : 0.032 },
  ], [
    { at: 0, duration: 0.09, volume: 0.035, filter: "bandpass", frequency: 1900, q: 2.5 },
    { at: 0.34, duration: 0.08, volume: 0.016, filter: "bandpass", frequency: 1500, q: 2.5 },
  ]);
}

// Gamer review 76/36 (2026-10-20): the approach pressure rising and running out of breath had no sound of their own.
// Both are synthesised on the shared context, so nothing new enters the media closure.
/** The approach pressure just rose. `high` = the gauge is past three quarters: a longer, lower swell with a second pulse. */
export function playPressureRise(high: boolean): void {
  playSynthParts("pressure-rise", [
    { type: "sine", from: high ? 48 : 58, to: high ? 82 : 76, at: 0.26, duration: high ? 0.95 : 0.6, volume: high ? 0.05 : 0.034 },
    { type: "triangle", from: 150, to: high ? 210 : 180, at: 0.3, duration: high ? 0.8 : 0.45, volume: high ? 0.012 : 0.008, lowpass: 900 },
    { type: "sine", from: 66, to: 54, at: high ? 0.78 : 0.6, duration: 0.2, volume: high ? 0.038 : 0.022 },
  ], [
    { at: 0.26, duration: high ? 0.9 : 0.55, volume: high ? 0.016 : 0.01, filter: "bandpass", frequency: 420, frequencyTo: high ? 900 : 650, q: 0.9 },
  ]);
}

/** Stamina hit zero: two low heartbeat thumps and a breath of filtered noise. */
export function playExhaustion(): void {
  playSynthParts("exhaustion", [
    { type: "sine", from: 62, to: 40, at: 0, duration: 0.2, volume: 0.05 },
    { type: "sine", from: 56, to: 36, at: 0.3, duration: 0.24, volume: 0.04 },
  ], [
    { at: 0.18, duration: 0.62, volume: 0.014, filter: "bandpass", frequency: 1100, frequencyTo: 520, q: 0.7 },
  ]);
}

export function playEvidenceFound(): void {
  playSynthParts("evidence-found", [
    { type: "sine", from: 1046.5, at: 0.12, duration: 0.5, volume: 0.012 },
    { type: "sine", from: 1567.98, at: 0.2, duration: 0.45, volume: 0.006 },
  ], [
    { at: 0, duration: 0.14, volume: 0.03, filter: "highpass", frequency: 2600, frequencyTo: 4200, q: 0.6 },
    { at: 0.06, duration: 0.1, volume: 0.02, filter: "highpass", frequency: 3000, frequencyTo: 5000, q: 0.6 },
  ]);
}

// Gamer review 76 (r128): the three combat judgements, a confirmed move on the map and a press on a locked place were
// silent. All three are synthesised on the shared context — nothing new enters the media closure — and go through the
// same sfx channel, so the mixer's SFX slider / mute applies.
export function playCombatJudgement(tier: "success" | "partial" | "failure"): void {
  if (tier === "success") {
    // Clean hit: a rising two-note stamp with a bright click.
    playSynthParts("judgement-success", [
      { type: "triangle", from: 660, at: 0, duration: 0.08, volume: 0.02 },
      { type: "triangle", from: 990, at: 0.07, duration: 0.16, volume: 0.022 },
    ], [{ at: 0, duration: 0.05, volume: 0.02, filter: "highpass", frequency: 3200, q: 0.8 }]);
    return;
  }
  if (tier === "partial") {
    // Half-landed: one flat tone that neither rises nor falls, with a muffled thud behind it.
    playSynthParts("judgement-partial", [
      { type: "triangle", from: 440, to: 415, at: 0, duration: 0.14, volume: 0.018, lowpass: 1800 },
      { type: "sine", from: 140, to: 110, at: 0.02, duration: 0.14, volume: 0.03 },
    ], [{ at: 0.01, duration: 0.08, volume: 0.02, filter: "lowpass", frequency: 900, q: 0.8 }]);
    return;
  }
  // Missed: a falling buzz and a low drop.
  playSynthParts("judgement-failure", [
    { type: "sawtooth", from: 330, to: 150, at: 0, duration: 0.2, volume: 0.016, lowpass: 1200 },
    { type: "sine", from: 110, to: 55, at: 0.03, duration: 0.26, volume: 0.04 },
  ], [{ at: 0, duration: 0.12, volume: 0.028, filter: "lowpass", frequency: 600, frequencyTo: 220, q: 0.9 }]);
}

export function playMapTravel(): void {
  // A soft radar ping and a breath of static: the route is taken, the footsteps follow on arrival.
  playSynthParts("map-travel", [
    { type: "sine", from: 740, to: 700, at: 0, duration: 0.18, volume: 0.012 },
    { type: "sine", from: 1110, at: 0.05, duration: 0.14, volume: 0.005 },
  ], [{ at: 0.02, duration: 0.2, volume: 0.012, filter: "bandpass", frequency: 1400, frequencyTo: 700, q: 1.2 }]);
}

export function playMapLocked(): void {
  // Dull and short: a damped low knock, no pitch movement, so it reads as "nothing here opens".
  playSynthParts("map-locked", [
    { type: "triangle", from: 150, at: 0, duration: 0.1, volume: 0.024, lowpass: 500 },
    { type: "triangle", from: 150, at: 0.11, duration: 0.08, volume: 0.014, lowpass: 450 },
  ], [{ at: 0, duration: 0.05, volume: 0.02, filter: "lowpass", frequency: 400, q: 0.7 }]);
}

export function playVoiceLine(src: string, volume = 0.86): HTMLAudioElement | null {
  stopActiveVoiceLine("voice-replaced");
  if (typeof window === "undefined" || document.hidden) {
    setResumeRequired(true);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("part1-audio-state", {
        detail: { kind: "voice-playback-blocked", reason: "document-hidden", src, authored_voice_active: false },
      }));
    }
    return null;
  }
  if (playerChoseSilence) return null;
  src = resolvePart1RuntimeAssetUrl(src);
  voiceBaseVolume = volume;
  const generation = ++voiceDuckGeneration;
  const audio = new Audio(src);
  audio.preload = "auto";
  setLevel(audio, channelVolume("voice", volume));
  activeVoiceLine = audio;
  markAudioEvent("voiceLines", src);
  const publishVoiceState = (kind: "voice-playback-started" | "voice-playback-stopped", reason: string) => {
    if (typeof window === "undefined") return;
    window.dispatchEvent(new CustomEvent("part1-audio-state", {
      detail: { kind, reason, src, authored_voice_active: kind === "voice-playback-started" },
    }));
  };
  const start = () => {
    if (generation !== voiceDuckGeneration || activeVoiceLine !== audio) return;
    publishVoiceState("voice-playback-started", "play");
  };
  const finish = (event?: Event) => {
    if (generation !== voiceDuckGeneration) return;
    clearBgmDuck("voice");
    if (activeVoiceLine === audio) activeVoiceLine = null;
    publishVoiceState("voice-playback-stopped", event?.type ?? "play-rejected");
    releaseMediaElement(audio);
  };
  audio.addEventListener("play", start, { once: true });
  audio.addEventListener("ended", finish, { once: true });
  audio.addEventListener("error", finish, { once: true });
  if (audioLevel(audio) > 0) {
    setBgmDuck("voice", 0.34);
    const playing = audio.play();
    if (playing && typeof playing.then === "function") {
      voicePlayPending.set(audio, playing);
      void playing.then(() => { voicePlayPending.delete(audio); }, (error) => {
        voicePlayPending.delete(audio);
        recordAudioFailure(error, src);
        finish();
      });
    }
  }
  syncBgmDuckDebug();
  return activeVoiceLine;
}

export function stopActiveVoiceLine(_reason = "cancelled"): void {
  voiceDuckGeneration += 1;
  const stoppedVoice = activeVoiceLine;
  if (activeVoiceLine) {
    const element = activeVoiceLine;
    const pending = voicePlayPending.get(element);
    const halt = () => { element.pause(); element.currentTime = 0; releaseMediaElement(element); };
    if (pending) {
      setLevel(element, 0);
      void pending.then(halt, halt);
    } else {
      halt();
    }
    activeVoiceLine = null;
  }
  clearBgmDuck("voice");
  syncBgmDuckDebug();
  if (stoppedVoice && typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("part1-audio-state", {
      detail: {
        kind: "voice-playback-stopped",
        reason: _reason,
        src: stoppedVoice.src,
        authored_voice_active: false,
      },
    }));
  }
}
