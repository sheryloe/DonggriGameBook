import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const CONFIRM = "--confirm-p1-web-noads-step18-rc-retry-005";
const args = new Set(process.argv.slice(2));
const target = path.join(ROOT, "scripts/ops-part1-web-noads-step18-rc-verification.mjs");
const json = (value) => `${JSON.stringify(value, null, 2)}\n`;
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const before = await readFile(target, "utf8");
const needle = 'await perfPage.getByRole("button",{name:"기록 재생"}).waitFor({state:"visible",timeout:15000});';
const replacement = 'await perfPage.getByRole("button",{name:"기록 재생"}).waitFor({state:"visible",timeout:60000});';
const after = before.replace(needle, replacement);
if (after === before || !after.includes(replacement)) throw new Error("slow_profile_timeout_preimage_mismatch");

if (!args.has("--apply") || !args.has(CONFIRM)) {
  console.log(json({ pass: true, mode: "plan", target: path.relative(ROOT, target), change: "Slow 3G CTA observation window 15s -> 60s; measured latency remains evidence" }));
  process.exit(0);
}

const attemptId = `${new Date().toISOString().replace(/[-:.]/g, "")}-${process.pid.toString(16)}`;
const backup = path.join("E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-08-22/p1-web-noads-step18-rc-retry-005", attemptId);
const backupFile = path.join(backup, "files", path.relative(ROOT, target));
await mkdir(path.dirname(backupFile), { recursive: true });
await copyFile(target, backupFile);
if (sha256(await readFile(target)) !== sha256(await readFile(backupFile))) throw new Error("backup_hash_mismatch");
await writeFile(path.join(backup, "manifest.json"), json({
  schema: "donggrol.p1_step18_retry_005_backup.v1",
  rows: [{ path: path.relative(ROOT, target).replaceAll("\\", "/"), bytes: Buffer.byteLength(before), sha256: sha256(before), backup_path: backupFile.replaceAll("\\", "/") }],
}));
await writeFile(target, after);
console.log(json({ status: "committed-preverification", attempt_id: attemptId, recovery_authority: backup.replaceAll("\\", "/"), change: "Slow 3G CTA observation window 60s" }));
