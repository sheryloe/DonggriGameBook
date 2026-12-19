import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes("--confirm-part1-first-mission-objectives");
const SELF_TEST = process.argv.includes("--self-test");
const BACKUP_PARENT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-15\p1-first-mission-objectives`;
const OLD_COPY = "마지막 송신 기록을 회수하고, 살아 있는 호출의 출처를 확인한다.";
const ACTIVE_VOICE_ANCHOR = "  const activeVoiceCue = approvedVoiceCueForPrologueBeat(activeBeat.id);";
const TEMPLATE_ACTIVE_BEAT_ANCHOR = "  const activeBeat = PROLOGUE_BEATS[activeBeatIndex];";
const BINDING = '  const missionObjectives = contentLoader.getChapter("CH01")?.objectives.filter((objective) => objective.required).map((objective) => objective.text) ?? [];';
const OLD_RENDER = `<div><dt>목표</dt><dd>${OLD_COPY}</dd></div>`;
const NEW_RENDER = '<div><dt>목표</dt><dd>{missionObjectives.join(" · ")}</dd></div>';
const FILES = [
  ["package.json", "45b9358fe4be6b6f40bfe556bb9955d57d2235f1ee8e073fe77c5ba12b318ca3"],
  ["apps/part1/src/screens/PrologueScreen.tsx", "042d119bef1c232416a2697b6d227f4c75000309a5f9e96db5dbcdf5763b085b"],
  ["scripts/templates/part1-cinematic-prologue/PrologueScreen.tsx", "cdec26c59120d78a35761b4f9e7d57a152e9ec683e7db4da10f0e94370acceb9"],
  ["scripts/templates/part1-video-free-cinematic/PrologueScreen.tsx", "cdec26c59120d78a35761b4f9e7d57a152e9ec683e7db4da10f0e94370acceb9"],
];
if (APPLY && !CONFIRMED) throw new Error("missing_confirmation:--confirm-part1-first-mission-objectives");
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
function assertInside(parent, child, label) {
  const rel = relative(resolve(parent), resolve(child));
  if (!rel || rel.startsWith("..") || isAbsolute(rel)) throw new Error(`path_boundary:${label}:${child}`);
}
function replaceOnce(value, before, after, label) {
  const first = value.indexOf(before);
  if (first < 0 || value.indexOf(before, first + before.length) >= 0) throw new Error(`replace_cardinality:${label}`);
  return `${value.slice(0, first)}${after}${value.slice(first + before.length)}`;
}
if (SELF_TEST) {
  if (APPLY) throw new Error("self_test_must_not_apply");
  console.log(JSON.stringify({ pass: true, mode: "self-test", mutation: false }, null, 2));
  process.exit(0);
}

const current = new Map();
for (const [relativePath, expectedSha] of FILES) {
  const path = resolve(ROOT, relativePath);
  assertInside(ROOT, path, relativePath);
  const bytes = readFileSync(path);
  const actualSha = sha256(bytes);
  if (actualSha !== expectedSha) throw new Error(`preimage_drift:${relativePath}:${actualSha}`);
  current.set(relativePath, bytes.toString("utf8"));
}
for (const path of ["scripts/audit-part1-first-mission-objectives.mjs", "scripts/ops-part1-first-mission-objectives.mjs", "scripts/ops-part1-first-mission-objectives.bat"]) {
  if (!existsSync(resolve(ROOT, path))) throw new Error(`tool_missing:${path}`);
}

const changed = new Map();
for (const relativePath of FILES.slice(1).map(([path]) => path)) {
  let source = current.get(relativePath);
  const anchor = relativePath.startsWith("apps/") ? ACTIVE_VOICE_ANCHOR : TEMPLATE_ACTIVE_BEAT_ANCHOR;
  source = replaceOnce(source, anchor, `${anchor}\n${BINDING}`, `${relativePath}:binding`);
  source = replaceOnce(source, OLD_RENDER, NEW_RENDER, `${relativePath}:render`);
  changed.set(relativePath, source);
}
const packageJson = JSON.parse(current.get("package.json"));
for (const name of ["ops:part1:first-mission-objectives", "qa:part1:first-mission-objectives", "qa:part1:first-mission-objectives-negative"]) {
  if (packageJson.scripts[name]) throw new Error(`package_script_exists:${name}`);
}
packageJson.scripts["ops:part1:first-mission-objectives"] = "scripts\\ops-part1-first-mission-objectives.bat";
packageJson.scripts["qa:part1:first-mission-objectives"] = "node scripts/audit-part1-first-mission-objectives.mjs";
packageJson.scripts["qa:part1:first-mission-objectives-negative"] = "node scripts/audit-part1-first-mission-objectives.mjs --self-test-old-copy && node scripts/audit-part1-first-mission-objectives.mjs --self-test-missing-binding && node scripts/audit-part1-first-mission-objectives.mjs --self-test-wrong-chapter && node scripts/audit-part1-first-mission-objectives.mjs --self-test-template-drift";
if (!packageJson.scripts["qa:part1:content-guard"].includes("qa:part1:first-mission-objectives")) packageJson.scripts["qa:part1:content-guard"] += " && npm run qa:part1:first-mission-objectives";
changed.set("package.json", `${JSON.stringify(packageJson, null, 2)}\n`);

const outputs = [...changed].map(([relativePath, body]) => ({ relative: relativePath, path: resolve(ROOT, relativePath), body, bytes: Buffer.byteLength(body), sha256: sha256(Buffer.from(body)) }));
const report = { schema: "donggrol.p1_first_mission_objectives_operation.v1", mode: APPLY ? "apply" : "plan", status: APPLY ? "committed-preverification" : "planned", outputs: outputs.map(({ path, body, ...row }) => row), writes_performed: false, backup_dir: null, pass: true };

if (APPLY) {
  mkdirSync(BACKUP_PARENT, { recursive: true });
  const attempt = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = join(BACKUP_PARENT, attempt);
  assertInside(BACKUP_PARENT, backupDir, "backup");
  mkdirSync(backupDir, { recursive: false });
  const manifest = { schema: "donggrol.p1_first_mission_objectives_backup.v1", generated_at: new Date().toISOString(), files: [] };
  for (const [relativePath, expectedSha] of FILES) {
    const source = resolve(ROOT, relativePath);
    const backup = resolve(backupDir, relativePath);
    mkdirSync(dirname(backup), { recursive: true });
    copyFileSync(source, backup);
    if (sha256(readFileSync(backup)) !== expectedSha) throw new Error(`backup_verification:${relativePath}`);
    manifest.files.push({ source, backup, sha256: expectedSha, bytes: readFileSync(source).length });
  }
  writeFileSync(join(backupDir, "prechange-manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  for (const output of outputs) writeFileSync(output.path, output.body, "utf8");
  for (const output of outputs) {
    const bytes = readFileSync(output.path);
    if (bytes.length !== output.bytes || sha256(bytes) !== output.sha256) throw new Error(`postwrite_drift:${output.relative}`);
  }
  report.writes_performed = true;
  report.backup_dir = backupDir;
  writeFileSync(join(backupDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
}
console.log(JSON.stringify(report, null, 2));
