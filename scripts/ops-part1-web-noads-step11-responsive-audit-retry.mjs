import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const CONFIRM = "--confirm-p1-web-noads-step11-responsive-audit-retry";
const AUDIT = path.join(ROOT, "scripts", "audit-part1-responsive-images.mjs");
const PRODUCER = path.join(ROOT, "scripts", "ops-part1-web-noads-step11-responsive-images.mjs");
const sha = (value) => createHash("sha256").update(value).digest("hex");
const args = new Set(process.argv.slice(2));
if (!args.has("--apply") || !args.has(CONFIRM)) {
  console.log(JSON.stringify({ pass: true, mode: "plan", changes: [AUDIT, PRODUCER] }, null, 2));
  process.exit(0);
}
const attempt = `${new Date().toISOString().replace(/[-:.]/g, "")}-${process.pid.toString(16)}`;
const backup = `E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-08-22/p1-web-noads-step11-responsive-audit-retry/${attempt}`;
await mkdir(path.join(backup, "files"), { recursive: true });
const rows = [];
for (const file of [AUDIT, PRODUCER]) {
  const bytes = await readFile(file);
  const target = path.join(backup, "files", path.basename(file));
  await copyFile(file, target);
  const copied = await readFile(target);
  if (sha(bytes) !== sha(copied)) throw new Error(`backup_hash_mismatch:${file}`);
  rows.push({ path: file.replaceAll("\\", "/"), bytes: bytes.length, sha256: sha(bytes), backup_path: target.replaceAll("\\", "/") });
}
let audit = await readFile(AUDIT, "utf8");
let producer = await readFile(PRODUCER, "utf8");
const beforeAudit = audit;
const beforeProducer = producer;
audit = audit.replace('assert.match(runtime,/sizes=/u);', 'assert.match(runtime,/sizes: RESPONSIVE_IMAGE_SIZES/u);');
producer = producer.replace('assert.match(runtime,/sizes=/u);', 'assert.match(runtime,/sizes: RESPONSIVE_IMAGE_SIZES/u);');
if (audit === beforeAudit || producer === beforeProducer) throw new Error("retry_preimage_mismatch");
await writeFile(AUDIT, audit);
await writeFile(PRODUCER, producer);
const evidence = { schema: "donggrol.p1_web_noads_step11_audit_retry.v1", status: "committed-preverification", attempt_id: attempt, recovery_authority: backup, cause: "spread_props_emit_sizes_property_not_literal_jsx_attribute", product_asset_writes: 0, rows };
await writeFile(path.join(backup, "manifest.json"), `${JSON.stringify({ schema: "donggrol.p1_step11_audit_retry_backup.v1", rows }, null, 2)}\n`);
const evidenceDir = "G:/Donggri_DevDrive/storage/codex-control/specs/20260821-donggrolgamebook-p1-web-noads-public-v1/evidence/DonggrolGameBook/2026-08-22/step-11-responsive-images";
await mkdir(evidenceDir, { recursive: true });
await writeFile(path.join(evidenceDir, `${attempt}-audit-retry.json`), `${JSON.stringify(evidence, null, 2)}\n`);
console.log(JSON.stringify(evidence, null, 2));
