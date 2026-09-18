#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const CONFIRM = "--confirm-part1-outcome-dom-contract-retry-002";
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-outcome-dom-contract-retry-002";
const TARGETS = [
  ["apps/part1/src/components/OutcomePresentationControls.tsx", "scripts/templates/part1-outcome-dom-contract/OutcomePresentationControls.tsx"],
  ["scripts/test-part1-outcome-dom-contract.tsx", "scripts/templates/part1-outcome-dom-contract/test-part1-outcome-dom-contract.tsx"],
];
const FROZEN = {
  "apps/part1/src/screens/EventScreen.tsx": "7a555713bc4b415e5d6e6e5e77b08547aeed67f82030972048a620777514df5c",
  "package.json": "8c9bc620d73cff3d04bab70c472f16731a47a750e04a88a7c0b60b9e55f4b58b",
};
const args = new Set(process.argv.slice(2));
for (const arg of args) if (!["--apply", CONFIRM, "--self-test"].includes(arg)) throw new Error(`unknown_argument:${arg}`);
const apply = args.has("--apply"), confirmed = args.has(CONFIRM), selfTest = args.has("--self-test");
if (confirmed && !apply) throw new Error("confirmation_without_apply"); if (selfTest && (apply || confirmed)) throw new Error("self_test_must_be_read_only");
const abs = (p) => path.join(ROOT, p), read = (p) => fs.readFileSync(abs(p)), sha = (v) => crypto.createHash("sha256").update(v).digest("hex");
for (const [p, expected] of Object.entries(FROZEN)) if (sha(read(p)) !== expected) throw new Error(`frozen_non_target_drift:${p}:${sha(read(p))}`);
const rows = TARGETS.map(([target, template]) => ({ target, before: read(target), after: read(template) }));
if (!rows[0].after.toString("utf8").includes("aria-label={outcomeDeltaAnnouncement(summary, bodyLines)}")) throw new Error("accessible_label_fix_missing");
if (!rows[1].after.toString("utf8").includes("buttonTags.filter")) throw new Error("button_parser_fix_missing");
const changed = rows.filter((row) => !row.before.equals(row.after));
const report = { schema: "donggrol.p1_outcome_dom_contract_retry_002_ops.v1", approval: "APR-P1-LOCAL-CONTINUATION-002", mode: selfTest ? "self-test" : apply ? "apply" : "plan", status: selfTest ? "self-test-passed" : changed.length ? apply ? "committed-preverification" : "planned" : "already-applied-no-write", failure_attribution: ["aria_disabled_false_was_misread_as_disabled", "split_compact_dom_was_compared_as_contiguous_text"], product_flow_unchanged: true, targets: changed.map((row) => ({ path: row.target, before_sha256: sha(row.before), after_sha256: sha(row.after), before_bytes: row.before.length, after_bytes: row.after.length })), required_apply_flags: ["--apply", CONFIRM], writes_performed: false, recovery: null };
if (apply) { if (!confirmed) throw new Error(`missing_confirmation:${CONFIRM}`); if (changed.length) { const id = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${crypto.randomUUID().slice(0, 8)}`, dir = path.join(BACKUP_ROOT, id); for (const row of changed) { const backup = path.join(dir, "files", row.target); fs.mkdirSync(path.dirname(backup), { recursive: true }); fs.writeFileSync(backup, row.before); if (!fs.readFileSync(backup).equals(row.before)) throw new Error(`backup_readback:${row.target}`); } const manifest = Buffer.from(`${JSON.stringify({ schema: "donggrol.p1_outcome_dom_contract_retry_002_backup.v1", attempt_id: id, created_at_utc: new Date().toISOString(), targets: changed.map((row) => ({ path: row.target, bytes: row.before.length, sha256: sha(row.before) })) }, null, 2)}\n`); fs.writeFileSync(path.join(dir, "prechange-manifest.json"), manifest); for (const row of changed) { fs.writeFileSync(abs(row.target), row.after); if (!read(row.target).equals(row.after)) throw new Error(`target_readback:${row.target}`); } report.writes_performed = true; report.recovery = { backup_dir: dir, manifest_sha256: sha(manifest) }; fs.writeFileSync(path.join(dir, "result.json"), Buffer.from(`${JSON.stringify(report, null, 2)}\n`)); } }
console.log(JSON.stringify(report, null, 2));
