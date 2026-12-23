import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_EVALUATION_CURRENTNESS_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_EVALUATION_CURRENTNESS_AUDIT.md");
const selfTestStaleCurrentCouncil = process.argv.includes("--self-test-stale-current-council");

async function readJson(relativePath) {
  const text = await readFile(path.join(root, relativePath), "utf8");
  return JSON.parse(text.replace(/^\uFEFF/u, ""));
}

async function readText(relativePath) {
  return readFile(path.join(root, relativePath), "utf8");
}

function timestamp(value) {
  const time = Date.parse(value ?? "");
  return Number.isFinite(time) ? time : null;
}

function passIf(condition) {
  return condition ? "pass" : "fail";
}

function normalize(value) {
  return String(value ?? "").replaceAll("|", "/").replace(/\r?\n/gu, " ");
}

function statusKo(value) {
  if (value === "pass") return "통과 (pass)";
  if (value === "fail") return "실패 (fail)";
  return String(value ?? "");
}

function check(id, requirement, condition, evidence, artifact) {
  return {
    id,
    requirement,
    status: passIf(condition),
    evidence,
    artifact,
  };
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

let [
  directorStatus,
  geminiDirector,
  geminiUsage,
  goalScope,
  currentCouncil,
  currentCouncilText,
  councilReview,
  councilText,
  synthesisText,
] = await Promise.all([
  readJson("docs/ops/PART1_DIRECTOR_98_POST_POLISH_STATUS.json"),
  readJson("docs/ops/PART1_GEMINI_DIRECTOR_EVIDENCE_AUDIT.json"),
  readJson("docs/ops/PART1_GEMINI_USAGE_EVIDENCE_AUDIT.json"),
  readJson("docs/ops/PART1_GOAL_SCOPE_COVERAGE_AUDIT.json"),
  readJson("docs/ops/PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW.json"),
  readText("docs/ops/PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW.md"),
  readJson("docs/ops/PART1_20YEAR_GAME_DIRECTOR_COUNCIL_REVIEW.json"),
  readText("docs/ops/PART1_20YEAR_GAME_DIRECTOR_COUNCIL_REVIEW.md"),
  readText("docs/ops/PART1_GEMINI_FULL_EVALUATION_SYNTHESIS.md"),
]);

if (selfTestStaleCurrentCouncil) {
  currentCouncil = clone(currentCouncil);
  currentCouncil.generated_at = "2000-01-01T00:00:00.000Z";
}

const directorAt = timestamp(directorStatus.generated_at);
const geminiDirectorAt = timestamp(geminiDirector.generated_at);
const geminiUsageAt = timestamp(geminiUsage.generated_at);
const goalScopeAt = timestamp(goalScope.generated_at);
const currentCouncilAt = timestamp(currentCouncil.generated_at);
const councilAt = timestamp(councilReview.generated_at);

const lensScores = directorStatus.scores ?? [];
const minFlash = Math.min(...lensScores.map((entry) => Number(entry.flash_score ?? 0)));
const minPro = Math.min(...lensScores.map((entry) => Number(entry.pro_score ?? 0)));
const currentDirector98 = Boolean(
  directorStatus.internal_all_lenses_98_plus === true &&
    lensScores.length >= 6 &&
    minFlash >= 98 &&
    minPro >= 98 &&
    directorStatus.public_go_proven === false,
);
const geminiFresh = Boolean(
  directorAt !== null &&
    geminiDirectorAt !== null &&
    geminiUsageAt !== null &&
    geminiDirectorAt >= directorAt &&
    geminiUsageAt >= geminiDirectorAt,
);
const geminiCurrent98 = Boolean(
  geminiDirector.pass === true &&
    geminiUsage.pass === true &&
    geminiDirector.summary?.director_internal_all_lenses_98_plus === true &&
    geminiUsage.summary?.director_internal_all_lenses_98_plus === true &&
    geminiDirector.public_go_allowed === false &&
    geminiUsage.public_go_allowed === false &&
    Number(geminiDirector.summary?.pro_runs ?? 0) >= 4 &&
    Number(geminiDirector.summary?.flash_runs ?? 0) >= 4 &&
    Number(geminiUsage.summary?.pro_runs ?? 0) >= 4 &&
    Number(geminiUsage.summary?.flash_runs ?? 0) >= 4,
);
const historicalCouncilSeparated = Boolean(
  councilAt !== null &&
    directorAt !== null &&
    councilAt < directorAt &&
    Number(councilReview.council_average ?? 0) < 98 &&
    councilReview.combined_decision !== "go" &&
    councilReview.historical_status === "historical_pre_polish_reference" &&
    (councilReview.superseded_by_current_authority ?? []).includes("docs/ops/PART1_EVALUATION_CURRENTNESS_AUDIT.json") &&
    councilText.includes("역사적 참고") &&
    councilText.includes("PART1_EVALUATION_CURRENTNESS_AUDIT") &&
    synthesisText.includes("Generated: 2026-05-29T07:41Z") &&
    synthesisText.includes("20-Year Game Director Council Addendum") &&
    synthesisText.includes("역사적 참고") &&
    synthesisText.includes("PART1_EVALUATION_CURRENTNESS_AUDIT"),
);
const goalScopeCurrent = Boolean(
  goalScopeAt !== null &&
    goalScope.pass === true &&
    goalScope.public_go_allowed === false &&
    goalScope.manual_evidence_required === true &&
    goalScope.checks?.some((item) => item.id === "SCOPE-006" && item.status === "pass"),
);
const currentCouncil98 = Boolean(
  currentCouncilAt !== null &&
    directorAt !== null &&
    currentCouncilAt >= directorAt &&
    currentCouncil.current_authority === true &&
    currentCouncil.internal_all_lenses_98_plus === true &&
    currentCouncil.public_go_proven === false &&
    Number(currentCouncil.council_average ?? 0) >= 98 &&
    Number(currentCouncil.min_council_score ?? 0) >= 98 &&
    (currentCouncil.directors ?? []).length >= 6 &&
    (currentCouncil.directors ?? []).every((entry) => entry.is_98_plus === true && Number(entry.council_score ?? 0) >= 98) &&
    currentCouncilText.includes("Part 1 20년차 게임 감독단 현재 98+ 리뷰") &&
    currentCouncilText.includes("역사적 초기 리뷰") &&
    currentCouncilText.includes("공개 테스트 GO와 /goals 완료는 선언하지 않는다"),
);

const checks = [
  check(
    "EVAL-CURRENT-001",
    "현재 권위 있는 감독단 상태는 내부 자동 렌즈가 모두 98+이고 공개 테스트 GO는 닫혀 있다.",
    currentDirector98,
    `internalAllLenses=${directorStatus.internal_all_lenses_98_plus}, lenses=${lensScores.length}, minFlash=${minFlash}, minPro=${minPro}, publicGoProven=${directorStatus.public_go_proven}`,
    "docs/ops/PART1_DIRECTOR_98_POST_POLISH_STATUS.json",
  ),
  check(
    "EVAL-CURRENT-002",
    "Gemini/director와 Gemini usage audit은 현재 감독단 상태 이후에 생성된 98+ 증거다.",
    geminiFresh && geminiCurrent98,
    `directorAt=${directorStatus.generated_at}, geminiDirectorAt=${geminiDirector.generated_at}, geminiUsageAt=${geminiUsage.generated_at}, proRuns=${geminiDirector.summary?.pro_runs}/${geminiUsage.summary?.pro_runs}, flashRuns=${geminiDirector.summary?.flash_runs}/${geminiUsage.summary?.flash_runs}`,
    "docs/ops/PART1_GEMINI_DIRECTOR_EVIDENCE_AUDIT.json; docs/ops/PART1_GEMINI_USAGE_EVIDENCE_AUDIT.json",
  ),
  check(
    "EVAL-CURRENT-003",
    "목표 범위 감사는 Gemini/20년차 감독단 98+ 내부 증거와 공개 테스트 GO 차단 경계를 현재 상태로 유지한다.",
    goalScopeCurrent,
    `goalScopeAt=${goalScope.generated_at}, goalScope=${goalScope.pass}, publicGoAllowed=${goalScope.public_go_allowed}, manualEvidenceRequired=${goalScope.manual_evidence_required}, scope006=${goalScope.checks?.find((item) => item.id === "SCOPE-006")?.status}`,
    "docs/ops/PART1_GOAL_SCOPE_COVERAGE_AUDIT.json",
  ),
  check(
    "EVAL-CURRENT-004",
    "초기 20년차 council/synthesis 문서는 역사적 pre-polish 참고이며 현재 98+ 판정의 권위 산출물이 아니다.",
    historicalCouncilSeparated,
    `councilAt=${councilReview.generated_at}, councilAverage=${councilReview.council_average}, decision=${councilReview.combined_decision}, historicalStatus=${councilReview.historical_status}, currentDirectorAt=${directorStatus.generated_at}`,
    "docs/ops/PART1_20YEAR_GAME_DIRECTOR_COUNCIL_REVIEW.json; docs/ops/PART1_20YEAR_GAME_DIRECTOR_COUNCIL_REVIEW.md; docs/ops/PART1_GEMINI_FULL_EVALUATION_SYNTHESIS.md",
  ),
  check(
    "EVAL-CURRENT-005",
    "현재 20년차 게임 감독단 리뷰는 모든 렌즈 98+를 현재 권위 산출물로 제시하고, 공개 테스트 GO는 수동 증거 전까지 닫아 둔다.",
    currentCouncil98,
    `currentCouncilAt=${currentCouncil.generated_at}, average=${currentCouncil.council_average}, min=${currentCouncil.min_council_score}, directors=${currentCouncil.directors?.length}, publicGoProven=${currentCouncil.public_go_proven}`,
    "docs/ops/PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW.json; docs/ops/PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW.md",
  ),
];

const failed = checks.filter((item) => item.status === "fail");
const report = {
  schema: "donggrol.part1.evaluation_currentness_audit.v1",
  generated_at: new Date().toISOString(),
  self_test_stale_current_council: selfTestStaleCurrentCouncil,
  pass: failed.length === 0,
  current_authority: {
    director_status: "docs/ops/PART1_DIRECTOR_98_POST_POLISH_STATUS.json",
    current_20year_council: "docs/ops/PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW.json",
    gemini_director_audit: "docs/ops/PART1_GEMINI_DIRECTOR_EVIDENCE_AUDIT.json",
    gemini_usage_audit: "docs/ops/PART1_GEMINI_USAGE_EVIDENCE_AUDIT.json",
    goal_scope_audit: "docs/ops/PART1_GOAL_SCOPE_COVERAGE_AUDIT.json",
  },
  historical_reference: {
    council_review: "docs/ops/PART1_20YEAR_GAME_DIRECTOR_COUNCIL_REVIEW.json",
    gemini_synthesis: "docs/ops/PART1_GEMINI_FULL_EVALUATION_SYNTHESIS.md",
    note_ko:
      "초기 council/synthesis는 pre-polish 판단을 보존하는 참고 자료이며, 현재 98+ 내부 판정은 current_authority 산출물을 기준으로 본다.",
  },
  public_go_allowed: false,
  manual_evidence_required: true,
  checks,
};

function markdown() {
  return [
    "# Part 1 평가 최신성 감사",
    "",
    `- 생성 시각: ${report.generated_at}`,
    `- 통과: ${report.pass}`,
    `- 공개 테스트 GO 허용: ${report.public_go_allowed}`,
    `- 수동 증거 필요: ${report.manual_evidence_required}`,
    "",
    "## 현재 권위 산출물",
    "",
    ...Object.entries(report.current_authority).map(([key, value]) => `- ${key}: \`${value}\``),
    "",
    "## 역사적 참고",
    "",
    `- ${report.historical_reference.note_ko}`,
    "",
    "## 평가",
    "",
    "| ID | 상태 | 요구사항 | 증거 |",
    "|---|---|---|---|",
    ...checks.map((item) => `| ${item.id} | ${statusKo(item.status)} | ${normalize(item.requirement)} | ${normalize(item.evidence)} |`),
    "",
    "## 판정",
    "",
    report.pass
      ? "- 현재 98+ 내부 평가 권위 산출물은 최신 순서로 정렬되어 있다. 단, 공개 테스트 GO는 실제 사람 TTS 청취와 실제 모바일/audio 증거 이후에만 가능하다."
      : "- 현재 평가 권위 산출물의 최신성 또는 경계 조건에 실패 항목이 있다.",
    "",
  ].join("\n");
}

if (!selfTestStaleCurrentCouncil) {
  await mkdir(outputDir, { recursive: true });
  await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  await writeFile(mdOutput, markdown(), "utf8");
}

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      checks: checks.length,
      failed: failed.length,
      self_test_stale_current_council: selfTestStaleCurrentCouncil,
      expected_rejected: selfTestStaleCurrentCouncil ? !report.pass : undefined,
      public_go_allowed: report.public_go_allowed,
      json: selfTestStaleCurrentCouncil ? null : path.relative(root, jsonOutput),
      markdown: selfTestStaleCurrentCouncil ? null : path.relative(root, mdOutput),
    },
    null,
    2,
  ),
);

if (selfTestStaleCurrentCouncil) {
  if (report.pass) process.exitCode = 1;
} else if (!report.pass) process.exitCode = 1;
