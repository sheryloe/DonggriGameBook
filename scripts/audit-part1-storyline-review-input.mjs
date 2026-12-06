import crypto from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const inputPath = "docs/ops/PART1_STORYLINE_REVIEW_INPUT.md";
const jsonOutput = path.join(root, "docs", "ops", "PART1_STORYLINE_REVIEW_INPUT_AUDIT.json");
const mdOutput = path.join(root, "docs", "ops", "PART1_STORYLINE_REVIEW_INPUT_AUDIT.md");
const sourceFiles = ["ch01", "ch02", "ch03", "ch04", "ch05"].map(
  (chapterId) => `private/content/data/chapters/${chapterId}.json`,
);
const stalePhrases = [
  "길을 좁게 잡으면",
  "이 결전을 넘기면",
  "대신 시간을 더 쓴다",
  "보급품 위치가 열린다",
  "수문에서 숨겨진 보급품",
  "[object Object]",
  "손끝의 체온까지 붙잡았다",
  "흔적을 접고 빠",
  "감염 흔적을 피",
  "부상 위험을 줄",
];

function sha256(text) {
  return crypto.createHash("sha256").update(text).digest("hex");
}

function status(condition) {
  return condition ? "pass" : "fail";
}

function normalize(value) {
  return String(value ?? "").replaceAll("|", "/").replace(/\r?\n/gu, " ");
}

function extractMeta(text) {
  const match = text.match(/<!-- PART1_STORYLINE_REVIEW_INPUT_META\s*([\s\S]*?)\s*PART1_STORYLINE_REVIEW_INPUT_META -->/u);
  if (!match) return null;
  return JSON.parse(match[1]);
}

const text = await readFile(path.join(root, inputPath), "utf8");
const meta = extractMeta(text);
const actualHashes = {};
for (const file of sourceFiles) {
  actualHashes[file] = sha256(await readFile(path.join(root, file), "utf8"));
}

const hashMismatches = sourceFiles.filter((file) => meta?.source_hashes?.[file] !== actualHashes[file]);
const staleHits = stalePhrases.filter((phrase) => text.includes(phrase));
const badParticleSamples = [
  "정보을",
  "소모을",
  "신호을",
  "회수을",
  "표시을",
  "축소이",
  "스피커이",
  "송출표이",
  "쇼윈도이",
  "에스컬레이터이",
  "분류표이",
  "서리이",
  "통로이",
  "유리이",
].filter((sample) => text.includes(sample));
const sceneLines = text
  .split(/\r?\n/u)
  .filter((line) => line.startsWith("- Scene: "))
  .map((line) => line.replace("- Scene: ", "").trim());
const sceneCounts = new Map();
for (const line of sceneLines) sceneCounts.set(line, (sceneCounts.get(line) ?? 0) + 1);
const repeatedSceneLines = [...sceneCounts].filter(([, count]) => count >= 3);
const chapterHits = sourceFiles.filter((file) => text.includes(path.basename(file, ".json").toUpperCase()));
const hasChoiceAgency = /얻지만|감수한다|남는다/u.test(text);
const hasPublicGoBoundary = text.includes("실제 사람 TTS") && text.includes("physical mobile audio unlock");

const checks = [
  {
    id: "STORYLINE-INPUT-001",
    requirement: "리뷰 입력은 v2 메타데이터와 생성 시각을 포함한다.",
    status: status(meta?.schema === "donggrol.part1.storyline_review_input.v2" && Date.parse(meta?.generated_at ?? "")),
    evidence: `schema=${meta?.schema ?? "missing"}, generated_at=${meta?.generated_at ?? "missing"}`,
  },
  {
    id: "STORYLINE-INPUT-002",
    requirement: "리뷰 입력의 source_hashes는 현재 CH01~CH05 원본 JSON과 일치한다.",
    status: status(hashMismatches.length === 0),
    evidence: `mismatches=${hashMismatches.join(",") || "none"}`,
  },
  {
    id: "STORYLINE-INPUT-003",
    requirement: "낡은 pre-polish 반복 문구가 리뷰 입력 본문에 남아 있지 않다.",
    status: status(staleHits.length === 0),
    evidence: `stale_hits=${staleHits.join(",") || "none"}`,
  },
  {
    id: "STORYLINE-INPUT-004",
    requirement: "CH01~CH05가 모두 리뷰 입력에 포함된다.",
    status: status(chapterHits.length === sourceFiles.length),
    evidence: `chapters=${chapterHits.length}/${sourceFiles.length}`,
  },
  {
    id: "STORYLINE-INPUT-005",
    requirement: "선택지 agency 증거가 gain/cost/risk/next 형태로 포함된다.",
    status: status(hasChoiceAgency),
    evidence: `choiceAgency=${hasChoiceAgency}`,
  },
  {
    id: "STORYLINE-INPUT-006",
    requirement: "Public GO는 수동 TTS/mobile/audio 증거 전까지 닫혀 있음을 명시한다.",
    status: status(hasPublicGoBoundary),
    evidence: `publicGoBoundary=${hasPublicGoBoundary}`,
  },
  {
    id: "STORYLINE-INPUT-007",
    requirement: "스토리 리뷰 입력 안에서 동일 scene 문장이 3회 이상 반복되지 않는다.",
    status: status(repeatedSceneLines.length === 0),
    evidence: `repeatedSceneLines=${repeatedSceneLines.length}`,
  },
  {
    id: "STORYLINE-INPUT-008",
    requirement: "리뷰 입력의 생성 문장에 대표적인 한국어 조사 오류가 남아 있지 않다.",
    status: status(badParticleSamples.length === 0),
    evidence: `badParticleSamples=${badParticleSamples.join(",") || "none"}`,
  },
];

const failed = checks.filter((check) => check.status === "fail");
const report = {
  schema: "donggrol.part1.storyline_review_input_audit.v1",
  generated_at: new Date().toISOString(),
  pass: failed.length === 0,
  input: inputPath,
  checks,
};

await mkdir(path.dirname(jsonOutput), { recursive: true });
await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await writeFile(
  mdOutput,
  [
    "# Part 1 Storyline Review Input Audit",
    "",
    `- 생성 시각: ${report.generated_at}`,
    `- 통과: ${report.pass}`,
    `- 입력: \`${inputPath}\``,
    "",
    "| ID | 상태 | 요구사항 | 증거 |",
    "|---|---|---|---|",
    ...checks.map((check) => `| ${check.id} | ${check.status} | ${normalize(check.requirement)} | ${normalize(check.evidence)} |`),
    "",
  ].join("\n"),
  "utf8",
);

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      checks: checks.length,
      failed: failed.length,
      json: path.relative(root, jsonOutput),
      markdown: path.relative(root, mdOutput),
    },
    null,
    2,
  ),
);

if (!report.pass) process.exitCode = 1;
