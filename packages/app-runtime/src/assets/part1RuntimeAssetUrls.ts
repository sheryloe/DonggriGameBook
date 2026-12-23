import runtimeArtOverrides from "./part1RuntimeArtOverrides.json";
import { PUBLIC_ASSET_BASE_URL } from "./runtimeAssetUrls";
import { normalizePart1AssetBaseUrl, resolvePart1AssetUrl, resolvePart1ObjectUrl } from "./part1AssetBaseUrl";
import { assertPart1ImmutableMediaPath } from "./part1ImmutableMediaIndex";

const PART1_SAME_ORIGIN_PAGES = import.meta.env?.VITE_PART1_ASSET_DELIVERY === "same-origin-pages";
const PART1_PUBLIC_ASSET_BASE_URL = PART1_SAME_ORIGIN_PAGES
  ? null
  : normalizePart1AssetBaseUrl(import.meta.env?.VITE_PUBLIC_ASSET_BASE_URL) ?? PUBLIC_ASSET_BASE_URL;

const PART1_RUNTIME_ART_OVERRIDES = new Map<string, string>();
const PART1_RUNTIME_ART_GLOBAL = new Map<string, string | null>();

for (const mapping of runtimeArtOverrides.mappings) {
  if (!/^CH0[1-5]$/u.test(mapping.chapter_id)) {
    continue;
  }
  for (const runtimeKey of mapping.runtime_art_keys) {
    PART1_RUNTIME_ART_OVERRIDES.set(`${mapping.chapter_id}:${runtimeKey}`, mapping.src);
    const previous = PART1_RUNTIME_ART_GLOBAL.get(runtimeKey);
    PART1_RUNTIME_ART_GLOBAL.set(runtimeKey, previous === undefined || previous === mapping.src ? mapping.src : null);
  }
}

/**
 * P1 production media is either an explicit HTTPS CDN base or the exact
 * same-origin Pages package mode. Development keeps local public paths.
 */
export function resolvePart1RuntimeAssetUrl(path: string): string {
  if (import.meta.env?.PROD && !PART1_PUBLIC_ASSET_BASE_URL && !PART1_SAME_ORIGIN_PAGES) {
    throw new Error("part1_public_asset_base_url_required");
  }
  const validatedPath = resolvePart1AssetUrl(null, path);
  const entry = assertPart1ImmutableMediaPath(validatedPath);
  if (!import.meta.env?.PROD) return validatedPath;
  return PART1_PUBLIC_ASSET_BASE_URL
    ? resolvePart1ObjectUrl(PART1_PUBLIC_ASSET_BASE_URL, entry.objectKey)
    : resolvePart1AssetUrl(null, entry.objectKey);
}

export function resolvePart1RuntimeArtUrl(
  chapterId: string | null | undefined,
  runtimeArtKey: string | null | undefined
): string | null {
  const key = String(runtimeArtKey ?? "").trim();
  if (!key) {
    return null;
  }
  const exact = chapterId ? PART1_RUNTIME_ART_OVERRIDES.get(`${chapterId}:${key}`) : undefined;
  const global = PART1_RUNTIME_ART_GLOBAL.get(key);
  const path = exact ?? global ?? null;
  return path ? resolvePart1RuntimeAssetUrl(path) : null;
}
