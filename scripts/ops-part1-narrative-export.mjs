#!/usr/bin/env node
/**
 * Publish approved P1 narrative source to the local runtime content pack.
 * P2-P4 chapter projection must remain byte-for-byte equivalent as JSON.
 */

import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PACK_PATH = join(ROOT, "public", "runtime-content", "game-content-pack.json");
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-12\p1-four-layer-refactor\ops-attempts\narrative-export`;
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes("--confirm-part1-narrative-export");

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function attemptId() {
  return `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
}

function readPack() {
  const raw = readFileSync(PACK_PATH, "utf8");
  return { raw, data: JSON.parse(raw) };
}

function projection(pack, first, last) {
  return sha256(JSON.stringify(
    Array.from({ length: last - first + 1 }, (_, offset) => {
      const id = `CH${String(first + offset).padStart(2, "0")}`;
      return [id, pack.chapters?.[id] ?? null];
    })
  ));
}

const before = readPack();
const beforeP1 = projection(before.data, 1, 5);
const beforeP2P4 = projection(before.data, 6, 20);
if (APPLY && !CONFIRMED) throw new Error("missing_confirmation:--confirm-part1-narrative-export");

let backupDir = null;
let exportResult = null;
let after = before;
if (APPLY) {
  backupDir = join(BACKUP_ROOT, attemptId());
  mkdirSync(backupDir, { recursive: true });
  const backup = join(backupDir, "game-content-pack.json");
  copyFileSync(PACK_PATH, backup);
  const backupSha256 = sha256(readFileSync(backup));
  const beforeSha256 = sha256(before.raw);
  if (backupSha256 !== beforeSha256) throw new Error("runtime_pack_backup_hash_mismatch");
  writeFileSync(join(backupDir, "manifest.prechange.json"), `${JSON.stringify({
    schema: "donggrol.p1_narrative_export.v1",
    status: "backed-up-prechange",
    source: PACK_PATH,
    backup,
    beforeSha256,
    backupSha256,
    beforeP1,
    beforeP2P4
  }, null, 2)}\n`, "utf8");

  exportResult = spawnSync(process.execPath, [join(ROOT, "scripts", "private-export.mjs"), "--content-pack-only"], {
    cwd: ROOT,
    encoding: "utf8",
    windowsHide: true
  });
  if (exportResult.status !== 0) {
    throw new Error(`private_export_failed:${exportResult.status}:${exportResult.stderr || exportResult.stdout}`);
  }

  after = readPack();
  const afterP2P4 = projection(after.data, 6, 20);
  if (afterP2P4 !== beforeP2P4) {
    throw new Error(`p2_p4_runtime_projection_changed:${beforeP2P4}:${afterP2P4}`);
  }
  writeFileSync(join(backupDir, "manifest.json"), `${JSON.stringify({
    schema: "donggrol.p1_narrative_export.v1",
    status: "applied",
    source: PACK_PATH,
    backup,
    beforeSha256,
    backupSha256,
    afterSha256: sha256(after.raw),
    beforeP1,
    afterP1: projection(after.data, 1, 5),
    beforeP2P4,
    afterP2P4
  }, null, 2)}\n`, "utf8");
}

const privateCh01 = JSON.parse(readFileSync(join(ROOT, "private", "content", "data", "chapters", "ch01.json"), "utf8"));
const privateCh02 = JSON.parse(readFileSync(join(ROOT, "private", "content", "data", "chapters", "ch02.json"), "utf8"));
const writerRuntime = after.data.chapters?.CH01?.events_by_id?.EV_CH01_WRITER_RESCUE;
const ledgerRuntime = after.data.chapters?.CH02?.events_by_id?.EV_CH02_BLACKMARKET_LEDGER;
const sourceWriter = privateCh01.events.find((entry) => entry.event_id === "EV_CH01_WRITER_RESCUE");
const sourceLedger = privateCh02.events.find((entry) => entry.event_id === "EV_CH02_BLACKMARKET_LEDGER");
const runtimeCurrent = writerRuntime?.text?.summary === sourceWriter?.text?.summary
  && ledgerRuntime?.text?.summary === sourceLedger?.text?.summary;

console.log(JSON.stringify({
  schema: "donggrol.p1_narrative_export.v1",
  mode: APPLY ? "apply" : "plan",
  pass: APPLY ? runtimeCurrent && projection(after.data, 6, 20) === beforeP2P4 : true,
  runtimeCurrent,
  beforeSha256: sha256(before.raw),
  currentSha256: sha256(after.raw),
  p1ProjectionBefore: beforeP1,
  p1ProjectionCurrent: projection(after.data, 1, 5),
  p2P4ProjectionBefore: beforeP2P4,
  p2P4ProjectionCurrent: projection(after.data, 6, 20),
  backupDir,
  exportStdout: exportResult?.stdout?.trim() ?? null
}, null, 2));

if (APPLY && !runtimeCurrent) process.exitCode = 1;
