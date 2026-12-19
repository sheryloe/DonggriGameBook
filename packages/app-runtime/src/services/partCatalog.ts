import type {
  CampaignPartId,
  PartCatalog,
  PartCatalogEntry,
  ResolvedPartCatalogEntry
} from "../types/partCatalog";

export const CAMPAIGN_PART_IDS = ["P1", "P2", "P3", "P4"] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function isCampaignPartId(value: unknown): value is CampaignPartId {
  return typeof value === "string" && CAMPAIGN_PART_IDS.includes(value as CampaignPartId);
}

function isCatalogEntry(value: unknown, expectedPartId: CampaignPartId, expectedOrder: number): value is PartCatalogEntry {
  if (!isRecord(value)) return false;
  const expectedPrevious = expectedOrder === 1 ? null : CAMPAIGN_PART_IDS[expectedOrder - 2];
  const expectedStart = `CH${String((expectedOrder - 1) * 5 + 1).padStart(2, "0")}`;
  const expectedEnd = `CH${String(expectedOrder * 5).padStart(2, "0")}`;

  return (
    value.part_id === expectedPartId &&
    value.order === expectedOrder &&
    typeof value.title === "string" &&
    value.title.length > 0 &&
    typeof value.subtitle === "string" &&
    value.subtitle.length > 0 &&
    Array.isArray(value.chapter_range) &&
    value.chapter_range.length === 2 &&
    value.chapter_range[0] === expectedStart &&
    value.chapter_range[1] === expectedEnd &&
    value.start_chapter_id === expectedStart &&
    value.end_chapter_id === expectedEnd &&
    value.unlock_after_part_id === expectedPrevious &&
    value.internal_path === `/parts/${expectedPartId}/part.html` &&
    value.runtime_mount === "shared-app-runtime"
  );
}

export function isPartCatalog(value: unknown): value is PartCatalog {
  if (!isRecord(value) || !Array.isArray(value.parts) || value.parts.length !== CAMPAIGN_PART_IDS.length) {
    return false;
  }

  return (
    value.schema === "donggrol.part_catalog.v1" &&
    value.app_id === "donggrolgamebook" &&
    value.app_mode === "single-app-internal-parts" &&
    value.default_part_id === "P1" &&
    value.unlock_policy === "sequential-completion" &&
    value.parts.every((entry, index) => isCatalogEntry(entry, CAMPAIGN_PART_IDS[index], index + 1))
  );
}

export function deriveUnlockedPartIds(completedPartIds: readonly CampaignPartId[]): CampaignPartId[] {
  const completed = new Set(completedPartIds);
  const unlocked: CampaignPartId[] = ["P1"];

  for (let index = 1; index < CAMPAIGN_PART_IDS.length; index += 1) {
    const previous = CAMPAIGN_PART_IDS[index - 1];
    if (!completed.has(previous)) break;
    unlocked.push(CAMPAIGN_PART_IDS[index]);
  }

  return unlocked;
}

export function resolvePartCatalog(
  catalog: PartCatalog,
  completedPartIds: readonly CampaignPartId[]
): ResolvedPartCatalogEntry[] {
  const completed = new Set(completedPartIds);
  const unlocked = new Set(deriveUnlockedPartIds(completedPartIds));

  return catalog.parts.map((entry) => ({
    ...entry,
    availability: unlocked.has(entry.part_id) ? "available" : "locked",
    completed: completed.has(entry.part_id)
  }));
}
