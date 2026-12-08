import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TEMPLATE_ROOT = path.join(ROOT, "scripts", "templates", "part1-immutable-media-index");
const BACKUP_PARENT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-17\p1-immutable-media-index-retry-004`;
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes("--confirm-part1-immutable-media-index-retry-004");
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const toLf = (value) => value.replace(/\r\n/gu, "\n");
const withEol = (value, before) => before.includes("\r\n") ? value.replace(/\n/gu, "\r\n") : value;

if (APPLY && !CONFIRMED) throw new Error("missing_confirmation:--confirm-part1-immutable-media-index-retry-004");

const targets = [
  ["apps/part1/src/loaders/contentLoader.ts", "ee34d55547a8f5e545486121f61c94db7ad204561da8dacd57ce2a9c6d546399"],
  ["scripts/test-part1-immutable-media-index.ts", "5e92069622003f7e63741e0ba25d55d6f7b4e5427f4e550dd8a42a534064d4e9"],
  ["scripts/templates/part1-immutable-media-index/test-part1-immutable-media-index.ts", "5e92069622003f7e63741e0ba25d55d6f7b4e5427f4e550dd8a42a534064d4e9"],
  ["packages/app-runtime/src/assets/part1ImmutableMediaIndex.ts", "85e0c93ae6e3d7cf12f6a4335d6ed76510a74fa827cd5e858270ad97e4ecfc29"],
  ["scripts/templates/part1-immutable-media-index/part1ImmutableMediaIndex.ts", "85e0c93ae6e3d7cf12f6a4335d6ed76510a74fa827cd5e858270ad97e4ecfc29"],
];
const newRelative = "apps/part1/src/loaders/part1AssetBoundary.ts";

function assertInside(parent, child, label) {
  const relative = path.relative(path.resolve(parent), path.resolve(child));
  if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) throw new Error(`path_boundary:${label}:${child}`);
}

function replaceOnce(value, before, after, label) {
  const first = value.indexOf(before);
  if (first < 0 || value.indexOf(before, first + before.length) >= 0) throw new Error(`replace_cardinality:${label}`);
  return `${value.slice(0, first)}${after}${value.slice(first + before.length)}`;
}

const current = new Map();
for (const [relative, expected] of targets) {
  const absolute = path.join(ROOT, relative);
  assertInside(ROOT, absolute, relative);
  const bytes = readFileSync(absolute);
  const actual = sha256(bytes);
  if (actual !== expected) throw new Error(`preimage_drift:${relative}:${actual}`);
  current.set(relative, { relative, absolute, bytes, text: bytes.toString("utf8"), sha256: actual });
}
const newAbsolute = path.join(ROOT, newRelative);
assertInside(ROOT, newAbsolute, newRelative);
if (existsSync(newAbsolute)) throw new Error(`new_path_exists:${newRelative}`);

const loaderPath = targets[0][0];
const loaderBefore = current.get(loaderPath).text;
let loader = toLf(loaderBefore);
loader = replaceOnce(loader,
  'import { resolvePart1RuntimeArtUrl, resolvePart1RuntimeAssetUrl } from "@donggrol/app-runtime";',
  'import { resolvePart1RuntimeArtUrl, resolvePart1RuntimeAssetUrl } from "@donggrol/app-runtime";\nimport { isPart1AssetChapter } from "./part1AssetBoundary";',
  "loader-boundary-import");
loader = replaceOnce(loader,
  'export function isPart1AssetChapter(chapterId: string | null | undefined): boolean {\n  return /^CH0[1-5]$/u.test(String(chapterId ?? ""));\n}\n\n',
  "",
  "loader-inline-predicate-removal");
loader = withEol(loader, loaderBefore);

function updateTest(before) {
  let test = toLf(before);
  test = replaceOnce(test,
    'import { isPart1AssetChapter } from "../apps/part1/src/loaders/contentLoader";',
    'import { isPart1AssetChapter } from "../apps/part1/src/loaders/part1AssetBoundary";',
    "test-boundary-import");
  return withEol(test, before);
}

function updateAdapter(before) {
  let adapter = toLf(before);
  adapter = replaceOnce(adapter,
    "const metadata: Part1ImmutableMediaIndexMetadata = Object.freeze({\n  schema: rawIndex.schema,\n  status: rawIndex.status,",
    'if (rawIndex.schema !== "donggrol.p1_immutable_media_index.v1") {\n  throw new Error("part1_immutable_media_index_schema_mismatch");\n}\nif (rawIndex.status !== "provisional-local-not-uploaded") {\n  throw new Error("part1_immutable_media_index_status_mismatch");\n}\n\nconst metadata: Part1ImmutableMediaIndexMetadata = Object.freeze({\n  schema: "donggrol.p1_immutable_media_index.v1",\n  status: "provisional-local-not-uploaded",',
    "adapter-literal-metadata");
  return withEol(adapter, before);
}

const boundaryBody = readFileSync(path.join(TEMPLATE_ROOT, "part1AssetBoundary.ts"), "utf8");
const outputs = [
  { relative: loaderPath, body: loader },
  { relative: targets[1][0], body: updateTest(current.get(targets[1][0]).text) },
  { relative: targets[2][0], body: updateTest(current.get(targets[2][0]).text) },
  { relative: targets[3][0], body: updateAdapter(current.get(targets[3][0]).text) },
  { relative: targets[4][0], body: updateAdapter(current.get(targets[4][0]).text) },
  { relative: newRelative, body: boundaryBody },
].map((row) => ({ ...row, absolute: path.join(ROOT, row.relative), bytes: Buffer.byteLength(row.body), sha256: sha256(Buffer.from(row.body)) }));

const report = {
  schema: "donggrol.p1_immutable_media_index_retry.v1",
  retry_id: "APR-P1-QUEST-STATE-SEMANTIC-FIXTURE-RETRY-004:J02-J03-attributed-retry",
  mode: APPLY ? "apply" : "plan",
  status: APPLY ? "committed-preverification" : "planned",
  exact_change: "dependency-free P1 chapter boundary plus typed validated immutable-index metadata",
  outputs: outputs.map(({ body, absolute, ...row }) => row),
  p2_p4_changed: false,
  writes_performed: false,
  backup_dir: null,
  pass: true,
};

if (APPLY) {
  mkdirSync(BACKUP_PARENT, { recursive: true });
  const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = path.join(BACKUP_PARENT, attemptId);
  assertInside(BACKUP_PARENT, backupDir, "backup-attempt");
  if (existsSync(backupDir)) throw new Error(`backup_exists:${backupDir}`);
  mkdirSync(backupDir, { recursive: false });
  const backedUp = [];
  for (const entry of current.values()) {
    const backup = path.join(backupDir, "files", entry.relative);
    mkdirSync(path.dirname(backup), { recursive: true });
    copyFileSync(entry.absolute, backup);
    const backupBytes = readFileSync(backup);
    if (sha256(backupBytes) !== entry.sha256) throw new Error(`backup_hash_mismatch:${entry.relative}`);
    backedUp.push({ relative: entry.relative, source: entry.absolute, backup, bytes: backupBytes.length, sha256: entry.sha256 });
  }
  const prechangeText = `${JSON.stringify({ schema: "donggrol.p1_immutable_media_index_retry_backup.v1", attempt_id: attemptId, files: backedUp, new_paths: [{ relative: newRelative, existed_before: false }] }, null, 2)}\n`;
  writeFileSync(path.join(backupDir, "prechange-manifest.json"), prechangeText, "utf8");
  for (const output of outputs) {
    mkdirSync(path.dirname(output.absolute), { recursive: true });
    writeFileSync(output.absolute, output.body, "utf8");
  }
  for (const output of outputs) {
    const bytes = readFileSync(output.absolute);
    if (bytes.length !== output.bytes || sha256(bytes) !== output.sha256) throw new Error(`postwrite_mismatch:${output.relative}`);
  }
  report.writes_performed = true;
  report.backup_dir = backupDir;
  report.prechange_manifest_sha256 = sha256(Buffer.from(prechangeText));
  writeFileSync(path.join(backupDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
}

console.log(JSON.stringify(report, null, 2));
