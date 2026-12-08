#!/usr/bin/env node
/**
 * Exact P1 cinematic-prologue pre-change backup authority.
 *
 * Plan:  node scripts/ops-part1-cinematic-prologue.mjs
 * Apply: node scripts/ops-part1-cinematic-prologue.mjs --apply --confirm-part1-cinematic-prologue
 */

import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-13\p1-cinematic-prologue\prechange`;
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes("--confirm-part1-cinematic-prologue");
const APPLY_IMPLEMENTATION = process.argv.includes("--implementation");
const SELF_TEST = process.argv.includes("--self-test");
const TARGETS = [
  "apps/part1/src/screens/PrologueScreen.tsx",
  "apps/part1/src/screens/BriefingScreen.tsx",
  "apps/part1/src/utils/prologueVoice.ts",
  "apps/part1/src/content/prologueSequence.ts",
  "apps/part1/src/index.css",
  "scripts/audit-part1-cinematic-prologue.mjs",
  "scripts/ops-part1-cinematic-prologue.mjs",
  "scripts/ops-part1-cinematic-prologue.bat",
  "scripts/templates/part1-cinematic-prologue/prologueSequence.ts",
  "scripts/templates/part1-cinematic-prologue/PrologueScreen.tsx",
  "scripts/templates/part1-cinematic-prologue/prologueVoice.ts",
  "scripts/templates/part1-cinematic-prologue/audit-part1-cinematic-prologue.mjs",
  "scripts/templates/part1-cinematic-prologue/cinematic-prologue.css",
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

function template(relativePath) {
  return readFileSync(resolve(ROOT, "scripts/templates/part1-cinematic-prologue", relativePath), "utf8");
}

function replaceOnce(source, before, after, label) {
  if (!source.includes(before)) throw new Error(`package_anchor_missing:${label}`);
  return source.replace(before, after);
}

if (SELF_TEST) {
  if (APPLY || CONFIRMED || APPLY_IMPLEMENTATION) {
    throw new Error("self_test_must_be_read_only");
  }
  if (!BACKUP_ROOT.startsWith(String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook`)) {
    throw new Error("self_test_backup_boundary_failed");
  }
  if (new Set(TARGETS).size !== TARGETS.length) {
    throw new Error("self_test_duplicate_target");
  }
  for (const relativePath of TARGETS) {
    const target = resolve(ROOT, relativePath);
    if (relative(ROOT, target).startsWith("..")) throw new Error(`self_test_path_boundary:${relativePath}`);
  }
  console.log(JSON.stringify({
    schema: "donggrol.p1_cinematic_prologue_self_test.v1",
    pass: true,
    mode: "self-test-read-only",
    targetCount: TARGETS.length,
    backupRoot: BACKUP_ROOT,
  }, null, 2));
  process.exit(0);
}

const files = TARGETS.map((relativePath) => {
  const source = resolve(ROOT, relativePath);
  if (relative(ROOT, source).startsWith("..")) throw new Error(`path_boundary:${relativePath}`);
  const exists = existsSync(source);
  const bytes = exists ? readFileSync(source) : null;
  return {
    relativePath: relativePath.replaceAll("\\", "/"),
    source,
    existedBefore: exists,
    bytes: bytes?.byteLength ?? 0,
    sha256: bytes ? sha256(bytes) : null
  };
});

const statusEntries = runGit(["status", "--porcelain=v1", "--untracked-files=all"])
  .split(/\r?\n/u)
  .filter(Boolean);
const manifest = {
  schema: "donggrol.p1_cinematic_prologue_backup.v1",
  status: APPLY ? "verified-independent-backup" : "planned",
  generatedAt: new Date().toISOString(),
  repo: ROOT,
  head: runGit(["rev-parse", "HEAD"]),
  branch: runGit(["branch", "--show-current"]),
  dirty: {
    tracked: statusEntries.filter((line) => !line.startsWith("??")).length,
    untracked: statusEntries.filter((line) => line.startsWith("??")).length,
    total: statusEntries.length,
    digest: sha256(statusEntries.join("\n"))
  },
  targetCount: files.length,
  existingTargetCount: files.filter((entry) => entry.existedBefore).length,
  missingTargetCount: files.filter((entry) => !entry.existedBefore).length,
  targetBytes: files.reduce((total, entry) => total + entry.bytes, 0),
  files
};

if (APPLY && !CONFIRMED) throw new Error("missing_confirmation:--confirm-part1-cinematic-prologue");
if (APPLY_IMPLEMENTATION && !APPLY) throw new Error("implementation_requires_apply");

let backupDir = null;
let manifestPath = null;
let manifestSha256 = null;
if (APPLY) {
  backupDir = join(BACKUP_ROOT, attemptId());
  mkdirSync(backupDir, { recursive: true });
  for (const entry of files) {
    if (!entry.existedBefore) continue;
    const backup = join(backupDir, "files", ...entry.relativePath.split("/"));
    mkdirSync(dirname(backup), { recursive: true });
    copyFileSync(entry.source, backup);
    const backupBytes = readFileSync(backup);
    if (backupBytes.byteLength !== entry.bytes || sha256(backupBytes) !== entry.sha256) {
      throw new Error(`backup_verification_failed:${entry.relativePath}`);
    }
    entry.backup = backup;
    entry.backupVerified = true;
  }
  manifest.backupDir = backupDir;
  manifestPath = join(backupDir, "manifest.json");
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  manifestSha256 = sha256(readFileSync(manifestPath));
  if (statSync(manifestPath).size <= 0) throw new Error("empty_manifest");

  if (APPLY_IMPLEMENTATION) {
    const writes = new Map([
      ["apps/part1/src/content/prologueSequence.ts", template("prologueSequence.ts")],
      ["apps/part1/src/screens/PrologueScreen.tsx", template("PrologueScreen.tsx")],
      ["scripts/audit-part1-cinematic-prologue.mjs", template("audit-part1-cinematic-prologue.mjs")],
    ]);
    const cssPath = resolve(ROOT, "apps/part1/src/index.css");
    const css = readFileSync(cssPath, "utf8");
    const cssMarker = "/* P1_CINEMATIC_PROLOGUE_V1 */";
    if (css.includes(cssMarker)) throw new Error("implementation_already_present:css");
    writes.set("apps/part1/src/index.css", `${css.trimEnd()}\n\n${template("cinematic-prologue.css")}\n`);

    const packagePath = resolve(ROOT, "package.json");
    const packageSource = readFileSync(packagePath, "utf8");
    if (packageSource.includes('"qa:part1:cinematic-prologue"')) throw new Error("implementation_already_present:package");
    let nextPackage = replaceOnce(
      packageSource,
      '    "qa:part1:content-guard": "',
      '    "qa:part1:cinematic-prologue": "node scripts/audit-part1-cinematic-prologue.mjs && node scripts/audit-part1-cinematic-prologue.mjs --self-test-forbidden && node scripts/audit-part1-cinematic-prologue.mjs --self-test-missing-skip",\n    "ops:part1:cinematic-prologue": "scripts\\\\ops-part1-cinematic-prologue.bat",\n    "qa:part1:content-guard": "',
      "content-guard-anchor",
    );
    nextPackage = replaceOnce(
      nextPackage,
      ' && npm run qa:part1:encounter-agency-spine",',
      ' && npm run qa:part1:encounter-agency-spine && npm run qa:part1:cinematic-prologue",',
      "content-guard-composition",
    );
    JSON.parse(nextPackage);
    writes.set("package.json", nextPackage);

    for (const [relativePath, content] of writes) {
      const target = resolve(ROOT, relativePath);
      if (relative(ROOT, target).startsWith("..")) throw new Error(`write_path_boundary:${relativePath}`);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, content, "utf8");
      if (readFileSync(target, "utf8") !== content) throw new Error(`write_readback_failed:${relativePath}`);
    }
    manifest.implementation = {
      applied: true,
      files: [...writes.keys()],
      hashes: [...writes.keys()].map((relativePath) => ({
        relativePath,
        sha256: sha256(readFileSync(resolve(ROOT, relativePath))),
      })),
    };
    writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
    manifestSha256 = sha256(readFileSync(manifestPath));
  }
}

console.log(JSON.stringify({
  ...manifest,
  mode: APPLY ? "apply" : "plan",
  pass: true,
  backupDir,
  manifestPath,
  manifestSha256
}, null, 2));
