export type RuntimeAudioPartId = "P2" | "P3" | "P4";
export type RuntimeAudioChannel = "bgm" | "sfx" | "voice";

export type RuntimeAudioFileState = {
  state: "missing" | "present_unreviewed";
  bytes: number;
  sha256: string | null;
};

type RuntimeAudioBindingBase = {
  asset_id: string;
  part_id: RuntimeAudioPartId;
  chapter_id: string;
  event_id: string | null;
  runtime_path: string;
  loop: boolean;
  technical_file: RuntimeAudioFileState;
  generated: boolean;
  production_state: string;
  human_listening_approved: boolean;
  release_approved: boolean;
};

export type RuntimeBgmBinding = RuntimeAudioBindingBase & {
  cue_id: string;
  event_id: string;
  chapter_fallback_ids: string[];
  ending_selection?: RuntimeBgmEndingSelection;
  loop: true;
};

export type RuntimeBgmEndingSelection = {
  kind: "state";
  state_key: "p4.ending_audio_key";
  state_value: string;
  ending_id: string;
  ending_sequence: number;
};

export const P4_ENDING_AUDIO_CONTRACT = [
  { ending_sequence: 1, ending_id: "P4_END_ORDERED_SELECTION", state_value: "p4_end_ordered_selection", asset_id: "bgm_p4_result_order" },
  { ending_sequence: 2, ending_id: "P4_END_GATE_BROKEN", state_value: "p4_end_gate_broken", asset_id: "bgm_p4_result_solidarity" },
  { ending_sequence: 3, ending_id: "P4_END_WITNESSED_REDESIGN", state_value: "p4_end_witnessed_redesign", asset_id: "bgm_p4_result_witness" },
  { ending_sequence: 4, ending_id: "P4_END_ARCHIVE_OF_ABSENCE", state_value: "p4_end_archive_of_absence", asset_id: "bgm_p4_final_verdict" },
  { ending_sequence: 5, ending_id: "P4_END_LAST_RECEIVER", state_value: "p4_end_last_receiver", asset_id: "bgm_p4_route_witness" }
] as const;

export type RuntimeSfxBinding = RuntimeAudioBindingBase & {
  cue_id: string;
  event_id: string;
  loop: false;
};

export type RuntimeVoiceSelection =
  | { kind: "state"; state_key: "p4.ending_voice_anchor"; state_value: string }
  | { kind: "exact_event" }
  | { kind: "registry_interaction" };

export type RuntimeVoiceBinding = RuntimeAudioBindingBase & {
  anchor_id: string;
  sequence: number;
  speaker_id: string;
  speaker_label: string;
  source_kind: string;
  ending_id: string | null;
  selection: RuntimeVoiceSelection;
  loop: false;
  casting_approved: boolean;
};

export type RuntimeSceneVoiceBinding = RuntimeVoiceBinding & {
  cue_id: string;
  beat: "hook" | "decision" | "payoff";
  source_block_id: string;
  source_text_sha256: string;
  asset_source: "supplemental_scene_line";
  source_kind: "supplemental_scene_line";
  selection: { kind: "exact_event" };
};

export type RuntimeAudioPlayableBinding = RuntimeBgmBinding | RuntimeSfxBinding | RuntimeVoiceBinding;

export function isRuntimeAudioBindingPlayable(
  channel: RuntimeAudioChannel,
  binding: RuntimeAudioPlayableBinding | null
): boolean {
  if (!binding
    || binding.technical_file.state !== "present_unreviewed"
    || binding.technical_file.bytes <= 0
    || typeof binding.technical_file.sha256 !== "string"
    || !/^[a-f0-9]{64}$/u.test(binding.technical_file.sha256)
    || binding.generated !== true
    || binding.human_listening_approved !== true
    || binding.release_approved !== true) {
    return false;
  }
  return channel !== "voice" || (binding as RuntimeVoiceBinding).casting_approved === true;
}

type RuntimeAudioSourceDescriptor = {
  path: string;
  bytes: number;
  sha256: string;
};

export type RuntimeAudioManifestV2 = {
  schema: "donggrol.runtime.part2_4_audio_manifest.v2";
  generated_at: string;
  source_contracts: Record<string, RuntimeAudioSourceDescriptor>;
  migration: {
    v1_read_compatible: true;
    v1_write_allowed: false;
    final_part_seal_requires_v2: true;
  };
  counts: {
    bgm: 24;
    sfx: 18;
    voice: 40;
    by_part: {
      bgm: Record<RuntimeAudioPartId, number>;
      sfx: Record<RuntimeAudioPartId, number>;
      voice: Record<RuntimeAudioPartId, number>;
    };
  };
  generation_complete: boolean;
  human_listening_approved: boolean;
  voice_casting_approved: boolean;
  release_go_allowed: false;
  bgm: RuntimeBgmBinding[];
  sfx: RuntimeSfxBinding[];
  voice: RuntimeVoiceBinding[];
};

export type RuntimeAudioManifestV3 = Omit<RuntimeAudioManifestV2, "schema" | "migration" | "counts"> & {
  schema: "donggrol.runtime.part2_4_audio_manifest.v3";
  migration: {
    v1_read_compatible: true;
    v2_read_compatible: true;
    v1_write_allowed: false;
    v2_write_allowed: false;
    final_part_seal_requires_v3: true;
  };
  counts: RuntimeAudioManifestV2["counts"] & {
    scene_voice: 12;
    by_part: RuntimeAudioManifestV2["counts"]["by_part"] & {
      scene_voice: Record<RuntimeAudioPartId, number>;
    };
  };
  scene_voice: RuntimeSceneVoiceBinding[];
};

export type RuntimeAudioAssetV1 = {
  asset_id: string;
  runtime_path: string;
  loop: boolean;
  technical_file: RuntimeAudioFileState;
};

export type RuntimeAudioCueV1 = {
  cue_id: string;
  part_id: RuntimeAudioPartId;
  chapter_id: string;
  chapter_fallback_ids: string[];
  event_id: string;
  assets: Record<RuntimeAudioChannel, RuntimeAudioAssetV1>;
};

export type RuntimeAudioManifestV1 = {
  schema: "donggrol.runtime.part2_4_audio_manifest.v1";
  generated_at: string;
  release_go_allowed: false;
  human_listening_required: true;
  cues: RuntimeAudioCueV1[];
};

export type RuntimeAudioManifest = RuntimeAudioManifestV1 | RuntimeAudioManifestV2 | RuntimeAudioManifestV3;

export type RuntimeAudioNormalizedManifest = {
  source_schema: RuntimeAudioManifest["schema"];
  bgm: RuntimeBgmBinding[];
  sfx: RuntimeSfxBinding[];
  voice: RuntimeVoiceBinding[];
  scene_voice: RuntimeSceneVoiceBinding[];
};

export type RuntimeAudioResolverContext = {
  state?: Readonly<Record<string, unknown>>;
  interactionNpcId?: string | null;
};

export type RuntimeAudioResolution = {
  bgmBinding: RuntimeBgmBinding | null;
  sfxBinding: RuntimeSfxBinding | null;
  voiceBinding: RuntimeVoiceBinding | null;
};

let manifestPromise: Promise<RuntimeAudioManifest> | null = null;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isPartId(value: unknown): value is RuntimeAudioPartId {
  return value === "P2" || value === "P3" || value === "P4";
}

function isSha256(value: unknown): value is string {
  return typeof value === "string" && /^[a-f0-9]{64}$/u.test(value);
}

function isAudioFileState(value: unknown): value is RuntimeAudioFileState {
  if (!isRecord(value) || (value.state !== "missing" && value.state !== "present_unreviewed")) return false;
  if (!Number.isInteger(value.bytes) || Number(value.bytes) < 0) return false;
  if (value.state === "missing") return value.bytes === 0 && value.sha256 === null;
  return Number(value.bytes) > 0 && isSha256(value.sha256);
}

function hasBindingBase(value: unknown, channel: RuntimeAudioChannel): value is RuntimeAudioBindingBase {
  if (!isRecord(value)
    || typeof value.asset_id !== "string"
    || !isPartId(value.part_id)
    || typeof value.chapter_id !== "string"
    || (value.event_id !== null && typeof value.event_id !== "string")
    || typeof value.runtime_path !== "string"
    || typeof value.loop !== "boolean"
    || typeof value.generated !== "boolean"
    || typeof value.production_state !== "string"
    || typeof value.human_listening_approved !== "boolean"
    || typeof value.release_approved !== "boolean"
    || !isAudioFileState(value.technical_file)) {
    return false;
  }
  const folder = channel === "voice" ? "tts" : channel;
  return value.runtime_path.startsWith(`/generated/audio/${folder}/`);
}

function isBgmBinding(value: unknown): value is RuntimeBgmBinding {
  return hasBindingBase(value, "bgm")
    && value.event_id !== null
    && value.loop === true
    && typeof (value as RuntimeBgmBinding).cue_id === "string"
    && Array.isArray((value as RuntimeBgmBinding).chapter_fallback_ids)
    && (value as RuntimeBgmBinding).chapter_fallback_ids.every((chapterId) => typeof chapterId === "string")
    && ((value as RuntimeBgmBinding).ending_selection === undefined
      || isBgmEndingSelection((value as RuntimeBgmBinding).ending_selection));
}

function isBgmEndingSelection(value: unknown): value is RuntimeBgmEndingSelection {
  return isRecord(value)
    && value.kind === "state"
    && value.state_key === "p4.ending_audio_key"
    && typeof value.state_value === "string"
    && value.state_value.length > 0
    && typeof value.ending_id === "string"
    && value.ending_id.length > 0
    && Number.isInteger(value.ending_sequence)
    && Number(value.ending_sequence) >= 1
    && Number(value.ending_sequence) <= 5;
}

function isSfxBinding(value: unknown): value is RuntimeSfxBinding {
  return hasBindingBase(value, "sfx")
    && value.event_id !== null
    && value.loop === false
    && typeof (value as RuntimeSfxBinding).cue_id === "string";
}

function isVoiceSelection(value: unknown): value is RuntimeVoiceSelection {
  if (!isRecord(value)) return false;
  if (value.kind === "exact_event" || value.kind === "registry_interaction") return true;
  return value.kind === "state"
    && value.state_key === "p4.ending_voice_anchor"
    && typeof value.state_value === "string";
}

function isVoiceBinding(value: unknown): value is RuntimeVoiceBinding {
  if (!hasBindingBase(value, "voice")
    || value.loop !== false
    || typeof (value as RuntimeVoiceBinding).anchor_id !== "string"
    || !Number.isInteger((value as RuntimeVoiceBinding).sequence)
    || typeof (value as RuntimeVoiceBinding).speaker_id !== "string"
    || typeof (value as RuntimeVoiceBinding).speaker_label !== "string"
    || typeof (value as RuntimeVoiceBinding).source_kind !== "string"
    || typeof (value as RuntimeVoiceBinding).casting_approved !== "boolean"
    || !isVoiceSelection((value as RuntimeVoiceBinding).selection)) {
    return false;
  }
  const binding = value as RuntimeVoiceBinding;
  if (binding.selection.kind === "registry_interaction") return binding.event_id === null;
  if (binding.selection.kind === "exact_event") return typeof binding.event_id === "string";
  return typeof binding.event_id === "string"
    && binding.selection.state_value === binding.anchor_id;
}

function assertV1(value: Record<string, unknown>): asserts value is RuntimeAudioManifestV1 {
  if (value.release_go_allowed !== false || value.human_listening_required !== true || !Array.isArray(value.cues)) {
    throw new Error("runtime audio v1 evidence guard mismatch");
  }
  if (![18, 22].includes(value.cues.length)) throw new Error("runtime audio v1 migration count mismatch");
  const valid = value.cues.every((candidate) => {
    if (!isRecord(candidate)
      || !isPartId(candidate.part_id)
      || typeof candidate.cue_id !== "string"
      || typeof candidate.chapter_id !== "string"
      || typeof candidate.event_id !== "string"
      || !Array.isArray(candidate.chapter_fallback_ids)
      || !isRecord(candidate.assets)) return false;
    const assets = candidate.assets;
    return (["bgm", "sfx", "voice"] as RuntimeAudioChannel[]).every((channel) => {
      const asset = assets[channel];
      if (!isRecord(asset)
        || typeof asset.asset_id !== "string"
        || typeof asset.runtime_path !== "string"
        || typeof asset.loop !== "boolean"
        || !isAudioFileState(asset.technical_file)) return false;
      const folder = channel === "voice" ? "tts" : channel;
      return asset.runtime_path.startsWith(`/generated/audio/${folder}/`);
    });
  });
  if (!valid) throw new Error("runtime audio v1 cue contract mismatch");
}

function countByPart(rows: Array<{ part_id: RuntimeAudioPartId }>): Record<RuntimeAudioPartId, number> {
  return Object.fromEntries((["P2", "P3", "P4"] as RuntimeAudioPartId[]).map((partId) => [
    partId,
    rows.filter((row) => row.part_id === partId).length
  ])) as Record<RuntimeAudioPartId, number>;
}

function isSceneVoiceBinding(value: unknown): value is RuntimeSceneVoiceBinding {
  if (!isVoiceBinding(value)) return false;
  const binding = value as RuntimeSceneVoiceBinding;
  return binding.part_id === "P2"
    && binding.source_kind === "supplemental_scene_line"
    && binding.asset_source === "supplemental_scene_line"
    && binding.selection.kind === "exact_event"
    && binding.event_id !== null
    && binding.anchor_id === binding.asset_id
    && binding.anchor_id === binding.cue_id
    && (binding.beat === "hook" || binding.beat === "decision" || binding.beat === "payoff")
    && typeof binding.source_block_id === "string"
    && binding.source_block_id.length > 0
    && isSha256(binding.source_text_sha256);
}

function assertV2(value: Record<string, unknown>): asserts value is RuntimeAudioManifestV2 {
  if (!Array.isArray(value.bgm) || !Array.isArray(value.sfx) || !Array.isArray(value.voice)
    || !isRecord(value.counts)
    || !isRecord(value.counts.by_part)
    || value.release_go_allowed !== false
    || typeof value.generation_complete !== "boolean"
    || typeof value.human_listening_approved !== "boolean"
    || typeof value.voice_casting_approved !== "boolean") {
    throw new Error("runtime audio v2 root contract mismatch");
  }
  if (!value.bgm.every(isBgmBinding) || !value.sfx.every(isSfxBinding) || !value.voice.every(isVoiceBinding)) {
    throw new Error("runtime audio v2 binding contract mismatch");
  }
  const expected = {
    bgm: { total: 24, parts: { P2: 7, P3: 5, P4: 12 } },
    sfx: { total: 18, parts: { P2: 4, P3: 4, P4: 10 } },
    voice: { total: 40, parts: { P2: 12, P3: 11, P4: 17 } }
  } as const;
  for (const channel of ["bgm", "sfx", "voice"] as const) {
    const rows = value[channel] as Array<{ part_id: RuntimeAudioPartId }>;
    if (rows.length !== expected[channel].total
      || JSON.stringify(countByPart(rows)) !== JSON.stringify(expected[channel].parts)) {
      throw new Error(`runtime audio v2 ${channel} count mismatch`);
    }
  }
  const stateVoices = value.voice.filter((binding) => binding.selection.kind === "state");
  const registryVoices = value.voice.filter((binding) => binding.selection.kind === "registry_interaction");
  if (stateVoices.length !== 5
    || new Set(stateVoices.map((binding) => binding.selection.kind === "state" ? binding.selection.state_value : "")).size !== 5
    || registryVoices.length !== 8) {
    throw new Error("runtime audio v2 voice selection mismatch");
  }

  const endingBgm = value.bgm.filter((binding) => binding.ending_selection !== undefined);
  if (endingBgm.length > 0) {
    const ordered = [...endingBgm].sort((left, right) =>
      Number(left.ending_selection?.ending_sequence) - Number(right.ending_selection?.ending_sequence));
    if (endingBgm.length !== 5
      || ordered.some((binding, index) => binding.part_id !== "P4"
        || binding.chapter_id !== "CH20"
        || binding.ending_selection?.ending_sequence !== P4_ENDING_AUDIO_CONTRACT[index].ending_sequence
        || binding.ending_selection?.ending_id !== P4_ENDING_AUDIO_CONTRACT[index].ending_id
        || binding.ending_selection?.state_value !== P4_ENDING_AUDIO_CONTRACT[index].state_value
        || binding.asset_id !== P4_ENDING_AUDIO_CONTRACT[index].asset_id)
      || new Set(endingBgm.map((binding) => binding.asset_id)).size !== 5
      || new Set(endingBgm.map((binding) => binding.ending_selection?.state_value)).size !== 5
      || new Set(endingBgm.map((binding) => binding.ending_selection?.ending_id)).size !== 5) {
      throw new Error("runtime audio CH20 ending BGM selection mismatch");
    }
  }
}

function assertV3(value: Record<string, unknown>): asserts value is RuntimeAudioManifestV3 {
  const v2Projection: Record<string, unknown> = {
    ...value,
    schema: "donggrol.runtime.part2_4_audio_manifest.v2",
    migration: { v1_read_compatible: true, v1_write_allowed: false, final_part_seal_requires_v2: true },
    counts: {
      bgm: 24,
      sfx: 18,
      voice: 40,
      by_part: {
        bgm: { P2: 7, P3: 5, P4: 12 },
        sfx: { P2: 4, P3: 4, P4: 10 },
        voice: { P2: 12, P3: 11, P4: 17 }
      }
    }
  };
  assertV2(v2Projection);
  if (!Array.isArray(value.scene_voice)
    || value.scene_voice.length !== 12
    || !value.scene_voice.every(isSceneVoiceBinding)
    || !isRecord(value.counts)
    || value.counts.scene_voice !== 12
    || !isRecord(value.counts.by_part)
    || !isRecord(value.counts.by_part.scene_voice)
    || JSON.stringify(value.counts.by_part.scene_voice) !== JSON.stringify({ P2: 12, P3: 0, P4: 0 })
    || !isRecord(value.migration)
    || value.migration.v1_read_compatible !== true
    || value.migration.v2_read_compatible !== true
    || value.migration.v1_write_allowed !== false
    || value.migration.v2_write_allowed !== false
    || value.migration.final_part_seal_requires_v3 !== true) {
    throw new Error("runtime audio v3 scene voice/root contract mismatch");
  }
  if ((value.bgm as RuntimeBgmBinding[]).filter((binding) => binding.ending_selection !== undefined).length !== 5) {
    throw new Error("runtime audio v3 CH20 ending BGM contract missing");
  }
  const sceneKeys = value.scene_voice.map((binding) => binding.chapter_id + ":" + binding.event_id);
  const anchorExactKeys = (value.voice as RuntimeVoiceBinding[])
    .filter((binding) => binding.selection.kind === "exact_event")
    .map((binding) => binding.chapter_id + ":" + binding.event_id);
  if (new Set(sceneKeys).size !== 12 || sceneKeys.some((key) => anchorExactKeys.includes(key))) {
    throw new Error("runtime audio v3 exact scene voice collision");
  }
}

export function assertRuntimeAudioManifest(value: unknown): asserts value is RuntimeAudioManifest {
  if (!isRecord(value)) throw new Error("runtime audio manifest must be an object");
  if (value.schema === "donggrol.runtime.part2_4_audio_manifest.v1") {
    assertV1(value);
    return;
  }
  if (value.schema === "donggrol.runtime.part2_4_audio_manifest.v2") {
    assertV2(value);
    return;
  }
  if (value.schema === "donggrol.runtime.part2_4_audio_manifest.v3") {
    assertV3(value);
    return;
  }
  throw new Error("runtime audio manifest schema mismatch");
}

function migrateAsset(asset: RuntimeAudioAssetV1, generated: boolean): Pick<RuntimeAudioBindingBase,
  "asset_id" | "runtime_path" | "loop" | "technical_file" | "generated" | "production_state" | "human_listening_approved" | "release_approved"> {
  return {
    ...asset,
    generated,
    production_state: generated ? "legacy_present_unreviewed" : "legacy_missing",
    human_listening_approved: false,
    release_approved: false
  };
}

export function normalizeRuntimeAudioManifest(manifest: RuntimeAudioManifest): RuntimeAudioNormalizedManifest {
  if (manifest.schema === "donggrol.runtime.part2_4_audio_manifest.v3") {
    return { source_schema: manifest.schema, bgm: manifest.bgm, sfx: manifest.sfx, voice: manifest.voice, scene_voice: manifest.scene_voice };
  }
  if (manifest.schema === "donggrol.runtime.part2_4_audio_manifest.v2") {
    return { source_schema: manifest.schema, bgm: manifest.bgm, sfx: manifest.sfx, voice: manifest.voice, scene_voice: [] };
  }
  return {
    source_schema: manifest.schema,
    bgm: manifest.cues.map((cue) => ({
      ...migrateAsset(cue.assets.bgm, cue.assets.bgm.technical_file.state === "present_unreviewed"),
      cue_id: cue.cue_id,
      part_id: cue.part_id,
      chapter_id: cue.chapter_id,
      event_id: cue.event_id,
      chapter_fallback_ids: cue.chapter_fallback_ids,
      loop: true
    })),
    sfx: manifest.cues.map((cue) => ({
      ...migrateAsset(cue.assets.sfx, cue.assets.sfx.technical_file.state === "present_unreviewed"),
      cue_id: cue.cue_id,
      part_id: cue.part_id,
      chapter_id: cue.chapter_id,
      event_id: cue.event_id,
      loop: false
    })),
    scene_voice: [],
    voice: manifest.cues.map((cue, index) => ({
      ...migrateAsset(cue.assets.voice, cue.assets.voice.technical_file.state === "present_unreviewed"),
      anchor_id: cue.assets.voice.asset_id,
      sequence: index + 1,
      part_id: cue.part_id,
      chapter_id: cue.chapter_id,
      event_id: cue.event_id,
      speaker_id: "legacy_unknown",
      speaker_label: "legacy",
      source_kind: "v1_exact_event_migration",
      ending_id: null,
      selection: { kind: "exact_event" },
      loop: false,
      casting_approved: false
    }))
  };
}

export function loadRuntimeAudioManifest(): Promise<RuntimeAudioManifest> {
  manifestPromise ??= fetch("/runtime-content/part2-4-audio-manifest.json", { cache: "no-store" }).then(async (response) => {
    if (!response.ok || !String(response.headers.get("content-type") ?? "").includes("application/json")) {
      throw new Error(`runtime audio manifest unavailable (${response.status})`);
    }
    const value: unknown = await response.json();
    assertRuntimeAudioManifest(value);
    return value;
  });
  return manifestPromise;
}

function onlyOrNull<T>(rows: T[]): T | null {
  return rows.length === 1 ? rows[0] : null;
}

export function resolveRuntimeAudioCues(
  manifest: RuntimeAudioManifest,
  partId: RuntimeAudioPartId,
  chapterId: string,
  eventId: string | null,
  context: RuntimeAudioResolverContext = {}
): RuntimeAudioResolution {
  const normalized = normalizeRuntimeAudioManifest(manifest);
  const bgmRows = normalized.bgm.filter((binding) => binding.part_id === partId);
  const selectedEndingAudioKey = context.state?.["p4.ending_audio_key"];
  const stateBgm = typeof selectedEndingAudioKey === "string"
    ? onlyOrNull(bgmRows.filter((binding) => binding.ending_selection?.kind === "state"
      && binding.ending_selection.state_key === "p4.ending_audio_key"
      && binding.ending_selection.state_value === selectedEndingAudioKey))
    : null;
  const exactBgm = eventId ? onlyOrNull(bgmRows.filter((binding) => binding.event_id === eventId)) : null;
  const fallbackBgm = onlyOrNull(bgmRows.filter((binding) => binding.chapter_fallback_ids.includes(chapterId)));
  const bgmBinding = stateBgm ?? exactBgm ?? fallbackBgm;
  const sfxBinding = eventId
    ? onlyOrNull(normalized.sfx.filter((binding) => binding.part_id === partId
      && binding.chapter_id === chapterId
      && binding.event_id === eventId))
    : null;

  const chapterVoices = normalized.voice.filter((binding) => binding.part_id === partId && binding.chapter_id === chapterId);
  const chapterSceneVoices = normalized.scene_voice.filter((binding) => binding.part_id === partId && binding.chapter_id === chapterId);
  const selectedAnchor = context.state?.["p4.ending_voice_anchor"];
  const stateVoice = typeof selectedAnchor === "string"
    ? onlyOrNull(chapterVoices.filter((binding) => binding.selection.kind === "state"
      && binding.selection.state_key === "p4.ending_voice_anchor"
      && binding.selection.state_value === selectedAnchor
      && binding.anchor_id === selectedAnchor))
    : null;
  const sceneVoice = eventId
    ? onlyOrNull(chapterSceneVoices.filter((binding) => binding.event_id === eventId))
    : null;
  const exactVoice = eventId
    ? onlyOrNull(chapterVoices.filter((binding) => binding.selection.kind === "exact_event" && binding.event_id === eventId))
    : null;
  const registryVoice = context.interactionNpcId
    ? onlyOrNull(chapterVoices.filter((binding) => binding.selection.kind === "registry_interaction"
      && binding.event_id === null
      && binding.speaker_id === context.interactionNpcId))
    : null;

  return { bgmBinding, sfxBinding, voiceBinding: stateVoice ?? sceneVoice ?? exactVoice ?? registryVoice };
}
