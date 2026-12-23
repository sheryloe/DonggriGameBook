import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const TARGET = resolve(ROOT, "package.json");
const BACKUP_PARENT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-17\p1-toss-locked-stub-qa-registration`;
const EXPECTED_SHA256 = "98a13b82efe84f5a64fb63234cfc90d7ea49d4c3ffcad012562ff6895758cf98";
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes("--confirm-part1-toss-locked-stub-qa-registration");
if (APPLY && !CONFIRMED) {
  throw new Error("missing_confirmation:--confirm-part1-toss-locked-stub-qa-registration");
}

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const rel = relative(ROOT, TARGET);
if (!rel || rel.startsWith("..") || isAbsolute(rel)) throw new Error("target_boundary");
const before = readFileSync(TARGET, "utf8");
const beforeSha256 = sha256(Buffer.from(before));
if (beforeSha256 !== EXPECTED_SHA256) throw new Error(`preimage_drift:${beforeSha256}`);

const guardNeedle = " && npm run qa:part1:immutable-media-index\",";
const guardReplacement = " && npm run qa:part1:immutable-media-index && npm run qa:part1:toss-locked-stub-navigation\",";
const qaNeedle = "    \"qa:part1:immutable-media-index\": \"npx tsx scripts/test-part1-immutable-media-index.ts\",\n";
const qaReplacement = `${qaNeedle}    \"qa:part1:toss-locked-stub-navigation\": \"node scripts/audit-part1-toss-locked-stub-navigation.mjs && node scripts/audit-part1-toss-locked-stub-navigation.mjs --self-test-location-replace\",\n`;
const opsNeedle = "    \"ops:part1:immutable-media-index\": \"scripts\\\\ops-part1-immutable-media-index.bat\",\n";
const opsReplacement = `${opsNeedle}    \"ops:part1:toss-locked-stub-navigation\": \"scripts\\\\ops-part1-toss-locked-stub-navigation.bat\",\n    \"ops:part1:toss-locked-stub-qa-registration\": \"scripts\\\\ops-part1-toss-locked-stub-qa-registration.bat\",\n`;

const replaceExactlyOnce = (value, needle, replacement, label) => {
  const first = value.indexOf(needle);
  if (first < 0 || value.indexOf(needle, first + needle.length) >= 0) throw new Error(`replace_cardinality:${label}`);
  return `${value.slice(0, first)}${replacement}${value.slice(first + needle.length)}`;
};

let after = replaceExactlyOnce(before, guardNeedle, guardReplacement, "content_guard");
after = replaceExactlyOnce(after, qaNeedle, qaReplacement, "qa_command");
after = replaceExactlyOnce(after, opsNeedle, opsReplacement, "ops_commands");
JSON.parse(after);

const report = {
  schema: "donggrol.p1_toss_locked_stub_qa_registration.v1",
  mode: APPLY ? "apply" : "plan",
  status: APPLY ? "committed-preverification" : "planned",
  target: rel.replaceAll("\\", "/"),
  before_sha256: beforeSha256,
  after_sha256: sha256(Buffer.from(after)),
  before_bytes: Buffer.byteLength(before),
  after_bytes: Buffer.byteLength(after),
  backup_dir: null,
  writes_performed: false,
  pass: true,
};

if (APPLY) {
  const attempt = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = join(BACKUP_PARENT, attempt);
  if (existsSync(backupDir)) throw new Error("backup_attempt_exists");
  mkdirSync(backupDir, { recursive: true });
  const backupPath = join(backupDir, "package.json");
  copyFileSync(TARGET, backupPath);
  if (sha256(readFileSync(backupPath)) !== beforeSha256) throw new Error("backup_verification_failed");
  const manifest = {
    schema: "donggrol.p1_toss_locked_stub_qa_registration_backup.v1",
    attempt,
    source: TARGET,
    backup: backupPath,
    bytes: Buffer.byteLength(before),
    sha256: beforeSha256,
  };
  writeFileSync(join(backupDir, "prechange-manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  writeFileSync(TARGET, after, "utf8");
  if (sha256(readFileSync(TARGET)) !== report.after_sha256) throw new Error("postwrite_drift");
  report.backup_dir = backupDir;
  report.writes_performed = true;
  writeFileSync(join(backupDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
}

console.log(JSON.stringify(report, null, 2));
