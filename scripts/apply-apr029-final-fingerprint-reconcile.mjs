import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const apply = process.argv.includes("--apply");
const repoRoot = process.cwd();
const specRoot = "G:\\Donggri_DevDrive\\storage\\codex-control\\specs\\20260714-donggrolgamebook-part1-4-950-quality-spine-v1";

const statusResult = spawnSync(
  "git",
  ["status", "--porcelain=v1", "-uall"],
  { cwd: repoRoot, encoding: "utf8", windowsHide: true }
);
if (statusResult.status !== 0) throw new Error(`git_status_failed:${statusResult.status}`);
const normalizedStatus = statusResult.stdout.replace(/\r\n/gu, "\n");
const statusLines = normalizedStatus.split("\n").filter(Boolean);
const fingerprint = {
  entries: statusLines.length,
  tracked: statusLines.filter((line) => !line.startsWith("??")).length,
  untracked: statusLines.filter((line) => line.startsWith("??")).length,
  bytes: Buffer.byteLength(normalizedStatus),
  sha256: crypto.createHash("sha256").update(normalizedStatus).digest("hex")
};

const specs = [
  {
    path: path.join(specRoot, "metadata.md"),
    sha256: "bcfde8b3cd3acb6bb74af73eaf767a7e24e83e885e48f91a1228499355e885a8",
    before: "- current_dirty_fingerprint: 1,111 porcelain entries (55 tracked / 1,056 untracked), 54,096 LF-normalized bytes, SHA-256 `0996a516976b5895cddff513a661db8837106525f1355bd2f78a4136bbfb5921`",
    after: `- current_dirty_fingerprint: ${fingerprint.entries.toLocaleString("en-US")} porcelain entries (${fingerprint.tracked} tracked / ${fingerprint.untracked.toLocaleString("en-US")} untracked), ${fingerprint.bytes.toLocaleString("en-US")} LF-normalized bytes, SHA-256 \`${fingerprint.sha256}\``
  },
  {
    path: path.join(specRoot, "evidence.md"),
    sha256: "273daa9c3ba72990c30ee73e21db1febe68954c90225514303eba83b09316c0d",
    before: "- Final observed repo authority for this transition: `main@76e741cc4ce6eca21ee06772c90c9497c60d2121`; 1,111 porcelain entries (55 tracked / 1,056 untracked), 54,096 LF-normalized bytes, SHA-256 `0996a516976b5895cddff513a661db8837106525f1355bd2f78a4136bbfb5921`. Commit, push, deploy, branch mutation, deletion, protected score uplift, bundle, and AIT did not occur.",
    after: `- The obsolete \`audit-apr029-defeat-lifetime-and-p3-boot-v3.mjs\` is superseded and has zero package/aggregate references; the registered authority is \`audit-apr029-defeat-lifetime-v5.mjs\` plus \`audit-apr029-p3-entry-initialization-gate-v4.mjs\`. The old file is preserved as prior attempt evidence and is not a release gate.
- Final observed repo authority for this transition: \`main@76e741cc4ce6eca21ee06772c90c9497c60d2121\`; ${fingerprint.entries.toLocaleString("en-US")} porcelain entries (${fingerprint.tracked} tracked / ${fingerprint.untracked.toLocaleString("en-US")} untracked), ${fingerprint.bytes.toLocaleString("en-US")} LF-normalized bytes, SHA-256 \`${fingerprint.sha256}\`. Commit, push, deploy, branch mutation, deletion, protected score uplift, bundle, and AIT did not occur.`
  }
];

function sha256(bytes) {
  return crypto.createHash("sha256").update(bytes).digest("hex");
}

const prepared = specs.map((spec) => {
  const bytes = fs.readFileSync(spec.path);
  const actual = sha256(bytes);
  if (actual !== spec.sha256) {
    throw new Error(`sha256_drift:${spec.path}:expected=${spec.sha256}:actual=${actual}`);
  }
  const source = bytes.toString("utf8");
  const first = source.indexOf(spec.before);
  if (first < 0 || source.indexOf(spec.before, first + spec.before.length) >= 0) {
    throw new Error(`replacement_contract_failed:${spec.path}`);
  }
  const output = source.slice(0, first) + spec.after + source.slice(first + spec.before.length);
  return { ...spec, output, afterSha256: sha256(Buffer.from(output, "utf8")) };
});

if (apply) {
  for (const item of prepared) fs.writeFileSync(item.path, item.output, "utf8");
}

console.log(JSON.stringify({
  schema: "donggrol.apr029_final_fingerprint_reconcile.v1",
  mode: apply ? "apply" : "dry-run",
  fingerprint,
  documents: prepared.map((item) => ({
    path: path.relative(repoRoot, item.path),
    before_sha256: item.sha256,
    after_sha256: item.afterSha256
  }))
}, null, 2));
