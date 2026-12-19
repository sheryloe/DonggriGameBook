import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const outJson = path.join(root, "docs", "ops", "PART1_4_TYPESCRIPT_AUDIT.json");
const outMd = path.join(root, "docs", "ops", "PART1_4_TYPESCRIPT_AUDIT.md");
const selfTestFalsePass = process.argv.includes("--self-test-false-pass");
const noWrite = process.argv.includes("--no-write");
const tscEntry = path.join(root, "node_modules", "typescript", "bin", "tsc");
const partConfigs = ["part1", "part2", "part3", "part4"].map((partName, index) => ({
  part_id: `P${index + 1}`,
  part_name: partName,
  config: `apps/${partName}/tsconfig.json`
}));

function collectFiles(directory, output) {
  if (!fs.existsSync(directory)) return;
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const absolutePath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      collectFiles(absolutePath, output);
      continue;
    }
    if (/\.(?:ts|tsx|json)$/u.test(entry.name)) output.push(absolutePath);
  }
}

function buildSourceFingerprint() {
  const files = [path.join(root, "package.json"), path.join(root, "tsconfig.json")];
  for (const part of partConfigs) files.push(path.join(root, part.config));
  for (const relativeRoot of ["apps", "packages"]) collectFiles(path.join(root, relativeRoot), files);
  const uniqueFiles = [...new Set(files.filter((file) => fs.existsSync(file)))].sort((left, right) => left.localeCompare(right));
  const hash = crypto.createHash("sha256");
  for (const file of uniqueFiles) {
    hash.update(path.relative(root, file).replaceAll("\\", "/"));
    hash.update("\0");
    hash.update(fs.readFileSync(file));
    hash.update("\0");
  }
  return { file_count: uniqueFiles.length, sha256: hash.digest("hex") };
}

function compactDiagnostics(stdout, stderr) {
  return `${stdout ?? ""}\n${stderr ?? ""}`
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 40);
}

function runTypecheck(part) {
  const startedAt = Date.now();
  const result = spawnSync(process.execPath, [tscEntry, "-p", part.config, "--noEmit"], {
    cwd: root,
    encoding: "utf8",
    windowsHide: true
  });
  return {
    ...part,
    exit_code: Number.isInteger(result.status) ? result.status : 1,
    duration_ms: Date.now() - startedAt,
    pass: result.status === 0 && !result.error,
    diagnostics: compactDiagnostics(result.stdout, result.stderr),
    spawn_error: result.error ? String(result.error.message ?? result.error) : null
  };
}

function allPartsPass(parts) {
  return parts.length === 4 && parts.every((part) => part.pass === true && part.exit_code === 0);
}

if (!fs.existsSync(tscEntry)) throw new Error(`TypeScript compiler not found: ${tscEntry}`);

const source = buildSourceFingerprint();
const parts = partConfigs.map(runTypecheck);
if (selfTestFalsePass) {
  parts[3] = { ...parts[3], pass: false, exit_code: 1, diagnostics: ["synthetic P4 type failure"] };
}
const falsePassMutationDetected = !allPartsPass(parts.map((part, index) => (index === 0 ? { ...part, pass: false } : part)));
const checks = [
  { id: "TYPESCRIPT-001", pass: source.file_count > 0 && /^[a-f0-9]{64}$/u.test(source.sha256), detail: `inputs=${source.file_count} sha256=${source.sha256}` },
  ...parts.map((part, index) => ({
    id: `TYPESCRIPT-00${index + 2}`,
    pass: part.pass,
    detail: `${part.part_id} ${part.config} exit=${part.exit_code} diagnostics=${part.diagnostics.length}`
  })),
  { id: "TYPESCRIPT-006", pass: falsePassMutationDetected, detail: "one failed Part makes the aggregate TypeScript gate fail" }
];
const pass = checks.every((check) => check.pass) && allPartsPass(parts);

if (selfTestFalsePass) {
  if (pass || parts[3].pass) process.exit(1);
  console.log("[part1-4-typescript] negative false-pass mutation detected");
  process.exit(0);
}

const report = {
  schema: "donggrol.part1_4.typescript_audit.v1",
  generated_at: new Date().toISOString(),
  pass,
  source,
  command_contract: "node node_modules/typescript/bin/tsc -p <app>/tsconfig.json --noEmit",
  parts,
  false_pass_mutation_detected: falsePassMutationDetected,
  checks,
  release_go_allowed: false
};
if (!noWrite) {
  fs.writeFileSync(outJson, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  fs.writeFileSync(
    outMd,
    [
    "# P1-P4 Strict TypeScript Audit",
    "",
    `- pass: ${pass}`,
    `- source files: ${source.file_count}`,
    `- source sha256: \`${source.sha256}\``,
    "- release GO: false",
    "",
    "| Part | Config | Pass | Exit | Duration ms | Diagnostics |",
    "| --- | --- | --- | ---: | ---: | ---: |",
    ...parts.map((part) => `| ${part.part_id} | \`${part.config}\` | ${part.pass} | ${part.exit_code} | ${part.duration_ms} | ${part.diagnostics.length} |`),
    "",
    "This audit proves strict compiler acceptance for the current source fingerprint. It does not prove gameplay, human experience, physical-device behavior, or release readiness.",
    ""
    ].join("\n"),
    "utf8"
  );
}
console.log(`[part1-4-typescript] pass=${pass} parts=${parts.filter((part) => part.pass).length}/4 source=${source.file_count}`);
if (!pass) process.exit(1);
