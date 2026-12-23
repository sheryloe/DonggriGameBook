import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BACKUP_PARENT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-17\p1-immutable-media-index-retry-002`;
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes("--confirm-part1-immutable-media-index-retry-002");
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const toLf = (value) => value.replace(/\r\n/gu, "\n");
const withEol = (value, before) => before.includes("\r\n") ? value.replace(/\n/gu, "\r\n") : value;

if (APPLY && !CONFIRMED) throw new Error("missing_confirmation:--confirm-part1-immutable-media-index-retry-002");

const targets = [
  ["apps/part1/src/loaders/contentLoader.ts", "1768fab287060348a7fc8a5f89766ca1cf9d4531e8dffec9e3cac9c1689608a4"],
  ["scripts/test-part1-immutable-media-index.ts", "b8f666cd727200f06ad185426b58f803e363419f9b86e08de8b530a8d114a4a4"],
  ["scripts/templates/part1-immutable-media-index/test-part1-immutable-media-index.ts", "b8f666cd727200f06ad185426b58f803e363419f9b86e08de8b530a8d114a4a4"],
];

function replaceOnce(value, before, after, label) {
  const first = value.indexOf(before);
  if (first < 0 || value.indexOf(before, first + before.length) >= 0) throw new Error(`replace_cardinality:${label}`);
  return `${value.slice(0, first)}${after}${value.slice(first + before.length)}`;
}

function assertInside(parent, child, label) {
  const relative = path.relative(path.resolve(parent), path.resolve(child));
  if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) throw new Error(`path_boundary:${label}:${child}`);
}

const current = new Map();
for (const [relative, expected] of targets) {
  const absolute = path.join(ROOT, relative);
  assertInside(ROOT, absolute, relative);
  const bytes = readFileSync(absolute);
  const actual = sha256(bytes);
  if (actual !== expected) throw new Error(`preimage_drift:${relative}:${actual}`);
  current.set(relative, { absolute, relative, bytes, text: bytes.toString("utf8"), sha256: actual });
}

const loaderPath = targets[0][0];
const loaderBefore = current.get(loaderPath).text;
let loader = toLf(loaderBefore);
loader = replaceOnce(loader,
  "class ContentLoader {",
  "export function isPart1AssetChapter(chapterId: string | null | undefined): boolean {\n  return /^CH0[1-5]$/u.test(String(chapterId ?? \"\"));\n}\n\nclass ContentLoader {",
  "part1-chapter-predicate");
loader = replaceOnce(loader,
  "    this.knownArtKeys = new Set(manifest.known_art_keys ?? []);\n\n    for (const mapping of manifest.mappings ?? []) {\n      if (!mapping.runtime_art_key || !mapping.art_key_final) {",
  "    this.knownArtKeys.clear();\n\n    for (const mapping of manifest.mappings ?? []) {\n      if (!isPart1AssetChapter(mapping.chapter_id)) {\n        continue;\n      }\n      if (!mapping.runtime_art_key || !mapping.art_key_final) {",
  "p1-only-manifest-index");
loader = withEol(loader, loaderBefore);

function updateTest(before) {
  let test = toLf(before);
  test = replaceOnce(test,
    'import { resolvePart1AssetUrl } from "../packages/app-runtime/src/assets/part1AssetBaseUrl";',
    'import { resolvePart1AssetUrl } from "../packages/app-runtime/src/assets/part1AssetBaseUrl";\nimport { isPart1AssetChapter } from "../apps/part1/src/loaders/contentLoader";',
    "test-loader-import");
  test = replaceOnce(test,
    "const p1Mappings = aliasManifest.mappings.filter((row: { chapter_id?: string }) => /^CH0[1-5]$/u.test(row.chapter_id ?? \"\"));",
    "const p1Mappings = aliasManifest.mappings.filter((row: { chapter_id?: string }) => isPart1AssetChapter(row.chapter_id));",
    "test-predicate-use");
  test = replaceOnce(test,
    "for (const row of p1Mappings) {\n  assert.ok(String(row.filename_target ?? \"\").trim(), `missing filename_target:${row.runtime_art_key}`);\n  assertPart1ImmutableMediaPath(`/generated/images/${row.filename_target}`);\n}\n",
    "for (const row of p1Mappings) {\n  assert.ok(String(row.filename_target ?? \"\").trim(), `missing filename_target:${row.runtime_art_key}`);\n  assertPart1ImmutableMediaPath(`/generated/images/${row.filename_target}`);\n}\nassert.equal(isPart1AssetChapter(\"CH01\"), true);\nassert.equal(isPart1AssetChapter(\"CH05\"), true);\nassert.equal(isPart1AssetChapter(\"CH06\"), false);\nassert.equal(isPart1AssetChapter(\"CH20\"), false);\nconst ch20PoisonMapping = aliasManifest.mappings.find((row: { chapter_id?: string; filename_target?: string }) =>\n  row.chapter_id === \"CH20\" && row.filename_target === \"portrait_npc_cha_munsik_ch20_anchor_v01.webp\");\nassert.ok(ch20PoisonMapping, \"missing CH20 negative fixture\");\nassert.throws(\n  () => assertPart1ImmutableMediaPath(`/generated/images/${ch20PoisonMapping.filename_target}`),\n  /part1_media_not_in_immutable_index/u,\n);\n",
    "test-ch20-negative-fixture");
  test = replaceOnce(test, "  negative_fixtures: 6,", "  negative_fixtures: 7,", "test-negative-count");
  return withEol(test, before);
}

const outputs = [
  { relative: loaderPath, body: loader },
  { relative: targets[1][0], body: updateTest(current.get(targets[1][0]).text) },
  { relative: targets[2][0], body: updateTest(current.get(targets[2][0]).text) },
].map((row) => ({ ...row, absolute: path.join(ROOT, row.relative), bytes: Buffer.byteLength(row.body), sha256: sha256(Buffer.from(row.body)) }));

const report = {
  schema: "donggrol.p1_immutable_media_index_retry.v1",
  retry_id: "APR-P1-QUEST-STATE-SEMANTIC-FIXTURE-RETRY-002:J02-J03-attributed-retry",
  mode: APPLY ? "apply" : "plan",
  status: APPLY ? "committed-preverification" : "planned",
  cause: "all-parts art manifest polluted P1 global fallback with CH20 mapping",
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
  const prechangeText = `${JSON.stringify({ schema: "donggrol.p1_immutable_media_index_retry_backup.v1", attempt_id: attemptId, files: backedUp }, null, 2)}\n`;
  writeFileSync(path.join(backupDir, "prechange-manifest.json"), prechangeText, "utf8");
  for (const output of outputs) writeFileSync(output.absolute, output.body, "utf8");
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
