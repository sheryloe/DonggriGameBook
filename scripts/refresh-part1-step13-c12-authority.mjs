#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const targetRelative = "docs/ops/PART1_C12_CURRENT_APPROACH_AUTHORITY.json";
const target = path.join(root, targetRelative);
const confirm = "--confirm-step13-c12-authority-refresh";
if (process.argv[2] !== confirm) throw new Error(`missing_confirmation:${confirm}`);

const sha = (value) => crypto.createHash("sha256").update(value).digest("hex");
const stable = (value) => Array.isArray(value)
  ? value.map(stable)
  : value && typeof value === "object"
    ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, stable(value[key])]))
    : value;
const stableJson = (value) => JSON.stringify(stable(value));
const readJson = (relative) => JSON.parse(fs.readFileSync(path.join(root, relative), "utf8"));

const before = fs.readFileSync(target);
const authority = JSON.parse(before.toString("utf8"));
const source = [];
const outcomes = [];
const sourceFiles = [];

for (let n = 1; n <= 5; n += 1) {
  const relative = `private/content/data/chapters/ch${String(n).padStart(2, "0")}.json`;
  const bytes = fs.readFileSync(path.join(root, relative));
  const chapter = JSON.parse(bytes.toString("utf8"));
  sourceFiles.push({ chapter_id: chapter.chapter_id, relative, bytes: bytes.length, sha256: sha(bytes) });
  for (const event of chapter.events) {
    for (const choice of event.choices ?? []) {
      const row = {
        row_key: `${chapter.chapter_id}::${event.event_id}::${choice.choice_id}`,
        event_id: event.event_id,
        event_type: event.event_type,
        choice_id: choice.choice_id,
        label: choice.label ?? "",
        preview: choice.preview ?? "",
        conditions: choice.conditions ?? [],
        effects: choice.effects ?? [],
        next_event_id: choice.next_event_id ?? null,
        intent_tags: choice.intent_tags ?? [],
      };
      const structuralOutcome = event.event_type !== "outcome"
        && /_OUTCOME_/u.test(event.event_id)
        && /_continue$/u.test(choice.choice_id)
        && (choice.effects ?? []).length === 0;
      (event.event_type === "outcome" || structuralOutcome ? outcomes : source).push(row);
    }
  }
}

if (source.length !== 337 || outcomes.length !== 302 || authority.rows.length !== 337) {
  throw new Error(`population_drift:${source.length}:${outcomes.length}:${authority.rows.length}`);
}
const byKey = new Map(source.map((row) => [row.row_key, row]));
for (const row of authority.rows) {
  const current = byKey.get(row.row_key);
  if (!current) throw new Error(`missing_current_row:${row.row_key}`);
  row.evidence = {
    label: current.label,
    preview: current.preview,
    conditions: current.conditions,
    effects: current.effects,
    next_event_id: current.next_event_id,
    intent_tags: current.intent_tags,
  };
}
for (const row of source) {
  delete row.event_id;
  delete row.event_type;
  delete row.choice_id;
}
for (const row of outcomes) {
  delete row.event_id;
  delete row.event_type;
  delete row.choice_id;
}

authority.authority.current_source_files = sourceFiles;
authority.authority.current_semantic_projection_sha256 = sha(stableJson(source));
authority.method.excluded_outcome_digest_sha256 = sha(stableJson(outcomes));
const after = Buffer.from(`${JSON.stringify(authority, null, 2)}\n`);

const stamp = new Date().toISOString().replace(/[-:.]/gu, "");
const backupDir = path.join("E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-09-01\\p1-9500-step13-c12-authority", stamp);
const backupTarget = path.join(backupDir, "files", targetRelative);
fs.mkdirSync(path.dirname(backupTarget), { recursive: true });
fs.copyFileSync(target, backupTarget);
if (!fs.readFileSync(backupTarget).equals(before)) throw new Error("backup_readback_mismatch");
const manifest = Buffer.from(`${JSON.stringify({
  schema: "donggrol.p1_step13_c12_authority_backup.v1",
  target: targetRelative,
  before_bytes: before.length,
  before_sha256: sha(before),
  after_bytes: after.length,
  after_sha256: sha(after),
}, null, 2)}\n`);
fs.writeFileSync(path.join(backupDir, "manifest.json"), manifest);
if (!fs.readFileSync(path.join(backupDir, "manifest.json")).equals(manifest)) throw new Error("manifest_readback_mismatch");
fs.writeFileSync(target, after);
if (!fs.readFileSync(target).equals(after)) throw new Error("target_readback_mismatch");
console.log(JSON.stringify({ pass: true, target: targetRelative, backup_dir: backupDir, manifest_sha256: sha(manifest), after_sha256: sha(after) }, null, 2));
