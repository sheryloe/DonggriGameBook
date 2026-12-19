export { default as App } from "./App";
export { getPart1EndingDisplayDefinition } from "./content/part1Endings";
export {
  PART1_FALLBACK_ENDING_ID,
  resolvePart1EndingRule
} from "./content/part1EndingResolver";
export {
  CAMPAIGN_HANDOFF_STORAGE_KEY,
  PART1_CAMPAIGN_AXIS_STAT_KEYS,
  createCampaignLineageSnapshot,
  derivePart1CampaignAxes,
  hasCompletePart1Evidence,
  part1CampaignAxisStats,
  persistCampaignHandoffRecord
} from "./services/campaignHandoff";
export type { CampaignHandoffRecord } from "./services/campaignHandoff";
export type { CampaignLineage, EndingId, EndingMatrixRule, PartCarryFlags } from "./types/game";
export {
  assertRuntimeAudioManifest,
  loadRuntimeAudioManifest,
  normalizeRuntimeAudioManifest,
  resolveRuntimeAudioCues
} from "./audio/runtimeAudioManifest";
export type {
  RuntimeAudioChannel,
  RuntimeAudioManifest,
  RuntimeAudioManifestV1,
  RuntimeAudioManifestV2,
  RuntimeAudioNormalizedManifest,
  RuntimeAudioPartId,
  RuntimeAudioResolution,
  RuntimeAudioResolverContext,
  RuntimeBgmBinding,
  RuntimeSfxBinding,
  RuntimeVoiceBinding,
  RuntimeVoiceSelection
} from "./audio/runtimeAudioManifest";
export { sound } from "./engine/soundManager";
export type { RuntimeAudioSnapshot } from "./engine/soundManager";
export {
  resolvePart1RuntimeArtUrl,
  resolvePart1RuntimeAssetUrl
} from "./assets/part1RuntimeAssetUrls";
export {
  PART1_IMMUTABLE_MEDIA_INDEX,
  PART1_IMMUTABLE_MEDIA_INDEX_METADATA,
  assertPart1ImmutableMediaPath,
  part1ImmutableMediaEntry
} from "./assets/part1ImmutableMediaIndex";
export type { Part1ImmutableMediaEntry, Part1ImmutableMediaIndexMetadata } from "./assets/part1ImmutableMediaIndex";
export { PUBLIC_ASSET_BASE_URL, resolveRuntimeAssetUrl } from "./assets/runtimeAssetUrls";
export {
  deriveTossSurfaceState,
  publishTossSurfaceState,
  TOSS_SURFACE_STATE_EVENT,
  TOSS_SURFACE_STATE_SCHEMA
} from "./toss/surfaceState";
export type {
  DeriveTossSurfaceStateInput,
  TossSurfacePhase,
  TossSurfaceState
} from "./toss/surfaceState";
