import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outDir = path.join(root, "docs", "ops");
const jsonOut = path.join(outDir, "PART1_OBJECTIVE_KOREAN_READBACK_AUDIT.json");
const mdOut = path.join(outDir, "PART1_OBJECTIVE_KOREAN_READBACK_AUDIT.md");
const selfTestMojibake = process.argv.includes("--self-test-mojibake");

const targets = [
  {
    file: "scripts/audit-part1-objective-requirements.mjs",
    minHangul: 80,
    snippets: ["Gemini Pro/Flash", "20년차", "CH01", "same-next", "보스 aftermath", "잠금 조건", "release/mobile/audio"],
  },
  {
    file: "scripts/audit-part1-goal-scope-coverage.mjs",
    minHangul: 80,
    snippets: ["CH01 첫 10분", "same-next", "보스 aftermath", "잠금 조건", "release/mobile/audio"],
  },
  {
    file: "scripts/write-part1-98-goal-execution-board.mjs",
    minHangul: 120,
    snippets: ["자동 98+", "공개 GO", "외부 증거", "TTS 20-line", "실제 모바일 360-430px", "completion-path"],
  },
  {
    file: "scripts/audit-part1-evaluation-currentness.mjs",
    minHangul: 80,
    snippets: ["현재 권위", "Gemini", "20년차", "공개 테스트 GO"],
  },
  {
    file: "scripts/write-part1-director-98-internal-status.mjs",
    minHangul: 120,
    snippets: ["내부 자동", "공개 테스트 GO", "실제 모바일/audio", "20년차 게임 감독"],
  },
  {
    file: "scripts/audit-part1-98-completion-evidence.mjs",
    minHangul: 200,
    snippets: ["공개 테스트 GO", "수동 증거", "release/mobile/audio", "20년차"],
  },
  {
    file: "scripts/audit-part1-manual-proof-readiness.mjs",
    minHangul: 160,
    snippets: ["수동 증거", "공개 테스트 GO", "MANUAL-001", "실제 증거"],
  },
  {
    file: "docs/ops/PART1_OBJECTIVE_REQUIREMENTS_AUDIT.json",
    minHangul: 80,
    snippets: ["Gemini Pro/Flash", "20년차", "CH01", "same-next", "보스 aftermath", "잠금 조건", "release/mobile/audio", "공개 테스트 GO"],
  },
  {
    file: "docs/ops/PART1_GOAL_SCOPE_COVERAGE_AUDIT.json",
    minHangul: 80,
    snippets: ["CH01 첫 10분", "same-next", "보스 aftermath", "잠금 조건", "release/mobile/audio", "공개 테스트 GO"],
  },
  {
    file: "docs/ops/PART1_98_GOAL_EXECUTION_BOARD.json",
    minHangul: 200,
    snippets: ["자동 98+", "공개 GO", "외부 증거", "TTS 20-line 사람 청취", "실제 모바일 390px", "completion_path"],
  },
  {
    file: "docs/ops/PART1_EVALUATION_CURRENTNESS_AUDIT.json",
    minHangul: 80,
    snippets: ["현재 권위", "Gemini", "20년차", "공개 테스트 GO"],
  },
  {
    file: "docs/ops/PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW.json",
    minHangul: 80,
    snippets: ["자동 readiness", "공개 테스트 GO", "실제 모바일", "수동 증거"],
  },
  {
    file: "docs/ops/PART1_MANUAL_PROOF_READINESS_AUDIT.json",
    minHangul: 120,
    snippets: ["수동 증거", "공개 테스트 GO", "MANUAL-001", "실제 증거"],
  },
];

function countMatches(text, regex) {
  return [...text.matchAll(regex)].length;
}

function textStats(text) {
  return {
    hangulCount: countMatches(text, /[가-힣]/gu),
    cjkIdeographCount: countMatches(text, /[\u4E00-\u9FFF]/gu),
    replacementCount: countMatches(text, /\uFFFD/gu),
    compatibilityCount: countMatches(text, /[\uF900-\uFAFF]/gu),
    latin1MojibakeCount: countMatches(text, /[\u00C2\u00C3\u00EA\u00EB\u00EC\u00ED]/gu),
    questionMarkCount: countMatches(text, /\?/gu),
  };
}

function inspectReadableMarkdown(markdownText) {
  const stats = textStats(markdownText);
  const findings = [];
  if (stats.hangulCount < 80) findings.push({ type: "generated_markdown_too_little_hangul", count: stats.hangulCount });
  if (stats.cjkIdeographCount > 0) findings.push({ type: "generated_markdown_cjk_ideograph", count: stats.cjkIdeographCount });
  if (stats.replacementCount > 0) findings.push({ type: "generated_markdown_replacement_character", count: stats.replacementCount });
  if (stats.compatibilityCount > 0) findings.push({ type: "generated_markdown_cjk_compatibility_mojibake", count: stats.compatibilityCount });
  if (stats.latin1MojibakeCount > 0) findings.push({ type: "generated_markdown_latin1_mojibake_marker", count: stats.latin1MojibakeCount });
  if (stats.questionMarkCount > 0) findings.push({ type: "generated_markdown_question_mark", count: stats.questionMarkCount });
  return {
    pass: findings.length === 0,
    ...stats,
    findings,
  };
}

function inspectText(file, text) {
  const stats = textStats(text);
  const target = targets.find((item) => item.file === file);
  const missingSnippets = (target?.snippets ?? []).filter((snippet) => !text.includes(snippet));
  const findings = [];

  if (stats.hangulCount < Number(target?.minHangul ?? 1)) {
    findings.push({ type: "too_little_hangul", hangulCount: stats.hangulCount, minHangul: target?.minHangul ?? 1 });
  }
  if (stats.cjkIdeographCount > 0) findings.push({ type: "cjk_ideograph", count: stats.cjkIdeographCount });
  if (stats.replacementCount > 0) findings.push({ type: "replacement_character", count: stats.replacementCount });
  if (stats.compatibilityCount > 0) findings.push({ type: "cjk_compatibility_mojibake", count: stats.compatibilityCount });
  if (stats.latin1MojibakeCount > 0) findings.push({ type: "latin1_mojibake_marker", count: stats.latin1MojibakeCount });
  for (const snippet of missingSnippets) findings.push({ type: "missing_objective_snippet", snippet });

  return {
    file,
    pass: findings.length === 0,
    ...stats,
    requiredSnippets: target?.snippets?.length ?? 0,
    missingSnippets,
    findings,
  };
}

if (selfTestMojibake) {
  const synthetic = inspectText("docs/ops/PART1_OBJECTIVE_REQUIREMENTS_AUDIT.json", "공개 테스트 GO \uF9DD\uFFFD");
  const syntheticMarkdown = inspectReadableMarkdown("# 목표 증거 \uF9DD\uFFFD?\n\n- 공개 테스트 GO\n");
  const expectedRejected = synthetic.pass === false &&
    synthetic.findings.some((finding) => finding.type === "replacement_character") &&
    synthetic.findings.some((finding) => finding.type === "cjk_compatibility_mojibake") &&
    syntheticMarkdown.pass === false &&
    syntheticMarkdown.findings.some((finding) => finding.type === "generated_markdown_replacement_character") &&
    syntheticMarkdown.findings.some((finding) => finding.type === "generated_markdown_question_mark");
  console.log(
    JSON.stringify(
      {
        expected_rejected: expectedRejected,
        pass: expectedRejected,
        rejected_findings: [
          ...synthetic.findings.map((finding) => finding.type),
          ...syntheticMarkdown.findings.map((finding) => finding.type),
        ],
        public_go_allowed: false,
        json: null,
        markdown: null,
      },
      null,
      2,
    ),
  );
  process.exitCode = expectedRejected ? 0 : 1;
  process.exit();
}

await mkdir(outDir, { recursive: true });

const results = [];
for (const target of targets) {
  try {
    const text = await readFile(path.join(root, target.file), "utf8");
    results.push(inspectText(target.file, text));
  } catch (error) {
    results.push({
      file: target.file,
      pass: false,
      hangulCount: 0,
      cjkIdeographCount: 0,
      replacementCount: 0,
      compatibilityCount: 0,
      latin1MojibakeCount: 0,
      questionMarkCount: 0,
      requiredSnippets: target.snippets.length,
      missingSnippets: target.snippets,
      findings: [{ type: "read_failed", message: error.message }],
    });
  }
}

const failed = results.filter((item) => !item.pass);
const report = {
  schema: "donggrol.part1.objective_korean_readback_audit.v1",
  generated_at: new Date().toISOString(),
  pass: failed.length === 0,
  files_checked: results.length,
  failed: failed.length,
  public_go_allowed: false,
  manual_evidence_required: true,
  purpose:
    "목표 증거 산출물과 생성 스크립트가 실제 UTF-8 한국어로 읽히며 CH01 반복, same-next, 보스 aftermath, 잠금 조건, release/mobile/audio 경계를 이름 붙여 보존하는지 확인한다.",
  results,
  outputs: {
    json: path.relative(root, jsonOut),
    markdown: path.relative(root, mdOut),
  },
};

const md = [
  "# Part 1 목표 증거 한국어 Readback 감사",
  "",
  `- 생성 시각: ${report.generated_at}`,
  `- 통과: ${report.pass}`,
  `- 확인 파일: ${report.files_checked}`,
  `- 실패: ${report.failed}`,
  `- 공개 테스트 GO 허용: ${report.public_go_allowed}`,
  `- 수동 증거 필요: ${report.manual_evidence_required}`,
  "",
  "## 확인 결과",
  "",
  "| 파일 | 상태 | 한글 음절 | CJK | 대체문자 | 호환한자 | Latin-1 의심 | 물음표 | 누락 snippet |",
  "|---|---:|---:|---:|---:|---:|---:|---:|---|",
  ...results.map((item) =>
    `| ${item.file} | ${item.pass ? "통과" : "실패"} | ${item.hangulCount} | ${item.cjkIdeographCount} | ${item.replacementCount} | ${item.compatibilityCount} | ${item.latin1MojibakeCount} | ${item.questionMarkCount} | ${item.missingSnippets.join(", ") || "-"} |`,
  ),
  "",
  "## 판정",
  "",
  report.pass
    ? "- 목표 증거 산출물은 UTF-8 한국어로 읽히며 주요 목표 표면과 공개 GO 경계를 이름 붙여 보존한다."
    : "- 목표 증거 산출물의 한국어 readback 또는 목표 표면 snippet에 결함이 있다.",
  "",
].join("\n");

const generatedMarkdownReadability = inspectReadableMarkdown(md);
report.generated_markdown_readability = generatedMarkdownReadability;
report.pass = report.pass && generatedMarkdownReadability.pass;
report.failed = failed.length + (generatedMarkdownReadability.pass ? 0 : 1);

await writeFile(jsonOut, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await writeFile(mdOut, md, "utf8");

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      files_checked: report.files_checked,
      failed: report.failed,
      public_go_allowed: report.public_go_allowed,
      json: path.relative(root, jsonOut),
      markdown: path.relative(root, mdOut),
    },
    null,
    2,
  ),
);

if (!report.pass) process.exitCode = 1;
