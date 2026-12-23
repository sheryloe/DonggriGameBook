import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BACKUP_PARENT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-17\p1-mobile-bootstrap-test-contract-correction`;
const APPLY = process.argv.includes("--apply");
if (APPLY && !process.argv.includes("--confirm-part1-mobile-bootstrap-test-contract-correction")) throw new Error("missing_confirmation");
const hash = (value) => createHash("sha256").update(value).digest("hex");
const expected = "728b835d348489a539a2451dbc809b237c36f1e0922d126f0ad99316b9134cfd";
const targets = ["scripts/test-part1-mobile-bootstrap.ts", "scripts/templates/part1-mobile-bootstrap/test-part1-mobile-bootstrap.ts"];
const outputs = targets.map((relative) => {
  const absolute = path.join(ROOT, relative); const before = readFileSync(absolute); const actual = hash(before);
  if (actual !== expected) throw new Error(`preimage_drift:${relative}:${actual}`);
  let body = before.toString("utf8");
  const beforeAnchor = 'const app = read("apps/part1/src/App.tsx").toString("utf8");';
  const afterAnchor = `${beforeAnchor}\nconst policy = read("apps/part1/src/loaders/runtimeLoadPolicy.ts").toString("utf8");`;
  if (body.split(beforeAnchor).length - 1 !== 1) throw new Error(`anchor_cardinality:${relative}`);
  body = body.replace(beforeAnchor, afterAnchor).replace('assert(app.includes("장면 이미지 연결") && app.includes("음성·배경음 연결") && app.includes("작전 기록"), "distinct_recovery_copy");', 'assert(`${app}\\n${policy}`.includes("장면 이미지 연결") && `${app}\\n${policy}`.includes("음성·배경음 연결") && `${app}\\n${policy}`.includes("작전 기록"), "distinct_recovery_copy");');
  return { relative, absolute, before, body, bytes: Buffer.byteLength(body), sha256: hash(Buffer.from(body)) };
});
const report = { schema: "donggrol.p1_mobile_bootstrap_test_contract_correction.v1", mode: APPLY ? "apply" : "plan", status: APPLY ? "committed-preverification" : "planned", outputs: outputs.map(({ absolute, before, body, ...row }) => row), writes_performed: false, backup_dir: null, pass: true };
if (APPLY) {
  mkdirSync(BACKUP_PARENT, { recursive: true }); const id = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`; const backupDir = path.join(BACKUP_PARENT, id);
  if (existsSync(backupDir)) throw new Error("backup_exists"); mkdirSync(backupDir, { recursive: false }); const files = [];
  for (const output of outputs) { const backup = path.join(backupDir, "files", output.relative); mkdirSync(path.dirname(backup), { recursive: true }); copyFileSync(output.absolute, backup); if (hash(readFileSync(backup)) !== expected) throw new Error("backup_hash_mismatch"); files.push({ relative: output.relative, backup, bytes: output.before.length, sha256: expected }); }
  const manifest = `${JSON.stringify({ schema: "donggrol.p1_mobile_bootstrap_test_contract_correction_backup.v1", attempt_id: id, files }, null, 2)}\n`; writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifest);
  for (const output of outputs) writeFileSync(output.absolute, output.body); for (const output of outputs) if (hash(readFileSync(output.absolute)) !== output.sha256) throw new Error("postwrite_mismatch");
  report.writes_performed = true; report.backup_dir = backupDir; report.prechange_manifest_sha256 = hash(Buffer.from(manifest)); writeFileSync(path.join(backupDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`);
}
console.log(JSON.stringify(report, null, 2));
