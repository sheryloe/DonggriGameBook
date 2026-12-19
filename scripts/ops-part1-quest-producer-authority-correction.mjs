import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes("--confirm-part1-quest-producer-authority-correction");
const SELF_TEST = process.argv.includes("--self-test");
const BACKUP_PARENT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-17\p1-quest-producer-authority-correction`;
const AUTHORITY_PATH = resolve(ROOT, "private/content/data/part1.quest-role-authority.json");
const AUDIT_PATH = resolve(ROOT, "scripts/audit-part1-quest-role-authority.mjs");
const EXPECTED = {
  authority: "d32aa02517d4ed5bb316a205a62a0230f4a5d333a0af5f399a599c95dd12e07a",
  audit: "05edc906891659ec406c65f5909afcd4a50f4ffc231e6034a93162b074796b4c",
};
if (APPLY && !CONFIRMED) throw new Error("missing_confirmation:--confirm-part1-quest-producer-authority-correction");
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
function assertInside(parent, child, label) {
  const rel = relative(resolve(parent), resolve(child));
  if (!rel || rel.startsWith("..") || isAbsolute(rel)) throw new Error(`path_boundary:${label}:${child}`);
}
function replaceOnce(text, from, to, label) {
  const first = text.indexOf(from);
  if (first < 0 || text.indexOf(from, first + from.length) >= 0) throw new Error(`replace_cardinality:${label}`);
  return `${text.slice(0, first)}${to}${text.slice(first + from.length)}`;
}
if (SELF_TEST) {
  if (APPLY) throw new Error("self_test_must_not_apply");
  console.log(JSON.stringify({ pass: true, mode: "self-test", mutation: false, confirmation_required: true }, null, 2));
  process.exit(0);
}
for (const [label, path] of [["authority", AUTHORITY_PATH], ["audit", AUDIT_PATH]]) assertInside(ROOT, path, label);
const authorityBytes = readFileSync(AUTHORITY_PATH);
const auditBytes = readFileSync(AUDIT_PATH);
if (sha256(authorityBytes) !== EXPECTED.authority) throw new Error(`preimage_drift:authority:${sha256(authorityBytes)}`);
if (sha256(auditBytes) !== EXPECTED.audit) throw new Error(`preimage_drift:audit:${sha256(auditBytes)}`);

const authority = JSON.parse(authorityBytes.toString("utf8"));
const reportedMissing = authority.known_open_completion_producers;
if (!Array.isArray(reportedMissing) || reportedMissing.length !== 7) throw new Error("historical_finding_inventory_drift");
authority.version = "2026-08-17.2";
authority.claim_boundary = "Role classification and current objective-producer closure only. Failure closure, later reaction, and payoff remain separate F-15 work.";
authority.producer_preflight_history = {
  source: "p1-narrative-system-foundation-audit/report.json",
  reported_missing_count: 7,
  reported_missing: reportedMissing,
  recursive_effect_false_positive_count: 5,
  recursive_effect_false_positives: [
    "qt_ch01_side_access:ch01_patrol_cleared",
    "qt_ch02_side_scout:ch02_flood_patrol_clear",
    "qt_ch03_side_power:ch03_service_clear",
    "qt_ch04_side_rail:ch04_tunnel_clear",
    "qt_ch05_side_signal:ch05_ramp_cleared",
  ],
  corrected_condition_mismatch_count: 2,
  corrected_condition_mismatches: [
    { quest_id: "qt_ch03_side_rescue", before: "flag:ch03_blackout_repair", after: "flag:ch03_rescue_complete" },
    { quest_id: "qt_ch04_side_security", before: "flag:ch04_rail_jam_fixed", after: "item:itm_route_clearance_pangyo>=1" },
  ],
  producer_audit: "qa:part1:quest-objective-producers",
  objective_conditions: 12,
  producer_witnesses: 12,
};
authority.known_open_completion_producers = [];
const authorityAfter = `${JSON.stringify(authority, null, 2)}\n`;

let auditAfter = auditBytes.toString("utf8");
auditAfter = replaceOnce(
  auditAfter,
  '  if ((input.authority.known_open_completion_producers ?? []).length !== 7) failures.push("known_open_completion_producer_count");',
  '  if ((input.authority.known_open_completion_producers ?? []).length !== 0) failures.push("known_open_completion_producer_count");\n  const producerHistory = input.authority.producer_preflight_history;\n  if (producerHistory?.reported_missing_count !== 7 || producerHistory?.reported_missing?.length !== 7) failures.push("producer_history_reported_inventory");\n  if (producerHistory?.recursive_effect_false_positive_count !== 5 || producerHistory?.recursive_effect_false_positives?.length !== 5) failures.push("producer_history_false_positive_inventory");\n  if (producerHistory?.corrected_condition_mismatch_count !== 2 || producerHistory?.corrected_condition_mismatches?.length !== 2) failures.push("producer_history_correction_inventory");\n  if (producerHistory?.objective_conditions !== 12 || producerHistory?.producer_witnesses !== 12) failures.push("producer_history_witness_inventory");',
  "audit-current-and-history-contract",
);
auditAfter = replaceOnce(
  auditAfter,
  '  known_open_completion_producers: authority.known_open_completion_producers.length,',
  '  known_open_completion_producers: authority.known_open_completion_producers.length,\n  producer_preflight_history: { reported: authority.producer_preflight_history.reported_missing_count, recursive_effect_false_positives: authority.producer_preflight_history.recursive_effect_false_positive_count, corrected_condition_mismatches: authority.producer_preflight_history.corrected_condition_mismatch_count, producer_witnesses: authority.producer_preflight_history.producer_witnesses },',
  "audit-report-history",
);
const outputs = [
  { key: "authority", path: AUTHORITY_PATH, relative: "private/content/data/part1.quest-role-authority.json", bytes: Buffer.from(authorityAfter) },
  { key: "audit", path: AUDIT_PATH, relative: "scripts/audit-part1-quest-role-authority.mjs", bytes: Buffer.from(auditAfter) },
].map((row) => ({ ...row, size: row.bytes.length, sha256: sha256(row.bytes) }));
const report = { schema: "donggrol.p1_quest_producer_authority_correction.v1", approval_id: "APR-P1-QUEST-PRODUCER-AUTHORITY-CORRECTION-001", mode: APPLY ? "apply" : "plan", status: APPLY ? "committed-preverification" : "planned", historical_reported: 7, audit_false_positives: 5, corrected_mismatches: 2, current_open: 0, outputs: outputs.map(({ path, bytes, ...row }) => row), writes_performed: false, backup_dir: null, player_visible_copy_changed: false, quest_ids_changed: false, p2_p4_changed: false, pass: true };
if (APPLY) {
  mkdirSync(BACKUP_PARENT, { recursive: true });
  const attempt = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = join(BACKUP_PARENT, attempt);
  assertInside(BACKUP_PARENT, backupDir, "attempt");
  if (existsSync(backupDir)) throw new Error(`attempt_exists:${backupDir}`);
  mkdirSync(backupDir, { recursive: false });
  const manifest = { schema: "donggrol.p1_quest_producer_authority_correction_backup.v1", generated_at: new Date().toISOString(), files: [] };
  for (const output of outputs) {
    const backup = resolve(backupDir, output.relative);
    assertInside(backupDir, backup, output.relative);
    mkdirSync(dirname(backup), { recursive: true });
    copyFileSync(output.path, backup);
    const copied = readFileSync(backup);
    if (sha256(copied) !== EXPECTED[output.key]) throw new Error(`backup_verification:${output.key}`);
    manifest.files.push({ source: output.path, backup, bytes: copied.length, sha256: EXPECTED[output.key] });
  }
  writeFileSync(join(backupDir, "prechange-manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  for (const output of outputs) writeFileSync(output.path, output.bytes);
  for (const output of outputs) {
    const current = readFileSync(output.path);
    if (current.length !== output.size || sha256(current) !== output.sha256) throw new Error(`postwrite_drift:${output.key}`);
  }
  report.writes_performed = true;
  report.backup_dir = backupDir;
  writeFileSync(join(backupDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
}
console.log(JSON.stringify(report, null, 2));
