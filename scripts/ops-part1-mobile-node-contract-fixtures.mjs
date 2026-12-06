import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BACKUP_PARENT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-17\p1-mobile-node-contract-fixtures`;
const APPLY = process.argv.includes("--apply");
if (APPLY && !process.argv.includes("--confirm-part1-mobile-node-contract-fixtures")) throw new Error("missing_confirmation");
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const specs = [
  ["apps/part1/src/loaders/runtimeLoadPolicy.ts", "2edbabf707dcf6d7420752a52455a14587ec6c10169881db0f0ca4598dca37d3", "policy"],
  ["scripts/templates/part1-mobile-bootstrap/runtimeLoadPolicy.ts", "2edbabf707dcf6d7420752a52455a14587ec6c10169881db0f0ca4598dca37d3", "policy"],
  ["scripts/test-part1-combat-choice-contract.ts", "2d85570b7277016a5cacfe9a7deac7bf22f208661f03670372be1d2d8b706dfa", "combat"],
  ["scripts/test-part1-repeat-budget-contract.ts", "88188e6e4529d51aaa3c0fbe249beb4893274169de9652b5a5fcd74d81e9fd5e", "repeat"],
  ["scripts/test-part1-quest-terminal-witnesses.ts", "9ecbafc04a7e21a5ab6106dc0441154ac10ed718fee82b10eb4298aaba03c6c2", "quest"],
];
const fixtureTemplate = path.join(ROOT, "scripts/templates/part1-mobile-bootstrap/part1ContentFetchFixture.ts");
const fixtureTarget = path.join(ROOT, "scripts/lib/part1ContentFetchFixture.ts");
if (existsSync(fixtureTarget)) throw new Error("new_fixture_target_exists");

function replaceOnce(value, before, after, label) {
  const hits = value.split(before).length - 1;
  if (hits !== 1) throw new Error(`replace_cardinality:${label}:${hits}`);
  return value.replace(before, after);
}
function transformPolicy(source) {
  return source.replaceAll("window.setTimeout", "globalThis.setTimeout").replaceAll("window.clearTimeout", "globalThis.clearTimeout");
}
const commonMock = /const runtimeContent = JSON\.parse\([\s\S]*?Object\.defineProperty\(globalThis, "fetch", \{[\s\S]*?\n\}\);\n/u;
function transformCombatOrRepeat(source, ensureAll) {
  let value = source
    .replace('import fs from "node:fs";\nimport path from "node:path";\n', '')
    .replace('import type { Choice, GameEvent } from "../apps/part1/src/types/game";\n', 'import type { Choice, GameEvent } from "../apps/part1/src/types/game";\nimport { installPart1ContentFetchFixture } from "./lib/part1ContentFetchFixture";\n')
    .replace('const root = process.cwd();\n', '');
  if ((value.match(commonMock) ?? []).length !== 1) throw new Error("mock_block_cardinality");
  value = value.replace(commonMock, "installPart1ContentFetchFixture();\n");
  if (ensureAll) value = replaceOnce(value, "await contentLoader.loadAll();\n", 'await contentLoader.loadAll();\nawait Promise.all(["CH02", "CH03", "CH04", "CH05"].map((chapterId) => contentLoader.ensureChapter(chapterId)));\n', "combat-ensure-chapters");
  return value;
}
function transformQuest(source) {
  let value = source.replace('import type { Chapter, Choice, GameEvent, GameState } from "../apps/part1/src/types/game";\n', 'import type { Chapter, Choice, GameEvent, GameState } from "../apps/part1/src/types/game";\nimport { installPart1ContentFetchFixture } from "./lib/part1ContentFetchFixture";\n');
  const before = 'const runtime = JSON.parse(fs.readFileSync(path.join(root, "public", "runtime-content", "game-content-pack.json"), "utf8"));\nconst assetManifest = JSON.parse(fs.readFileSync(path.join(root, "public", "runtime-content", "runtime-asset-manifest.json"), "utf8"));\n';
  value = replaceOnce(value, before, "", "quest-old-runtime");
  const fetchBlock = /globalThis\.fetch = \(async \(input: string \| URL \| Request\) => \{[\s\S]*?\n\}\) as typeof fetch;\n/u;
  if ((value.match(fetchBlock) ?? []).length !== 1) throw new Error("quest-fetch-cardinality");
  value = value.replace(fetchBlock, "installPart1ContentFetchFixture(root);\n");
  return replaceOnce(value, "await contentLoader.loadAll();\n", 'await contentLoader.loadAll();\nawait Promise.all(["CH02", "CH03", "CH04", "CH05"].map((chapterId) => contentLoader.ensureChapter(chapterId)));\n', "quest-ensure-chapters");
}
const outputs = specs.map(([relative, expected, kind]) => {
  const absolute = path.join(ROOT, relative); const before = readFileSync(absolute); const actual = sha256(before);
  if (actual !== expected) throw new Error(`preimage_drift:${relative}:${actual}`);
  const source = before.toString("utf8");
  const body = kind === "policy" ? transformPolicy(source) : kind === "quest" ? transformQuest(source) : transformCombatOrRepeat(source, kind === "combat");
  return { relative, absolute, before, before_sha256: actual, body, after_sha256: sha256(Buffer.from(body)) };
});
const fixtureBody = readFileSync(fixtureTemplate);
const report = { schema: "donggrol.p1_mobile_node_contract_fixtures.v1", mode: APPLY ? "apply" : "plan", status: APPLY ? "committed-preverification" : "planned", outputs: outputs.map(({ absolute, before, body, ...row }) => row), fixture_sha256: sha256(fixtureBody), backup_dir: null, writes_performed: false, pass: true };
if (APPLY) {
  mkdirSync(BACKUP_PARENT, { recursive: true }); const id = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`; const backupDir = path.join(BACKUP_PARENT, id); if (existsSync(backupDir)) throw new Error("backup_exists"); mkdirSync(backupDir);
  const files = []; for (const output of outputs) { const backup = path.join(backupDir, "files", output.relative); mkdirSync(path.dirname(backup), { recursive: true }); copyFileSync(output.absolute, backup); if (sha256(readFileSync(backup)) !== output.before_sha256) throw new Error(`backup_hash:${output.relative}`); files.push({ relative: output.relative, backup, bytes: output.before.length, sha256: output.before_sha256 }); }
  const manifest = `${JSON.stringify({ schema: "donggrol.p1_mobile_node_contract_fixtures_backup.v1", attempt_id: id, files, new_file: "scripts/lib/part1ContentFetchFixture.ts" }, null, 2)}\n`; writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifest);
  for (const output of outputs) writeFileSync(output.absolute, output.body); mkdirSync(path.dirname(fixtureTarget), { recursive: true }); writeFileSync(fixtureTarget, fixtureBody);
  report.backup_dir = backupDir; report.prechange_manifest_sha256 = sha256(Buffer.from(manifest)); report.writes_performed = true; writeFileSync(path.join(backupDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`);
}
console.log(JSON.stringify(report, null, 2));
