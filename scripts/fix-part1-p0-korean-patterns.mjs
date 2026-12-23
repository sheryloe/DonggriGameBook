import fs from "node:fs/promises";
import path from "node:path";

const rootDir = process.cwd();
const chapterDir = path.join(rootDir, "private", "content", "data", "chapters");
const outDir = path.join(rootDir, "docs", "ops");
const jsonOut = path.join(outDir, "PART1_P0_KOREAN_PATTERN_FIX.json");
const mdOut = path.join(outDir, "PART1_P0_KOREAN_PATTERN_FIX.md");
const CHAPTERS = ["ch01", "ch02", "ch03", "ch04", "ch05"];

const REPLACEMENTS = [
  [/\bundefined\b/gu, "현장"],
  [/물자을/gu, "물자를"],
  [/소문를/gu, "소문을"],
  [/발소리이/gu, "발소리가"],
  [/발소리을/gu, "발소리를"],
  [/기록를/gu, "기록을"],
  [/장비을/gu, "장비를"],
  [/명단를/gu, "명단을"],
  [/경보은/gu, "경보는"],
  [/경보이/gu, "경보가"],
  [/틈새을/gu, "틈새를"],
  [/의 여\s*/gu, " "],
  [/살핀다 뒤에 남은 짧은 흔적/gu, "살핀 뒤 남은 흔적"],
  [/([가-힣]{2,20})의 \1의 숨결/gu, "$1의 숨결"],
  [/([가-힣]{2,20})\s+\1\s+앞의 표식/gu, "$1 앞의 표식"],
];

function cleanString(value, counters) {
  if (typeof value !== "string") return value;
  let text = value;
  for (const [pattern, replacement] of REPLACEMENTS) {
    const before = text;
    text = text.replace(pattern, replacement);
    if (before !== text) counters.replacements += 1;
  }
  return text.replace(/\s{2,}/gu, " ").trim();
}

function cleanObject(value, counters) {
  if (Array.isArray(value)) return value.map((entry) => cleanObject(entry, counters));
  if (value && typeof value === "object") {
    for (const key of Object.keys(value)) value[key] = cleanObject(value[key], counters);
    return value;
  }
  return cleanString(value, counters);
}

await fs.mkdir(outDir, { recursive: true });

const report = {
  generatedAt: new Date().toISOString(),
  scope: "Part 1 CH01-CH05 source JSON",
  replacements: 0,
  files: [],
};

for (const slug of CHAPTERS) {
  const file = path.join(chapterDir, `${slug}.json`);
  const counters = { replacements: 0 };
  const chapter = JSON.parse(await fs.readFile(file, "utf8"));
  cleanObject(chapter, counters);
  await fs.writeFile(file, `${JSON.stringify(chapter, null, 2)}\n`, "utf8");
  report.replacements += counters.replacements;
  report.files.push({ path: path.relative(rootDir, file), replacements: counters.replacements });
}

const md = [
  "# Part 1 P0 Korean Pattern Fix",
  "",
  `- generatedAt: ${report.generatedAt}`,
  `- scope: ${report.scope}`,
  `- replacements: ${report.replacements}`,
  "",
  "## Files",
  "",
  ...report.files.map((file) => `- ${file.path}: ${file.replacements}`),
  "",
].join("\n");

await fs.writeFile(jsonOut, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await fs.writeFile(mdOut, md, "utf8");
console.log(JSON.stringify(report, null, 2));
