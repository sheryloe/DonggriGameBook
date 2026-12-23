#!/usr/bin/env node

import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const TARGET = "scripts/audit-part1-ending-closing-scenes.mjs";
const APPLY = process.argv.includes("--apply");
const CONFIRM = process.argv.includes("--confirm-part1-ending-closing-scenes-retry-002");
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-ending-closing-scenes-retry-002";
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const before = readFileSync(path.resolve(ROOT, TARGET));
const beforeText = before.toString("utf8");
const anchor = '    if (!sceneLines.every((line) => /[.?!]$/u.test(line.trim()))) failures.push(`${rule.ending_id}:sentence_terminal`);';
const replacement = '    if (!sceneLines.every((line) => typeof line === "string" && /[.?!]$/u.test(line.trim()))) failures.push(`${rule.ending_id}:sentence_terminal`);';
if (beforeText.split(anchor).length !== 2) throw new Error("retry_anchor_not_exactly_once");
const after = Buffer.from(beforeText.replace(anchor, replacement));
const report = {
  schema: "donggrol.p1_ending_closing_scene_retry.v1",
  retry_id: "APR-P1-LOCAL-CONTINUATION-002:D02A-negative-fixture-attributed-retry-002",
  mode: APPLY ? "apply" : "plan",
  status: APPLY ? "committed-preverification" : "planned",
  exact_change: "guard missing-axis negative fixture before trim",
  target: { relative: TARGET, before_bytes: before.length, before_sha256: sha256(before), after_bytes: after.length, after_sha256: sha256(after) },
  required_apply_flags: ["--apply", "--confirm-part1-ending-closing-scenes-retry-002"],
  excluded: ["product-content", "P2-P4", "TTS", "git", "delete", "deploy"],
  writes_performed: false,
  recovery: null,
};

if (APPLY) {
  if (!CONFIRM) throw new Error("missing_confirmation");
  mkdirSync(BACKUP_ROOT, { recursive: true });
  const attempt = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = path.join(BACKUP_ROOT, attempt);
  if (existsSync(backupDir)) throw new Error("backup_exists");
  mkdirSync(path.join(backupDir, "files", "scripts"), { recursive: true });
  const backupFile = path.join(backupDir, "files", TARGET);
  copyFileSync(path.resolve(ROOT, TARGET), backupFile);
  const copied = readFileSync(backupFile);
  if (sha256(copied) !== sha256(before)) throw new Error("backup_readback");
  const manifest = `${JSON.stringify({ schema: "donggrol.p1_ending_closing_scene_retry_backup.v1", attempt_id: attempt, files: [{ relative: TARGET, bytes: before.length, sha256: sha256(before) }] }, null, 2)}\n`;
  writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifest);
  writeFileSync(path.resolve(ROOT, TARGET), after);
  report.writes_performed = true;
  report.recovery = { backup_dir: backupDir, manifest_sha256: sha256(Buffer.from(manifest)) };
  writeFileSync(path.join(backupDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`);
}

console.log(JSON.stringify(report, null, 2));
