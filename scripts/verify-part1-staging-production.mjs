#!/usr/bin/env node

import { createHash, randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { runVisualPayloadAudit } from "./audit-part1-visual-payload.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const STAGING_ROOT = String.raw`F:\DonggriPlatform_Asset\staging\DonggrolGameBook\p1-production-builds`;
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-17\p1-staging-production-verification`;
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes("--confirm-part1-staging-production-verification");
if (APPLY !== CONFIRMED) throw new Error("apply_requires_exact_confirmation");

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const attemptId = () => `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;

function walk(directory, base = directory) {
  if (!existsSync(directory)) return [];
  const rows = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const absolute = join(directory, entry.name);
    if (entry.isSymbolicLink() || lstatSync(absolute).isSymbolicLink()) throw new Error(`staging_symlink_forbidden:${absolute}`);
    if (entry.isDirectory()) rows.push(...walk(absolute, base));
    else if (entry.isFile()) {
      const bytes = readFileSync(absolute);
      rows.push({
        relative: relative(base, absolute).replaceAll("\\", "/"),
        bytes: bytes.byteLength,
        sha256: sha256(bytes),
      });
    }
  }
  return rows.sort((left, right) => left.relative.localeCompare(right.relative));
}

function runBuild(environment) {
  return spawnSync("cmd.exe", ["/d", "/c", "npm", "run", "build:part1"], {
    cwd: ROOT,
    env: { ...process.env, ...environment },
    encoding: "utf8",
    windowsHide: false,
    maxBuffer: 32 * 1024 * 1024,
  });
}

function backupAuthority(attemptDirectory) {
  const backupDirectory = join(BACKUP_ROOT, attemptId());
  const files = [
    "apps/shared/createGameViteConfig.ts",
    "package.json",
    "scripts/verify-part1-staging-production.mjs",
    "scripts/ops-part1-production-verification.bat",
  ];
  const rows = [];
  for (const relativePath of files) {
    const source = resolve(ROOT, relativePath);
    const bytes = readFileSync(source);
    const target = join(backupDirectory, "files", ...relativePath.split("/"));
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(source, target);
    const copied = readFileSync(target);
    if (!bytes.equals(copied)) throw new Error(`backup_verification_failed:${relativePath}`);
    rows.push({ path: relativePath, bytes: bytes.byteLength, sha256: sha256(bytes) });
  }
  mkdirSync(backupDirectory, { recursive: true });
  const manifestPath = join(backupDirectory, "manifest.json");
  writeFileSync(manifestPath, `${JSON.stringify({
    schema: "donggrol.p1_staging_production_backup.v1",
    created_at: new Date().toISOString(),
    staging_attempt: attemptDirectory,
    files: rows,
  }, null, 2)}\n`, "utf8");
  return { directory: backupDirectory, manifest: manifestPath, manifest_sha256: sha256(readFileSync(manifestPath)) };
}

const visualAudit = await runVisualPayloadAudit();
if (!visualAudit.pass) throw new Error(`visual_payload_audit_failed:${visualAudit.failures.join(",")}`);
const closure = visualAudit.manifest.closure_sha256;
const plannedAttempt = join(STAGING_ROOT, attemptId());
const report = {
  schema: "donggrol.p1_staging_production_verification.v1",
  mode: APPLY ? "apply" : "plan",
  pass: true,
  release_go_allowed: false,
  staging_root: STAGING_ROOT,
  planned_attempt: plannedAttempt,
  immutable_manifest: {
    files: visualAudit.manifest.files,
    bytes: visualAudit.manifest.bytes,
    closure_sha256: closure,
  },
  mutations: APPLY ? ["fresh F staging output", "fresh E recovery manifest"] : [],
};

if (APPLY) {
  mkdirSync(STAGING_ROOT, { recursive: true });
  const attemptDirectory = plannedAttempt;
  const negativeMissingBase = join(attemptDirectory, "negative-missing-base");
  const negativeUnsafeBoundary = resolve(ROOT, "dist", `forbidden-${randomUUID().slice(0, 8)}`);
  const outputDirectory = join(attemptDirectory, "production");
  const backup = backupAuthority(attemptDirectory);

  const missingBase = runBuild({
    VITE_PUBLIC_ASSET_BASE_URL: "",
    VITE_PART1_STAGING_OUT_DIR: negativeMissingBase,
  });
  if (missingBase.status === 0 || existsSync(negativeMissingBase)) {
    throw new Error("missing_asset_base_negative_fixture_failed");
  }

  const outsideBoundary = runBuild({
    VITE_PUBLIC_ASSET_BASE_URL: `https://assets.invalid/p1/${closure}`,
    VITE_PART1_STAGING_OUT_DIR: negativeUnsafeBoundary,
  });
  if (outsideBoundary.status === 0 || existsSync(negativeUnsafeBoundary)) {
    throw new Error("staging_boundary_negative_fixture_failed");
  }

  const production = runBuild({
    VITE_PUBLIC_ASSET_BASE_URL: `https://assets.invalid/p1/${closure}`,
    VITE_PART1_STAGING_OUT_DIR: outputDirectory,
  });
  process.stdout.write(production.stdout ?? "");
  process.stderr.write(production.stderr ?? "");
  if (production.status !== 0) throw new Error(`staging_production_build_failed:${production.status}`);

  const rows = walk(outputDirectory);
  const media = rows.filter((row) => /\.(?:png|jpe?g|webp|gif|svg|mp3|wav|ogg|m4a|aac|flac|mp4|webm|mov|mkv)$/iu.test(row.relative));
  const bytes = rows.reduce((sum, row) => sum + row.bytes, 0);
  const ceilingBytes = 60 * 1024 * 1024;
  const index = rows.find((row) => row.relative === "index.html");
  if (!index) throw new Error("staging_production_index_missing");
  if (media.length !== 0) throw new Error(`staging_production_media_binary_count:${media.length}`);
  if (bytes > ceilingBytes) throw new Error(`staging_production_size_exceeded:${bytes}:${ceilingBytes}`);

  report.attempt_directory = attemptDirectory;
  report.backup = backup;
  report.negative_fixtures = {
    missing_remote_base: { pass: true, exit_code: missingBase.status, output_created: false },
    outside_staging_boundary: { pass: true, exit_code: outsideBoundary.status, output_created: false },
  };
  report.production = {
    output_directory: outputDirectory,
    files: rows.length,
    bytes,
    ceiling_bytes: ceilingBytes,
    media_binary_files: media.length,
    index_sha256: index.sha256,
    inventory_sha256: sha256(rows.map((row) => `${row.relative}|${row.bytes}|${row.sha256}`).join("\n")),
  };
  mkdirSync(attemptDirectory, { recursive: true });
  const reportPath = join(attemptDirectory, "report.json");
  writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  report.report_path = reportPath;
  report.report_sha256 = sha256(readFileSync(reportPath));
}

console.log(JSON.stringify(report, null, 2));
