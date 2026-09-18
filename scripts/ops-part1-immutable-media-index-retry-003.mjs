import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BACKUP_PARENT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-17\p1-immutable-media-index-retry-003`;
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes("--confirm-part1-immutable-media-index-retry-003");
const sha256 = (value) => createHash("sha256").update(value).digest("hex");

if (APPLY && !CONFIRMED) throw new Error("missing_confirmation:--confirm-part1-immutable-media-index-retry-003");

const targets = [
  ["scripts/test-part1-immutable-media-index.ts", "2543d4bbf0e7d46de1a87c7e9075b0996b331e8d67a47f8c73d5c76780f3df14"],
  ["scripts/templates/part1-immutable-media-index/test-part1-immutable-media-index.ts", "2543d4bbf0e7d46de1a87c7e9075b0996b331e8d67a47f8c73d5c76780f3df14"],
  ["scripts/ops-part1-immutable-media-index-retry-002.mjs", "b3bc33c262c08e01182449a07986c228d4a45f8842ac8a04a39ef0e319f31d65"],
];

function assertInside(parent, child, label) {
  const relative = path.relative(path.resolve(parent), path.resolve(child));
  if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) throw new Error(`path_boundary:${label}:${child}`);
}

const current = [];
for (const [relative, expected] of targets) {
  const absolute = path.join(ROOT, relative);
  assertInside(ROOT, absolute, relative);
  const bytes = readFileSync(absolute);
  const actual = sha256(bytes);
  if (actual !== expected) throw new Error(`preimage_drift:${relative}:${actual}`);
  const text = bytes.toString("utf8");
  const matches = text.match(/\+\);/gu) ?? [];
  if (matches.length !== 1) throw new Error(`literal_cardinality:${relative}:${matches.length}`);
  const body = text.replace("+);", ");");
  current.push({ relative, absolute, bytes, preimageSha256: actual, body, outputBytes: Buffer.byteLength(body), outputSha256: sha256(Buffer.from(body)) });
}

const report = {
  schema: "donggrol.p1_immutable_media_index_retry.v1",
  retry_id: "APR-P1-QUEST-STATE-SEMANTIC-FIXTURE-RETRY-003:J02-J03-attributed-retry",
  mode: APPLY ? "apply" : "plan",
  status: APPLY ? "committed-preverification" : "planned",
  exact_change: "one accidental literal +); to ); in each of live fixture, template, and retry-002 generator",
  outputs: current.map(({ body, bytes, absolute, ...row }) => row),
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
  for (const entry of current) {
    const backup = path.join(backupDir, "files", entry.relative);
    mkdirSync(path.dirname(backup), { recursive: true });
    copyFileSync(entry.absolute, backup);
    const backupBytes = readFileSync(backup);
    if (sha256(backupBytes) !== entry.preimageSha256) throw new Error(`backup_hash_mismatch:${entry.relative}`);
    backedUp.push({ relative: entry.relative, source: entry.absolute, backup, bytes: backupBytes.length, sha256: entry.preimageSha256 });
  }
  const prechangeText = `${JSON.stringify({ schema: "donggrol.p1_immutable_media_index_retry_backup.v1", attempt_id: attemptId, files: backedUp }, null, 2)}\n`;
  writeFileSync(path.join(backupDir, "prechange-manifest.json"), prechangeText, "utf8");
  for (const entry of current) writeFileSync(entry.absolute, entry.body, "utf8");
  for (const entry of current) {
    const output = readFileSync(entry.absolute);
    if (output.length !== entry.outputBytes || sha256(output) !== entry.outputSha256) throw new Error(`postwrite_mismatch:${entry.relative}`);
  }
  report.writes_performed = true;
  report.backup_dir = backupDir;
  report.prechange_manifest_sha256 = sha256(Buffer.from(prechangeText));
  writeFileSync(path.join(backupDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
}

console.log(JSON.stringify(report, null, 2));
