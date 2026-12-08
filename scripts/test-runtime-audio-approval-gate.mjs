import assert from "node:assert/strict";

import {
  SoundManager
} from "../packages/app-runtime/src/engine/soundManager.ts";
import { isRuntimeAudioBindingPlayable } from "../packages/app-runtime/src/audio/runtimeAudioManifest.ts";

const sha256 = "a".repeat(64);
let fetchCalls = 0;
let playCalls = 0;
let loadCalls = 0;
let nextFrame = 0;

class FakeAudio {
  static instances = [];

  constructor(url) {
    this.src = url;
    this.loop = false;
    this.preload = "";
    this.volume = 1;
    this.paused = true;
    this.listeners = new Map();
    FakeAudio.instances.push(this);
  }

  addEventListener(type, listener) {
    this.listeners.set(type, listener);
  }

  load() {
    loadCalls += 1;
  }

  async play() {
    playCalls += 1;
    this.paused = false;
  }

  pause() {
    this.paused = true;
  }
}

class FakeAudioContext {
  state = "running";
  async resume() {}
}

globalThis.Audio = FakeAudio;
globalThis.CustomEvent = class {
  constructor(type, init = {}) {
    this.type = type;
    this.detail = init.detail;
  }
};
globalThis.window = {
  AudioContext: FakeAudioContext,
  localStorage: {
    getItem() { return null; },
    setItem() {}
  },
  addEventListener() {},
  removeEventListener() {},
  dispatchEvent() { return true; },
  requestAnimationFrame(callback) {
    const frame = ++nextFrame;
    queueMicrotask(() => callback(performance.now() + 1000));
    return frame;
  },
  cancelAnimationFrame() {}
};
globalThis.document = {
  visibilityState: "visible",
  addEventListener() {},
  removeEventListener() {}
};
globalThis.fetch = async () => {
  fetchCalls += 1;
  return {
    ok: true,
    headers: { get: () => "audio/mpeg" }
  };
};

function baseBinding(assetId, runtimePath, approved) {
  return {
    asset_id: assetId,
    part_id: "P4",
    chapter_id: "CH20",
    event_id: "EV_CH20_TEST",
    runtime_path: runtimePath,
    loop: false,
    technical_file: { state: "present_unreviewed", bytes: 128, sha256 },
    generated: true,
    production_state: approved ? "human_approved" : "generated_unreviewed",
    human_listening_approved: approved,
    release_approved: approved
  };
}

function fixture(approved) {
  const bgm = {
    ...baseBinding("bgm_test", "/generated/audio/bgm/P4/CH20/bgm_test.mp3", approved),
    cue_id: "cue_test",
    event_id: "EV_CH20_TEST",
    chapter_fallback_ids: ["CH20"],
    loop: true
  };
  const sfx = {
    ...baseBinding("sfx_test", "/generated/audio/sfx/P4/CH20/sfx_test.wav", approved),
    cue_id: "cue_test",
    event_id: "EV_CH20_TEST",
    loop: false
  };
  const voice = {
    ...baseBinding("voice_test", "/generated/audio/tts/P4/CH20/voice_test.wav", approved),
    anchor_id: "voice_test",
    sequence: 1,
    event_id: "EV_CH20_TEST",
    speaker_id: "npc_test",
    speaker_label: "test",
    source_kind: "exact_event_test",
    ending_id: null,
    selection: { kind: "exact_event" },
    loop: false,
    casting_approved: approved
  };
  return {
    schema: "donggrol.runtime.part2_4_audio_manifest.v3",
    release_go_allowed: false,
    bgm: [bgm],
    sfx: [sfx],
    voice: [voice],
    scene_voice: []
  };
}

const staleUnapproved = fixture(false);
assert.equal(isRuntimeAudioBindingPlayable("bgm", staleUnapproved.bgm[0]), false);
assert.equal(isRuntimeAudioBindingPlayable("sfx", staleUnapproved.sfx[0]), false);
assert.equal(isRuntimeAudioBindingPlayable("voice", staleUnapproved.voice[0]), false);

const unapprovedManager = new SoundManager();
unapprovedManager.configure("P4", staleUnapproved);
unapprovedManager.syncScene("CH20", "EV_CH20_TEST");
assert.deepEqual(
  unapprovedManager.getSnapshot().assetState,
  { bgm: "unavailable", sfx: "unavailable", voice: "unavailable" },
  "stale present files without human/release approval must be unavailable"
);
assert.equal(fetchCalls, 0, "unapproved assets must not be HEAD-probed");
assert.equal(FakeAudio.instances.length, 0, "unapproved BGM must not construct an Audio element");
await unapprovedManager.toggleFromUserGesture();
assert.equal(playCalls, 0, "user gesture must not play unapproved assets");
unapprovedManager.shutdown();

fetchCalls = 0;
playCalls = 0;
loadCalls = 0;
FakeAudio.instances.length = 0;

const approved = fixture(true);
assert.equal(isRuntimeAudioBindingPlayable("bgm", approved.bgm[0]), true);
assert.equal(isRuntimeAudioBindingPlayable("sfx", approved.sfx[0]), true);
assert.equal(isRuntimeAudioBindingPlayable("voice", approved.voice[0]), true);
const noCasting = structuredClone(approved.voice[0]);
noCasting.casting_approved = false;
assert.equal(isRuntimeAudioBindingPlayable("voice", noCasting), false, "voice casting approval is mandatory");

const approvedManager = new SoundManager();
approvedManager.configure("P4", approved);
approvedManager.syncScene("CH20", "EV_CH20_TEST");
await new Promise((resolve) => setTimeout(resolve, 0));
assert.deepEqual(
  approvedManager.getSnapshot().assetState,
  { bgm: "ready", sfx: "ready", voice: "ready" },
  "fully approved assets must become ready after successful probes"
);
assert.equal(fetchCalls, 3, "each approved channel must be probed once");
assert.equal(FakeAudio.instances.length, 1, "approved BGM may construct its playback element");
assert.equal(loadCalls, 1, "approved BGM may preload");
await approvedManager.toggleFromUserGesture();
await Promise.resolve();
assert.equal(playCalls, 3, "approved BGM, SFX, and Voice may play after user gesture");
assert.equal(FakeAudio.instances.length, 3, "approved one-shot channels may construct Audio elements");
approvedManager.shutdown();

console.log("[runtime-audio-approval-gate] PASS stale-unapproved=unavailable approved=ready/play voice-casting=required");
