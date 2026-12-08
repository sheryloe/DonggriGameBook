import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const backupRoot = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-17\p1-five-ending-dispatch`;
const apply = process.argv.includes("--apply");
const confirm = process.argv.includes("--confirm-part1-five-ending-dispatch");
if (apply !== confirm) throw new Error("double_confirmation_required");

const sha = (value) => createHash("sha256").update(value).digest("hex");
const packagePath = resolve(root, "package.json");
const qaPath = resolve(root, "scripts/qa-part1-five-ending-dispatch.mjs");
const expected = {
  package: "8905f9d1048ab7848c27c8c19812e5763ccdc4bcd9b813c1004f7c86b73d2673",
  qa: "ab6678c30c3bb5603f48134618a0e007f44bc39804722275bf00dc862b9d13e2"
};
for (const [label, filePath] of [["package", packagePath], ["qa", qaPath]]) {
  const actual = sha(readFileSync(filePath));
  if (actual !== expected[label]) throw new Error(`preimage:${label}:${actual}`);
}

const original = readFileSync(packagePath, "utf8");
const normalized = original.replaceAll("\r\n", "\n");
const qaAnchor = '    "qa:part1:long": "node scripts/qa-part1-long-route.mjs",';
const opsAnchor = '    "ops:part1:executable-state-graph": "scripts\\\\ops-part1-executable-state-graph.bat",';
if (!normalized.includes(qaAnchor) || !normalized.includes(opsAnchor)) throw new Error("package_anchor_missing");
if (normalized.includes('"qa:part1:five-ending-dispatch"') || normalized.includes('"ops:part1:five-ending-dispatch"')) throw new Error("already_registered");
let next = normalized
  .replace(qaAnchor, `${qaAnchor}\n    "qa:part1:five-ending-dispatch": "node scripts/qa-part1-five-ending-dispatch.mjs http://127.0.0.1:5181/",`)
  .replace(opsAnchor, `${opsAnchor}\n    "ops:part1:five-ending-dispatch": "scripts\\\\ops-part1-five-ending-dispatch.bat",`);
if (original.includes("\r\n")) next = next.replaceAll("\n", "\r\n");

const report = {
  schema: "donggrol.p1_five_ending_dispatch_ops.v1",
  mode: apply ? "apply" : "plan",
  pass: true,
  outputs: [{ path: "package.json", before_sha256: sha(readFileSync(packagePath)), after_sha256: sha(Buffer.from(next)) }],
  qa_script: { path: "scripts/qa-part1-five-ending-dispatch.mjs", sha256: expected.qa },
  recovery: null
};

if (apply) {
  mkdirSync(backupRoot, { recursive: true });
  const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const attemptDir = join(backupRoot, attemptId);
  const backupPath = join(attemptDir, "files", "package.json");
  mkdirSync(dirname(backupPath), { recursive: true });
  copyFileSync(packagePath, backupPath);
  if (sha(readFileSync(backupPath)) !== expected.package) throw new Error("backup_hash:package.json");
  const manifest = `${JSON.stringify({
    schema: "donggrol.p1_five_ending_dispatch_backup.v1",
    attempt_id: attemptId,
    files: [{ path: "package.json", bytes: statSync(packagePath).size, sha256: expected.package }]
  }, null, 2)}\n`;
  writeFileSync(join(attemptDir, "manifest.json"), manifest);
  writeFileSync(packagePath, next, "utf8");
  report.recovery = { path: attemptDir, manifest_sha256: sha(Buffer.from(manifest)) };
  writeFileSync(join(attemptDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`);
}

console.log(JSON.stringify(report, null, 2));
