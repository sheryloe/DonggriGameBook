import type { CampaignPartId } from "./partCatalog";

export type MediaAssetKind = "background" | "portrait" | "threat" | "ending" | "tts" | "bgm" | "sfx";
export type MediaReviewState = "generated_unreviewed" | "candidate_unreviewed" | "human_accepted" | "rejected";

export interface MediaPackAsset {
  logical_id: string;
  kind: MediaAssetKind;
  part_id: CampaignPartId;
  chapter_id: string | null;
  runtime_targets: string[];
  source_path: string;
  sha256: string | null;
  bytes: number;
  technical_review: "pending" | "passed" | "failed";
  human_visual_approval: boolean;
  runtime_override_bound: boolean;
  review_state: MediaReviewState;
  fallback_policy: "runtime-fallback" | "silence" | "block-release";
  fallback_until: "runtime-override-bound" | "human-accepted" | "never";
}

export interface MediaPackManifest {
  schema: "donggrol.media_pack.v1";
  pack_id: string;
  version: number;
  generated_at: string;
  release_ready: false;
  assets: MediaPackAsset[];
}
