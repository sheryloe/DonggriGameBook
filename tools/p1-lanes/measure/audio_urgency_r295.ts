import assert from "node:assert/strict";

type Listener = (event?: { type: string }) => void;

class MockAudio {
  static instances: MockAudio[] = [];
  static deferredPlays = new Map<string, { promise: Promise<void>; resolve: () => void }>();
  static rejectedPlaySuffixes = new Set<string>();
  src: string;
  loop = false;
  preload = "";
  volume = 1;
  currentTime = 0;
  paused = true;
  ended = false;
  private listeners = new Map<string, Listener[]>();

  constructor(src: string) {
    this.src = new URL(src, "https://example.test/game/").href;
    MockAudio.instances.push(this);
  }

  static deferPlay(suffix: string): () => void {
    let resolve = () => undefined;
    const promise = new Promise<void>((done) => { resolve = done; });
    MockAudio.deferredPlays.set(suffix, { promise, resolve });
    return resolve;
  }

  static rejectNextPlay(suffix: string): void {
    MockAudio.rejectedPlaySuffixes.add(suffix);
  }

  async play(): Promise<void> {
    const rejected = [...MockAudio.rejectedPlaySuffixes].find((suffix) => this.src.endsWith(suffix));
    if (rejected) {
      MockAudio.rejectedPlaySuffixes.delete(rejected);
      throw new Error("simulated-resume-rejection");
    }
    const deferred = [...MockAudio.deferredPlays.entries()].find(([suffix]) => this.src.endsWith(suffix));
    if (deferred) {
      await deferred[1].promise;
      MockAudio.deferredPlays.delete(deferred[0]);
    }
    this.paused = false;
    this.ended = false;
    this.emit("play");
  }

  pause(): void {
    this.paused = true;
  }

  addEventListener(type: string, listener: Listener): void {
    const entries = this.listeners.get(type) ?? [];
    entries.push(listener);
    this.listeners.set(type, entries);
  }

  emit(type: string): void {
    if (type === "ended") {
      this.ended = true;
      this.paused = true;
    }
    for (const listener of this.listeners.get(type) ?? []) listener({ type });
  }
}

const storage = new Map<string, string>();
const windowMock = {
  location: { href: "https://example.test/game/" },
  localStorage: {
    getItem(key: string) { return storage.get(key) ?? null; },
    setItem(key: string, value: string) { storage.set(key, value); },
  },
  setTimeout,
  clearTimeout,
  dispatchEvent() { return true; },
  addEventListener() {},
  removeEventListener() {},
};
const documentMock = {
  hidden: false,
  addEventListener() {},
  removeEventListener() {},
};

Object.assign(globalThis, {
  window: windowMock,
  document: documentMock,
  Audio: MockAudio,
  CustomEvent: class CustomEvent { constructor(public type: string, public init?: unknown) {} },
});

const audio = await import("../../../apps/part1/src/utils/audio");
const narration = await import("../../../apps/part1/src/utils/narration");
const wait = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds));
const closeTo = (actual: number, expected: number, tolerance = 0.012) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} not close to ${expected}`);

const BGM_1 = "/generated/audio/bgm/P1/system/P1_BGM_01_BENEATH_THE_CONCRETE.mp3";
const BGM_2 = "/generated/audio/bgm/P1/system/P1_BGM_02_TERMINAL_ROOM.mp3";
const BGM_3 = "/generated/audio/bgm/P1/system/P1_BGM_03_UNDER_OBSERVATION.mp3";
const BGM_4 = "/generated/audio/bgm/P1/system/P1_BGM_04_HYDRAULIC_STALKING.mp3";
const BGM_5 = "/generated/audio/bgm/P1/system/P1_BGM_05_QUIET_AT_THIRTY_STORIES.mp3";
const BGM_6 = "/generated/audio/bgm/P1/system/P1_BGM_06_BENEATH_THE_SURFACE.mp3";
const BGM_7 = "/generated/audio/bgm/P1/system/P1_BGM_07_ONE_QUIET_ROOM.mp3";
const VOICE = "/generated/audio/tts/P1/CH01/FIRST_SCREEN_CH01.mp3";

await audio.startStoryBgm(BGM_1, 0.22);
await wait(380);
const firstBgm = MockAudio.instances[0];
closeTo(firstBgm.volume, 0.22);

audio.playChoiceSelect();
closeTo(firstBgm.volume, 0.22 * 0.28);
await wait(1450);
closeTo(firstBgm.volume, 0.22);

const voiceOne = audio.playVoiceLine(VOICE, 0.86) as unknown as MockAudio;
closeTo(firstBgm.volume, 0.22 * 0.34);
const voiceTwo = audio.playVoiceLine(VOICE, 0.86) as unknown as MockAudio;
voiceOne.emit("ended");
closeTo(firstBgm.volume, 0.22 * 0.34);
voiceTwo.emit("ended");
closeTo(firstBgm.volume, 0.22);

audio.playChoiceSelect();
const latestVoice = audio.playVoiceLine(VOICE, 0.86) as unknown as MockAudio;
closeTo(firstBgm.volume, 0.22 * 0.34);
latestVoice.emit("ended");
closeTo(firstBgm.volume, 0.22 * 0.28);
await wait(1450);
closeTo(firstBgm.volume, 0.22);

const earlierVoice = audio.playVoiceLine(VOICE, 0.86) as unknown as MockAudio;
audio.playChoiceSelect();
closeTo(firstBgm.volume, 0.22 * 0.28);
await wait(1450);
closeTo(firstBgm.volume, 0.22 * 0.34);
earlierVoice.emit("ended");
closeTo(firstBgm.volume, 0.22);

audio.setAudioMix({ bgm: 0.5 });
const voiceThree = audio.playVoiceLine(VOICE, 0.86) as unknown as MockAudio;
closeTo(firstBgm.volume, 0.22 * 0.5 * 0.34);
audio.pauseAudioForPageLifecycle("visibilitychange-hidden");
closeTo(firstBgm.volume, 0.22 * 0.5 * 0.34);
await audio.resumeAudioAfterUserGesture();
closeTo(firstBgm.volume, 0.22 * 0.5 * 0.34);
voiceThree.emit("ended");
closeTo(firstBgm.volume, 0.22 * 0.5);

const voiceFour = audio.playVoiceLine(VOICE, 0.86) as unknown as MockAudio;
narration.cancelNarration();
await wait(5);
assert.equal(voiceFour.paused, true);
closeTo(firstBgm.volume, 0.22 * 0.5);

await audio.startStoryBgm(BGM_2, 0.22);
const secondBgm = MockAudio.instances.find((entry) => entry.src.endsWith(BGM_2));
assert.ok(secondBgm, "second BGM must be created");
const fadeVoice = audio.playVoiceLine(VOICE, 0.86) as unknown as MockAudio;
await wait(210);
assert.ok(secondBgm.volume <= 0.22 * 0.5 * 0.34 + 0.001, "fade must not overwrite active Voice duck");
await wait(380);
assert.equal(firstBgm.paused, true, "previous BGM must stop after bounded crossfade");
closeTo(secondBgm.volume, 0.22 * 0.5 * 0.34);
fadeVoice.emit("ended");
closeTo(secondBgm.volume, 0.22 * 0.5);

documentMock.hidden = true;
const instanceCountBeforeHiddenVoice = MockAudio.instances.length;
assert.equal(audio.playVoiceLine(VOICE, 0.86), null);
assert.equal(MockAudio.instances.length, instanceCountBeforeHiddenVoice, "hidden Voice must fail closed before creating Audio");
documentMock.hidden = false;

await Promise.all([
  audio.startStoryBgm(BGM_3, 0.22),
  audio.startStoryBgm(BGM_4, 0.22),
  audio.startStoryBgm(BGM_5, 0.22),
]);
await wait(380);
const rapidC = MockAudio.instances.find((entry) => entry.src.endsWith(BGM_5));
assert.ok(rapidC && !rapidC.paused, "latest rapid BGM request must remain active");
assert.equal(MockAudio.instances.some((entry) => /rapid-[ab]\.mp3$/u.test(entry.src) && !entry.paused), false);

const oldAuthority = rapidC;
const releaseDeferredB = MockAudio.deferPlay(BGM_6);
const releaseDeferredC = MockAudio.deferPlay(BGM_7);
const deferredBPromise = audio.startStoryBgm(BGM_6, 0.22);
await Promise.resolve();
await Promise.resolve();
const deferredCPromise = audio.startStoryBgm(BGM_7, 0.22);
await Promise.resolve();
await Promise.resolve();
releaseDeferredC();
await deferredCPromise;
releaseDeferredB();
await deferredBPromise;
await wait(380);
const deferredB = MockAudio.instances.find((entry) => entry.src.endsWith(BGM_6));
const deferredC = MockAudio.instances.find((entry) => entry.src.endsWith(BGM_7));
assert.ok(deferredB?.paused, "stale deferred BGM must be retired after its delayed play resolves");
assert.ok(deferredC && !deferredC.paused, "latest deferred BGM must remain the only active authority");
assert.ok(oldAuthority?.paused, "the previously active BGM must also retire when the latest deferred track starts");
assert.equal(MockAudio.instances.filter((entry) => !entry.paused && entry.loop).length, 1, "only one looping BGM may remain audible after out-of-order play resolution");

audio.pauseAudioForPageLifecycle("visibilitychange-hidden");
MockAudio.rejectNextPlay(BGM_7);
await audio.resumeAudioAfterUserGesture();
const resumeFailureDebug = (windowMock as typeof windowMock & { __part1AudioDebug?: Record<string, unknown> }).__part1AudioDebug;
assert.equal(deferredC.paused, true, "failed lifecycle resume must leave the BGM paused");
assert.equal(resumeFailureDebug?.requiresUserResume, true, "failed lifecycle resume must preserve the user-resume requirement");
assert.equal(resumeFailureDebug?.lifecycleState, "resume-required", "failed lifecycle resume must not report active");
await audio.resumeAudioAfterUserGesture();
assert.equal(deferredC.paused, false, "a later successful gesture may resume the BGM");

const debug = (windowMock as typeof windowMock & { __part1AudioDebug?: Record<string, unknown> }).__part1AudioDebug;
assert.ok(Number(debug?.bgmDuckEvents ?? 0) >= 8);
assert.ok(Number(debug?.bgmTransitions ?? 0) >= 2);
assert.deepEqual(debug?.bgmDuckReasons, []);

console.log(JSON.stringify({
  schema: "donggrol.apr031.p1_audio_urgency_test.v2",
  pass: true,
  choice_duck: true,
  voice_duck: true,
  stale_voice_end_ignored: true,
  narration_cancel_restores: true,
  lifecycle_preserves_duck: true,
  mixer_remains_authority: true,
  bounded_track_crossfade: true,
  latest_reason_wins: true,
  fade_respects_duck: true,
  hidden_voice_failed_closed: true,
  rapid_track_generation_guarded: true,
  deferred_play_race_guarded: true,
  failed_lifecycle_resume_stays_blocked: true,
}));
