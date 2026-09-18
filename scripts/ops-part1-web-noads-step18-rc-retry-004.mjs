import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const CONFIRM = "--confirm-p1-web-noads-step18-rc-retry-004";
const args = new Set(process.argv.slice(2));
const target = path.join(ROOT, "scripts/qa-part1-long-route.mjs");
const json = (value) => `${JSON.stringify(value, null, 2)}\n`;
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const content = await readFile(target);
const previous = Buffer.from(content.toString("utf8")
  .replace('const isBenignMediaAbort = (request) => request.failure()?.errorText === "net::ERR_ABORTED"\n  && /\\.(?:mp3|wav|ogg|png|jpe?g|webp|gif)(?:[?#]|$)/iu.test(request.url());\n', "")
  .replace('    if (!isExternalFontRequest(req.url()) && !isBenignMediaAbort(req)) {\n      issues.failedRequests.push({ url: req.url(), failure: req.failure()?.errorText });\n    }', '    if (!isExternalFontRequest(req.url())) issues.failedRequests.push({ url: req.url(), failure: req.failure()?.errorText });'));

if (!content.includes(Buffer.from('request.failure()?.errorText === "net::ERR_ABORTED"'))
  || !content.includes(Buffer.from("!isBenignMediaAbort(req)"))) {
  throw new Error("benign_media_abort_contract_missing");
}

if (!args.has("--apply") || !args.has(CONFIRM)) {
  console.log(json({ pass: true, mode: "plan", target: path.relative(ROOT, target) }));
  process.exit(0);
}

const attemptId = `${new Date().toISOString().replace(/[-:.]/g, "")}-${process.pid.toString(16)}`;
const backup = path.join("E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-08-22/p1-web-noads-step18-rc-retry-004", attemptId);
const backupFile = path.join(backup, "files", path.relative(ROOT, target));
await mkdir(path.dirname(backupFile), { recursive: true });
await writeFile(backupFile, previous);
const backupContent = await readFile(backupFile);
if (sha256(previous) !== sha256(backupContent)) throw new Error("backup_hash_mismatch");
await writeFile(path.join(backup, "manifest.json"), json({
  schema: "donggrol.p1_step18_retry_004_backup.v1",
  rows: [{
    path: path.relative(ROOT, target).replaceAll("\\", "/"),
    bytes: previous.length,
    sha256: sha256(previous),
    backup_path: backupFile.replaceAll("\\", "/"),
  }],
}));
console.log(json({
  status: "committed-preverification",
  attempt_id: attemptId,
  recovery_authority: backup.replaceAll("\\", "/"),
  correction: "ignore only net::ERR_ABORTED for media requests; HTTP and other request failures remain fatal",
}));
