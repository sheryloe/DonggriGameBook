import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const CONFIRM = "--confirm-p1-web-noads-step18-slow-bootstrap-fix";
const args = new Set(process.argv.slice(2));
const files = [
  "apps/part1/src/loaders/runtimeLoadPolicy.ts",
  "apps/part1/src/loaders/contentLoader.ts",
];
const before = new Map(await Promise.all(files.map(async (file) => [file, await readFile(path.join(ROOT, file), "utf8")]))) ;
const after = new Map(before);
after.set(files[0], before.get(files[0])
  .replace('export const PART1_CONTENT_FETCH_POLICY = Object.freeze({ timeoutMs: 8_000, maxAttempts: 3, backoffMs: [0, 500, 1_500] as const });', 'export const PART1_CONTENT_FETCH_POLICY = Object.freeze({ timeoutMs: 8_000, maxAttempts: 3, backoffMs: [0, 500, 1_500] as const });\nexport const PART1_BOOTSTRAP_FETCH_TIMEOUT_MS = 30_000;')
  .replace('export async function fetchPart1Text(resourceId: string, signal?: AbortSignal): Promise<string> {\n  const policy = PART1_CONTENT_FETCH_POLICY;', 'export async function fetchPart1Text(resourceId: string, signal?: AbortSignal, timeoutMs = PART1_CONTENT_FETCH_POLICY.timeoutMs): Promise<string> {\n  const policy = { ...PART1_CONTENT_FETCH_POLICY, timeoutMs };'));
after.set(files[1], before.get(files[1])
  .replace('  emitPart1ResourceState,\n  fetchPart1Text,', '  emitPart1ResourceState,\n  fetchPart1Text,\n  PART1_BOOTSTRAP_FETCH_TIMEOUT_MS,')
  .replace('const bootstrapText = await fetchPart1Text(index.bootstrap.url, signal);', 'const bootstrapText = await fetchPart1Text(index.bootstrap.url, signal, PART1_BOOTSTRAP_FETCH_TIMEOUT_MS);'));
if (after.get(files[0]) === before.get(files[0]) || after.get(files[1]) === before.get(files[1])) throw new Error("slow_bootstrap_preimage_mismatch");
const json = (value) => `${JSON.stringify(value, null, 2)}\n`;
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
if (!args.has("--apply") || !args.has(CONFIRM)) {
  console.log(json({ pass: true, mode: "plan", files, scope: "bootstrap body only 30s; index/chapter fetch remains 8s" }));
  process.exit(0);
}
const attemptId = `${new Date().toISOString().replace(/[-:.]/g, "")}-${process.pid.toString(16)}`;
const backup = path.join("E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-08-22/p1-web-noads-step18-slow-bootstrap-fix", attemptId);
const rows = [];
for (const file of files) {
  const source = path.join(ROOT, file);
  const destination = path.join(backup, "files", file);
  await mkdir(path.dirname(destination), { recursive: true });
  await copyFile(source, destination);
  if (sha256(await readFile(source)) !== sha256(await readFile(destination))) throw new Error(`backup_hash_mismatch:${file}`);
  rows.push({ path: file, bytes: Buffer.byteLength(before.get(file)), sha256: sha256(before.get(file)), backup_path: destination.replaceAll("\\", "/") });
}
await writeFile(path.join(backup, "manifest.json"), json({ schema: "donggrol.p1_step18_slow_bootstrap_backup.v1", rows }));
for (const file of files) await writeFile(path.join(ROOT, file), after.get(file));
console.log(json({ status: "committed-preverification", attempt_id: attemptId, recovery_authority: backup.replaceAll("\\", "/"), files }));
