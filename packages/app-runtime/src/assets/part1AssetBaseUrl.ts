const FORBIDDEN_ENCODED_PATH_TOKEN = /%(?:25)*(?:2e|2f|5c)/iu;
const SCHEME_PREFIX = /^[a-z][a-z0-9+.-]*:/iu;

export function normalizePart1AssetBaseUrl(value?: string | null): string | null {
  const raw = value?.trim();
  if (!raw || raw.startsWith("//") || raw.includes("\\") || FORBIDDEN_ENCODED_PATH_TOKEN.test(raw)) return null;

  const hasScheme = SCHEME_PREFIX.test(raw);
  if (hasScheme && !/^https:\/\//iu.test(raw)) return null;
  const candidate = hasScheme ? raw : `https://${raw}`;
  const authorityEnd = candidate.indexOf("/", candidate.indexOf("://") + 3);
  const rawPath = authorityEnd < 0 ? "/" : candidate.slice(authorityEnd).split(/[?#]/u, 1)[0];
  if (rawPath.split("/").some((segment) => segment === "." || segment === "..")) return null;

  try {
    const url = new URL(candidate);
    if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) return null;
    const decodedPath = decodeURIComponent(url.pathname);
    if (decodedPath.split("/").some((segment) => segment === "." || segment === "..")) return null;
    const pathname = url.pathname.replace(/\/+$/u, "");
    return `${url.origin}${pathname === "/" ? "" : pathname}`;
  } catch {
    return null;
  }
}

export function resolvePart1AssetUrl(baseUrl: string | null, path: string): string {
  const rawPath = String(path ?? "");
  if (!rawPath || rawPath !== rawPath.trim()) throw new Error("part1_asset_path_invalid");
  if (
    rawPath.startsWith("//") ||
    SCHEME_PREFIX.test(rawPath) ||
    rawPath.includes("\\") ||
    rawPath.includes("?") ||
    rawPath.includes("#") ||
    FORBIDDEN_ENCODED_PATH_TOKEN.test(rawPath)
  ) {
    throw new Error("part1_asset_path_unsafe");
  }

  let decodedPath;
  try {
    decodedPath = decodeURIComponent(rawPath);
  } catch {
    throw new Error("part1_asset_path_invalid_encoding");
  }
  if (decodedPath.split("/").some((segment) => segment === "." || segment === "..")) {
    throw new Error("part1_asset_path_traversal");
  }

  const normalizedBase = baseUrl === null ? null : normalizePart1AssetBaseUrl(baseUrl);
  if (baseUrl !== null && normalizedBase !== baseUrl) throw new Error("part1_asset_base_url_invalid");
  const normalizedPath = rawPath.startsWith("/") ? rawPath : `/${rawPath}`;
  return normalizedBase ? `${normalizedBase}${normalizedPath}` : normalizedPath;
}

export function resolvePart1ObjectUrl(baseUrl: string, objectKey: string): string {
  const normalizedBase = normalizePart1AssetBaseUrl(baseUrl);
  if (!normalizedBase || new URL(normalizedBase).pathname !== "/") {
    throw new Error("part1_object_base_url_must_be_origin");
  }
  if (!/^p1\/[a-f0-9]{16}\/(?:audio|generated\/)/u.test(objectKey)) {
    throw new Error("part1_object_key_invalid");
  }
  return resolvePart1AssetUrl(normalizedBase, objectKey);
}
