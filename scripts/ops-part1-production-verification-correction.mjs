#!/usr/bin/env node

import { createHash, randomUUID } from "node:crypto";
import { copyFile, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const target = path.join(root, "scripts", "ops-part1-production-verification.mjs");
const expectedSha256 = "97359ea3d264357d6667e6c5778e5072e851ffa7cb6ee16a868a24b29315f567";
const backupRoot = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-13\\p1-encounter-agency\\ops-attempts\\production-verification-correction";
const apply = process.argv.includes("--apply");
const confirmed = process.argv.includes("--confirm-part1-production-verification-correction");
if (apply !== confirmed) throw new Error("apply_requires_exact_confirmation");
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const attemptId = () => `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
const bytes = await readFile(target);
const currentSha256 = sha256(bytes);
if (currentSha256 !== expectedSha256) throw new Error(`source_hash_drift:${expectedSha256}:${currentSha256}`);
const raw = bytes.toString("utf8");
const before = `  const npm = process.platform === "win32" ? "npm.cmd" : "npm";
  const result = spawnSync(npm, ["run", "build:part1"], {
    cwd: root,
    env: { ...process.env, VITE_PUBLIC_ASSET_BASE_URL: report.remoteAssetBaseUrl },
    encoding: "utf8",
    windowsHide: false,
  });`;
const after = `  const result = process.platform === "win32"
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
      });`;
if (raw.split(before).length - 1 !== 1) throw new Error("authority_drift:spawn-block");
const nextRaw = raw.replace(before, after);
const report = { schema: "donggrol.p1_production_verification_correction.v1", mode: apply ? "apply" : "plan", pass: true, exactModifyCount: 1, beforeSha256: currentSha256, afterSha256: sha256(nextRaw), backupDir: null };
if (apply) {
  const backupDir = path.join(backupRoot, attemptId());
  await mkdir(path.join(backupDir, "files", "scripts"), { recursive: true });
  await copyFile(target, path.join(backupDir, "files", "scripts", path.basename(target)));
  const info = await stat(target);
  await writeFile(path.join(backupDir, "manifest.json"), `${JSON.stringify({ schema: "donggrol.p1_production_verification_correction_backup.v1", created_at: new Date().toISOString(), files: [{ relative: "scripts/ops-part1-production-verification.mjs", bytes: info.size, sha256: currentSha256 }] }, null, 2)}\n`, "utf8");
  await writeFile(target, nextRaw, "utf8");
  if (sha256(await readFile(target)) !== report.afterSha256) throw new Error("postwrite_hash_mismatch");
  report.backupDir = backupDir;
}
console.log(JSON.stringify(report, null, 2));
