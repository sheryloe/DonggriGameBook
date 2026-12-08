#!/usr/bin/env node
import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { desiredCh05WithContingency } from "./lib/part1-ch05-contingency-entry.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const TARGET = "private/content/data/chapters/ch05.json";
const APPLY = process.argv.includes("--apply");
const CONFIRM = process.argv.includes("--confirm-part1-ch05-contingency-entry");
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-ch05-contingency-entry";
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const before = readFileSync(path.join(ROOT, TARGET));
const source = JSON.parse(before.toString("utf8"));
const desired = desiredCh05WithContingency(source);
const after = Buffer.from(`${JSON.stringify(desired, null, 2)}\n`);
const changed = !before.equals(after);
const report = { schema: "donggrol.p1_ch05_contingency_entry_ops.v1", approval: "APR-P1-LOCAL-CONTINUATION-002", mode: APPLY ? "apply" : "plan", status: APPLY ? (changed ? "committed-preverification" : "already-applied-no-write") : (changed ? "planned" : "already-applied-no-write"), required_apply_flags: ["--apply", "--confirm-part1-ch05-contingency-entry"], target: TARGET, before_bytes: before.length, before_sha256: sha256(before), after_bytes: after.length, after_sha256: sha256(after), changed, existing_choice_preserved: true, protected_existing_preview_unchanged: true, neutral_two_route_scene: true, new_choice_id: "ch05_contingency_entry", fresh_backup_required: changed, writes_performed: false, recovery: null, excluded: ["package.json", "SDD", "P2-P4", "other event scripts", "existing IDs", "existing previews", "git", "delete", "deploy"] };
if (APPLY) {
  if (!CONFIRM) throw new Error("missing_confirmation:--confirm-part1-ch05-contingency-entry");
  if (!changed) { console.log(JSON.stringify(report, null, 2)); process.exit(0); }
  const id = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = path.join(BACKUP_ROOT, id); if (existsSync(backupDir)) throw new Error(`backup_exists:${backupDir}`); mkdirSync(BACKUP_ROOT, { recursive: true }); mkdirSync(backupDir, { recursive: false });
  const backupFile = path.join(backupDir, "files", TARGET); mkdirSync(path.dirname(backupFile), { recursive: true }); copyFileSync(path.join(ROOT, TARGET), backupFile); const copied = readFileSync(backupFile); if (!copied.equals(before)) throw new Error("backup_readback_mismatch");
  const manifest = `${JSON.stringify({ schema: "donggrol.p1_ch05_contingency_entry_backup.v1", attempt_id: id, created_at_utc: new Date().toISOString(), files: [{ relative: TARGET, bytes: before.length, sha256: sha256(before) }] }, null, 2)}\n`; writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifest);
  writeFileSync(path.join(ROOT, TARGET), after); const readback = readFileSync(path.join(ROOT, TARGET)); if (!readback.equals(after)) throw new Error("write_readback_mismatch");
  report.writes_performed = true; report.recovery = { backup_dir: backupDir, manifest_sha256: sha256(Buffer.from(manifest)) }; writeFileSync(path.join(backupDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`);
}
console.log(JSON.stringify(report, null, 2));
