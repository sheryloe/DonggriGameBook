#!/usr/bin/env node
// Re-derive private/content/data/part1.combat-reward-authority.json with the lib's own builder after a content export
// (APR-DGB-P1-9500-003). The 2026-08-17 ops script is a one-shot with frozen preimages, so it cannot re-run; this
// helper writes exactly what buildCombatRewardAuthority() computes (same stableJson serialisation) and nothing else.
//
//   node scripts/refresh-part1-combat-reward-authority.mjs --plan
//   node scripts/refresh-part1-combat-reward-authority.mjs --apply --confirm-part1-combat-reward-authority-refresh \
//        --plan-digest=<sha256> --attempt-id=<YYYYMMDDTHHMMSSmmmZ-xxxxxxxx>

import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { AUTHORITY_PATH, ROOT, buildCombatRewardAuthority, stableJson } from "./part1-combat-reward-authority-lib.mjs";

const APPROVAL = "APR-DGB-P1-9500-003";
const CONFIRM = "--confirm-part1-combat-reward-authority-refresh";
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-09-05\p1-9500-combat-reward-authority`;
const argv = process.argv.slice(2);
const args = new Set(argv);
const planMode = args.has("--plan");
const applyMode = args.has("--apply");
const confirmed = args.has(CONFIRM);
const valueArg = (prefix) => argv.find((arg) => arg.startsWith(prefix))?.slice(prefix.length) ?? null;
const suppliedDigest = valueArg("--plan-digest=");
const suppliedAttempt = valueArg("--attempt-id=");
for (const arg of argv) if (!["--plan", "--apply", CONFIRM].includes(arg) && !arg.startsWith("--plan-digest=") && !arg.startsWith("--attempt-id=")) throw new Error(`unknown_argument:${arg}`);
if (planMode === applyMode) throw new Error("exactly_one_mode_required");
if (confirmed && !applyMode) throw new Error("confirmation_without_apply");
if (applyMode && (!confirmed || !suppliedDigest || !suppliedAttempt)) throw new Error(`apply_requires:${CONFIRM},--plan-digest,--attempt-id`);
const sha = (value) => createHash("sha256").update(value).digest("hex");
const attemptId = suppliedAttempt ?? `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
if (!/^[0-9]{8}T[0-9]{9}Z-[0-9a-f]{8}$/u.test(attemptId)) throw new Error(`invalid_attempt_id:${attemptId}`);

const target = path.resolve(ROOT, AUTHORITY_PATH);
const before = fs.readFileSync(target);
const current = JSON.parse(before.toString("utf8"));
const next = buildCombatRewardAuthority();
const after = Buffer.from(stableJson(next), "utf8");
if (before.equals(after)) throw new Error("already_current:no_write_needed");
// only bindings may move: battles/inventory/claim boundary/version must be identical
const strip = (a) => { const { authority_projection_sha256, source_bindings, ...rest } = a; return JSON.stringify(rest); };
if (strip(current) !== strip(next)) throw new Error("combat_payload_changed:refusing_to_write_beyond_bindings");
const planContract = { approval: APPROVAL, target: AUTHORITY_PATH, before_sha256: sha(before), after_sha256: sha(after), before_bindings: current.source_bindings, after_bindings: next.source_bindings, before_projection: current.authority_projection_sha256, after_projection: next.authority_projection_sha256 };
const planDigest = sha(Buffer.from(JSON.stringify(planContract)));
if (applyMode && suppliedDigest !== planDigest) throw new Error(`plan_digest_mismatch:${planDigest}`);
const report = { schema: "donggrol.p1_combat_reward_authority_refresh.v1", mode: planMode ? "plan" : "apply", status: planMode ? "planned" : "prebackup", plan_digest: planDigest, attempt_id: attemptId, ...planContract, writes_performed: false, recovery: null, required_apply_flags: ["--apply", CONFIRM, `--plan-digest=${planDigest}`, `--attempt-id=${attemptId}`] };
if (applyMode) {
  const backupDir = path.join(BACKUP_ROOT, attemptId);
  if (fs.existsSync(backupDir)) throw new Error(`backup_attempt_exists:${backupDir}`);
  const backupPath = path.join(backupDir, "files", AUTHORITY_PATH);
  fs.mkdirSync(path.dirname(backupPath), { recursive: true });
  fs.copyFileSync(target, backupPath);
  if (!fs.readFileSync(backupPath).equals(before)) throw new Error("backup_readback_mismatch");
  const manifestBody = Buffer.from(`${JSON.stringify({ schema: "donggrol.p1_combat_reward_authority_backup.v1", approval: APPROVAL, attempt_id: attemptId, created_at_utc: new Date().toISOString(), plan_digest: planDigest, files: [{ relative: AUTHORITY_PATH, backup: backupPath, bytes: before.length, sha256: sha(before) }] }, null, 2)}\n`);
  fs.writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifestBody);
  if (!fs.readFileSync(target).equals(before)) throw new Error("target_cas_drift_after_backup");
  const temporary = `${target}.combat-${attemptId}.tmp`;
  fs.writeFileSync(temporary, after);
  if (!fs.readFileSync(temporary).equals(after)) throw new Error("temporary_readback_mismatch");
  fs.renameSync(temporary, target);
  if (!fs.readFileSync(target).equals(after)) throw new Error(`target_readback_mismatch:recover_from=${backupDir}`);
  report.status = "committed-preverification"; report.writes_performed = true; report.recovery = { attempt_id: attemptId, backup_dir: backupDir, prechange_manifest_sha256: sha(manifestBody) };
  fs.writeFileSync(path.join(backupDir, "apply-result.json"), `${JSON.stringify(report, null, 2)}\n`);
}
console.log(JSON.stringify(report, null, 2));
