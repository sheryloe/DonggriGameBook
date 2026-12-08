import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes("--confirm-part1-quest-role-authority");
const SELF_TEST = process.argv.includes("--self-test");
const BACKUP_PARENT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-17\p1-quest-role-authority`;
const PACKAGE_PATH = resolve(ROOT, "package.json");
const AUTHORITY_PATH = resolve(ROOT, "private/content/data/part1.quest-role-authority.json");
const EXPECTED_PACKAGE_SHA256 = "29843033891f0d650b331181263ec44553f293288f2fee4127e957a1a5747e71";

if (APPLY && !CONFIRMED) throw new Error("missing_confirmation:--confirm-part1-quest-role-authority");

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
function assertInside(parent, child, label) {
  const rel = relative(resolve(parent), resolve(child));
  if (!rel || rel.startsWith("..") || isAbsolute(rel)) throw new Error(`path_boundary:${label}:${child}`);
}

const authority = {
  schema: "donggrol.part1.quest_role_authority.v1",
  version: "2026-08-17.1",
  decision_id: "DEC-P1-QUEST-CLASSIFICATION-001",
  decision: "keep_all_22_side_quests",
  claim_boundary: "Role classification only. Completion producers, failure closure, later reaction, and payoff remain separate F-15 work.",
  inventory: { all_quests: 27, main: 5, side: 22, primary_narrative_side_tracks: 10, bounded_objective_quests: 12 },
  role_definitions: {
    primary_narrative_side_track: "Two chapter-level side tracks that carry the chapter's evidence or obligation spine and are completed from authored objective conditions.",
    bounded_objective_quest: "A narrower optional promise with an explicit entry event and completion event; it must not replace either primary narrative track.",
  },
  primary_narrative_side_tracks: [
    "qt_ch01_side_access", "qt_ch01_side_signal",
    "qt_ch02_side_scout", "qt_ch02_side_diagnose",
    "qt_ch03_side_power", "qt_ch03_side_rescue",
    "qt_ch04_side_rail", "qt_ch04_side_security",
    "qt_ch05_side_signal", "qt_ch05_side_containment",
  ],
  bounded_objective_quests: [
    "qt_ch01_writer", "qt_ch01_cache",
    "qt_ch02_scan", "qt_ch02_sluice", "qt_ch02_scavenge",
    "qt_ch03_power", "qt_ch03_rescue", "qt_ch03_scavenge",
    "qt_ch04_vendor", "qt_ch04_cache",
    "qt_ch05_scan", "qt_ch05_relay",
  ],
  known_open_completion_producers: [
    "qt_ch01_side_access:ch01_patrol_cleared",
    "qt_ch02_side_scout:ch02_flood_patrol_clear",
    "qt_ch03_side_power:ch03_service_clear",
    "qt_ch03_side_rescue:ch03_blackout_repair",
    "qt_ch04_side_rail:ch04_tunnel_clear",
    "qt_ch04_side_security:ch04_rail_jam_fixed",
    "qt_ch05_side_signal:ch05_ramp_cleared",
  ],
};

if (SELF_TEST) {
  if (APPLY) throw new Error("self_test_must_not_apply");
  console.log(JSON.stringify({ pass: true, mode: "self-test", mutation: false, confirmation_required: true }, null, 2));
  process.exit(0);
}

assertInside(ROOT, PACKAGE_PATH, "package");
assertInside(ROOT, AUTHORITY_PATH, "authority");
const packageBytes = readFileSync(PACKAGE_PATH);
const currentPackageSha = sha256(packageBytes);
if (currentPackageSha !== EXPECTED_PACKAGE_SHA256) throw new Error(`package_preimage_drift:${currentPackageSha}`);
if (existsSync(AUTHORITY_PATH)) throw new Error("authority_path_already_exists");

const packageJson = JSON.parse(packageBytes.toString("utf8"));
for (const name of ["ops:part1:quest-role-authority", "qa:part1:quest-role-authority", "qa:part1:quest-role-authority-negative"]) {
  if (packageJson.scripts[name]) throw new Error(`package_script_already_exists:${name}`);
}
packageJson.scripts["ops:part1:quest-role-authority"] = "scripts\\ops-part1-quest-role-authority.bat";
packageJson.scripts["qa:part1:quest-role-authority"] = "node scripts/audit-part1-quest-role-authority.mjs";
packageJson.scripts["qa:part1:quest-role-authority-negative"] = "node scripts/audit-part1-quest-role-authority.mjs --self-test-missing-role && node scripts/audit-part1-quest-role-authority.mjs --self-test-overlap && node scripts/audit-part1-quest-role-authority.mjs --self-test-source-drift && node scripts/audit-part1-quest-role-authority.mjs --self-test-runtime-drift";
if (!packageJson.scripts["qa:part1:content-guard"].includes("qa:part1:quest-role-authority")) packageJson.scripts["qa:part1:content-guard"] += " && npm run qa:part1:quest-role-authority";

const packageAfter = `${JSON.stringify(packageJson, null, 2)}\n`;
const authorityAfter = `${JSON.stringify(authority, null, 2)}\n`;
const outputs = [
  { path: PACKAGE_PATH, relative: "package.json", existed_before: true, bytes: Buffer.byteLength(packageAfter), sha256: sha256(Buffer.from(packageAfter)) },
  { path: AUTHORITY_PATH, relative: "private/content/data/part1.quest-role-authority.json", existed_before: false, bytes: Buffer.byteLength(authorityAfter), sha256: sha256(Buffer.from(authorityAfter)) },
];
const report = {
  schema: "donggrol.p1_quest_role_authority_operation.v1",
  mode: APPLY ? "apply" : "plan",
  status: APPLY ? "committed-preverification" : "planned",
  package_preimage_sha256: currentPackageSha,
  outputs: outputs.map(({ path, ...row }) => row),
  writes_performed: false,
  backup_dir: null,
  quest_ids_changed: false,
  p2_p4_changed: false,
  pass: true,
};

if (APPLY) {
  mkdirSync(BACKUP_PARENT, { recursive: true });
  const attempt = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = join(BACKUP_PARENT, attempt);
  assertInside(BACKUP_PARENT, backupDir, "backup");
  if (existsSync(backupDir)) throw new Error(`backup_attempt_exists:${backupDir}`);
  mkdirSync(backupDir, { recursive: false });
  const packageBackup = join(backupDir, "package.json");
  copyFileSync(PACKAGE_PATH, packageBackup);
  if (sha256(readFileSync(packageBackup)) !== currentPackageSha) throw new Error("backup_verification_failed");
  writeFileSync(join(backupDir, "prechange-manifest.json"), `${JSON.stringify({
    schema: "donggrol.p1_quest_role_authority_backup.v1",
    generated_at: new Date().toISOString(),
    existing: [{ source: PACKAGE_PATH, backup: packageBackup, bytes: packageBytes.length, sha256: currentPackageSha }],
    new_paths: [{ path: AUTHORITY_PATH, existed_before: false }],
  }, null, 2)}\n`, "utf8");
  writeFileSync(PACKAGE_PATH, packageAfter, "utf8");
  writeFileSync(AUTHORITY_PATH, authorityAfter, "utf8");
  for (const output of outputs) {
    const current = readFileSync(output.path);
    if (current.length !== output.bytes || sha256(current) !== output.sha256) throw new Error(`postwrite_drift:${output.relative}`);
  }
  report.writes_performed = true;
  report.backup_dir = backupDir;
  writeFileSync(join(backupDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
}

console.log(JSON.stringify(report, null, 2));
