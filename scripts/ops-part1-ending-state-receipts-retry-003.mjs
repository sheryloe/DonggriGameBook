#!/usr/bin/env node

import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const APPLY = process.argv.includes("--apply");
const CONFIRM = process.argv.includes("--confirm-part1-ending-state-receipts-retry-003");
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-ending-state-receipts-retry-003";
const target = "apps/part1/src/utils/endingReceipt.ts";
const template = "scripts/templates/p1-ending-state-receipt/endingReceipt.ts";
const read = (relative) => readFileSync(path.resolve(ROOT, relative));
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const before = read(target);
const after = read(template);
const report = {
  schema: "donggrol.p1_ending_state_receipt_retry_003.v1",
  approval: "APR-P1-LOCAL-CONTINUATION-002",
  cause: "readonly tuple alternatives were assigned to a mutable string array type",
  mode: APPLY ? "apply" : "plan",
  status: APPLY ? "committed-preverification" : "planned",
  target,
  before_sha256: sha256(before),
  after_sha256: sha256(after),
  changed: !before.equals(after),
  required_apply_flags: ["--apply", "--confirm-part1-ending-state-receipts-retry-003"],
  excluded: ["content mutation", "P2-P4 mutation", "TTS", "media", "git", "delete", "deploy"],
  writes_performed: false,
  recovery: null,
};

if (APPLY) {
  if (!CONFIRM) throw new Error("missing_confirmation:--confirm-part1-ending-state-receipts-retry-003");
  const id = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = path.join(BACKUP_ROOT, id);
  if (existsSync(backupDir)) throw new Error(`backup_exists:${backupDir}`);
  mkdirSync(path.join(backupDir, "files", path.dirname(target)), { recursive: true });
  copyFileSync(path.resolve(ROOT, target), path.join(backupDir, "files", target));
  const copied = readFileSync(path.join(backupDir, "files", target));
  if (sha256(copied) !== report.before_sha256) throw new Error("backup_readback");
  const manifest = `${JSON.stringify({ schema: "donggrol.p1_ending_state_receipt_retry_003_backup.v1", attempt_id: id, created_at_utc: new Date().toISOString(), files: [{ relative: target, bytes: before.length, sha256: report.before_sha256 }] }, null, 2)}\n`;
  writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifest);
  if (!before.equals(after)) writeFileSync(path.resolve(ROOT, target), after);
  if (sha256(read(target)) !== report.after_sha256) throw new Error("write_readback");
  report.writes_performed = true;
  report.recovery = { backup_dir: backupDir, manifest_sha256: sha256(Buffer.from(manifest)) };
  writeFileSync(path.join(backupDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`);
}

console.log(JSON.stringify(report, null, 2));
