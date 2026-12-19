#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const relative = "scripts/test-part1-encounter-choice-copy.mjs";
const target = path.join(root, relative);
const confirm = "--confirm-step13-encounter-copy-authority-refresh";
if (process.argv[2] !== confirm) throw new Error(`missing_confirmation:${confirm}`);
const sha = (value) => crypto.createHash("sha256").update(value).digest("hex");
const before = fs.readFileSync(target);
let source = before.toString("utf8");
const events = new Map();
const choices = new Map();
for (let n = 1; n <= 5; n += 1) {
  const chapter = JSON.parse(fs.readFileSync(path.join(root, `private/content/data/chapters/ch${String(n).padStart(2, "0")}.json`), "utf8"));
  for (const event of chapter.events) {
    events.set(event.event_id, event);
    for (const choice of event.choices ?? []) choices.set(choice.choice_id, choice);
  }
}
const start = source.indexOf("const APPROVED_MOVEMENT_TEXT = new Map([");
const end = source.indexOf("]);\nconst APPROVED_QUEST_RESOLUTION_EFFECTS", start);
if (start < 0 || end < 0) throw new Error("movement_map_boundary_missing");
let block = source.slice(start, end + 3);
let changed = 0;
block = block.replace(/^  \[("[^"]+"), \[("(?:[^"\\]|\\.)*"), ("(?:[^"\\]|\\.)*")\]\],$/gmu, (line, encodedId, encodedBefore, encodedAfter) => {
  const id = JSON.parse(encodedId);
  const event = events.get(id);
  const current = event?.text?.body?.[0];
  if (typeof current !== "string" || !current.trim()) throw new Error(`movement_event_text_missing:${id}`);
  const nextAfter = JSON.stringify(current);
  if (nextAfter !== encodedAfter) changed += 1;
  return `  [${encodedId}, [${encodedBefore}, ${nextAfter}]],`;
});
source = source.slice(0, start) + block + source.slice(end + 3);
const expectedStart = source.indexOf("const EXPECTED = {");
const expectedEnd = source.indexOf("\n};\n", expectedStart);
if (expectedStart < 0 || expectedEnd < 0) throw new Error("expected_map_boundary_missing");
let expectedBlock = source.slice(expectedStart, expectedEnd + 4);
expectedBlock = expectedBlock.replace(/^  ([A-Za-z0-9_]+): \[("(?:[^"\\]|\\.)*"), ("(?:[^"\\]|\\.)*")\],$/gmu, (line, choiceId, encodedLabel, encodedPreview) => {
  const choice = choices.get(choiceId);
  if (!choice) throw new Error(`expected_choice_missing:${choiceId}`);
  const nextLabel = JSON.stringify(choice.label ?? "");
  const nextPreview = JSON.stringify(choice.preview ?? "");
  if (nextLabel !== encodedLabel || nextPreview !== encodedPreview) changed += 1;
  return `  ${choiceId}: [${nextLabel}, ${nextPreview}],`;
});
source = source.slice(0, expectedStart) + expectedBlock + source.slice(expectedEnd + 4);
if (changed < 1) throw new Error("no_encounter_copy_authority_changes");
const after = Buffer.from(source);
const stamp = new Date().toISOString().replace(/[-:.]/gu, "");
const backupDir = path.join("E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-09-01\\p1-9500-step13-encounter-copy-authority", stamp);
const backupTarget = path.join(backupDir, "files", relative);
fs.mkdirSync(path.dirname(backupTarget), { recursive: true });
fs.copyFileSync(target, backupTarget);
if (!fs.readFileSync(backupTarget).equals(before)) throw new Error("backup_readback_mismatch");
const manifest = Buffer.from(`${JSON.stringify({ schema: "donggrol.p1_step13_encounter_copy_authority_backup.v1", target: relative, changed_rows: changed, before_bytes: before.length, before_sha256: sha(before), after_bytes: after.length, after_sha256: sha(after) }, null, 2)}\n`);
fs.writeFileSync(path.join(backupDir, "manifest.json"), manifest);
if (!fs.readFileSync(path.join(backupDir, "manifest.json")).equals(manifest)) throw new Error("manifest_readback_mismatch");
fs.writeFileSync(target, after);
if (!fs.readFileSync(target).equals(after)) throw new Error("target_readback_mismatch");
console.log(JSON.stringify({ pass: true, changed_rows: changed, backup_dir: backupDir, manifest_sha256: sha(manifest), after_sha256: sha(after) }, null, 2));
