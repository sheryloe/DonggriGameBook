#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const relative = "docs/ops/PART1_SEMANTIC_PATH_DISTRIBUTION_AUTHORITY.json";
const target = path.join(root, relative);
const confirm = "--confirm-step13-semantic-selector-refresh";
if (process.argv[2] !== confirm) throw new Error(`missing_confirmation:${confirm}`);
const sha = (value) => crypto.createHash("sha256").update(value).digest("hex");
const before = fs.readFileSync(target);
const authority = JSON.parse(before.toString("utf8"));
const chapter = JSON.parse(fs.readFileSync(path.join(root, "private/content/data/chapters/ch05.json"), "utf8"));
const projection = chapter.ending_matrix.map((rule) => ({ ending_id: rule.ending_id, priority: rule.priority, conditions: rule.conditions }));
authority.selector_projection = projection;
authority.selector_projection_sha256 = sha(JSON.stringify(projection));
delete authority.authority_sha256;
authority.authority_sha256 = sha(JSON.stringify(authority));
const after = Buffer.from(`${JSON.stringify(authority, null, 2)}\n`);

const stamp = new Date().toISOString().replace(/[-:.]/gu, "");
const backupDir = path.join("E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-09-01\\p1-9500-step13-semantic-selector", stamp);
const backupTarget = path.join(backupDir, "files", relative);
fs.mkdirSync(path.dirname(backupTarget), { recursive: true });
fs.copyFileSync(target, backupTarget);
if (!fs.readFileSync(backupTarget).equals(before)) throw new Error("backup_readback_mismatch");
const manifest = Buffer.from(`${JSON.stringify({ schema: "donggrol.p1_step13_semantic_selector_backup.v1", target: relative, before_bytes: before.length, before_sha256: sha(before), after_bytes: after.length, after_sha256: sha(after) }, null, 2)}\n`);
fs.writeFileSync(path.join(backupDir, "manifest.json"), manifest);
if (!fs.readFileSync(path.join(backupDir, "manifest.json")).equals(manifest)) throw new Error("manifest_readback_mismatch");
fs.writeFileSync(target, after);
if (!fs.readFileSync(target).equals(after)) throw new Error("target_readback_mismatch");
console.log(JSON.stringify({ pass: true, backup_dir: backupDir, manifest_sha256: sha(manifest), after_sha256: sha(after) }, null, 2));
