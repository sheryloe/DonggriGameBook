import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes("--confirm-part1-quest-objective-producers");
const SELF_TEST = process.argv.includes("--self-test");
const BACKUP_PARENT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-17\p1-quest-objective-producers`;
const FILES = {
  ch03: resolve(ROOT, "private/content/data/chapters/ch03.json"),
  ch04: resolve(ROOT, "private/content/data/chapters/ch04.json"),
  runtime: resolve(ROOT, "public/runtime-content/game-content-pack.json"),
  package: resolve(ROOT, "package.json"),
};
const EXPECTED = {
  ch03: "61eec74dc7ea6e8b2262c3e950352cbb7208eafcd4bbcf60d9f5044958dbb2a4",
  ch04: "2dac73c724cd26ca633f451705f5a16b7498d7e045a322e0b992827b2c24b587",
  runtime: "9b75df7d2d6d05e927bf4e9e3ddbd5d3c1c77b394e732f12afc581bee3a9174c",
  package: "d43991a91fd8d1fb39eb79c994ba379554f12d306a2cc8f7d68b92bf3d6431a1",
};
if (APPLY && !CONFIRMED) throw new Error("missing_confirmation:--confirm-part1-quest-objective-producers");
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
function assertInside(parent, child, label) {
  const rel = relative(resolve(parent), resolve(child));
  if (!rel || rel.startsWith("..") || isAbsolute(rel)) throw new Error(`path_boundary:${label}:${child}`);
}
function replaceOnce(text, from, to, label) {
  const first = text.indexOf(from);
  if (first < 0 || text.indexOf(from, first + from.length) >= 0) throw new Error(`replace_cardinality:${label}`);
  return `${text.slice(0, first)}${to}${text.slice(first + from.length)}`;
}
if (SELF_TEST) {
  if (APPLY) throw new Error("self_test_must_not_apply");
  console.log(JSON.stringify({ pass: true, mode: "self-test", mutation: false, confirmation_required: true }, null, 2));
  process.exit(0);
}
const before = {};
for (const [key, path] of Object.entries(FILES)) {
  assertInside(ROOT, path, key);
  before[key] = readFileSync(path);
  const actual = sha256(before[key]);
  if (actual !== EXPECTED[key]) throw new Error(`preimage_drift:${key}:${actual}`);
}
let ch03After = replaceOnce(before.ch03.toString("utf8"), '"flag:ch03_blackout_repair"', '"flag:ch03_rescue_complete"', "ch03-objective-condition");
let ch04After = replaceOnce(before.ch04.toString("utf8"), '"flag:ch04_rail_jam_fixed"', '"item:itm_route_clearance_pangyo>=1"', "ch04-objective-condition");
let runtimeAfter = before.runtime.toString("utf8");
runtimeAfter = replaceOnce(runtimeAfter, '"flag:ch03_blackout_repair"', '"flag:ch03_rescue_complete"', "runtime-ch03-objective-condition");
runtimeAfter = replaceOnce(runtimeAfter, '"flag:ch04_rail_jam_fixed"', '"item:itm_route_clearance_pangyo>=1"', "runtime-ch04-objective-condition");
const packageJson = JSON.parse(before.package.toString("utf8"));
for (const name of ["ops:part1:quest-objective-producers", "qa:part1:quest-objective-producers", "qa:part1:quest-objective-producers-negative"]) {
  if (packageJson.scripts[name]) throw new Error(`package_script_already_exists:${name}`);
}
packageJson.scripts["ops:part1:quest-objective-producers"] = "scripts\\ops-part1-quest-objective-producers.bat";
packageJson.scripts["qa:part1:quest-objective-producers"] = "node scripts/audit-part1-quest-objective-producers.mjs";
packageJson.scripts["qa:part1:quest-objective-producers-negative"] = "node scripts/audit-part1-quest-objective-producers.mjs --self-test-missing-producer && node scripts/audit-part1-quest-objective-producers.mjs --self-test-condition-drift && node scripts/audit-part1-quest-objective-producers.mjs --self-test-runtime-drift";
if (!packageJson.scripts["qa:part1:content-guard"].includes("qa:part1:quest-objective-producers")) packageJson.scripts["qa:part1:content-guard"] += " && npm run qa:part1:quest-objective-producers";
const packageAfter = `${JSON.stringify(packageJson, null, 2)}\n`;
const outputs = [
  ["ch03", FILES.ch03, Buffer.from(ch03After)], ["ch04", FILES.ch04, Buffer.from(ch04After)],
  ["runtime", FILES.runtime, Buffer.from(runtimeAfter)], ["package", FILES.package, Buffer.from(packageAfter)],
].map(([key, path, bytes]) => ({ key, path, relative: relative(ROOT, path).replaceAll("\\", "/"), bytes, size: bytes.length, sha256: sha256(bytes) }));
const report = { schema: "donggrol.p1_quest_objective_producers_operation.v1", mode: APPLY ? "apply" : "plan", status: APPLY ? "committed-preverification" : "planned", repairs: 2, outputs: outputs.map(({ path, bytes, ...row }) => row), writes_performed: false, backup_dir: null, quest_ids_changed: false, player_visible_copy_changed: false, p2_p4_changed: false, pass: true };
if (APPLY) {
  mkdirSync(BACKUP_PARENT, { recursive: true });
  const attempt = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = join(BACKUP_PARENT, attempt);
  assertInside(BACKUP_PARENT, backupDir, "attempt");
  if (existsSync(backupDir)) throw new Error(`attempt_exists:${backupDir}`);
  mkdirSync(backupDir, { recursive: false });
  const manifest = { schema: "donggrol.p1_quest_objective_producers_backup.v1", generated_at: new Date().toISOString(), files: [] };
  for (const output of outputs) {
    const backup = resolve(backupDir, output.relative);
    assertInside(backupDir, backup, output.relative);
    mkdirSync(dirname(backup), { recursive: true });
    copyFileSync(output.path, backup);
    const copied = readFileSync(backup);
    if (sha256(copied) !== EXPECTED[output.key]) throw new Error(`backup_verification:${output.key}`);
    manifest.files.push({ source: output.path, backup, bytes: copied.length, sha256: EXPECTED[output.key] });
  }
  writeFileSync(join(backupDir, "prechange-manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  for (const output of outputs) writeFileSync(output.path, output.bytes);
  for (const output of outputs) {
    const current = readFileSync(output.path);
    if (current.length !== output.size || sha256(current) !== output.sha256) throw new Error(`postwrite_drift:${output.key}`);
  }
  report.writes_performed = true;
  report.backup_dir = backupDir;
  writeFileSync(join(backupDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
}
console.log(JSON.stringify(report, null, 2));
