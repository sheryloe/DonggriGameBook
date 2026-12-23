import { mkdir, readFile, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const templatePath = "docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS_TEMPLATE.json";
const jsonOutput = path.join(outputDir, "PART1_POST_MANUAL_STATUS_TEMPLATE_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_POST_MANUAL_STATUS_TEMPLATE_AUDIT.md");
const selfTestMissingSixLensPolicy = process.argv.includes("--self-test-missing-six-lens-policy");

async function readJson(relativePath) {
  const text = await readFile(path.join(root, relativePath), "utf8");
  return JSON.parse(text.replace(/^\uFEFF/u, ""));
}

function runNode(args) {
  const result = spawnSync(process.execPath, args, {
    cwd: root,
    encoding: "utf8",
    shell: false,
  });
  const stdout = result.stdout ?? "";
  return {
    command: `${process.execPath} ${args.join(" ")}`,
    exit_code: typeof result.status === "number" ? result.status : 1,
    parsed: parseLastJson(stdout),
    stdout_tail: tail(stdout),
    stderr_tail: tail(result.stderr ?? ""),
  };
}

function parseLastJson(text) {
  const trimmed = String(text ?? "").trim();
  if (!trimmed) return null;
  const start = trimmed.lastIndexOf("\n{");
  const jsonText = start >= 0 ? trimmed.slice(start + 1) : trimmed;
  try {
    return JSON.parse(jsonText);
  } catch {
    return null;
  }
}

function tail(text, max = 1000) {
  const value = String(text ?? "").trim();
  return value.length > max ? value.slice(-max) : value;
}

function hasEvidenceSignal(items, pattern) {
  return items.some((item) => pattern.test(String(item)));
}

const concreteArtifactPatterns = {
  automatic:
    /PART1_(PUBLIC_TEST_GATE_AUDIT|RELEASE_CANDIDATE_FRESHNESS_AUDIT|GEMINI_DIRECTOR_EVIDENCE_AUDIT|COMPLETION_PATH_AUDIT|DIRECTOR_98_POST_POLISH_STATUS|GOAL_COMPLETION_AUDIT|98_COMPLETION_EVIDENCE_AUDIT)|AUTO-001/i,
  currentCouncil:
    /PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW|current 20-year|20-year council|20년차.*현재.*98|감독단.*현재.*98/i,
  tts:
    /PART1_(MANUAL_PUBLIC_TEST_STATUS|TTS_20LINE_AUDIO_READINESS|MANUAL_EVIDENCE_PACKET)|MANUAL-001|TTS_20LINE/i,
  mobile:
    /PART1_(MANUAL_EVIDENCE_ASSET_MANIFEST|MANUAL_EVIDENCE_ASSET_AUDIT|MANUAL_PUBLIC_TEST_STATUS|PUBLIC_TEST_GATE_AUDIT)|MANUAL-003|SHA-?256|sha-?256|docs\/ops\/manual-evidence-assets\//i,
};

function check(id, requirement, passed, evidence, artifact, errors = []) {
  return {
    id,
    status: passed ? "pass" : "fail",
    requirement,
    evidence,
    artifact,
    errors,
  };
}

const template = await readJson(templatePath);
const contractRun = runNode(["scripts/verify-part1-post-manual-98-status.mjs", "--contract"]);
const misuseRun = runNode([
  "scripts/verify-part1-post-manual-98-status.mjs",
  "--input",
  templatePath,
  "--require-ready",
  "--no-write",
]);
const genericEvidenceRun = runNode(["scripts/verify-part1-post-manual-98-status.mjs", "--self-test-generic-evidence"]);
const staleReviewFingerprintRun = runNode([
  "scripts/verify-part1-post-manual-98-status.mjs",
  "--self-test-stale-review-fingerprint",
]);

const requiredLenses = contractRun.parsed?.required_lenses ?? [];
if (selfTestMissingSixLensPolicy) {
  delete template.status_template?.required_lenses;
  delete template.status_template?.scores_exactly_required_lenses;
  template.status_template.no_additional_lenses = false;
  template.fill_rules_ko = Array.isArray(template.fill_rules_ko)
    ? template.fill_rules_ko.filter((item) => !/추가 렌즈|정확히 6개 필수 렌즈/u.test(String(item)))
    : template.fill_rules_ko;
}
const scores = Array.isArray(template.status_template?.scores) ? template.status_template.scores : [];
const fingerprint = template.status_template?.review_source_fingerprint ?? {};
const scoreLensSet = new Set(scores.map((score) => score.lens));
const templateRequiredLenses = template.status_template?.required_lenses ?? [];
const exactSixLensPolicyPresent =
  Array.isArray(templateRequiredLenses) &&
  JSON.stringify(templateRequiredLenses) === JSON.stringify(requiredLenses) &&
  template.status_template?.scores_exactly_required_lenses === "scores must contain exactly these 6 lenses once each" &&
  template.status_template?.no_additional_lenses === true &&
  Array.isArray(template.fill_rules_ko) &&
  template.fill_rules_ko.some((item) => /정확히 6개 필수 렌즈.*추가 렌즈/u.test(String(item)));
const placeholdersSafe = scores.every((score) =>
  score.flash_score === null &&
    score.pro_score === null &&
    score.is_98_plus === false &&
    Array.isArray(score.findings) &&
    score.findings.length > 0,
);
const evidenceShape = scores.every((score) => {
  const evidence = Array.isArray(score.evidence) ? score.evidence : [];
  return (
    hasEvidenceSignal(evidence, /자동|automatic|qa|gate|audit|score/i) &&
    hasEvidenceSignal(evidence, concreteArtifactPatterns.automatic) &&
    hasEvidenceSignal(evidence, concreteArtifactPatterns.currentCouncil) &&
    hasEvidenceSignal(evidence, /사람|tts|audio|listening|청취/i) &&
    hasEvidenceSignal(evidence, concreteArtifactPatterns.tts) &&
    hasEvidenceSignal(evidence, /실제|mobile|device|390|360|430|unlock|sha-256/i) &&
    hasEvidenceSignal(evidence, concreteArtifactPatterns.mobile)
  );
});

const checks = [
  check(
    "TEMPLATE-001",
    "템플릿 래퍼는 실제 post-manual status가 아니라는 표시를 갖는다.",
    template.schema === "donggrol.part1.director_98_post_manual_status_template.v1" &&
      template.template_only === true &&
      template.must_not_be_used_as_status === true &&
      template.target_output_artifact === "docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS.json",
    `schema=${template.schema}, template_only=${template.template_only}, must_not=${template.must_not_be_used_as_status}, target=${template.target_output_artifact}`,
    templatePath,
  ),
  check(
    "TEMPLATE-002",
    "템플릿은 계약의 6개 렌즈를 모두 포함한다.",
    requiredLenses.length === 6 &&
      scores.length === requiredLenses.length &&
      requiredLenses.every((lens) => scoreLensSet.has(lens)),
    `contractLenses=${requiredLenses.length}, templateScores=${scores.length}`,
    "scripts/verify-part1-post-manual-98-status.mjs; docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS_TEMPLATE.json",
  ),
  check(
    "TEMPLATE-003",
    "템플릿의 기본 점수는 hold/non-GO라서 그대로는 98+ 통과가 될 수 없다.",
    template.status_template?.public_go_status === "hold_with_findings" &&
      template.status_template?.all_lenses_98_plus === false &&
      template.status_template?.release_go_allowed === false &&
      placeholdersSafe,
    `public_go_status=${template.status_template?.public_go_status}, all98=${template.status_template?.all_lenses_98_plus}, release=${template.status_template?.release_go_allowed}, placeholdersSafe=${placeholdersSafe}`,
    templatePath,
  ),
  check(
    "TEMPLATE-004",
    "각 렌즈 evidence placeholder는 자동 QA, 사람 TTS/audio, 실제 모바일/audio 증거 세 축을 모두 요구한다.",
    evidenceShape,
    `scores=${scores.length}, evidenceShape=${evidenceShape}`,
    templatePath,
  ),
  check(
    "TEMPLATE-005",
    "템플릿 파일을 실제 status 입력으로 오사용하면 verifier가 비파괴 모드에서 거부한다.",
    misuseRun.exit_code !== 0 &&
      misuseRun.parsed?.pass === false &&
      misuseRun.parsed?.json === null &&
      misuseRun.parsed?.markdown === null,
    `exit=${misuseRun.exit_code}, pass=${misuseRun.parsed?.pass}, json=${misuseRun.parsed?.json}, markdown=${misuseRun.parsed?.markdown}`,
    "scripts/verify-part1-post-manual-98-status.mjs",
    misuseRun.exit_code === 0 ? ["template misuse was not rejected"] : [],
  ),
  check(
    "TEMPLATE-006",
    "구체 산출물 없이 좋은 말만 적은 generic evidence는 post-manual verifier에서 거부한다.",
    genericEvidenceRun.exit_code === 0 &&
      genericEvidenceRun.parsed?.pass === false &&
      genericEvidenceRun.parsed?.expected_rejected === true,
    `exit=${genericEvidenceRun.exit_code}, pass=${genericEvidenceRun.parsed?.pass}, expectedRejected=${genericEvidenceRun.parsed?.expected_rejected}`,
    "scripts/verify-part1-post-manual-98-status.mjs",
    genericEvidenceRun.parsed?.expected_rejected === true ? [] : ["generic evidence self-test was not rejected"],
  ),
  check(
    "TEMPLATE-007",
    "템플릿은 최종 post-manual status가 현재 manual/gate/asset/release 증거 지문과 묶이도록 review_source_fingerprint를 포함한다.",
    typeof fingerprint.manual_public_test_status_sha256 === "string" &&
      /^[a-f0-9]{64}$/iu.test(fingerprint.manual_public_test_status_sha256) &&
      typeof fingerprint.public_gate_audit_sha256 === "string" &&
      /^[a-f0-9]{64}$/iu.test(fingerprint.public_gate_audit_sha256) &&
      typeof fingerprint.manual_asset_manifest_sha256 === "string" &&
      /^[a-f0-9]{64}$/iu.test(fingerprint.manual_asset_manifest_sha256) &&
      typeof fingerprint.release_candidate_audit_sha256 === "string" &&
      /^[a-f0-9]{64}$/iu.test(fingerprint.release_candidate_audit_sha256) &&
      typeof fingerprint.current_20year_council_sha256 === "string" &&
      /^[a-f0-9]{64}$/iu.test(fingerprint.current_20year_council_sha256) &&
      contractRun.parsed?.required_top_level_fields?.review_source_fingerprint,
    `manual=${fingerprint.manual_public_test_status_sha256 ? "sha256" : "missing"}, gate=${fingerprint.public_gate_audit_sha256 ? "sha256" : "missing"}, asset=${fingerprint.manual_asset_manifest_sha256 ? "sha256" : "missing"}, release=${fingerprint.release_candidate_audit_sha256 ? "sha256" : "missing"}, council=${fingerprint.current_20year_council_sha256 ? "sha256" : "missing"}`,
    templatePath,
  ),
  check(
    "TEMPLATE-008",
    "현재 증거 지문과 다른 post-manual 98+ status는 점수와 evidence가 좋아도 verifier에서 거부된다.",
    staleReviewFingerprintRun.exit_code === 0 &&
      staleReviewFingerprintRun.parsed?.pass === false &&
      staleReviewFingerprintRun.parsed?.expected_rejected === true &&
      staleReviewFingerprintRun.parsed?.self_test_stale_review_fingerprint === true,
    `exit=${staleReviewFingerprintRun.exit_code}, pass=${staleReviewFingerprintRun.parsed?.pass}, expectedRejected=${staleReviewFingerprintRun.parsed?.expected_rejected}`,
    "scripts/verify-part1-post-manual-98-status.mjs",
    staleReviewFingerprintRun.parsed?.expected_rejected === true ? [] : ["stale review fingerprint self-test was not rejected"],
  ),
  check(
    "TEMPLATE-009",
    "템플릿은 정확히 6개 필수 렌즈만 허용하고 추가 렌즈/별도 점수 섹션을 금지하는 정책을 명시한다.",
    exactSixLensPolicyPresent,
    `schemaRequired=${Array.isArray(templateRequiredLenses) ? templateRequiredLenses.length : "missing"}, noAdditional=${template.status_template?.no_additional_lenses}, rule=${Array.isArray(template.fill_rules_ko) && template.fill_rules_ko.some((item) => /추가 렌즈/u.test(String(item)))}`,
    templatePath,
    exactSixLensPolicyPresent ? [] : ["exact six-lens/no-additional-lens policy is missing from status template"],
  ),
];

const report = {
  schema: "donggrol.part1.post_manual_status_template_audit.v1",
  generated_at: new Date().toISOString(),
  pass: checks.every((item) => item.status === "pass"),
  template: templatePath,
  target_output_artifact: template.target_output_artifact,
  checks,
  contract_run: contractRun,
  misuse_rejection_run: misuseRun,
  generic_evidence_rejection_run: genericEvidenceRun,
  stale_review_fingerprint_rejection_run: staleReviewFingerprintRun,
};

function markdown() {
  return [
    "# Part 1 Post-Manual Status Template Audit",
    "",
    `- 생성 시각: ${report.generated_at}`,
    `- 통과: ${report.pass}`,
    `- 템플릿: \`${report.template}\``,
    `- 실제 대상: \`${report.target_output_artifact}\``,
    "",
    "## Checks",
    "",
    "| id | status | requirement | evidence |",
    "|---|---|---|---|",
    ...checks.map((item) => `| ${item.id} | ${item.status} | ${item.requirement} | ${item.evidence.replaceAll("|", "/")} |`),
    "",
    "## 판정",
    "",
    report.pass
      ? "- 템플릿은 실제 status가 아니며, 그대로 verifier에 넣으면 비파괴 모드에서 거부된다."
      : "- 템플릿 오사용 방지 조건에 실패했다. 실제 post-manual status 생성 전에 수정이 필요하다.",
    "",
  ].join("\n");
}

await mkdir(outputDir, { recursive: true });
if (!selfTestMissingSixLensPolicy) {
  await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  await writeFile(mdOutput, markdown(), "utf8");
}

if (selfTestMissingSixLensPolicy) {
  const rejected = checks.some((item) => item.id === "TEMPLATE-009" && item.status === "fail");
  console.log(
    JSON.stringify(
      {
        expected_rejected: rejected,
        pass: rejected,
        rejected_check: "TEMPLATE-009",
        json: null,
        markdown: null,
      },
      null,
      2,
    ),
  );
  process.exitCode = rejected ? 0 : 1;
  process.exit();
}

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      checks: checks.length,
      failed: checks.filter((item) => item.status !== "pass").length,
      misuse_rejected: misuseRun.exit_code !== 0,
      json: path.relative(root, jsonOutput),
      markdown: path.relative(root, mdOutput),
    },
    null,
    2,
  ),
);

if (!report.pass) process.exitCode = 1;
