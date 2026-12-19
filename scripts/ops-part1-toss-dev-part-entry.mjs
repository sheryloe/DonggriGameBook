import { createHash, randomBytes } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const TARGETS = ["apps/toss/toss-build-contract.mjs", "apps/toss/src/toss-shell.test.mjs"];
const CONFIRM = "--confirm-part1-toss-dev-part-entry";
const BACKUP_ROOT = "E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-08-17/p1-toss-dev-part-entry";
const read = (path) => readFileSync(resolve(ROOT, path), "utf8");
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const hashFile = (path) => sha256(readFileSync(resolve(ROOT, path)));
const protectedFiles = {
  "index.html": "6ef3057b395e4c35fc7a1c34f4acb59799e1a7f6bf878c334161c1bd76f82412",
  "apps/toss/index.html": "c045501e21a2003764b30fc1f36af1b55b420aec291827a8f81697f0ba350c07",
  "apps/toss/part.html": "814aa8b6a4182f2a711f7e0c9f7958f8fa08de06508ab0c91e53d1ed48bebe06",
  "apps/toss/src/styles.css": "3f5dd9d434ce7ff75b11ad5331d58a794e3b398f0d739015c8a9da2467f3ad15",
  "apps/toss/src/TossPageFrame.tsx": "d20d4ba34203effebca83e578266aa8591d4fc1ffa750e6dff9228584256e23f"
};
for (const [path, expected] of Object.entries(protectedFiles)) if (hashFile(path) !== expected) throw new Error(`protected_hash_drift:${path}`);

const before = Object.fromEntries(TARGETS.map((path) => [path, read(path)]));
const after = { ...before };
const currentContract = `const TOSS_GENERIC_ENTRY = "/src/main.tsx";\nconst TOSS_PART1_ENTRY = "/src/part1-main.tsx";\n\nexport function transformTossPartEntryHtml(html, partId) {\n  if (partId !== "P1") return html;\n  const sourceEntryCount = html.split(TOSS_GENERIC_ENTRY).length - 1;\n  if (sourceEntryCount !== 1) {\n    throw new Error(\`toss_part_entry_source_count_invalid:\${sourceEntryCount}\`);\n  }\n  return html.replace(TOSS_GENERIC_ENTRY, TOSS_PART1_ENTRY);\n}\n\nexport function transformTossDevIndexHtml(html, originalUrl = "") {\n  const requestPath = originalUrl.split("?", 1)[0] ?? "";\n  if (/(?:^|\\/)part\\.html$/u.test(requestPath)) return html;\n  return /(?:\\?|&)part=P1(?:&|$)/u.test(originalUrl)\n    ? transformTossPartEntryHtml(html, "P1")\n    : html;\n}`;
const finalContract = `const TOSS_GENERIC_ENTRY = "/src/main.tsx";\nconst TOSS_PART_ENTRY = "/src/part-main.tsx";\nconst TOSS_PART1_ENTRY = "/src/part1-main.tsx";\n\nfunction replaceExactEntry(html, sourceEntry, errorCode) {\n  const sourceEntryCount = html.split(sourceEntry).length - 1;\n  if (sourceEntryCount !== 1) {\n    throw new Error(\`\${errorCode}:\${sourceEntryCount}\`);\n  }\n  return html.replace(sourceEntry, TOSS_PART1_ENTRY);\n}\n\nexport function transformTossPartEntryHtml(html, partId) {\n  if (partId !== "P1") return html;\n  return replaceExactEntry(html, TOSS_GENERIC_ENTRY, "toss_part_entry_source_count_invalid");\n}\n\nexport function transformTossDevIndexHtml(html, originalUrl = "") {\n  if (!/(?:\\?|&)part=P1(?:&|$)/u.test(originalUrl)) return html;\n  const requestPath = originalUrl.split("?", 1)[0] ?? "";\n  return /(?:^|\\/)part\\.html$/u.test(requestPath)\n    ? replaceExactEntry(html, TOSS_PART_ENTRY, "toss_dev_part_entry_source_count_invalid")\n    : transformTossPartEntryHtml(html, "P1");\n}`;
if (!after[TARGETS[0]].includes(finalContract)) {
  if (!after[TARGETS[0]].includes(currentContract)) throw new Error("dev_transform_anchor_missing");
  after[TARGETS[0]] = after[TARGETS[0]].replace(currentContract, finalContract);
}
const currentTest = `  const partHtml = await readFile(resolve(workspaceRoot, "apps/toss/part.html"), "utf8");\n  const devPartHtml = transformTossDevIndexHtml(partHtml, "/part.html?part=P1");\n  assert.equal(devPartHtml, partHtml);\n  assert.match(devPartHtml, /src\\/part-main\\.tsx/u);\n  assert.doesNotMatch(devPartHtml, /src\\/part1-main\\.tsx/u);\n  assert.equal(transformTossDevIndexHtml(partHtml, "http://127.0.0.1:5173/part.html?part=P1&debug=1"), partHtml);`;
const finalTest = `  const partHtml = await readFile(resolve(workspaceRoot, "apps/toss/part.html"), "utf8");\n  const devPartHtml = transformTossDevIndexHtml(partHtml, "/part.html?part=P1");\n  assert.match(devPartHtml, /src\\/part1-main\\.tsx/u);\n  assert.doesNotMatch(devPartHtml, /src\\/part-main\\.tsx/u);\n  assert.equal(transformTossDevIndexHtml(partHtml, "http://127.0.0.1:5173/part.html?part=P1&debug=1"), devPartHtml);\n  assert.throws(\n    () => transformTossDevIndexHtml("<main>missing part entry</main>", "/part.html?part=P1"),\n    /toss_dev_part_entry_source_count_invalid:0/u\n  );\n  assert.throws(\n    () => transformTossDevIndexHtml(partHtml.replace("</body>", '<script type="module" src="/src/part-main.tsx"></script></body>'), "/part.html?part=P1"),\n    /toss_dev_part_entry_source_count_invalid:2/u\n  );\n  assert.throws(\n    () => transformTossDevIndexHtml(html, "/part.html?part=P1"),\n    /toss_dev_part_entry_source_count_invalid:0/u\n  );`;
if (!after[TARGETS[1]].includes(finalTest)) {
  if (!after[TARGETS[1]].includes(currentTest)) throw new Error("test_anchor_missing");
  after[TARGETS[1]] = after[TARGETS[1]].replace(currentTest, finalTest);
}

const changed = TARGETS.filter((path) => before[path] !== after[path]);
const apply = process.argv.includes("--apply");
const confirmed = process.argv.includes(CONFIRM);
if (apply !== confirmed) throw new Error(`double_confirmation_required:--apply:${CONFIRM}`);
let recovery = null;
if (apply) {
  const attemptId = `${new Date().toISOString().replace(/[-:.TZ]/gu, "").slice(0, 17)}-${randomBytes(4).toString("hex")}`;
  const attemptDir = resolve(BACKUP_ROOT, attemptId);
  let bytes = 0;
  for (const path of TARGETS) {
    const backup = resolve(attemptDir, path); mkdirSync(dirname(backup), { recursive: true }); copyFileSync(resolve(ROOT, path), backup);
    if (sha256(readFileSync(backup)) !== hashFile(path)) throw new Error(`backup_hash_mismatch:${path}`);
    bytes += statSync(resolve(ROOT, path)).size;
  }
  const manifest = { schema: "donggrol.part1.toss_dev_part_entry_backup.v1", attempt_id: attemptId, targets: TARGETS.map((path) => ({ path, bytes: statSync(resolve(ROOT, path)).size, sha256: hashFile(path) })), protected: protectedFiles };
  const manifestText = `${JSON.stringify(manifest, null, 2)}\n`; writeFileSync(resolve(attemptDir, "manifest.json"), manifestText, "utf8");
  for (const path of changed) writeFileSync(resolve(ROOT, path), after[path], "utf8");
  for (const [path, expected] of Object.entries(protectedFiles)) if (hashFile(path) !== expected) throw new Error(`protected_postwrite_drift:${path}`);
  recovery = { path: attemptDir, manifest_sha256: sha256(manifestText), files: TARGETS.length, bytes };
}
console.log(JSON.stringify({ schema: "donggrol.part1.toss_dev_part_entry_ops.v1", mode: apply ? "apply" : "plan", pass: true, changed, targets: TARGETS.map((path) => ({ path, before_sha256: sha256(before[path]), after_sha256: sha256(after[path]) })), recovery }, null, 2));
