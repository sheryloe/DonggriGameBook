import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SPEC = path.resolve(ROOT, "..", "..", "storage", "codex-control", "specs", "20260815-donggrolgamebook-p1-toss-mobile-completion-v1");
const BACKUP_PARENT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-17\p1-j11-sdd-postflight`;
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes("--confirm-part1-j11-sdd-postflight");
const sha256 = (value) => createHash("sha256").update(value).digest("hex");

if (APPLY && !CONFIRMED) throw new Error("missing_confirmation:--confirm-part1-j11-sdd-postflight");

const targets = [
  ["checklist.md", "d1e27c18cefc551b84535a4887020f3a1908e14144149380c830e849e1b5cf21"],
  ["evidence.md", "7ce4115c8a0baeac4331faf02274eb1bb15af58f78dd500a6f84cfc5f439aeac"],
  ["handoff.md", "4fa24f6c74c20ee72490921c977563ff25e98fe77005d63560438c6019b372e1"],
];

function assertInside(parent, child, label) {
  const relative = path.relative(path.resolve(parent), path.resolve(child));
  if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) throw new Error(`path_boundary:${label}:${child}`);
}

function replaceOnce(value, before, after, label) {
  const first = value.indexOf(before);
  if (first < 0 || value.indexOf(before, first + before.length) >= 0) throw new Error(`replace_cardinality:${label}`);
  return `${value.slice(0, first)}${after}${value.slice(first + before.length)}`;
}

const current = new Map();
for (const [relative, expected] of targets) {
  const absolute = path.join(SPEC, relative);
  assertInside(SPEC, absolute, relative);
  const bytes = readFileSync(absolute);
  const actual = sha256(bytes);
  if (actual !== expected) throw new Error(`preimage_drift:${relative}:${actual}`);
  current.set(relative, { relative, absolute, bytes, text: bytes.toString("utf8"), sha256: actual });
}

let checklist = current.get("checklist.md").text;
checklist = replaceOnce(checklist,
  "- [ ] J-11 `TODO` Remove `location.replace` from locked-part stubs if it remains in the current Toss path.",
  "- [x] J-11 `PASS` Locked-part stubs contain no `location.replace` or meta refresh and retain an accessible static return link to the Part list.",
  "checklist-j11");

let evidence = current.get("evidence.md").text;
evidence = replaceOnce(evidence,
  "| J-11 | TODO | checklist.md#J-11 | Identified; item-specific completion evidence absent, stale, failed, or incomplete | CONTROL |",
  "| J-11 | PASS | checklist.md#J-11 | Locked-part build stub has no automatic navigation or meta refresh; accessible static Part-list return link and positive/negative executable audit pass | CONTROL |",
  "evidence-ledger-j11");
evidence += `\n## 2026-08-17 T-010 J-11 locked-Part navigation closure\n\n- J-11 is PASS. The generated locked-Part stub no longer invokes \`location.replace\`, contains no meta refresh, and retains an accessible static link back to the Part list. Interactive Toss shell navigation outside the bounded locked-stub generator was not reclassified by this gate.\n- \`apps/toss/build.mjs\` changed from SHA-256 \`b3c262052f4f5694fcb4d8299edcce6d19fee12a09c1ffe1c4c52dc3ed49e562\` to \`4c4a7ab7c88e52cd2e52efe72c3d213ac7f3b8a63e41a569b08e4babfb21e9ef\`. First recovery authority: \`E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-08-17/p1-toss-locked-stub-navigation/20260817T063513376Z-61714cb8\`; prechange manifest SHA-256 \`ba0dfce6c12a5f8ddf436a4b825456a88fc0f3b50b5d8959a8b07f47e23ad7a5\`.\n- The dedicated positive and negative audit is registered in the full content guard. QA-registration recovery authority: \`E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-08-17/p1-toss-locked-stub-qa-registration/20260817T065131144Z-0abcf991\`; prechange manifest SHA-256 \`45d1e4d1f5b168c1c366b0283bf3d8e0d353beb043696673b3c129f26fc87940\`. Positive audit reports static return link true, meta refresh absent, and zero \`location.replace\` findings; the negative fixture is correctly rejected.\n- Root aggregate \`npm run qa:part1:content-guard\` exited 0 after registration. Safe, balanced, and risky routes all reached CH05 RESULT with page, console, bad-response, and failed-request counts zero. Commit, push, delete, deploy, upload, Cloudflare, secrets, and auth mutation did not occur.\n`;

let handoff = current.get("handoff.md").text;
handoff += `\n## T-010 J-11 terminal handoff\n\n- J-11 is PASS. Locked-Part generated stubs expose a static accessible Part-list return link and contain neither \`location.replace\` nor meta refresh. The registered positive/negative audit and the latest full content guard pass; all three long routes finish at CH05 RESULT with page/console/network errors zero.\n- Runtime recovery authority is \`E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-08-17/p1-toss-locked-stub-navigation/20260817T063513376Z-61714cb8\`; QA-registration authority is \`E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-08-17/p1-toss-locked-stub-qa-registration/20260817T065131144Z-0abcf991\`.\n`;

const outputs = [["checklist.md", checklist], ["evidence.md", evidence], ["handoff.md", handoff]]
  .map(([relative, body]) => ({ relative, body, absolute: path.join(SPEC, relative), bytes: Buffer.byteLength(body), sha256: sha256(Buffer.from(body)) }));

const report = {
  schema: "donggrol.p1_j11_sdd_postflight.v1",
  mode: APPLY ? "apply" : "plan",
  status: APPLY ? "terminal-verified" : "planned",
  outputs: outputs.map(({ body, absolute, ...row }) => row),
  protected_rows_untouched: ["J-01", "J-02", "J-03", "I-09"],
  writes_performed: false,
  backup_dir: null,
  pass: true,
};

if (APPLY) {
  mkdirSync(BACKUP_PARENT, { recursive: true });
  const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = path.join(BACKUP_PARENT, attemptId);
  assertInside(BACKUP_PARENT, backupDir, "backup-attempt");
  if (existsSync(backupDir)) throw new Error(`backup_exists:${backupDir}`);
  mkdirSync(backupDir, { recursive: false });
  const files = [];
  for (const entry of current.values()) {
    const backup = path.join(backupDir, "files", entry.relative);
    mkdirSync(path.dirname(backup), { recursive: true });
    copyFileSync(entry.absolute, backup);
    const backupBytes = readFileSync(backup);
    if (sha256(backupBytes) !== entry.sha256) throw new Error(`backup_hash_mismatch:${entry.relative}`);
    files.push({ relative: entry.relative, source: entry.absolute, backup, bytes: backupBytes.length, sha256: entry.sha256 });
  }
  const prechangeText = `${JSON.stringify({ schema: "donggrol.p1_j11_sdd_backup.v1", attempt_id: attemptId, files }, null, 2)}\n`;
  writeFileSync(path.join(backupDir, "prechange-manifest.json"), prechangeText, "utf8");
  for (const output of outputs) writeFileSync(output.absolute, output.body, "utf8");
  for (const output of outputs) {
    const bytes = readFileSync(output.absolute);
    if (bytes.length !== output.bytes || sha256(bytes) !== output.sha256) throw new Error(`postwrite_mismatch:${output.relative}`);
  }
  report.writes_performed = true;
  report.backup_dir = backupDir;
  report.prechange_manifest_sha256 = sha256(Buffer.from(prechangeText));
  writeFileSync(path.join(backupDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
}

console.log(JSON.stringify(report, null, 2));
