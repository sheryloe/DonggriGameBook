import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const planPath = "docs/ops/PART1_POST_MANUAL_GEMINI_PROMPT.json";
const markdownPath = "docs/ops/PART1_POST_MANUAL_GEMINI_PROMPT.md";
const jsonOutput = path.join(outputDir, "PART1_POST_MANUAL_GEMINI_PROMPT_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_POST_MANUAL_GEMINI_PROMPT_AUDIT.md");
const selfTestMissingUsageLogContract = process.argv.includes("--self-test-missing-usage-log-contract");

const requiredFields = [
  "run_id",
  "model",
  "prompt_scope",
  "input_artifact",
  "output_artifact",
  "error_artifact",
  "meta_artifact",
  "started_at",
  "ended_at",
  "cli_version",
  "exit_code",
  "usage",
];

const requiredLenses = [
  "executive_game_director",
  "narrative_storyline_director",
  "systems_gameplay_director",
  "ux_mobile_director",
  "release_qa_director",
  "gemini_technical_reviewer",
];

async function readJson(relativePath) {
  const text = await readFile(path.join(root, relativePath), "utf8");
  return JSON.parse(text.replace(/^\uFEFF/u, ""));
}

async function readText(relativePath) {
  return readFile(path.join(root, relativePath), "utf8");
}

function stableJson(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  return `{${Object.keys(value)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${stableJson(value[key])}`)
    .join(",")}}`;
}

function check(id, requirement, passed, evidence, artifact, errors = []) {
  return { id, status: passed ? "pass" : "fail", requirement, evidence, artifact, errors };
}

function has(text, pattern) {
  return pattern.test(String(text ?? ""));
}

let plan = await readJson(planPath);
let markdownText = await readText(markdownPath);
const packet = await readJson("docs/ops/PART1_POST_MANUAL_98_REVIEW_PACKET.json");

if (selfTestMissingUsageLogContract) {
  plan = { ...plan, usage_log_required_fields: plan.usage_log_required_fields?.filter((item) => item !== "usage") };
  markdownText = markdownText.replace(/- `usage`\n/u, "");
}

const commandText = Object.values(plan.commands ?? {}).join("\n");
const usageFields = Array.isArray(plan.usage_log_required_fields) ? plan.usage_log_required_fields : [];
const outputFiles = Array.isArray(plan.required_output_files) ? plan.required_output_files : [];
const lensPolicyOk =
  stableJson(plan.required_lenses ?? []) === stableJson(requiredLenses) && plan.no_additional_lenses === true;
const usageContractOk = requiredFields.every((field) => usageFields.includes(field));

const checks = [
  check(
    "GEMINI-PROMPT-001",
    "plan schema, packet 입력, status 출력, usage log 대상이 고정되어 있다.",
    plan.schema === "donggrol.part1.post_manual_gemini_prompt_plan.v1" &&
      plan.input_packet === "docs/ops/PART1_POST_MANUAL_98_REVIEW_PACKET.json" &&
      plan.required_output_artifact === "docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS.json" &&
      plan.usage_log_artifact === "docs/ops/PART1_GEMINI_USAGE_LOG.json",
    `schema=${plan.schema}, input=${plan.input_packet}, output=${plan.required_output_artifact}`,
    planPath,
  ),
  check(
    "GEMINI-PROMPT-002",
    "Flash, fallback, Pro 모델 명령이 있으며 plan approval과 skip-trust를 사용한다.",
    has(commandText, /gemini-3-flash-preview/) &&
      has(commandText, /gemini-2\.5-flash/) &&
      has(commandText, /gemini-3\.1-pro-preview/) &&
      has(commandText, /--approval-mode plan/) &&
      has(commandText, /--skip-trust/),
    commandText,
    planPath,
  ),
  check(
    "GEMINI-PROMPT-003",
    "출력 산출물 목록에 Flash, Pro, meta, error, final status 파일이 모두 포함되어 있다.",
    [
      "docs/ops/PART1_GEMINI_FLASH_DIRECTOR_98_POST_MANUAL.md",
      "docs/ops/PART1_GEMINI_FLASH_DIRECTOR_98_POST_MANUAL.err.txt",
      "docs/ops/PART1_GEMINI_FLASH_DIRECTOR_98_POST_MANUAL.meta.json",
      "docs/ops/PART1_GEMINI_PRO_DIRECTOR_98_POST_MANUAL.md",
      "docs/ops/PART1_GEMINI_PRO_DIRECTOR_98_POST_MANUAL.err.txt",
      "docs/ops/PART1_GEMINI_PRO_DIRECTOR_98_POST_MANUAL.meta.json",
      "docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS.json",
    ].every((item) => outputFiles.includes(item)),
    `files=${outputFiles.length}`,
    planPath,
  ),
  check(
    "GEMINI-PROMPT-004",
    "usage log 계약이 run metadata, artifacts, CLI version, exit code, usage를 요구한다.",
    usageContractOk &&
      has(plan.usage_unavailable_policy, /usage_unavailable/) &&
      has(markdownText, /PART1_GEMINI_USAGE_LOG\.json/) &&
      has(markdownText, /usage_unavailable/),
    `fields=${usageFields.join(",")}, usageUnavailable=${has(plan.usage_unavailable_policy, /usage_unavailable/)}`,
    planPath,
    usageContractOk ? [] : requiredFields.filter((field) => !usageFields.includes(field)),
  ),
  check(
    "GEMINI-PROMPT-005",
    "수동 증거 장벽이 실제 증거 준비 전 post-manual Gemini 리뷰 실행을 막는다.",
    plan.ready_for_post_manual_review === packet.ready_for_post_manual_review &&
      plan.hard_stop_rule.includes("do not run Gemini") &&
      plan.hard_stop_rule.includes("do not claim Public GO") &&
      has(markdownText, /ready_for_post_manual_review: false/),
    `ready=${plan.ready_for_post_manual_review}, packetReady=${packet.ready_for_post_manual_review}`,
    planPath,
  ),
  check(
    "GEMINI-PROMPT-006",
    "정확한 6개 lens 정책과 추가 lens 금지 규칙이 Gemini plan에 포함되어 있다.",
    lensPolicyOk &&
      has(markdownText, /executive_game_director/) &&
      has(markdownText, /gemini_technical_reviewer/) &&
      has(plan.review_prompt, /6/) &&
      has(`${plan.review_prompt}\n${JSON.stringify(plan)}`, /additional|추가|no_additional_lenses/u),
    `lenses=${Array.isArray(plan.required_lenses) ? plan.required_lenses.length : "missing"}, noAdditional=${plan.no_additional_lenses}`,
    planPath,
  ),
  check(
    "GEMINI-PROMPT-007",
    "review source fingerprint와 evidence anchor가 자동 QA, TTS, mobile/audio, director, release freshness를 포함한다.",
    stableJson(plan.review_source_fingerprint ?? null) === stableJson(packet.review_source_fingerprint ?? null) &&
      has(JSON.stringify(plan.evidence_anchors ?? []), /automatic QA/) &&
      has(JSON.stringify(plan.evidence_anchors ?? []), /human TTS/) &&
      has(JSON.stringify(plan.evidence_anchors ?? []), /physical mobile\/audio/) &&
      has(JSON.stringify(plan.evidence_anchors ?? []), /20YEAR|director/i) &&
      has(JSON.stringify(plan.evidence_anchors ?? []), /release freshness/),
    `fingerprintMatch=${stableJson(plan.review_source_fingerprint ?? null) === stableJson(packet.review_source_fingerprint ?? null)}`,
    planPath,
  ),
];

const report = {
  schema: "donggrol.part1.post_manual_gemini_prompt_audit.v1",
  generated_at: new Date().toISOString(),
  pass: checks.every((item) => item.status === "pass"),
  ready_for_post_manual_review: plan.ready_for_post_manual_review === true,
  checks,
  plan: planPath,
  markdown: markdownPath,
};

function markdown(report) {
  return [
    "# Part 1 Post-Manual Gemini Prompt Audit",
    "",
    `- generated_at: ${report.generated_at}`,
    `- pass: ${report.pass}`,
    `- ready_for_post_manual_review: ${report.ready_for_post_manual_review}`,
    "",
    "| ID | status | requirement | evidence |",
    "| --- | --- | --- | --- |",
    ...checks.map((item) => `| ${item.id} | ${item.status} | ${item.requirement} | ${String(item.evidence).replaceAll("|", "/")} |`),
    "",
    "이 감사는 post-manual Gemini prompt/usage 계약 준비 상태만 증명한다. 수동 증거가 pending인 동안 Public GO를 증명하지 않는다.",
    "",
  ].join("\n");
}

if (selfTestMissingUsageLogContract) {
  const expectedRejected = checks.some((item) => item.id === "GEMINI-PROMPT-004" && item.status === "fail");
  console.log(
    JSON.stringify(
      {
        expected_rejected: expectedRejected,
        pass: expectedRejected,
        rejected_check: "GEMINI-PROMPT-004",
      },
      null,
      2,
    ),
  );
  process.exitCode = expectedRejected ? 0 : 1;
} else {
  await mkdir(outputDir, { recursive: true });
  await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  await writeFile(mdOutput, markdown(report), "utf8");
  console.log(
    JSON.stringify(
      {
        pass: report.pass,
        checks: checks.length,
        failed: checks.filter((item) => item.status !== "pass").length,
        ready_for_post_manual_review: report.ready_for_post_manual_review,
        json: path.relative(root, jsonOutput),
        markdown: path.relative(root, mdOutput),
      },
      null,
      2,
    ),
  );
  if (!report.pass) process.exitCode = 1;
}
