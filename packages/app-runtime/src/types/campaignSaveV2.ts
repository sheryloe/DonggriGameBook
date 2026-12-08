import type { CampaignPartId } from "./partCatalog";

export const P4_ENDING_IDS = [
  "P4_END_ORDERED_SELECTION",
  "P4_END_GATE_BROKEN",
  "P4_END_WITNESSED_REDESIGN",
  "P4_END_ARCHIVE_OF_ABSENCE",
  "P4_END_LAST_RECEIVER"
] as const;

export type P4EndingId = (typeof P4_ENDING_IDS)[number];

export type CampaignPartStatus = "not_started" | "in_progress" | "completed";

export interface CampaignPartProgress {
  part_id: CampaignPartId;
  status: CampaignPartStatus;
  last_chapter_id: string | null;
  ending_id: string | null;
  updated_at: string;
}

export interface CampaignSaveLineage {
  completed_part_ids: CampaignPartId[];
  ending_ids: Partial<Record<CampaignPartId, string>>;
  stats: Record<string, string | number | boolean | null>;
  flags: Record<string, string | number | boolean | null>;
  relationships: Record<string, number>;
}

export interface CampaignSaveV2 {
  schema: "donggrol.campaign_save.v2";
  revision: number;
  save_id: string;
  active_part_id: CampaignPartId;
  unlocked_part_ids: CampaignPartId[];
  completed_part_ids: CampaignPartId[];
  part_progress: Record<CampaignPartId, CampaignPartProgress>;
  lineage: CampaignSaveLineage;
  p4_ending_ids: P4EndingId[];
  current_p4_ending_id: P4EndingId | null;
  created_at: string;
  updated_at: string;
  migrated_from: "none" | "campaign_handoff_v1" | "runtime_v3";
}

export interface CampaignSaveLoadResult {
  save: CampaignSaveV2;
  source: "active_v2" | "last_valid_v2" | "legacy_migration" | "new";
  warnings: string[];
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}
