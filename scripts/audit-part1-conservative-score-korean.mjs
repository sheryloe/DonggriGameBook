import { spawnSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_CONSERVATIVE_SCORE_KOREAN_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_CONSERVATIVE_SCORE_KOREAN_AUDIT.md");

function b64(value) {
  return Buffer.from(value, "base64").toString("utf8");
}

function runScore() {
  return spawnSync(process.execPath, ["scripts/score-part1-conservative.mjs"], {
    cwd: root,
    encoding: "utf8",
    shell: false,
  });
}

async function readText(relativePath) {
  return readFile(path.join(root, relativePath), "utf8");
}

function parseJson(text) {
  return JSON.parse(text.replace(/^\uFEFF/u, ""));
}

function countMatches(text, pattern) {
  return (text.match(pattern) ?? []).length;
}

function hasCjkCompatibility(text) {
  return /[\uF900-\uFAFF]/u.test(text);
}

function markdownCell(value) {
  return String(value ?? "").replaceAll("|", "/").replace(/\r?\n/gu, " ");
}

function statusKo(pass) {
  return pass ? b64("7Ya16rO8") : b64("7Iuk7Yyo");
}

function check(id, title, pass, evidence = {}) {
  return { id, title, status: pass ? "pass" : "fail", evidence };
}

const scoreRun = runScore();
const scoreStdout = scoreRun.stdout ?? "";
const scoreStderr = scoreRun.stderr ?? "";
const scoreExitCode = typeof scoreRun.status === "number" ? scoreRun.status : 1;

const scoreJsonText = await readText("docs/ops/PART1_CONSERVATIVE_90_SCORE.json");
const scoreMdText = await readText("docs/ops/PART1_CONSERVATIVE_90_SCORE.md");
const scoreJson = parseJson(scoreJsonText);

const expectedLabels = [
  "7Iqk7Yag66asIOusuOyepSDsnpDsl7DsiqTrn6zsm4A=",
  "7ZWc6rWt7Ja0IFAwIOqysO2VqA==",
  "7ISg7YOd7KeAIGFnZW5jeQ==",
  "ZXh0cmFjdGlvbi9zdXJ2aXZhbC9sb290L3Jpc2sg66Oo7ZSE",
  "6rK966GcIOyViOygleyEsQ==",
  "c2FtZS1uZXh0IOyytOqwkCDrtoTquLA=",
  "VFRTIO2FjeyKpO2KuCDsnqDquIg=",
  "VFRTIDIwLWxpbmUg6riw7IigIOykgOu5hA==",
  "7J6Q64+ZIHJlYWRpbmVzcw==",
  "7IiY64+ZIEdPIOqyveqzhCDrs7TsobQ=",
].map(b64);

const expectedReviewers = [
  "7Iqk7Yag66asIOumrOu3sA==",
  "7ISg7YOd7KeAL1VYIOumrOu3sA==",
  "7L2Y7YWQ7LigIFFB",
  "7JeU7KeEL+qyveuhnCDrpqzrt7A=",
  "7Jik65SU7JikIOykgOu5hCDrpqzrt7A=",
  "7Lac7IucIOqyjOydtO2KuCDrpqzrt7A=",
].map(b64);

const actualLabels = scoreJson.categories?.map((item) => item.title) ?? [];
const actualReviewers = scoreJson.reviewerScores?.map((item) => item.role) ?? [];
const joinedArtifacts = `${scoreJsonText}\n${scoreMdText}`;
const replacements = countMatches(joinedArtifacts, /\uFFFD/gu);
const cjkCompatibility = hasCjkCompatibility(joinedArtifacts);
const note = String(scoreJson.note ?? "");

const checks = [
  check("CONSERVATIVE-KO-001", "score command exits successfully", scoreExitCode === 0, { exit_code: scoreExitCode }),
  check("CONSERVATIVE-KO-002", "overall conservative score stays at 98+", Number(scoreJson.score ?? 0) >= 98, {
    score: scoreJson.score,
  }),
  check("CONSERVATIVE-KO-003", "minimum category stays at 98+", Number(scoreJson.minCategory ?? 0) >= 98, {
    minCategory: scoreJson.minCategory,
  }),
  check("CONSERVATIVE-KO-004", "minimum reviewer stays at 98+", Number(scoreJson.minReviewer ?? 0) >= 98, {
    minReviewer: scoreJson.minReviewer,
  }),
  check(
    "CONSERVATIVE-KO-005",
    "JSON category labels are Korean-first and exact",
    JSON.stringify(actualLabels) === JSON.stringify(expectedLabels),
    { actualLabels },
  ),
  check(
    "CONSERVATIVE-KO-006",
    "JSON reviewer roles are Korean-first and exact",
    JSON.stringify(actualReviewers) === JSON.stringify(expectedReviewers),
    { actualReviewers },
  ),
  check(
    "CONSERVATIVE-KO-007",
    "JSON note preserves manual GO boundary",
    note.includes(b64("7IiY64+ZIEdPIOqyveqzhA==")) && note.includes(b64("7Iuk7KCcIOuqqOuwlOydvC9hdWRpbyDspp3qsbA=")),
    { note },
  ),
  check("CONSERVATIVE-KO-008", "markdown heading and labels are Korean-first", [
    b64("IyBQYXJ0IDEg67O07IiYIOygkOyImA=="),
    ...expectedLabels,
    ...expectedReviewers,
  ].every((snippet) => scoreMdText.includes(snippet))),
  check("CONSERVATIVE-KO-009", "artifacts contain no replacement characters", replacements === 0, { replacements }),
  check("CONSERVATIVE-KO-010", "artifacts contain no CJK compatibility mojibake", !cjkCompatibility, {
    cjkCompatibility,
  }),
  check(
    "CONSERVATIVE-KO-011",
    "public GO score remains separated from automatic 98+ score",
    scoreJson.publicGoEvidencePass === false && Number(scoreJson.publicGoEvidenceScore ?? 0) < 98,
    {
      publicGoEvidencePass: scoreJson.publicGoEvidencePass,
      publicGoEvidenceScore: scoreJson.publicGoEvidenceScore,
    },
  ),
];

const failed = checks.filter((item) => item.status !== "pass");
const report = {
  schema: "donggrol.part1.conservative_score_korean_audit.v1",
  generated_at: new Date().toISOString(),
  pass: failed.length === 0,
  summary_ko: failed.length === 0
    ? "Part 1 보수 점수 산출물이 98+ 점수와 한국어 운영 문구를 함께 유지한다."
    : "Part 1 보수 점수 산출물에 점수, 한국어 문구, 또는 GO 경계 문제가 있다.",
  score: scoreJson.score,
  minCategory: scoreJson.minCategory,
  minReviewer: scoreJson.minReviewer,
  automatic98EvidenceScore: scoreJson.automatic98EvidenceScore,
  publicGoEvidenceScore: scoreJson.publicGoEvidenceScore,
  publicGoEvidencePass: scoreJson.publicGoEvidencePass,
  checks,
  failed: failed.length,
  score_command: {
    exit_code: scoreExitCode,
    stdout_tail: scoreStdout.trim().slice(-1200),
    stderr_tail: scoreStderr.trim().slice(-1200),
  },
  artifacts: {
    score_json: "docs/ops/PART1_CONSERVATIVE_90_SCORE.json",
    score_markdown: "docs/ops/PART1_CONSERVATIVE_90_SCORE.md",
    audit_json: "docs/ops/PART1_CONSERVATIVE_SCORE_KOREAN_AUDIT.json",
    audit_markdown: "docs/ops/PART1_CONSERVATIVE_SCORE_KOREAN_AUDIT.md",
  },
};

function markdown() {
  return [
    "# Part 1 보수 점수 한국어 감사",
    "",
    `- 생성 시각: ${report.generated_at}`,
    `- 통과: ${report.pass}`,
    `- 보수 종합 점수: ${report.score}`,
    `- 최소 카테고리: ${report.minCategory}`,
    `- 최소 리뷰 관점: ${report.minReviewer}`,
    `- 자동 98+ 증거 점수: ${report.automatic98EvidenceScore}`,
    `- Public GO 증거 점수: ${report.publicGoEvidenceScore}`,
    `- 요약: ${report.summary_ko}`,
    "",
    "## Checks",
    "",
    "| ID | 상태 | 설명 |",
    "|---|---|---|",
    ...checks.map((item) => `| ${item.id} | ${statusKo(item.status === "pass")} | ${markdownCell(item.title)} |`),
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
      score: report.score,
      minCategory: report.minCategory,
      minReviewer: report.minReviewer,
      automatic98EvidenceScore: report.automatic98EvidenceScore,
      publicGoEvidenceScore: report.publicGoEvidenceScore,
      publicGoEvidencePass: report.publicGoEvidencePass,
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
