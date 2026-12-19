import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes("--confirm-part1-dramatic-spine");
const SELF_TEST = process.argv.includes("--self-test");
const BACKUP_PARENT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-15\p1-dramatic-spine`;
const PACKAGE_PATH = resolve(ROOT, "package.json");
const AUTHORITY_PATH = resolve(ROOT, "private/content/data/part1.dramatic-spine.json");
const EXPECTED_PACKAGE_SHA256 = "294bea92cfc810e9b04e3f5ed13d9f2627bfa149df5af7adf78d69f4e0538bc6";

if (APPLY && !CONFIRMED) throw new Error("missing_confirmation:--confirm-part1-dramatic-spine");

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
function assertInside(parent, child, label) {
  const rel = relative(resolve(parent), resolve(child));
  if (!rel || rel.startsWith("..") || isAbsolute(rel)) throw new Error(`path_boundary:${label}:${child}`);
}

const authority = {
  schema: "donggrol.part1.dramatic_spine.v1",
  version: "2026-08-15.1",
  claim_boundary: "Source/runtime reachability and same-chapter state-derived receipt payoff only. Human review and cross-chapter consumption require separate evidence.",
  stages: ["entry_goal", "pressure", "reversal", "pivotal_choice", "climax", "aftermath"],
  chapters: [
    {
      chapter_id: "CH01",
      stages: [
        ["entry_goal", "EV_CH01_BRIEFING"], ["pressure", "EV_CH01_APPROACH"],
        ["reversal", "EV_CH01_ARCHIVE_DECISION"], ["pivotal_choice", "EV_CH01_ROOFTOP_SIGNAL"],
        ["climax", "EV_CH01_BOSS_BROADCAST"], ["aftermath", "EV_CH01_EXTRACTION"],
      ].map(([stage, event_id]) => ({ stage, event_id })),
      seed_payoff: { state_ref: "flag:ch01_archive_opened", producer_event_id: "EV_CH01_ARCHIVE_DECISION", receipt_marker: "flags.ch01_archive_opened" },
    },
    {
      chapter_id: "CH02",
      stages: [
        ["entry_goal", "EV_CH02_ENTRY"], ["pressure", "EV_CH02_MARKET_SWEEP"],
        ["reversal", "EV_CH02_BLACKMARKET_LEDGER"], ["pivotal_choice", "EV_CH02_PIER_BARGAIN"],
        ["climax", "EV_CH02_SLUICE_BOSS"], ["aftermath", "EV_CH02_EXTRACTION"],
      ].map(([stage, event_id]) => ({ stage, event_id })),
      seed_payoff: { state_ref: "flag:ch02_gate_opened", producer_event_id: "EV_CH02_SLUICE_BOSS", receipt_marker: "flags.ch02_gate_opened" },
    },
    {
      chapter_id: "CH03",
      stages: [
        ["entry_goal", "EV_CH03_ENTRY"], ["pressure", "EV_CH03_BASEMENT_MEET"],
        ["reversal", "EV_CH03_POWER_ROUTING"], ["pivotal_choice", "EV_CH03_SKYBRIDGE"],
        ["climax", "EV_CH03_BOSS_GARDEN"], ["aftermath", "EV_CH03_EXTRACTION"],
      ].map(([stage, event_id]) => ({ stage, event_id })),
      seed_payoff: { state_ref: "flag:ch03_power_to_upper", producer_event_id: "EV_CH03_POWER_ROUTING", receipt_marker: "flags.ch03_power_to_upper" },
    },
    {
      chapter_id: "CH04",
      stages: [
        ["entry_goal", "EV_CH04_ENTRY"], ["pressure", "EV_CH04_COLD_ALLOC"],
        ["reversal", "EV_CH04_SECURITY_BADGES"], ["pivotal_choice", "EV_CH04_LINE_DECISION"],
        ["climax", "EV_CH04_BOSS_PICKER"], ["aftermath", "EV_CH04_EXTRACTION"],
      ].map(([stage, event_id]) => ({ stage, event_id })),
      seed_payoff: { state_ref: "flag:ch04_med_to_locals", producer_event_id: "EV_CH04_COLD_ALLOC", receipt_marker: "flags.ch04_med_to_locals" },
    },
    {
      chapter_id: "CH05",
      stages: [
        ["entry_goal", "EV_CH05_ENTRY"], ["pressure", "EV_CH05_LOBBY_MAPPING"],
        ["reversal", "EV_CH05_KIM_ARA"], ["pivotal_choice", "EV_CH05_DATA_ACCESS"],
        ["climax", "EV_CH05_BOSS_LINES"], ["aftermath", "EV_CH05_EXTRACTION"],
      ].map(([stage, event_id]) => ({ stage, event_id })),
      seed_payoff: { state_ref: "flag:ch05_data_broadcasted", producer_event_id: "EV_CH05_DATA_ACCESS", receipt_marker: "flags.ch05_data_broadcasted" },
    },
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
for (const name of ["ops:part1:dramatic-spine", "qa:part1:dramatic-spine", "qa:part1:dramatic-spine-negative"]) {
  if (packageJson.scripts[name]) throw new Error(`package_script_already_exists:${name}`);
}
packageJson.scripts["ops:part1:dramatic-spine"] = "scripts\\ops-part1-dramatic-spine.bat";
packageJson.scripts["qa:part1:dramatic-spine"] = "node scripts/audit-part1-dramatic-spine.mjs";
packageJson.scripts["qa:part1:dramatic-spine-negative"] = "node scripts/audit-part1-dramatic-spine.mjs --self-test-missing-row && node scripts/audit-part1-dramatic-spine.mjs --self-test-unknown-event && node scripts/audit-part1-dramatic-spine.mjs --self-test-wrong-order && node scripts/audit-part1-dramatic-spine.mjs --self-test-missing-payoff-marker && node scripts/audit-part1-dramatic-spine.mjs --self-test-runtime-drift";
if (!packageJson.scripts["qa:part1:content-guard"].includes("qa:part1:dramatic-spine")) packageJson.scripts["qa:part1:content-guard"] += " && npm run qa:part1:dramatic-spine";

const packageAfter = `${JSON.stringify(packageJson, null, 2)}\n`;
const authorityAfter = `${JSON.stringify(authority, null, 2)}\n`;
const outputs = [
  { path: PACKAGE_PATH, relative: "package.json", existed_before: true, bytes: Buffer.byteLength(packageAfter), sha256: sha256(Buffer.from(packageAfter)) },
  { path: AUTHORITY_PATH, relative: "private/content/data/part1.dramatic-spine.json", existed_before: false, bytes: Buffer.byteLength(authorityAfter), sha256: sha256(Buffer.from(authorityAfter)) },
];
const report = {
  schema: "donggrol.p1_dramatic_spine_operation.v1", mode: APPLY ? "apply" : "plan",
  status: APPLY ? "committed-preverification" : "planned", rows: 30, chapters: 5,
  package_preimage_sha256: currentPackageSha, outputs: outputs.map(({ path, ...row }) => row),
  writes_performed: false, backup_dir: null, p1_authored_content_changed: false, p2_p4_changed: false, pass: true,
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
  const manifest = {
    schema: "donggrol.p1_dramatic_spine_backup.v1", generated_at: new Date().toISOString(),
    existing: [{ source: PACKAGE_PATH, backup: packageBackup, bytes: packageBytes.length, sha256: currentPackageSha }],
    new_paths: [{ path: AUTHORITY_PATH, existed_before: false }],
  };
  writeFileSync(join(backupDir, "prechange-manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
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
