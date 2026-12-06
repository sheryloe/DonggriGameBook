import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const TARGET = resolve(ROOT, "apps/toss/build.mjs");
const BACKUP_PARENT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-17\p1-toss-locked-stub-navigation`;
const EXPECTED_SHA256 = "b3c262052f4f5694fcb4d8299edcce6d19fee12a09c1ffe1c4c52dc3ed49e562";
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes("--confirm-part1-toss-locked-stub-navigation");
if (APPLY && !CONFIRMED) throw new Error("missing_confirmation:--confirm-part1-toss-locked-stub-navigation");

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const rel = relative(ROOT, TARGET);
if (!rel || rel.startsWith("..") || isAbsolute(rel)) throw new Error("target_boundary");
const before = readFileSync(TARGET, "utf8");
if (sha256(Buffer.from(before)) !== EXPECTED_SHA256) throw new Error(`preimage_drift:${sha256(Buffer.from(before))}`);

const oldBlock = `      \`<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover" />\` +
      \`<meta http-equiv="refresh" content="0;url=../../index.html?locked=\${partId}" />\` +
      \`<title>잠긴 Part</title></head><body>\` +
      \`<script>location.replace("../../index.html?locked=\${partId}")</script>\` +
      \`<p>\${partId}는 아직 열리지 않았습니다.</p></body></html>\\n\`,`;
const newBlock = `      \`<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover" />\` +
      \`<title>잠긴 Part</title></head><body><main>\` +
      \`<h1>\${partId}는 아직 열리지 않았습니다.</h1>\` +
      \`<p>앞 Part를 완료한 뒤 다시 확인해 주세요.</p>\` +
      \`<a href="../../index.html?locked=\${partId}">전체 Part로 돌아가기</a>\` +
      \`</main></body></html>\\n\`,`;
const first = before.indexOf(oldBlock);
if (first < 0 || before.indexOf(oldBlock, first + oldBlock.length) >= 0) throw new Error("replace_cardinality");
const after = `${before.slice(0, first)}${newBlock}${before.slice(first + oldBlock.length)}`;
const report = {
  schema: "donggrol.p1_toss_locked_stub_navigation.v1",
  mode: APPLY ? "apply" : "plan",
  status: APPLY ? "committed-preverification" : "planned",
  target: rel.replaceAll("\\", "/"),
  before_sha256: EXPECTED_SHA256,
  after_sha256: sha256(Buffer.from(after)),
  before_bytes: Buffer.byteLength(before),
  after_bytes: Buffer.byteLength(after),
  backup_dir: null,
  writes_performed: false,
  pass: true,
};

if (APPLY) {
  const attempt = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = join(BACKUP_PARENT, attempt);
  if (existsSync(backupDir)) throw new Error("backup_attempt_exists");
  mkdirSync(backupDir, { recursive: true });
  const backupPath = join(backupDir, "apps/toss/build.mjs");
  mkdirSync(dirname(backupPath), { recursive: true });
  copyFileSync(TARGET, backupPath);
  if (sha256(readFileSync(backupPath)) !== EXPECTED_SHA256) throw new Error("backup_verification_failed");
  writeFileSync(join(backupDir, "prechange-manifest.json"), `${JSON.stringify({ schema: "donggrol.p1_toss_locked_stub_navigation_backup.v1", attempt, source: TARGET, backup: backupPath, bytes: Buffer.byteLength(before), sha256: EXPECTED_SHA256 }, null, 2)}\n`, "utf8");
  writeFileSync(TARGET, after, "utf8");
  if (sha256(readFileSync(TARGET)) !== report.after_sha256) throw new Error("postwrite_drift");
  report.backup_dir = backupDir;
  report.writes_performed = true;
  writeFileSync(join(backupDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
}

console.log(JSON.stringify(report, null, 2));
