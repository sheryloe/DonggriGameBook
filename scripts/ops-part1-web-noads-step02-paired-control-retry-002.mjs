#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-21\\p1-web-noads-step02-paired-control-retry-002";
const EVIDENCE_ROOT = "G:\\Donggri_DevDrive\\storage\\codex-control\\specs\\20260821-donggrolgamebook-p1-web-noads-public-v1\\evidence\\DonggrolGameBook\\2026-08-21\\step-02-paired-control";
const CONFIRM = "--confirm-p1-web-noads-step02-paired-control-retry-002";
const TARGETS = ["scripts/test-part1-ch01-social-consequence.ts", "package.json"];
const EXPECTED = {
  "scripts/test-part1-ch01-social-consequence.ts": "f624111205cae0799643a5d4d0966804291778522c0f233181dc12be36fc76c5",
  "package.json": "0877edc41cb7d1cb4488a0851cd27e026664f6672a768cb66fe37c2b2bdd0c87",
};

const args = new Set(process.argv.slice(2));
for (const arg of args) if (!["--apply", CONFIRM, "--self-test"].includes(arg)) throw new Error(`unknown_argument:${arg}`);
const apply = args.has("--apply");
const confirmed = args.has(CONFIRM);
const selfTest = args.has("--self-test");
if (confirmed && !apply) throw new Error("confirmation_without_apply");
if (selfTest && (apply || confirmed)) throw new Error("self_test_must_be_read_only");

const abs = (relative) => path.join(ROOT, relative);
const sha = (value) => crypto.createHash("sha256").update(value).digest("hex");
const json = (value) => Buffer.from(`${JSON.stringify(value, null, 2)}\n`);
const before = new Map(TARGETS.map((relative) => [relative, fs.readFileSync(abs(relative))]));
for (const relative of TARGETS) {
  const actual = sha(before.get(relative));
  if (actual !== EXPECTED[relative]) throw new Error(`preimage_sha256_mismatch:${relative}:${actual}:${EXPECTED[relative]}`);
}

const testBefore = before.get(TARGETS[0]).toString("utf8");
const oldFetch = `const runtimeContent = JSON.parse(fs.readFileSync(path.join(root, "public", "runtime-content", "game-content-pack.json"), "utf8"));
const runtimeAssets = JSON.parse(fs.readFileSync(path.join(root, "public", "runtime-content", "runtime-asset-manifest.json"), "utf8"));
Object.defineProperty(globalThis, "fetch", { configurable: true, value: async (input: string | URL | Request) => ({ ok: true, json: async () => String(input).includes("runtime-asset-manifest") ? runtimeAssets : runtimeContent }) as Response });`;
const newFetch = `const runtimeRoot = path.resolve(root, "public", "runtime-content");
Object.defineProperty(globalThis, "fetch", { configurable: true, value: async (input: string | URL | Request) => {
  const rawUrl = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const pathname = new URL(rawUrl, "http://part1.test").pathname;
  const relative = pathname.replace(/^\\/runtime-content\\//u, "");
  const filePath = path.resolve(runtimeRoot, relative);
  if (!pathname.startsWith("/runtime-content/") || !filePath.startsWith(\`\${runtimeRoot}\${path.sep}\`) || !fs.existsSync(filePath)) {
    return new Response("not found", { status: 404, headers: { "content-type": "text/plain" } });
  }
  const body = fs.readFileSync(filePath, "utf8");
  return new Response(body, { status: 200, headers: { "content-type": "application/json" } });
} });`;
if (!testBefore.includes(oldFetch)) throw new Error("test_fetch_preimage_mismatch");
const testAfter = Buffer.from(testBefore.replace(oldFetch, newFetch));

const packageValue = JSON.parse(before.get(TARGETS[1]).toString("utf8"));
const oldCommand = packageValue.scripts?.["qa:part1:relation-ledger"];
if (typeof oldCommand !== "string" || !oldCommand.endsWith(" && npx tsx scripts/test-part1-ch01-social-consequence.ts")) throw new Error("package_command_preimage_mismatch");
packageValue.scripts["qa:part1:relation-ledger"] = oldCommand.replace(" && npx tsx scripts/test-part1-ch01-social-consequence.ts", " && npx vite-node scripts/test-part1-ch01-social-consequence.ts");
const desired = new Map([[TARGETS[0], testAfter], [TARGETS[1], json(packageValue)]]);

const report = {
  schema: "donggrol.p1_web_noads_step02_paired_control_retry.v1",
  approval: "APR-P1-WEB-NOADS-PAIR-CONTROL-RETRY-002",
  mode: selfTest ? "self-test" : apply ? "apply" : "plan",
  status: selfTest ? "self-test-passed" : apply ? "committed-preverification" : "planned",
  mutation_scope: "test-harness-only",
  product_content_mutated: false,
  targets: [...desired].map(([relative, bytes]) => ({ relative, before_bytes: before.get(relative).length, before_sha256: sha(before.get(relative)), after_bytes: bytes.length, after_sha256: sha(bytes) })),
  required_apply_flags: ["--apply", CONFIRM],
  writes_performed: false,
  recovery: null,
};

if (apply) {
  if (!confirmed) throw new Error(`missing_confirmation:${CONFIRM}`);
  const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${crypto.randomUUID().slice(0, 8)}`;
  const backupDir = path.join(BACKUP_ROOT, attemptId);
  const rows = [];
  for (const relative of TARGETS) {
    const bytes = before.get(relative);
    const backup = path.join(backupDir, "files", relative);
    fs.mkdirSync(path.dirname(backup), { recursive: true });
    fs.writeFileSync(backup, bytes);
    if (!fs.readFileSync(backup).equals(bytes)) throw new Error(`backup_readback_mismatch:${relative}`);
    rows.push({ relative, backup, bytes: bytes.length, sha256: sha(bytes) });
  }
  const manifest = json({ schema: "donggrol.p1_web_noads_step02_backup.v1", attempt_id: attemptId, created_at_utc: new Date().toISOString(), targets: rows });
  fs.mkdirSync(backupDir, { recursive: true });
  fs.writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifest);
  if (!fs.readFileSync(path.join(backupDir, "prechange-manifest.json")).equals(manifest)) throw new Error("manifest_readback_mismatch");
  for (const [relative, bytes] of desired) {
    fs.writeFileSync(abs(relative), bytes);
    if (!fs.readFileSync(abs(relative)).equals(bytes)) throw new Error(`target_readback_mismatch:${relative}`);
  }
  report.writes_performed = true;
  report.recovery = { backup_dir: backupDir, manifest_sha256: sha(manifest) };
  const reportBytes = json(report);
  fs.mkdirSync(EVIDENCE_ROOT, { recursive: true });
  fs.writeFileSync(path.join(EVIDENCE_ROOT, "apply-result.json"), reportBytes);
  fs.writeFileSync(path.join(backupDir, "result.json"), reportBytes);
}

console.log(JSON.stringify(report));
