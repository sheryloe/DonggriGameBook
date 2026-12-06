#!/usr/bin/env node
/**
 * Freeze the exact P1 encounter-agency implementation boundary.
 *
 * Plan:  node scripts/ops-part1-encounter-agency-backup.mjs
 * Apply: node scripts/ops-part1-encounter-agency-backup.mjs --apply --confirm-part1-encounter-agency-backup
 */

import { copyFileSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-13\p1-encounter-agency\prechange`;
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes("--confirm-part1-encounter-agency-backup");
const TARGETS = [
  "apps/part1/src/engine/eventRunner.ts",
  "apps/part1/src/store/gameStore.ts",
  "apps/part1/src/types/game.ts",
  "apps/part1/src/screens/EventScreen.tsx",
  "apps/part1/src/screens/BattleScreen.tsx",
  "apps/part1/src/utils/encounterPatterns.ts",
  "apps/part1/src/utils/encounterResolver.ts",
  "schemas/chapter_event.schema.json",
  "private/content/data/chapters/ch01.json",
  "private/content/data/chapters/ch02.json",
  "private/content/data/chapters/ch03.json",
  "private/content/data/chapters/ch04.json",
  "private/content/data/chapters/ch05.json",
  "public/runtime-content/game-content-pack.json",
  "package.json"
];

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function attemptId() {
  return `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
}

function runGit(args) {
  const result = spawnSync("git", args, { cwd: ROOT, encoding: "utf8", windowsHide: true });
  if (result.status !== 0) throw new Error(`git_failed:${args.join(" ")}:${result.stderr || result.stdout}`);
  return result.stdout.trim();
}

function p2P4Projection(raw) {
  const pack = JSON.parse(raw.toString("utf8"));
  return sha256(JSON.stringify(Array.from({ length: 15 }, (_, offset) => {
    const chapterId = `CH${String(offset + 6).padStart(2, "0")}`;
    return [chapterId, pack.chapters?.[chapterId] ?? null];
  })));
}

const files = TARGETS.map((relativePath) => {
  const source = resolve(ROOT, relativePath);
  if (relative(ROOT, source).startsWith("..")) throw new Error(`path_boundary:${relativePath}`);
  const bytes = readFileSync(source);
  return {
    relativePath: relativePath.replaceAll("\\", "/"),
    source,
    bytes: bytes.byteLength,
    sha256: sha256(bytes)
  };
});
const statusEntries = runGit(["status", "--porcelain=v1", "--untracked-files=all"])
  .split(/\r?\n/u)
  .filter(Boolean);
const trackedDirtyCount = statusEntries.filter((line) => !line.startsWith("??")).length;
const untrackedCount = statusEntries.filter((line) => line.startsWith("??")).length;
const runtimePack = files.find((entry) => entry.relativePath === "public/runtime-content/game-content-pack.json");
const manifest = {
  schema: "donggrol.p1_encounter_agency_backup.v1",
  status: APPLY ? "verified-independent-backup" : "planned",
  generatedAt: new Date().toISOString(),
  repo: ROOT,
  head: runGit(["rev-parse", "HEAD"]),
  branch: runGit(["branch", "--show-current"]),
  dirty: {
    tracked: trackedDirtyCount,
    untracked: untrackedCount,
    total: statusEntries.length,
    digest: sha256(statusEntries.join("\n"))
  },
  targetCount: files.length,
  targetBytes: files.reduce((total, entry) => total + entry.bytes, 0),
  p2P4RuntimeProjectionSha256: p2P4Projection(readFileSync(runtimePack.source)),
  files: files.map(({ relativePath, source, bytes, sha256: digest }) => ({ relativePath, source, bytes, sha256: digest }))
};

if (APPLY && !CONFIRMED) throw new Error("missing_confirmation:--confirm-part1-encounter-agency-backup");

let backupDir = null;
let manifestPath = null;
let manifestSha256 = null;
if (APPLY) {
  backupDir = join(BACKUP_ROOT, attemptId());
  mkdirSync(backupDir, { recursive: true });
  for (const entry of files) {
    const backup = join(backupDir, "files", ...entry.relativePath.split("/"));
    mkdirSync(dirname(backup), { recursive: true });
    copyFileSync(entry.source, backup);
    const backupBytes = readFileSync(backup);
    if (backupBytes.byteLength !== entry.bytes || sha256(backupBytes) !== entry.sha256) {
      throw new Error(`backup_verification_failed:${entry.relativePath}`);
    }
  }
  manifest.backupDir = backupDir;
  manifest.files = manifest.files.map((entry) => ({
    ...entry,
    backup: join(backupDir, "files", ...entry.relativePath.split("/")),
    backupVerified: true
  }));
  manifestPath = join(backupDir, "manifest.json");
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  manifestSha256 = sha256(readFileSync(manifestPath));
  if (statSync(manifestPath).size <= 0) throw new Error("empty_manifest");
}

console.log(JSON.stringify({
  ...manifest,
  mode: APPLY ? "apply" : "plan",
  pass: true,
  backupDir,
  manifestPath,
  manifestSha256
}, null, 2));
