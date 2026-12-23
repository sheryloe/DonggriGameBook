import type { CampaignSaveV2 } from "../../../packages/app-runtime/src/types/campaignSaveV2";
import type {
  PartCatalog,
  ResolvedPartCatalogEntry
} from "../../../packages/app-runtime/src/types/partCatalog";
import {
  isTossPartId,
  parseReleasedPartIds,
  TOSS_RELEASE_MANIFEST_SCHEMA,
  TOSS_TECHNICAL_BUILD_MANIFEST_SCHEMA,
  type TossPartId
} from "./tossContracts";

export interface LocationLike {
  href: string;
  origin: string;
  pathname: string;
  search: string;
}

export function releasedPartIdsFromEnvironment(): ReadonlySet<TossPartId> {
  const schema = import.meta.env.VITE_TOSS_ACCESS_MANIFEST_SCHEMA;
  const technicalQa =
    schema === TOSS_TECHNICAL_BUILD_MANIFEST_SCHEMA &&
    (import.meta.env.DEV || import.meta.env.VITE_TOSS_AD_MODE === "test");
  const releaseAuthority = schema === TOSS_RELEASE_MANIFEST_SCHEMA;
  if (!technicalQa && !releaseAuthority) {
    return new Set<TossPartId>();
  }
  return parseReleasedPartIds(import.meta.env.VITE_TOSS_RELEASE_PARTS);
}

export function requestedPartId(location: LocationLike, buildPartId: unknown): TossPartId | null {
  if (isTossPartId(buildPartId)) return buildPartId;

  const queryPart = new URLSearchParams(location.search).get("part");
  if (isTossPartId(queryPart)) return queryPart;

  const pathMatch = location.pathname.match(/\/parts\/(P[1-4])\/part\.html$/u);
  return isTossPartId(pathMatch?.[1]) ? pathMatch[1] : null;
}

export function catalogHref(location: LocationLike, lockedPartId?: TossPartId | null): string {
  const url = new URL(location.href);
  const partPath = /\/parts\/P[1-4]\/part\.html$/u;
  url.pathname = partPath.test(url.pathname)
    ? url.pathname.replace(partPath, "/index.html")
    : url.pathname.replace(/\/part\.html$/u, "/index.html");
  url.search = "";
  url.hash = "";
  if (lockedPartId) url.searchParams.set("locked", lockedPartId);
  return url.toString();
}

export function partHref(entry: ResolvedPartCatalogEntry, dev: boolean): string {
  return dev ? `/part.html?part=${entry.part_id}` : entry.internal_path;
}

export function isPartAccessAllowed(
  partId: TossPartId,
  catalog: PartCatalog,
  save: CampaignSaveV2,
  releasedParts: ReadonlySet<TossPartId>
): boolean {
  if (!releasedParts.has(partId)) return false;
  const entry = catalog.parts.find((part) => part.part_id === partId);
  if (!entry) return false;
  return entry.unlock_after_part_id === null || save.completed_part_ids.includes(entry.unlock_after_part_id);
}
