import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes("--confirm-part1-asset-base-url");
const BACKUP_PARENT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-15\p1-asset-base-url`;
const RUNTIME_RELATIVE = "packages/app-runtime/src/assets/part1RuntimeAssetUrls.ts";
const HELPER_RELATIVE = "packages/app-runtime/src/assets/part1AssetBaseUrl.ts";
const TEST_RELATIVE = "scripts/test-part1-asset-base-url.ts";
const EXPECTED_RUNTIME_SHA256 = "0fbea2559e4237e4e20403b3f41a1f10f2bf7071572c8bae512835c04325144e";

if (APPLY && !CONFIRMED) throw new Error("missing_confirmation:--confirm-part1-asset-base-url");

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function assertInside(parent, child, label) {
  const rel = relative(resolve(parent), resolve(child));
  if (!rel || rel.startsWith("..") || isAbsolute(rel)) throw new Error(`path_boundary:${label}:${child}`);
}

function replaceOnce(value, before, after, label) {
  const first = value.indexOf(before);
  if (first < 0 || value.indexOf(before, first + before.length) >= 0) throw new Error(`replace_cardinality:${label}`);
  return `${value.slice(0, first)}${after}${value.slice(first + before.length)}`;
}

const runtimePath = resolve(ROOT, RUNTIME_RELATIVE);
const helperPath = resolve(ROOT, HELPER_RELATIVE);
const testPath = resolve(ROOT, TEST_RELATIVE);
for (const [label, path] of [["runtime", runtimePath], ["helper", helperPath], ["test", testPath]]) assertInside(ROOT, path, label);

const runtimeBefore = readFileSync(runtimePath, "utf8");
if (sha256(Buffer.from(runtimeBefore)) !== EXPECTED_RUNTIME_SHA256) throw new Error(`runtime_preimage_drift:${sha256(Buffer.from(runtimeBefore))}`);
if (existsSync(helperPath) || existsSync(testPath)) throw new Error("new_path_already_exists");

let runtimeAfter = replaceOnce(
  runtimeBefore,
  'import { PUBLIC_ASSET_BASE_URL, resolveRuntimeAssetUrl } from "./runtimeAssetUrls";',
  'import { PUBLIC_ASSET_BASE_URL } from "./runtimeAssetUrls";\nimport { normalizePart1AssetBaseUrl, resolvePart1AssetUrl } from "./part1AssetBaseUrl";',
  "imports",
);
runtimeAfter = replaceOnce(
  runtimeAfter,
  'const PART1_RUNTIME_ART_OVERRIDES = new Map<string, string>();',
  'const PART1_PUBLIC_ASSET_BASE_URL = normalizePart1AssetBaseUrl(import.meta.env.VITE_PUBLIC_ASSET_BASE_URL) ?? PUBLIC_ASSET_BASE_URL;\n\nconst PART1_RUNTIME_ART_OVERRIDES = new Map<string, string>();',
  "base-constant",
);
runtimeAfter = replaceOnce(
  runtimeAfter,
  '  if (import.meta.env.PROD && !PUBLIC_ASSET_BASE_URL) {',
  '  if (import.meta.env.PROD && !PART1_PUBLIC_ASSET_BASE_URL) {',
  "prod-guard",
);
runtimeAfter = replaceOnce(
  runtimeAfter,
  '  return resolveRuntimeAssetUrl(path);',
  '  return resolvePart1AssetUrl(PART1_PUBLIC_ASSET_BASE_URL, path);',
  "resolver-call",
);

const helperBody = `export function normalizePart1AssetBaseUrl(value?: string | null): string | null {
  const raw = value?.trim();
  if (!raw) return null;

  const withProtocol = /^https?:\\/\\//iu.test(raw) ? raw : \`https://\${raw}\`;
  try {
    const url = new URL(withProtocol);
    if ((url.protocol !== "http:" && url.protocol !== "https:") || url.username || url.password || url.search || url.hash) return null;
    const pathname = url.pathname.replace(/\\/+$/u, "");
    return \`\${url.origin}\${pathname === "/" ? "" : pathname}\`;
  } catch {
    return null;
  }
}

export function resolvePart1AssetUrl(baseUrl: string | null, path: string): string {
  if (!path || /^(?:https?:)?\\/\\//iu.test(path) || path.startsWith("data:")) return path;
  const normalizedPath = path.startsWith("/") ? path : \`/\${path}\`;
  return baseUrl ? \`\${baseUrl}\${normalizedPath}\` : normalizedPath;
}
`;

const testBody = `import assert from "node:assert/strict";
import { normalizePart1AssetBaseUrl, resolvePart1AssetUrl } from "../packages/app-runtime/src/assets/part1AssetBaseUrl";

assert.equal(normalizePart1AssetBaseUrl("https://assets.example/p1/f284/"), "https://assets.example/p1/f284");
assert.equal(normalizePart1AssetBaseUrl(" assets.example/p1/f284/// "), "https://assets.example/p1/f284");
assert.equal(normalizePart1AssetBaseUrl("https://assets.example/"), "https://assets.example");
assert.equal(normalizePart1AssetBaseUrl("ftp://assets.example/p1/hash"), null);
assert.equal(normalizePart1AssetBaseUrl("https://user:pass@assets.example/p1/hash"), null);
assert.equal(normalizePart1AssetBaseUrl("https://assets.example/p1/hash?q=1"), null);
assert.equal(normalizePart1AssetBaseUrl(""), null);
assert.equal(resolvePart1AssetUrl("https://assets.example/p1/f284", "/generated/images/a.jpg"), "https://assets.example/p1/f284/generated/images/a.jpg");
assert.equal(resolvePart1AssetUrl("https://assets.example/p1/f284", "generated/audio/a.mp3"), "https://assets.example/p1/f284/generated/audio/a.mp3");
assert.equal(resolvePart1AssetUrl(null, "generated/images/a.webp"), "/generated/images/a.webp");
assert.equal(resolvePart1AssetUrl("https://assets.example/p1/f284", "https://other.example/a.jpg"), "https://other.example/a.jpg");
assert.equal(resolvePart1AssetUrl("https://assets.example/p1/f284", "data:image/png;base64,AA=="), "data:image/png;base64,AA==");

console.log(JSON.stringify({ pass: true, cases: 12, pathname: "/p1/f284" }, null, 2));
`;

const outputs = [
  { relative: RUNTIME_RELATIVE, path: runtimePath, body: runtimeAfter, existedBefore: true },
  { relative: HELPER_RELATIVE, path: helperPath, body: helperBody, existedBefore: false },
  { relative: TEST_RELATIVE, path: testPath, body: testBody, existedBefore: false },
].map((row) => ({ ...row, bytes: Buffer.byteLength(row.body), sha256: sha256(Buffer.from(row.body)) }));

const report = {
  schema: "donggrol.p1_asset_base_url.v1",
  mode: APPLY ? "apply" : "plan",
  status: APPLY ? "committed-preverification" : "planned",
  generated_at: new Date().toISOString(),
  source_runtime_sha256: EXPECTED_RUNTIME_SHA256,
  outputs: outputs.map(({ body, path, ...row }) => row),
  preserved_path_fixture: "https://assets.example/p1/f284/generated/images/a.jpg",
  shared_runtime_resolver_changed: false,
  p2_p4_content_changed: false,
  writes_performed: false,
  backup_dir: null,
  pass: true,
};

if (APPLY) {
  const attempt = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = join(BACKUP_PARENT, attempt);
  assertInside(BACKUP_PARENT, backupDir, "backup");
  if (existsSync(backupDir)) throw new Error(`backup_attempt_exists:${backupDir}`);
  mkdirSync(backupDir, { recursive: false });
  const runtimeBackup = join(backupDir, "part1RuntimeAssetUrls.ts");
  copyFileSync(runtimePath, runtimeBackup);
  if (sha256(readFileSync(runtimeBackup)) !== EXPECTED_RUNTIME_SHA256) throw new Error("backup_verification_failed");
  const prechange = {
    schema: "donggrol.p1_asset_base_url_backup.v1",
    generated_at: new Date().toISOString(),
    runtime: { source: runtimePath, backup: runtimeBackup, sha256: EXPECTED_RUNTIME_SHA256 },
    new_paths: [{ path: helperPath, existed_before: false }, { path: testPath, existed_before: false }],
  };
  writeFileSync(join(backupDir, "prechange-manifest.json"), `${JSON.stringify(prechange, null, 2)}\n`, "utf8");
  for (const output of outputs) writeFileSync(output.path, output.body, "utf8");
  for (const output of outputs) {
    const current = readFileSync(output.path);
    if (current.byteLength !== output.bytes || sha256(current) !== output.sha256) throw new Error(`postwrite_drift:${output.relative}`);
  }
  report.writes_performed = true;
  report.backup_dir = backupDir;
  writeFileSync(join(backupDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
}

console.log(JSON.stringify(report, null, 2));
