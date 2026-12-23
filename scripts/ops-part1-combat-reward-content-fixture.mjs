import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BACKUP = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-17\p1-combat-reward-content-fixture`;
const APPLY = process.argv.includes("--apply");
if (APPLY && !process.argv.includes("--confirm-part1-combat-reward-content-fixture")) throw new Error("missing_confirmation");
const sha256 = (value) => createHash("sha256").update(value).digest("hex");

const relative = "scripts/test-part1-combat-reward-closure.tsx";
const absolute = path.join(ROOT, relative);
const before = readFileSync(absolute);
const expected = "79442e5eab9b38ac3e0f02928fd6af56f742f944bc980e9e319bc3f347ad5619";
if (sha256(before) !== expected) throw new Error(`preimage:${sha256(before)}`);
let body = before.toString("utf8");
const importNeedle = 'import type { Chapter, GameState } from "../apps/part1/src/types/game";';
if (body.split(importNeedle).length - 1 !== 1) throw new Error("import_cardinality");
body = body.replace(importNeedle, `${importNeedle}\nimport { installPart1ContentFetchFixture } from "./lib/part1ContentFetchFixture";`);
const oldFixture = `const runtime = JSON.parse(fs.readFileSync(path.join(root, "public", "runtime-content", "game-content-pack.json"), "utf8"));\nconst assetManifest = JSON.parse(fs.readFileSync(path.join(root, "public", "runtime-content", "runtime-asset-manifest.json"), "utf8"));`;
if (body.split(oldFixture).length - 1 !== 1) throw new Error("legacy_data_cardinality");
body = body.replace(oldFixture, "installPart1ContentFetchFixture(root);");
const fetchStart = 'globalThis.fetch = (async (input: string | URL | Request) => {';
const fetchEnd = '}) as typeof fetch;\n';
const start = body.indexOf(fetchStart);
const end = body.indexOf(fetchEnd, start);
if (start < 0 || end < 0 || body.indexOf(fetchStart, start + 1) >= 0) throw new Error("legacy_fetch_cardinality");
body = `${body.slice(0, start)}${body.slice(end + fetchEnd.length)}`;

const report = {
  schema: "donggrol.p1_combat_reward_content_fixture.v1",
  mode: APPLY ? "apply" : "plan",
  status: APPLY ? "committed-preverification" : "planned",
  output: { relative, before_sha256: expected, after_sha256: sha256(Buffer.from(body)) },
  backup_dir: null,
  writes_performed: false,
  pass: true,
};
if (APPLY) {
  mkdirSync(BACKUP, { recursive: true });
  const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const attemptDir = path.join(BACKUP, attemptId);
  if (existsSync(attemptDir)) throw new Error("backup_exists");
  mkdirSync(path.join(attemptDir, "files", "scripts"), { recursive: true });
  const backupPath = path.join(attemptDir, "files", relative);
  mkdirSync(path.dirname(backupPath), { recursive: true });
  copyFileSync(absolute, backupPath);
  const manifest = `${JSON.stringify({ schema: "donggrol.p1_combat_reward_content_fixture_backup.v1", attempt_id: attemptId, files: [{ relative, backup: backupPath, bytes: before.length, sha256: expected }] }, null, 2)}\n`;
  writeFileSync(path.join(attemptDir, "prechange-manifest.json"), manifest);
  writeFileSync(absolute, body);
  report.backup_dir = attemptDir;
  report.prechange_manifest_sha256 = sha256(Buffer.from(manifest));
  report.writes_performed = true;
  writeFileSync(path.join(attemptDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`);
}
console.log(JSON.stringify(report, null, 2));
