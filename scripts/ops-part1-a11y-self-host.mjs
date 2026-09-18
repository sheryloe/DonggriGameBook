import { createHash, randomBytes } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CONFIRM = "--confirm-part1-a11y-self-host";
const BACKUP_ROOT = "E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-08-17/p1-a11y-self-host";
const TARGETS = [
  "scripts/qa-part1-a11y-route-states-self-host.mjs",
  "scripts/audit-part1-mobile-a11y.mjs",
  "package.json",
];
const read = (path) => readFileSync(resolve(ROOT, path), "utf8");
const sha = (value) => createHash("sha256").update(value).digest("hex");
const before = Object.fromEntries(TARGETS.map((path) => [path, read(path)]));
const after = { ...before };

const packageJson = JSON.parse(after["package.json"]);
const qaGate = "qa:part1:a11y-route-states";
const qaCommand = "node scripts/qa-part1-a11y-route-states-self-host.mjs";
const opsGate = "ops:part1:a11y-self-host";
const opsCommand = "node scripts/ops-part1-a11y-self-host.mjs";
if (packageJson.scripts?.[qaGate] !== qaCommand) packageJson.scripts[qaGate] = qaCommand;
if (packageJson.scripts?.[opsGate] && packageJson.scripts[opsGate] !== opsCommand) throw new Error("package_ops_gate_drift");
if (!packageJson.scripts?.[opsGate]) packageJson.scripts[opsGate] = opsCommand;
after["package.json"] = `${JSON.stringify(packageJson, null, 2)}\n`;

const mobileExitBefore = 'if (matrix.some((row) => row.status === "FAIL")) process.exitCode = 1;';
const mobileExitAfter = 'if (!browserAvailable || matrix.some((row) => row.status === "FAIL")) process.exitCode = 1;';
if (!after["scripts/audit-part1-mobile-a11y.mjs"].includes(mobileExitAfter)) {
  if (!after["scripts/audit-part1-mobile-a11y.mjs"].includes(mobileExitBefore)) throw new Error("mobile_exit_anchor_drift");
  after["scripts/audit-part1-mobile-a11y.mjs"] = after["scripts/audit-part1-mobile-a11y.mjs"].replace(mobileExitBefore, mobileExitAfter);
}

const changed = TARGETS.filter((path) => before[path] !== after[path]);
const apply = process.argv.includes("--apply");
const confirmed = process.argv.includes(CONFIRM);
if (apply !== confirmed) throw new Error(`double_confirmation_required:--apply:${CONFIRM}`);

let recovery = null;
if (apply) {
  const attemptId = `${new Date().toISOString().replace(/[-:.TZ]/gu, "").slice(0, 17)}-${randomBytes(4).toString("hex")}`;
  const attemptDir = resolve(BACKUP_ROOT, attemptId);
  let bytes = 0;
  const manifestTargets = [];
  for (const path of TARGETS) {
    const source = resolve(ROOT, path);
    const backup = resolve(attemptDir, path);
    mkdirSync(dirname(backup), { recursive: true });
    copyFileSync(source, backup);
    const sourceHash = sha(readFileSync(source));
    const backupHash = sha(readFileSync(backup));
    if (sourceHash !== backupHash) throw new Error(`backup_hash_mismatch:${path}`);
    const size = statSync(source).size;
    bytes += size;
    manifestTargets.push({ path, bytes: size, sha256: sourceHash });
  }
  const manifest = { schema: "donggrol.part1.a11y_self_host_backup.v1", attempt_id: attemptId, targets: manifestTargets };
  const manifestText = `${JSON.stringify(manifest, null, 2)}\n`;
  writeFileSync(resolve(attemptDir, "manifest.json"), manifestText, "utf8");
  for (const path of changed) writeFileSync(resolve(ROOT, path), after[path], "utf8");
  recovery = { path: attemptDir, manifest_sha256: sha(manifestText), files: TARGETS.length, bytes };
}

console.log(JSON.stringify({ schema: "donggrol.part1.a11y_self_host_ops.v1", mode: apply ? "apply" : "plan", pass: true, changed, recovery }, null, 2));
