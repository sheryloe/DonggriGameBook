import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { AUTHORITY_PATH, ROOT, buildCombatRewardAuthority, sha256, stableJson, validateCombatRewardAuthority } from "./part1-combat-reward-authority-lib.mjs";

const apply = process.argv.includes("--apply");
const confirmed = process.argv.includes("--confirm-step14-combat-reward-authority");
if (confirmed && !apply) throw new Error("confirmation_without_apply");
const target = path.resolve(ROOT, AUTHORITY_PATH);
const before = fs.readFileSync(target);
const expected = buildCombatRewardAuthority();
const payload = { ...expected };
delete payload.authority_projection_sha256;
expected.authority_projection_sha256 = sha256(JSON.stringify(payload));
const after = Buffer.from(stableJson(expected));
const report = {
  schema: "donggrol.p1_step14_combat_reward_authority_refresh.v1",
  mode: apply ? "apply" : "plan",
  status: apply ? "committed-preverification" : "planned",
  target: { absolute: target, before_bytes: before.length, before_sha256: sha256(before), after_bytes: after.length, after_sha256: sha256(after) },
  writes_performed: false,
  recovery: null,
};
if (apply) {
  if (!confirmed) throw new Error("missing_confirmation:--confirm-step14-combat-reward-authority");
  const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = path.join(String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-09-01\p1-9500-step14-combat-reward-authority`, attemptId);
  fs.mkdirSync(backupDir, { recursive: true });
  const backup = path.join(backupDir, path.basename(target));
  fs.copyFileSync(target, backup);
  if (sha256(fs.readFileSync(backup)) !== sha256(before)) throw new Error("backup_readback_mismatch");
  fs.writeFileSync(target, after);
  const validation = validateCombatRewardAuthority(JSON.parse(after.toString("utf8")));
  if (!validation.pass) throw new Error(`postwrite_validation_failed:${validation.failures.join(",")}`);
  report.status = "terminal-verified";
  report.writes_performed = true;
  report.recovery = { attempt_id: attemptId, backup_dir: backupDir, backup_sha256: sha256(before) };
  fs.writeFileSync(path.join(backupDir, "result.json"), Buffer.from(stableJson(report)));
}
console.log(JSON.stringify(report, null, 2));
