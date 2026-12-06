#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const relative = "docs/ops/PART1_C04_329_CHOICE_TRUTH_AUTHORITY.json";
const target = path.join(root, relative);
const confirm = "--confirm-step13-c04-authority-refresh";
if (process.argv[2] !== confirm) throw new Error(`missing_confirmation:${confirm}`);
const sha = (value) => crypto.createHash("sha256").update(value).digest("hex");
const stable = (value) => Array.isArray(value) ? value.map(stable) : value && typeof value === "object" ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, stable(value[key])])) : value;

const c12 = JSON.parse(fs.readFileSync(path.join(root, "docs/ops/PART1_C12_CURRENT_APPROACH_AUTHORITY.json"), "utf8"));
const before = fs.readFileSync(target);
const authority = JSON.parse(before.toString("utf8"));
const rows = c12.rows.map((row) => ({
  row_key: row.row_key,
  review_status: row.review_status,
  evidence_sha256: sha(JSON.stringify(stable(row.evidence))),
}));
if (rows.length !== 337) throw new Error(`row_count:${rows.length}`);
authority.source_semantic_projection_sha256 = c12.authority.current_semantic_projection_sha256;
authority.rows = rows;
authority.rows_projection_sha256 = sha(JSON.stringify(stable(rows)));
const after = Buffer.from(`${JSON.stringify(authority, null, 2)}\n`);

const stamp = new Date().toISOString().replace(/[-:.]/gu, "");
const backupDir = path.join("E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-09-01\\p1-9500-step13-c04-authority", stamp);
const backupTarget = path.join(backupDir, "files", relative);
fs.mkdirSync(path.dirname(backupTarget), { recursive: true });
fs.copyFileSync(target, backupTarget);
if (!fs.readFileSync(backupTarget).equals(before)) throw new Error("backup_readback_mismatch");
const manifest = Buffer.from(`${JSON.stringify({ schema: "donggrol.p1_step13_c04_authority_backup.v1", target: relative, before_bytes: before.length, before_sha256: sha(before), after_bytes: after.length, after_sha256: sha(after) }, null, 2)}\n`);
fs.writeFileSync(path.join(backupDir, "manifest.json"), manifest);
if (!fs.readFileSync(path.join(backupDir, "manifest.json")).equals(manifest)) throw new Error("manifest_readback_mismatch");
fs.writeFileSync(target, after);
if (!fs.readFileSync(target).equals(after)) throw new Error("target_readback_mismatch");
console.log(JSON.stringify({ pass: true, target: relative, backup_dir: backupDir, manifest_sha256: sha(manifest), after_sha256: sha(after) }, null, 2));
