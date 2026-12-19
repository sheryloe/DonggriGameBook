import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes("--confirm-part1-asset-url-hardening");
const BACKUP_PARENT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-17\p1-asset-url-hardening`;
const TARGETS = {
  helper: "packages/app-runtime/src/assets/part1AssetBaseUrl.ts",
  test: "scripts/test-part1-asset-base-url.ts",
};
const EXPECTED = {
  helper: "889fced064150eaa7572e16e9ce43ae069282729bdf31e33750153422404c804",
  test: "80dbabff8edecb02faac2aa24eded511216258a3ddb102e777ab8ca3a6f362aa",
};

if (APPLY && !CONFIRMED) throw new Error("missing_confirmation:--confirm-part1-asset-url-hardening");

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function assertInside(parent, child, label) {
  const rel = relative(resolve(parent), resolve(child));
  if (!rel || rel.startsWith("..") || isAbsolute(rel)) throw new Error(`path_boundary:${label}:${child}`);
}

const bodies = {
  helper: `const FORBIDDEN_ENCODED_PATH_TOKEN = /%(?:25)*(?:2e|2f|5c)/iu;
const SCHEME_PREFIX = /^[a-z][a-z0-9+.-]*:/iu;

export function normalizePart1AssetBaseUrl(value?: string | null): string | null {
  const raw = value?.trim();
  if (!raw || raw.startsWith("//") || raw.includes("\\\\") || FORBIDDEN_ENCODED_PATH_TOKEN.test(raw)) return null;

  const hasScheme = SCHEME_PREFIX.test(raw);
  if (hasScheme && !/^https:\\/\\//iu.test(raw)) return null;
  const candidate = hasScheme ? raw : \`https://\${raw}\`;
  const authorityEnd = candidate.indexOf("/", candidate.indexOf("://") + 3);
  const rawPath = authorityEnd < 0 ? "/" : candidate.slice(authorityEnd).split(/[?#]/u, 1)[0];
  if (rawPath.split("/").some((segment) => segment === "." || segment === "..")) return null;

  try {
    const url = new URL(candidate);
    if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) return null;
    const decodedPath = decodeURIComponent(url.pathname);
    if (decodedPath.split("/").some((segment) => segment === "." || segment === "..")) return null;
    const pathname = url.pathname.replace(/\\/+$/u, "");
    return \`\${url.origin}\${pathname === "/" ? "" : pathname}\`;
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
    rawPath.includes("\\\\") ||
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
  const normalizedPath = rawPath.startsWith("/") ? rawPath : \`/\${rawPath}\`;
  return normalizedBase ? \`\${normalizedBase}\${normalizedPath}\` : normalizedPath;
}
`,
  test: `import assert from "node:assert/strict";
import { normalizePart1AssetBaseUrl, resolvePart1AssetUrl } from "../packages/app-runtime/src/assets/part1AssetBaseUrl";

const immutableBase = "https://assets.example/p1/f284";
assert.equal(normalizePart1AssetBaseUrl("https://assets.example/p1/f284/"), immutableBase);
assert.equal(normalizePart1AssetBaseUrl(" assets.example/p1/f284/// "), immutableBase);
assert.equal(normalizePart1AssetBaseUrl("https://assets.example/"), "https://assets.example");

for (const unsafeBase of [
  "ftp://assets.example/p1/hash",
  "file:///p1/hash",
  "javascript:alert(1)",
  "//assets.example/p1/hash",
  "http://assets.example/p1/hash",
  "https://user:pass@assets.example/p1/hash",
  "https://assets.example/p1/hash?q=1",
  "https://assets.example/p1/hash#fragment",
  "https://assets.example/p1/../escape",
  "https://assets.example/p1/%2e%2e/escape",
  "https://assets.example/p1/%252e%252e/escape",
  "",
]) {
  assert.equal(normalizePart1AssetBaseUrl(unsafeBase), null, unsafeBase);
}

assert.equal(resolvePart1AssetUrl(immutableBase, "/generated/images/a.jpg"), immutableBase + "/generated/images/a.jpg");
assert.equal(resolvePart1AssetUrl(immutableBase, "generated/audio/a.mp3"), immutableBase + "/generated/audio/a.mp3");
assert.equal(resolvePart1AssetUrl(null, "generated/images/a.webp"), "/generated/images/a.webp");

for (const unsafePath of [
  "https://other.example/a.jpg",
  "http://other.example/a.jpg",
  "//other.example/a.jpg",
  "data:image/png;base64,AA==",
  "javascript:alert(1)",
  "../escape.jpg",
  "generated/../escape.jpg",
  "generated/%2e%2e/escape.jpg",
  "generated/%252e%252e/escape.jpg",
  "generated/%2fescape.jpg",
  "generated\\\\escape.jpg",
  "generated/a.jpg?q=1",
  "generated/a.jpg#fragment",
  " generated/a.jpg",
  "",
]) {
  assert.throws(() => resolvePart1AssetUrl(immutableBase, unsafePath), undefined, unsafePath);
}
assert.throws(() => resolvePart1AssetUrl("https://assets.example/p1/f284/", "generated/a.jpg"), /part1_asset_base_url_invalid/u);

console.log(JSON.stringify({ pass: true, positive_cases: 6, unsafe_bases: 12, unsafe_paths: 16 }, null, 2));
`,
};

const outputs = Object.entries(TARGETS).map(([key, relativePath]) => {
  const path = resolve(ROOT, relativePath);
  assertInside(ROOT, path, key);
  const before = readFileSync(path);
  const currentHash = sha256(before);
  if (currentHash !== EXPECTED[key]) throw new Error(`preimage_drift:${key}:${currentHash}`);
  const body = bodies[key];
  return { key, relative: relativePath, path, before, body, bytes: Buffer.byteLength(body), sha256: sha256(Buffer.from(body)) };
});

const report = {
  schema: "donggrol.p1_asset_url_hardening_retry.v2",
  mode: APPLY ? "apply" : "plan",
  status: APPLY ? "committed-preverification" : "planned",
  generated_at: new Date().toISOString(),
  outputs: outputs.map(({ before, body, path, ...row }) => row),
  negative_contract: {
    unsafe_bases: 12,
    unsafe_paths: 16,
    categories: ["scheme", "credentials", "protocol_relative", "http_downgrade", "traversal", "query_hash", "origin_escape"],
  },
  backup_dir: null,
  writes_performed: false,
  p2_p4_content_changed: false,
  pass: true,
};

if (APPLY) {
  const attempt = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = join(BACKUP_PARENT, attempt);
  assertInside(BACKUP_PARENT, backupDir, "backup");
  if (existsSync(backupDir)) throw new Error(`backup_attempt_exists:${backupDir}`);
  mkdirSync(backupDir, { recursive: true });

  const manifest = { schema: "donggrol.p1_asset_url_hardening_backup.v1", attempt, files: [] };
  for (const output of outputs) {
    const backupPath = join(backupDir, output.relative);
    mkdirSync(dirname(backupPath), { recursive: true });
    copyFileSync(output.path, backupPath);
    const backupHash = sha256(readFileSync(backupPath));
    if (backupHash !== EXPECTED[output.key]) throw new Error(`backup_verification_failed:${output.key}`);
    manifest.files.push({ source: output.path, backup: backupPath, bytes: output.before.byteLength, sha256: backupHash });
  }
  writeFileSync(join(backupDir, "prechange-manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");

  for (const output of outputs) writeFileSync(output.path, output.body, "utf8");
  for (const output of outputs) {
    const current = readFileSync(output.path);
    if (current.byteLength !== output.bytes || sha256(current) !== output.sha256) throw new Error(`postwrite_drift:${output.key}`);
  }
  report.backup_dir = backupDir;
  report.writes_performed = true;
  writeFileSync(join(backupDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
}

console.log(JSON.stringify(report, null, 2));
