#!/usr/bin/env node

import { createHash, randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { copyFile, mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const distRoot = path.join(root, "dist", "part1");
const backupRoot = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-13\\p1-encounter-agency\\ops-attempts\\production-verification";
const apply = process.argv.includes("--apply");
const confirmed = process.argv.includes("--confirm-part1-production-verification");
if (apply !== confirmed) throw new Error("apply_requires_exact_confirmation");

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const attemptId = () => `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;

async function walk(directory, base = directory) {
  if (!existsSync(directory)) return [];
  const rows = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const absolute = path.join(directory, entry.name);
    if (entry.isSymbolicLink()) throw new Error(`dist_symlink_forbidden:${absolute}`);
    if (entry.isDirectory()) rows.push(...await walk(absolute, base));
    else if (entry.isFile()) {
      const bytes = await readFile(absolute);
      rows.push({ relative: path.relative(base, absolute).replaceAll("\\", "/"), absolute, bytes: bytes.length, sha256: sha256(bytes) });
    }
  }
  return rows.sort((left, right) => left.relative.localeCompare(right.relative));
}

const beforeRows = await walk(distRoot);
const report = {
  schema: "donggrol.p1_production_verification.v1",
  mode: apply ? "apply" : "plan",
  pass: true,
  before: { files: beforeRows.length, bytes: beforeRows.reduce((sum, row) => sum + row.bytes, 0) },
  remoteAssetBaseUrl: "https://assets.invalid/donggrolgamebook-p1",
  backupDir: null,
  after: null,
};

if (apply) {
  const backupDir = path.join(backupRoot, attemptId());
  await mkdir(path.join(backupDir, "files"), { recursive: true });
  for (const row of beforeRows) {
    const target = path.join(backupDir, "files", ...row.relative.split("/"));
    await mkdir(path.dirname(target), { recursive: true });
    await copyFile(row.absolute, target);
    const copied = await readFile(target);
    if (copied.length !== row.bytes || sha256(copied) !== row.sha256) throw new Error(`backup_verification_failed:${row.relative}`);
  }
  await writeFile(path.join(backupDir, "manifest.json"), `${JSON.stringify({ schema: "donggrol.p1_production_verification_backup.v1", created_at: new Date().toISOString(), dist_root: distRoot, files: beforeRows.map(({ relative, bytes, sha256: digest }) => ({ relative, bytes, sha256: digest })) }, null, 2)}\n`, "utf8");
  report.backupDir = backupDir;

  const result = process.platform === "win32"
    ? spawnSync("cmd.exe", ["/d", "/c", "npm", "run", "build:part1"], {
        cwd: root,
        env: { ...process.env, VITE_PUBLIC_ASSET_BASE_URL: report.remoteAssetBaseUrl },
        encoding: "utf8",
        windowsHide: false,
      })
    : spawnSync("npm", ["run", "build:part1"], {
        cwd: root,
        env: { ...process.env, VITE_PUBLIC_ASSET_BASE_URL: report.remoteAssetBaseUrl },
        encoding: "utf8",
        windowsHide: false,
      });
  process.stdout.write(result.stdout ?? "");
  process.stderr.write(result.stderr ?? "");
  if (result.status !== 0) throw new Error(`part1_production_build_failed:${result.status}`);

  const afterRows = await walk(distRoot);
  const media = afterRows.filter((row) => /\.(?:png|jpe?g|webp|gif|svg|mp3|wav|ogg|m4a|aac|flac|mp4|webm|mov|mkv)$/iu.test(row.relative));
  const bytes = afterRows.reduce((sum, row) => sum + row.bytes, 0);
  const ceiling = 60 * 1024 * 1024;
  const index = afterRows.find((row) => row.relative === "index.html");
  if (!index) throw new Error("part1_production_index_missing");
  if (media.length !== 0) throw new Error(`part1_production_media_binary_count:${media.length}`);
  if (bytes > ceiling) throw new Error(`part1_production_size_exceeded:${bytes}:${ceiling}`);
  report.after = { files: afterRows.length, bytes, ceilingBytes: ceiling, mediaBinaryFiles: media.length, indexSha256: index.sha256 };
}

console.log(JSON.stringify(report, null, 2));
