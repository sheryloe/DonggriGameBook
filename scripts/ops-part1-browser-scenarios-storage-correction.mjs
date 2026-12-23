#!/usr/bin/env node

import { createHash, randomUUID } from "node:crypto";
import { copyFile, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const apply = process.argv.includes("--apply");
const confirmed = process.argv.includes("--confirm-part1-browser-storage-correction");
if (apply !== confirmed) throw new Error("apply_requires_exact_confirmation");
const targets = [
  { relative: "scripts/ops-part1-browser-scenarios.mjs", sha256: "5f42f17ebad0b90f53d5070dc0ec37afe87ecb5bfcee3fce1915dfb441270ea7" },
  { relative: "scripts/qa-part1-encounter-agency-browser.mjs", sha256: "9ae45c06d6999d3f81ded247cafb97c76c1083042a1f052afccf6c38d238b1a8" },
];
const backupRoot = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-13\\p1-encounter-agency\\ops-attempts\\browser-storage-correction";
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const attemptId = () => `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
const before = `  await page.addInitScript((key) => localStorage.removeItem(key), saveKey);
  await page.goto(surface.url, { waitUntil: "networkidle", timeout: 60000 });
  await page.waitForFunction(() => Boolean(window.__part1Store && window.__part1EventRunner), null, { timeout: 60000 });`;
const after = `  await page.goto(surface.url, { waitUntil: "networkidle", timeout: 60000 });
  await page.waitForFunction(() => Boolean(window.__part1Store && window.__part1EventRunner), null, { timeout: 60000 });
  await page.evaluate((key) => {
    localStorage.removeItem(key);
    window.__part1Store.getState().resetRun();
  }, saveKey);
  await page.reload({ waitUntil: "networkidle", timeout: 60000 });
  await page.waitForFunction(() => Boolean(window.__part1Store && window.__part1EventRunner), null, { timeout: 60000 });`;
const sources = [];
for (const target of targets) {
  const absolute = path.join(root, target.relative);
  const bytes = await readFile(absolute);
  const current = sha256(bytes);
  if (current !== target.sha256) throw new Error(`source_hash_drift:${target.relative}:${target.sha256}:${current}`);
  const raw = bytes.toString("utf8");
  const count = raw.split(before).length - 1;
  if (count !== 1) throw new Error(`authority_drift:${target.relative}:fresh-page:${count}`);
  const nextRaw = raw.replace(before, after);
  sources.push({ ...target, absolute, bytes: bytes.length, nextRaw, afterSha256: sha256(nextRaw) });
}
const report = { schema: "donggrol.p1_browser_storage_correction.v1", mode: apply ? "apply" : "plan", pass: true, exactModifyCount: sources.length, exactModifyBytes: sources.reduce((sum, source) => sum + source.bytes, 0), changedFiles: sources.map((source) => ({ relative: source.relative, beforeSha256: source.sha256, afterSha256: source.afterSha256 })), backupDir: null };
if (apply) {
  const backupDir = path.join(backupRoot, attemptId());
  await mkdir(path.join(backupDir, "files", "scripts"), { recursive: true });
  const manifestFiles = [];
  for (const source of sources) {
    await copyFile(source.absolute, path.join(backupDir, "files", source.relative));
    const info = await stat(source.absolute);
    manifestFiles.push({ relative: source.relative, bytes: info.size, sha256: source.sha256 });
  }
  await writeFile(path.join(backupDir, "manifest.json"), `${JSON.stringify({ schema: "donggrol.p1_browser_storage_correction_backup.v1", created_at: new Date().toISOString(), files: manifestFiles }, null, 2)}\n`, "utf8");
  for (const source of sources) await writeFile(source.absolute, source.nextRaw, "utf8");
  for (const source of sources) if (sha256(await readFile(source.absolute)) !== source.afterSha256) throw new Error(`postwrite_hash_mismatch:${source.relative}`);
  report.backupDir = backupDir;
}
console.log(JSON.stringify(report, null, 2));
