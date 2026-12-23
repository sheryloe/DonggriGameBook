#!/usr/bin/env node

import { createHash, randomUUID } from "node:crypto";
import { copyFile, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const apply = process.argv.includes("--apply");
const confirmed = process.argv.includes("--confirm-part1-browser-scenarios-correction");
if (apply !== confirmed) throw new Error("apply_requires_exact_confirmation");

const targets = [
  { relative: "scripts/ops-part1-browser-scenarios.mjs", sha256: "c1f7f859765b8eafefefd3fc2318ae65fdb1e89f13ee391b5fa9d3cd95ba27e5" },
  { relative: "scripts/qa-part1-encounter-agency-browser.mjs", sha256: "ea27226f2be85a4126ef57ac4dda150d97e2edabcbc4b372a98d24c4b65056f1" },
];
const backupRoot = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-13\\p1-encounter-agency\\ops-attempts\\browser-scenarios-correction";

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const attemptId = () => `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;

function correct(source, relative) {
  const replacements = [
    ['throw new Error(\\`real_chromium_required_no_data_fallback:\\${String(error)}\\`);', 'throw new Error("real_chromium_required_no_data_fallback:" + String(error));'],
    ['throw new Error(\\`bounded_port_already_in_use:\\${surface.port}\\`);', 'throw new Error("bounded_port_already_in_use:" + surface.port);'],
    ['throw new Error(\\`vite_server_exited:\\${surface.id}:\\${child.exitCode}\\`);', 'throw new Error("vite_server_exited:" + surface.id + ":" + child.exitCode);'],
    ['throw new Error(\\`vite_server_timeout:\\${surface.id}\\`);', 'throw new Error("vite_server_timeout:" + surface.id);'],
    ['const file = \\`\\${surfaceId}-\\${scenarioId}.png\\`;', 'const file = surfaceId + "-" + scenarioId + ".png";'],
    ['\\`\\${JSON.stringify(summary, null, 2)}\\\\n\\`', 'JSON.stringify(summary, null, 2) + "\\\\n"'],
  ];
  let next = source;
  for (const [before, after] of replacements) {
    const count = next.split(before).length - 1;
    const expected = before.includes("JSON.stringify") ? 2 : 1;
    if (count !== expected) throw new Error(`authority_drift:${relative}:${before}:expected=${expected}:actual=${count}`);
    next = next.split(before).join(after);
  }
  return next;
}

const sources = [];
for (const target of targets) {
  const absolute = path.join(root, target.relative);
  const bytes = await readFile(absolute);
  const currentSha256 = sha256(bytes);
  if (currentSha256 !== target.sha256) throw new Error(`source_hash_drift:${target.relative}:${target.sha256}:${currentSha256}`);
  const raw = bytes.toString("utf8");
  const nextRaw = correct(raw, target.relative);
  sources.push({ ...target, absolute, bytes: bytes.length, raw, nextRaw, afterSha256: sha256(nextRaw) });
}

const report = {
  schema: "donggrol.p1_browser_scenario_correction.v1",
  mode: apply ? "apply" : "plan",
  pass: true,
  exactModifyCount: sources.length,
  exactModifyBytes: sources.reduce((sum, source) => sum + source.bytes, 0),
  changedFiles: sources.map((source) => ({ relative: source.relative, beforeSha256: source.sha256, afterSha256: source.afterSha256 })),
  backupDir: null,
};

if (apply) {
  const backupDir = path.join(backupRoot, attemptId());
  await mkdir(path.join(backupDir, "files", "scripts"), { recursive: true });
  const manifestFiles = [];
  for (const source of sources) {
    const backup = path.join(backupDir, "files", source.relative);
    await copyFile(source.absolute, backup);
    const info = await stat(source.absolute);
    manifestFiles.push({ relative: source.relative, bytes: info.size, sha256: source.sha256 });
  }
  await writeFile(path.join(backupDir, "manifest.json"), `${JSON.stringify({ schema: "donggrol.p1_browser_scenario_correction_backup.v1", created_at: new Date().toISOString(), files: manifestFiles }, null, 2)}\n`, "utf8");
  for (const source of sources) await writeFile(source.absolute, source.nextRaw, "utf8");
  for (const source of sources) {
    const observed = sha256(await readFile(source.absolute));
    if (observed !== source.afterSha256) throw new Error(`postwrite_hash_mismatch:${source.relative}`);
  }
  report.backupDir = backupDir;
}

console.log(JSON.stringify(report, null, 2));
