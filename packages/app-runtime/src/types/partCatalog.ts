export type CampaignPartId = "P1" | "P2" | "P3" | "P4";

export type PartAvailability = "available" | "locked";

export interface PartCatalogEntry {
  part_id: CampaignPartId;
  order: 1 | 2 | 3 | 4;
  title: string;
  subtitle: string;
  chapter_range: readonly [string, string];
  start_chapter_id: string;
  end_chapter_id: string;
  unlock_after_part_id: CampaignPartId | null;
  internal_path: string;
  runtime_mount: "shared-app-runtime";
}

export interface PartCatalog {
  schema: "donggrol.part_catalog.v1";
  app_id: "donggrolgamebook";
  app_mode: "single-app-internal-parts";
  default_part_id: "P1";
  unlock_policy: "sequential-completion";
  parts: readonly PartCatalogEntry[];
}

export interface ResolvedPartCatalogEntry extends PartCatalogEntry {
  availability: PartAvailability;
  completed: boolean;
}
