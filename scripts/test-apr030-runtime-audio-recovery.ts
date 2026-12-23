import assert from "node:assert/strict";
import type {
  RuntimeAudioChannel,
  RuntimeBgmBinding,
} from "../packages/app-runtime/src/audio/runtimeAudioManifest";
import {
  SoundManager,
  type RuntimeAudioAssetState,
  type RuntimeAudioSnapshot,
} from "../packages/app-runtime/src/engine/soundManager";

type SoundManagerInternals = {
  snapshot: RuntimeAudioSnapshot;
  bgmBinding: RuntimeBgmBinding | null;
  sfxBinding: null;
  voiceBinding: null;
  probeCache: Map<string, Promise<RuntimeAudioAssetState>>;
  playedSceneChannels: Set<RuntimeAudioChannel>;
  setAssetState: (
    channel: RuntimeAudioChannel,
    state: RuntimeAudioAssetState,
    emit?: boolean,
  ) => void;
  retryFromUserGesture: () => Promise<void>;
  prepareBgm: (binding: RuntimeBgmBinding | null) => void;
  prepareAssetStates: (
    bgm: RuntimeBgmBinding | null,
    sfx: null,
    voice: null,
  ) => void;
  enableFromUserGesture: () => Promise<void>;
};

function internals(manager: SoundManager): SoundManagerInternals {
  return manager as unknown as SoundManagerInternals;
}

const stateManager = new SoundManager();
const stateInternals = internals(stateManager);
for (const state of ["blocked", "error", "missing"] as const) {
  stateInternals.setAssetState("bgm", state, false);
  assert.equal(
    stateManager.getSnapshot().lastError,
    `asset:bgm:${state}`,
    `${state} must become a visible recovery error`,
  );
  stateInternals.setAssetState("bgm", "ready", false);
  assert.equal(
    stateManager.getSnapshot().lastError,
    null,
    `a recovered ${state} state must clear its asset error`,
  );
}

stateInternals.setAssetState("voice", "error", false);
let delegatedRetries = 0;
stateInternals.retryFromUserGesture = async () => {
  delegatedRetries += 1;
};
await stateManager.toggleFromUserGesture();
assert.equal(
  delegatedRetries,
  1,
  "a user gesture after an asset error must enter the retry path",
);

const retryManager = new SoundManager();
const retryInternals = internals(retryManager);
const retryPath = "/audio/runtime/retry-bgm.mp3";
const bgmBinding: RuntimeBgmBinding = {
  asset_id: "bgm_retry_probe",
  cue_id: "cue_retry_probe",
  part_id: "P2",
  chapter_id: "CH06",
  event_id: "EV_CH06_RETRY",
  runtime_path: retryPath,
  chapter_fallback_ids: [],
  loop: true,
  technical_file: {
    state: "present_unreviewed",
    bytes: 1,
    sha256: "a".repeat(64),
  },
  generated: true,
  production_state: "accepted",
  human_listening_approved: true,
  release_approved: true,
};
retryInternals.bgmBinding = bgmBinding;
retryInternals.probeCache.set(retryPath, Promise.resolve("missing"));
retryInternals.playedSceneChannels.add("bgm");
retryInternals.snapshot.lastError = "asset:bgm:missing";
let preparedBgm = 0;
let preparedStates = 0;
let enabled = 0;
retryInternals.prepareBgm = (binding) => {
  assert.equal(binding, bgmBinding);
  preparedBgm += 1;
};
retryInternals.prepareAssetStates = (binding) => {
  assert.equal(binding, bgmBinding);
  preparedStates += 1;
};
retryInternals.enableFromUserGesture = async () => {
  enabled += 1;
};
await retryInternals.retryFromUserGesture();
assert.equal(
  retryInternals.probeCache.has(retryPath),
  false,
  "retry must invalidate the failed probe cache",
);
assert.equal(
  retryInternals.playedSceneChannels.size,
  0,
  "retry must re-arm one-shot channels",
);
assert.equal(preparedBgm, 1, "retry must rebuild the BGM element");
assert.equal(preparedStates, 1, "retry must re-probe current bindings");
assert.equal(enabled, 1, "retry must re-enter user-gesture enablement");

console.log(
  JSON.stringify({
    schema: "donggrol.apr030.runtime_audio_recovery_test.v1",
    pass: true,
    propagated_failure_states: 3,
    retry_delegation: true,
    probe_cache_invalidated: true,
    scene_channels_rearmed: true,
  }),
);
