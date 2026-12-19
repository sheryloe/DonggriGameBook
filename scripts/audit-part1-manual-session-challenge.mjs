import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  CHALLENGE_JSON,
  CHALLENGE_MD,
  buildManualSessionChallenge,
  buildCurrentManualSessionChallenge,
  readCurrentChallengeInputs,
  validateManualSessionChallenge,
} from "./part1-manual-session-challenge.mjs";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_MANUAL_SESSION_CHALLENGE_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_MANUAL_SESSION_CHALLENGE_AUDIT.md");
const selfTestMissingChallenge = process.argv.includes("--self-test-missing-challenge");
const selfTestStaleChallenge = process.argv.includes("--self-test-stale-challenge");

async function readJson(relativePath, fallback = null) {
  try {
    const text = await readFile(path.join(root, relativePath), "utf8");
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch {
    return fallback;
  }
}

function check(id, requirement, ok, evidence) {
  return { id, requirement, status: ok ? "pass" : "fail", evidence };
}

function clean(value) {
  return String(value ?? "").replaceAll("|", "/").replace(/\r?\n/gu, " ");
}

function markdown(report) {
  return [
    "# Part 1 Manual Session Challenge Audit",
    "",
    `- generated_at: ${report.generated_at}`,
    `- pass: ${report.pass}`,
    `- challenge_nonce: ${report.challenge_nonce}`,
    `- challenge_phrase: ${report.challenge_phrase}`,
    `- expected_self_test_rejected: ${report.expected_self_test_rejected}`,
    `- public_go_allowed: ${report.public_go_allowed}`,
    "",
    "| id | status | requirement | evidence |",
    "| --- | --- | --- | --- |",
    ...report.checks.map((item) => `| ${item.id} | ${item.status} | ${clean(item.requirement)} | ${clean(item.evidence)} |`),
    "",
  ].join("\n");
}

await mkdir(outputDir, { recursive: true });

const currentInputs = await readCurrentChallengeInputs(root);
const expected = await buildCurrentManualSessionChallenge(root);
const timestampOnlyVariant = buildManualSessionChallenge({
  packet: {
    ...(currentInputs.packet ?? {}),
    generated_at: "2000-01-01T00:00:00.000Z",
    source_fingerprint: {
      ...((currentInputs.packet ?? {}).source_fingerprint ?? {}),
      tts_text_lock_generated_at: "2000-01-01T00:00:00.000Z",
      tts_20line_generated_at: "2000-01-01T00:00:00.000Z",
      mobile_cdp_generated_at: "2000-01-01T00:00:00.000Z",
      public_gate_generated_at: "2000-01-01T00:00:00.000Z",
      goal_audit_generated_at: "2000-01-01T00:00:00.000Z",
    },
  },
  comparison: {
    ...(currentInputs.comparison ?? {}),
    generated_at: "2000-01-01T00:00:00.000Z",
  },
  scorecard: {
    ...(currentInputs.scorecard ?? {}),
    generated_at: "2000-01-01T00:00:00.000Z",
  },
  generatedAt: "2000-01-01T00:00:00.000Z",
});
const sourceChallenge = selfTestMissingChallenge ? null : await readJson(CHALLENGE_JSON, null);
const challenge = selfTestStaleChallenge && sourceChallenge
  ? {
      ...sourceChallenge,
      challenge_nonce: "0000000000000000",
      challenge_phrase: "DGB-P1-0000000000000000",
      challenge_source_hash: "0".repeat(64),
    }
  : sourceChallenge;
const validation = validateManualSessionChallenge(challenge, expected);
const checks = [
  check(
    "CHALLENGE-001",
    "Challenge JSON must exist and use the manual session challenge schema.",
    challenge?.schema === expected.schema,
    `schema=${challenge?.schema ?? "missing"}`,
  ),
  check(
    "CHALLENGE-002",
    "Challenge nonce, phrase, and source hash must match current source artifacts.",
    validation.pass,
    `status=${validation.status}, blockers=${validation.blockers.join("; ") || "none"}`,
  ),
  check(
    "CHALLENGE-003",
    "Challenge must keep Public GO closed and prohibit manual score autofill.",
    challenge?.public_go_allowed === false && challenge?.manual_score_autofill_allowed === false,
    `publicGo=${challenge?.public_go_allowed}, autofill=${challenge?.manual_score_autofill_allowed}`,
  ),
  check(
    "CHALLENGE-004",
    "Challenge must require a visible capture phrase and evidence JSON fields.",
    challenge?.required_visible_capture_text === expected.challenge_phrase &&
      Array.isArray(challenge?.required_evidence_fields) &&
      challenge.required_evidence_fields.includes("manual_session_challenge.mobile_capture_note"),
    `visible=${challenge?.required_visible_capture_text ?? "missing"}, fields=${challenge?.required_evidence_fields?.length ?? 0}`,
  ),
  check(
    "CHALLENGE-005",
    "Challenge phrase must ignore timestamp-only source refresh churn.",
    timestampOnlyVariant.challenge_phrase === expected.challenge_phrase &&
      timestampOnlyVariant.challenge_source_hash === expected.challenge_source_hash,
    `expected=${expected.challenge_phrase}, timestampOnly=${timestampOnlyVariant.challenge_phrase}`,
  ),
];
const failed = checks.filter((item) => item.status !== "pass");
const isSelfTest = selfTestMissingChallenge || selfTestStaleChallenge;
const expectedSelfTestRejected =
  (selfTestMissingChallenge && failed.some((item) => item.id === "CHALLENGE-001")) ||
  (selfTestStaleChallenge && failed.some((item) => item.id === "CHALLENGE-002"));
const pass = isSelfTest ? expectedSelfTestRejected : failed.length === 0;
const report = {
  schema: "donggrol.part1.manual_session_challenge_audit.v1",
  generated_at: new Date().toISOString(),
  pass,
  public_go_allowed: false,
  self_test_missing_challenge: selfTestMissingChallenge,
  self_test_stale_challenge: selfTestStaleChallenge,
  expected_self_test_rejected: isSelfTest ? expectedSelfTestRejected : null,
  challenge_nonce: challenge?.challenge_nonce ?? null,
  challenge_phrase: challenge?.challenge_phrase ?? null,
  expected_challenge_nonce: expected.challenge_nonce,
  expected_challenge_phrase: expected.challenge_phrase,
  validation,
  checks,
  failed: failed.map((item) => item.id),
  artifacts: {
    challenge_json: CHALLENGE_JSON,
    challenge_markdown: CHALLENGE_MD,
    audit_json: "docs/ops/PART1_MANUAL_SESSION_CHALLENGE_AUDIT.json",
    audit_markdown: "docs/ops/PART1_MANUAL_SESSION_CHALLENGE_AUDIT.md",
  },
};

if (!isSelfTest) {
  await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  await writeFile(mdOutput, markdown(report), "utf8");
}

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      checks: checks.length,
      failed: report.failed,
      expected_self_test_rejected: report.expected_self_test_rejected,
      challenge_nonce: report.challenge_nonce,
      challenge_phrase: report.challenge_phrase,
      public_go_allowed: report.public_go_allowed,
      json: isSelfTest ? null : report.artifacts.audit_json,
      markdown: isSelfTest ? null : report.artifacts.audit_markdown,
    },
    null,
    2,
  ),
);

if (!report.pass) process.exitCode = 1;
