import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BACKUP = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-17\p1-mobile-node-prod-fixture`;
const APPLY = process.argv.includes("--apply");
if (APPLY && !process.argv.includes("--confirm-part1-mobile-node-prod-fixture")) {
  throw new Error("missing_confirmation");
}

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const specs = [
  ["scripts/run-part1-combat-choice-contract.mjs", "39b9a6b13ade41a790c9382d4bc26cd8c8c5d5be1e8a168a6487da61535f79fb"],
  ["scripts/run-part1-repeat-budget-contract.mjs", "d16140e9b1939418975bd364e179f3cf1f09c930ff20a585f48e0f7344d9f977"],
];

const outputs = specs.map(([relative, expected]) => {
  const absolute = path.join(ROOT, relative);
  const before = readFileSync(absolute);
  const beforeSha256 = sha256(before);
  if (beforeSha256 !== expected) throw new Error(`preimage:${relative}:${beforeSha256}`);
  const needle = '    "import.meta.env.VITE_SAVE_SLOT":';
  const lines = before.toString("utf8").split(/(?<=\n)/u);
  const index = lines.findIndex((line) => line.startsWith(needle));
  if (index < 0 || lines.some((line) => line.includes('"import.meta.env.PROD"'))) {
    throw new Error(`fixture_cardinality:${relative}`);
  }
  lines.splice(index + 1, 0, '    "import.meta.env.PROD": "false",\n');
  const body = lines.join("");
  return { relative, absolute, before, before_sha256: beforeSha256, body, after_sha256: sha256(Buffer.from(body)) };
});

const report = {
  schema: "donggrol.p1_mobile_node_prod_fixture.v1",
  mode: APPLY ? "apply" : "plan",
  status: APPLY ? "committed-preverification" : "planned",
  outputs: outputs.map(({ absolute, before, body, ...entry }) => entry),
  backup_dir: null,
  writes_performed: false,
  pass: true,
};

if (APPLY) {
  mkdirSync(BACKUP, { recursive: true });
  const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const attemptDir = path.join(BACKUP, attemptId);
  if (existsSync(attemptDir)) throw new Error("backup_exists");
  mkdirSync(attemptDir);
  const files = [];
  for (const output of outputs) {
    const backupPath = path.join(attemptDir, "files", output.relative);
    mkdirSync(path.dirname(backupPath), { recursive: true });
    copyFileSync(output.absolute, backupPath);
    files.push({ relative: output.relative, backup: backupPath, bytes: output.before.length, sha256: output.before_sha256 });
  }
  const manifest = `${JSON.stringify({ schema: "donggrol.p1_mobile_node_prod_fixture_backup.v1", attempt_id: attemptId, files }, null, 2)}\n`;
  writeFileSync(path.join(attemptDir, "prechange-manifest.json"), manifest);
  for (const output of outputs) writeFileSync(output.absolute, output.body);
  report.backup_dir = attemptDir;
  report.prechange_manifest_sha256 = sha256(Buffer.from(manifest));
  report.writes_performed = true;
  writeFileSync(path.join(attemptDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`);
}

console.log(JSON.stringify(report, null, 2));
