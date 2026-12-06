import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const devDriveRoot = path.resolve(root, "..", "..");
const activeSpecDir = path.join(
  devDriveRoot,
  "storage",
  "codex-control",
  "specs",
  "20260529-donggrolgamebook-part1-extraction-quality-v1",
);
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_KOREAN_SURFACE_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_KOREAN_SURFACE_AUDIT.md");

const badLatin = new Set([0x00c2, 0x00c3, 0x00ea, 0x00eb, 0x00ec, 0x00ed, 0x00f0]);
const extensions = new Set([".mjs", ".js", ".json", ".md", ".html", ".txt"]);

async function walk(dir, files = []) {
  const entries = await readdir(path.join(root, dir), { withFileTypes: true });
  for (const entry of entries) {
    const relative = path.join(dir, entry.name).replace(/\\/gu, "/");
    if (entry.isDirectory()) {
      await walk(relative, files);
      continue;
    }
    files.push(relative);
  }
  return files;
}

async function walkSpecDocs(dir, files = []) {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const absolutePath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      await walkSpecDocs(absolutePath, files);
      continue;
    }
    const ext = path.extname(entry.name).toLowerCase();
    if ([".md", ".json", ".txt"].includes(ext)) {
      const relative = path.relative(devDriveRoot, absolutePath).replace(/\\/gu, "/");
      files.push({
        file: `control-plane/${relative}`,
        absolutePath,
      });
    }
  }
  return files;
}

function isTarget(file) {
  const base = path.basename(file);
  const ext = path.extname(file).toLowerCase();
  if (!extensions.has(ext)) return false;
  if (
    [
      "PART1_KOREAN_SURFACE_AUDIT.json",
      "PART1_KOREAN_SURFACE_AUDIT.md",
      "PART1_KOREAN_OPS_TEXT_AUDIT.json",
      "PART1_KOREAN_OPS_TEXT_AUDIT.md",
    ].includes(base)
  ) {
    return false;
  }
  if (file.startsWith("docs/ops/")) return base.startsWith("PART1_");
  if (file.startsWith("scripts/")) return /part1/iu.test(base);
  return false;
}

async function readText(target) {
  const buffer = await readFile(target.absolutePath);
  if (buffer[0] === 0xff && buffer[1] === 0xfe) return buffer.slice(2).toString("utf16le");
  if (buffer[0] === 0xfe && buffer[1] === 0xff) return buffer.slice(2).swap16().toString("utf16le");
  return buffer.toString("utf8");
}

function lineAndColumn(text, index) {
  const prefix = text.slice(0, index);
  const lines = prefix.split(/\r?\n/u);
  return { line: lines.length, column: lines.at(-1).length + 1 };
}

function inspect(file, text) {
  const findings = [];
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index);
    if (
      code === 0xfffd ||
      badLatin.has(code) ||
      (code >= 0x4e00 && code <= 0x9fff) ||
      (code >= 0xf900 && code <= 0xfaff)
    ) {
      findings.push({
        code: `U+${code.toString(16).toUpperCase().padStart(4, "0")}`,
        sample: text.slice(Math.max(0, index - 20), index + 20).replace(/\s+/gu, " "),
        ...lineAndColumn(text, index),
      });
      if (findings.length >= 5) break;
    }
  }
  return { file, findings };
}

const repoTargets = [...(await walk("docs/ops")), ...(await walk("scripts"))]
  .filter(isTarget)
  .sort()
  .map((file) => ({
    file,
    absolutePath: path.join(root, file),
  }));
const specTargets = await walkSpecDocs(activeSpecDir);
const discovered = [...repoTargets, ...specTargets].sort((a, b) => a.file.localeCompare(b.file));
const fileResults = [];
for (const target of discovered) {
  try {
    fileResults.push(inspect(target.file, await readText(target)));
  } catch (error) {
    fileResults.push({ file: target.file, findings: [{ code: "READ_ERROR", sample: error.message, line: 0, column: 0 }] });
  }
}

const filesWithFindings = fileResults.filter((entry) => entry.findings.length > 0);
const report = {
  schema: "donggrol.part1.korean_surface_audit.v1",
  generated_at: new Date().toISOString(),
  pass: filesWithFindings.length === 0,
  scope:
    "docs/ops/PART1_* plus scripts/*part1*.{mjs,js,json,md,html,txt} plus active control-plane spec docs",
  files_checked: fileResults.length,
  files_with_findings: filesWithFindings.length,
  finding_count: filesWithFindings.reduce((sum, entry) => sum + entry.findings.length, 0),
  rules: {
    replacement_character: "U+FFFD is forbidden",
    latin1_mojibake_markers: [...badLatin].map((code) => `U+${code.toString(16).toUpperCase().padStart(4, "0")}`),
    cjk_unified_ideographs: "U+4E00..U+9FFF are forbidden in Part 1 Korean ops/script surface",
    cjk_compatibility_ideographs: "U+F900..U+FAFF are forbidden in Part 1 Korean ops/script surface",
  },
  file_results: fileResults,
};

function markdown() {
  return [
    "# Part 1 Korean Surface Audit",
    "",
    `- 생성 시각: ${report.generated_at}`,
    `- 통과: ${report.pass}`,
    `- 범위: ${report.scope}`,
    `- 검사 파일: ${report.files_checked}`,
    `- 문제 파일: ${report.files_with_findings}`,
    `- 발견 수: ${report.finding_count}`,
    "",
    "## 문제 파일",
    "",
    ...(filesWithFindings.length > 0
      ? filesWithFindings.map((entry) => `- ${entry.file}: ${entry.findings.map((finding) => `${finding.code}@${finding.line}:${finding.column}`).join(", ")}`)
      : ["- 없음"]),
    "",
  ].join("\n");
}

await mkdir(outputDir, { recursive: true });
await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await writeFile(mdOutput, markdown(), "utf8");

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      files_checked: report.files_checked,
      files_with_findings: report.files_with_findings,
      finding_count: report.finding_count,
      json: path.relative(root, jsonOutput),
      markdown: path.relative(root, mdOutput),
    },
    null,
    2,
  ),
);

if (!report.pass) process.exitCode = 1;
