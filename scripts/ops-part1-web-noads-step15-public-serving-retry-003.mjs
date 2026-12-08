import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const CONFIRM = "--confirm-p1-web-noads-step15-public-serving-retry-003";
const args = new Set(process.argv.slice(2));
const json = (value) => `${JSON.stringify(value, null, 2)}\n`;
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const testFile = path.join(ROOT, "scripts/test-part1-toss-font-policy.mjs");
const packageFile = path.join(ROOT, "package.json");
const testBefore = await readFile(testFile, "utf8");
const testAfter = testBefore.replace('apps/part1/src/styles.css', 'apps/part1/src/index.css');
if (testAfter === testBefore) throw new Error("font_policy_css_path_preimage_mismatch");
const packageBefore = await readFile(packageFile, "utf8");
const packageJson = JSON.parse(packageBefore);
packageJson.scripts["ops:part1:web-noads-step15-public-serving-retry-003"] = "scripts\\ops-part1-web-noads-step15-public-serving-retry-003.bat";
const packageAfter = json(packageJson);
const outputs = [[testFile, testAfter], [packageFile, packageAfter]];
if (!args.has("--apply") || !args.has(CONFIRM)) {
  console.log(json({ pass: true, mode: "plan", outputs: outputs.map(([file]) => path.relative(ROOT, file).replaceAll("\\", "/")) }));
  process.exit(0);
}
const attemptId = `${new Date().toISOString().replace(/[-:.]/g, "")}-${process.pid.toString(16)}`;
const backupRoot = `E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-08-22/p1-web-noads-step15-public-serving-retry-003/${attemptId}`;
const rows = [];
for (const [file] of outputs) {
  const before = await readFile(file);
  const destination = path.join(backupRoot, "files", path.relative(ROOT, file));
  await mkdir(path.dirname(destination), { recursive: true });
  await copyFile(file, destination);
  const copied = await readFile(destination);
  if (sha256(before) !== sha256(copied)) throw new Error(`backup_hash_mismatch:${file}`);
  rows.push({ path: path.relative(ROOT, file).replaceAll("\\", "/"), bytes: before.length, sha256: sha256(before), backup_path: destination.replaceAll("\\", "/") });
}
await writeFile(path.join(backupRoot, "manifest.json"), json({ schema: "donggrol.p1_step15_public_serving_retry_003_backup.v1", rows }));
for (const [file, content] of outputs) await writeFile(file, content);
const evidenceRoot = "G:/Donggri_DevDrive/storage/codex-control/specs/20260821-donggrolgamebook-p1-web-noads-public-v1/evidence/DonggrolGameBook/2026-08-22/step-15-public-disclosures";
await mkdir(evidenceRoot, { recursive: true });
await writeFile(path.join(evidenceRoot, "20260821T154441330Z-7bd8-failed-closed-committed.json"), json({ schema: "donggrol.p1_web_noads_step15_public_serving_retry.v1", status: "failed-closed-committed", attempt_id: "20260821T154441330Z-7bd8", recovery_authority: "E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-08-22/p1-web-noads-step15-public-serving-retry-002/20260821T154441330Z-7bd8", failure_classification: "deterministic-post-write-test-path", error: "ENOENT apps/part1/src/styles.css", automatic_retry: false }));
const evidence = { schema: "donggrol.p1_web_noads_step15_public_serving_retry.v1", status: "committed-preverification", attempt_id: attemptId, recovery_authority: backupRoot, correction: "apps/part1/src/index.css" };
await writeFile(path.join(evidenceRoot, `${attemptId}-public-serving-retry-003.json`), json(evidence));
console.log(json(evidence));
