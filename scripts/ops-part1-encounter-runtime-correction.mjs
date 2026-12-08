#!/usr/bin/env node
/** T-004 deterministic one-character correction with an independent fresh backup. */
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-13\p1-encounter-agency\ops-attempts\runtime-correction`;
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes("--confirm-part1-encounter-runtime-correction");
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const targets = [
  {
    relative: "apps/part1/src/engine/eventRunner.ts",
    expectedSha256: "cae8a0a24a180d7ec9f7f1298115878b8c4527596d3be9a04bcbc833a7ad982e",
    marker: "\n+      if (pendingChoice) store.appendSurvivalLog(this.choiceConsequenceLine(pendingChoice));",
  },
  {
    relative: "scripts/ops-part1-encounter-runtime.mjs",
    expectedSha256: "148cc083d3428c5fda8915f06f8edfc92e349b43e48fb995aeefed073dfd3696",
    marker: "\\n+      if (pendingChoice) store.appendSurvivalLog(this.choiceConsequenceLine(pendingChoice));",
  },
].map((target) => {
  const source = resolve(ROOT, target.relative);
  const before = readFileSync(source, "utf8");
  const currentSha256 = sha256(Buffer.from(before, "utf8"));
  if (currentSha256 !== target.expectedSha256) throw new Error(`source_hash_drift:${target.relative}:${currentSha256}`);
  if (before.split(target.marker).length - 1 !== 1) throw new Error(`correction_marker_drift:${target.relative}`);
  const after = before.replace(target.marker, target.marker.replace("+      if", "      if"));
  return { ...target, source, before, after };
});
if (APPLY && !CONFIRMED) throw new Error("missing_confirmation:--confirm-part1-encounter-runtime-correction");
let backupDir = null;
if (APPLY) {
  backupDir = join(BACKUP_ROOT, `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`);
  mkdirSync(join(backupDir, "files"), { recursive: true });
  const files = [];
  for (const target of targets) {
    const backup = join(backupDir, "files", ...target.relative.split("/"));
    mkdirSync(dirname(backup), { recursive: true });
    copyFileSync(target.source, backup);
    const backupSha256 = sha256(readFileSync(backup));
    if (backupSha256 !== target.expectedSha256) throw new Error(`backup_hash_mismatch:${target.relative}`);
    files.push({ relative: target.relative, source: target.source, backup, beforeSha256: target.expectedSha256, backupSha256 });
  }
  for (const target of targets) writeFileSync(target.source, target.after, "utf8");
  for (const file of files) file.afterSha256 = sha256(readFileSync(file.source));
  writeFileSync(join(backupDir, "manifest.json"), `${JSON.stringify({ schema: "donggrol.p1_encounter_runtime_correction.v1", status: "applied", files }, null, 2)}\n`, "utf8");
}
console.log(JSON.stringify({ schema: "donggrol.p1_encounter_runtime_correction.v1", mode: APPLY ? "apply" : "plan", pass: true, targets: targets.map((target) => target.relative), backupDir }, null, 2));
