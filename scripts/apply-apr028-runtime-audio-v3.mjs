import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const apply = process.argv.includes("--apply");

function replaceOnce(relativePath, before, after) {
  const filePath = path.join(root, relativePath);
  const source = fs.readFileSync(filePath, "utf8");
  const first = source.indexOf(before);
  const second = first < 0 ? -1 : source.indexOf(before, first + before.length);
  if (first < 0 || second >= 0) {
    throw new Error(`${relativePath}: expected exactly one patch marker (first=${first}, second=${second})`);
  }
  const output = `${source.slice(0, first)}${after}${source.slice(first + before.length)}`;
  if (apply) fs.writeFileSync(filePath, output, "utf8");
  return { relativePath, before_bytes: Buffer.byteLength(source), after_bytes: Buffer.byteLength(output) };
}

const file = "packages/app-runtime/src/audio/runtimeAudioManifest.ts";
const patches = [];

patches.push(replaceOnce(file,
`export type RuntimeVoiceBinding = RuntimeAudioBindingBase & {
  anchor_id: string;
  sequence: number;
  speaker_id: string;
  speaker_label: string;
  source_kind: string;
  ending_id: string | null;
  selection: RuntimeVoiceSelection;
  loop: false;
  casting_approved: boolean;
};`,
`export type RuntimeVoiceBinding = RuntimeAudioBindingBase & {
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
};`));

patches.push(replaceOnce(file,
`export type RuntimeAudioAssetV1 = {`,
`export type RuntimeAudioManifestV3 = Omit<RuntimeAudioManifestV2, "schema" | "migration" | "counts"> & {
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

export type RuntimeAudioAssetV1 = {`));

patches.push(replaceOnce(file,
`export type RuntimeAudioManifest = RuntimeAudioManifestV1 | RuntimeAudioManifestV2;`,
`export type RuntimeAudioManifest = RuntimeAudioManifestV1 | RuntimeAudioManifestV2 | RuntimeAudioManifestV3;`));

patches.push(replaceOnce(file,
`export type RuntimeAudioNormalizedManifest = {
  source_schema: RuntimeAudioManifest["schema"];
  bgm: RuntimeBgmBinding[];
  sfx: RuntimeSfxBinding[];
  voice: RuntimeVoiceBinding[];
};`,
`export type RuntimeAudioNormalizedManifest = {
  source_schema: RuntimeAudioManifest["schema"];
  bgm: RuntimeBgmBinding[];
  sfx: RuntimeSfxBinding[];
  voice: RuntimeVoiceBinding[];
  scene_voice: RuntimeSceneVoiceBinding[];
};`));

patches.push(replaceOnce(file,
`function assertV2(value: Record<string, unknown>): asserts value is RuntimeAudioManifestV2 {`,
`function isSceneVoiceBinding(value: unknown): value is RuntimeSceneVoiceBinding {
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

function assertV2(value: Record<string, unknown>): asserts value is RuntimeAudioManifestV2 {`));

patches.push(replaceOnce(file,
`export function assertRuntimeAudioManifest(value: unknown): asserts value is RuntimeAudioManifest {`,
`function assertV3(value: Record<string, unknown>): asserts value is RuntimeAudioManifestV3 {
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
  const sceneKeys = value.scene_voice.map((binding) => binding.chapter_id + ":" + binding.event_id);
  const anchorExactKeys = (value.voice as RuntimeVoiceBinding[])
    .filter((binding) => binding.selection.kind === "exact_event")
    .map((binding) => binding.chapter_id + ":" + binding.event_id);
  if (new Set(sceneKeys).size !== 12 || sceneKeys.some((key) => anchorExactKeys.includes(key))) {
    throw new Error("runtime audio v3 exact scene voice collision");
  }
}

export function assertRuntimeAudioManifest(value: unknown): asserts value is RuntimeAudioManifest {`));

patches.push(replaceOnce(file,
`  if (value.schema === "donggrol.runtime.part2_4_audio_manifest.v2") {
    assertV2(value);
    return;
  }
  throw new Error("runtime audio manifest schema mismatch");`,
`  if (value.schema === "donggrol.runtime.part2_4_audio_manifest.v2") {
    assertV2(value);
    return;
  }
  if (value.schema === "donggrol.runtime.part2_4_audio_manifest.v3") {
    assertV3(value);
    return;
  }
  throw new Error("runtime audio manifest schema mismatch");`));

patches.push(replaceOnce(file,
`export function normalizeRuntimeAudioManifest(manifest: RuntimeAudioManifest): RuntimeAudioNormalizedManifest {
  if (manifest.schema === "donggrol.runtime.part2_4_audio_manifest.v2") {
    return { source_schema: manifest.schema, bgm: manifest.bgm, sfx: manifest.sfx, voice: manifest.voice };
  }
  return {`,
`export function normalizeRuntimeAudioManifest(manifest: RuntimeAudioManifest): RuntimeAudioNormalizedManifest {
  if (manifest.schema === "donggrol.runtime.part2_4_audio_manifest.v3") {
    return { source_schema: manifest.schema, bgm: manifest.bgm, sfx: manifest.sfx, voice: manifest.voice, scene_voice: manifest.scene_voice };
  }
  if (manifest.schema === "donggrol.runtime.part2_4_audio_manifest.v2") {
    return { source_schema: manifest.schema, bgm: manifest.bgm, sfx: manifest.sfx, voice: manifest.voice, scene_voice: [] };
  }
  return {`));

patches.push(replaceOnce(file,
`    voice: manifest.cues.map((cue, index) => ({`,
`    scene_voice: [],
    voice: manifest.cues.map((cue, index) => ({`));

patches.push(replaceOnce(file,
`  const chapterVoices = normalized.voice.filter((binding) => binding.part_id === partId && binding.chapter_id === chapterId);`,
`  const chapterVoices = normalized.voice.filter((binding) => binding.part_id === partId && binding.chapter_id === chapterId);
  const chapterSceneVoices = normalized.scene_voice.filter((binding) => binding.part_id === partId && binding.chapter_id === chapterId);`));

patches.push(replaceOnce(file,
`  const exactVoice = eventId
    ? onlyOrNull(chapterVoices.filter((binding) => binding.selection.kind === "exact_event" && binding.event_id === eventId))
    : null;`,
`  const sceneVoice = eventId
    ? onlyOrNull(chapterSceneVoices.filter((binding) => binding.event_id === eventId))
    : null;
  const exactVoice = eventId
    ? onlyOrNull(chapterVoices.filter((binding) => binding.selection.kind === "exact_event" && binding.event_id === eventId))
    : null;`));

patches.push(replaceOnce(file,
`  return { bgmBinding, sfxBinding, voiceBinding: stateVoice ?? exactVoice ?? registryVoice };`,
`  return { bgmBinding, sfxBinding, voiceBinding: stateVoice ?? sceneVoice ?? exactVoice ?? registryVoice };`));

console.log(JSON.stringify({
  schema: "donggrol.apr028.runtime_audio_v3_source_patch.v1",
  apply,
  patch_count: patches.length,
  files: [...new Set(patches.map((row) => row.relativePath))],
  before_bytes: patches[0].before_bytes,
  after_bytes: patches.at(-1).after_bytes
}, null, 2));
