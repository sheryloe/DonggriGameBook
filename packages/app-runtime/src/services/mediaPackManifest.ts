import type {
  MediaAssetKind,
  MediaPackAsset,
  MediaPackManifest,
  MediaReviewState
} from "../types/mediaPack";
import { isCampaignPartId } from "./partCatalog";

const MEDIA_KINDS = new Set<MediaAssetKind>([
  "background",
  "portrait",
  "threat",
  "ending",
  "tts",
  "bgm",
  "sfx"
]);
const REVIEW_STATES = new Set<MediaReviewState>([
  "generated_unreviewed",
  "candidate_unreviewed",
  "human_accepted",
  "rejected"
]);
const FALLBACK_POLICIES = new Set(["runtime-fallback", "silence", "block-release"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isSha256(value: unknown): value is string | null {
  return value === null || (typeof value === "string" && /^[a-f0-9]{64}$/u.test(value));
}

function isMediaPackAsset(value: unknown): value is MediaPackAsset {
  if (!isRecord(value)) return false;

  const isHumanAccepted = value.review_state === "human_accepted";
  const hasHumanApproval = value.human_visual_approval === true;
  const acceptedAssetInvariant =
    isHumanAccepted === hasHumanApproval &&
    (!isHumanAccepted ||
      (
        value.technical_review === "passed" &&
        value.runtime_override_bound === true &&
        typeof value.sha256 === "string" &&
        Number.isSafeInteger(value.bytes) &&
        Number(value.bytes) > 0
      ));

  return (
    typeof value.logical_id === "string" &&
    value.logical_id.length > 0 &&
    typeof value.kind === "string" &&
    MEDIA_KINDS.has(value.kind as MediaAssetKind) &&
    isCampaignPartId(value.part_id) &&
    (value.chapter_id === null || (typeof value.chapter_id === "string" && /^CH(?:0[1-9]|1[0-9]|20)$/u.test(value.chapter_id))) &&
    Array.isArray(value.runtime_targets) &&
    value.runtime_targets.length > 0 &&
    value.runtime_targets.every((target) => typeof target === "string" && /^[a-z0-9_.-]+$/u.test(target)) &&
    new Set(value.runtime_targets).size === value.runtime_targets.length &&
    typeof value.source_path === "string" &&
    value.source_path.length > 0 &&
    isSha256(value.sha256) &&
    Number.isSafeInteger(value.bytes) &&
    Number(value.bytes) >= 0 &&
    ["pending", "passed", "failed"].includes(String(value.technical_review)) &&
    typeof value.human_visual_approval === "boolean" &&
    typeof value.runtime_override_bound === "boolean" &&
    typeof value.review_state === "string" &&
    REVIEW_STATES.has(value.review_state as MediaReviewState) &&
    typeof value.fallback_policy === "string" &&
    FALLBACK_POLICIES.has(value.fallback_policy) &&
    ["runtime-override-bound", "human-accepted", "never"].includes(String(value.fallback_until)) &&
    acceptedAssetInvariant
  );
}

export function isMediaPackManifest(value: unknown): value is MediaPackManifest {
  if (!isRecord(value) || !Array.isArray(value.assets)) return false;
  const assets = value.assets;
  const logicalIds = assets
    .filter(isRecord)
    .map((entry) => entry.logical_id)
    .filter((logicalId): logicalId is string => typeof logicalId === "string");

  return (
    value.schema === "donggrol.media_pack.v1" &&
    typeof value.pack_id === "string" &&
    value.pack_id.length > 0 &&
    Number.isSafeInteger(value.version) &&
    Number(value.version) >= 1 &&
    typeof value.generated_at === "string" &&
    value.generated_at.length > 0 &&
    value.release_ready === false &&
    assets.every(isMediaPackAsset) &&
    new Set(logicalIds).size === logicalIds.length
  );
}
