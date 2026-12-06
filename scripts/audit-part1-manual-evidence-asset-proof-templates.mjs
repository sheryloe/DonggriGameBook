import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const templatePath = path.join(outputDir, "PART1_MANUAL_EVIDENCE_ASSET_PROOF_TEMPLATES.json");
const challengePath = path.join(outputDir, "PART1_MANUAL_SESSION_CHALLENGE.json");
const jsonOut = path.join(outputDir, "PART1_MANUAL_EVIDENCE_ASSET_PROOF_TEMPLATES_AUDIT.json");
const mdOut = path.join(outputDir, "PART1_MANUAL_EVIDENCE_ASSET_PROOF_TEMPLATES_AUDIT.md");
const selfTestAutofilledProof = process.argv.includes("--self-test-autofilled-proof");
const selfTestFalseGo = process.argv.includes("--self-test-false-go");

async function readJson(filePath, fallback = null) {
  try {
    const text = await readFile(filePath, "utf8");
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch {
    return fallback;
  }
}

function rel(filePath) {
  return path.relative(root, filePath).replaceAll(path.sep, "/");
}

function check(id, requirement, ok, evidence) {
  return { id, requirement, status: ok ? "pass" : "fail", evidence };
}

function safe(value) {
  return String(value ?? "").replaceAll("|", "/").replace(/\r?\n/gu, " ");
}

function isSha256(value) {
  return /^[a-f0-9]{64}$/iu.test(String(value ?? ""));
}

function evaluate(report, challenge) {
  const templates = Array.isArray(report.templates) ? report.templates : [];
  const expectedChallenge = challenge.challenge_phrase ?? "";
  const expectedHash = challenge.challenge_source_hash ?? "";
  const targetCount = Array.isArray(report.proof_sidecar_targets) ? report.proof_sidecar_targets.length : 0;
  const autofilledTemplates = templates.filter(
    (item) =>
      item.challenge_phrase_visible === true ||
      item.operator_visual_ack === true ||
      String(item.visible_text_transcript ?? "").trim() !== "" ||
      String(item.challenge_phrase_transcript ?? "").trim() !== "",
  );
  const challengeDrift = templates.filter(
    (item) =>
      item.current_challenge_phrase !== expectedChallenge ||
      item.current_challenge_source_hash !== expectedHash,
  );
  const badTargets = templates.filter((item) => !String(item.target_proof_sidecar ?? "").endsWith(".proof.json"));
  const badHashes = templates.filter((item) => !isSha256(item.asset_sha256));
  const badSchemas = templates.filter(
    (item) => item.schema !== "donggrol.part1.manual_evidence_asset_proof.v1" || item.template_only !== true,
  );
  const statusAllowed =
    (report.status === "waiting_for_assets" && Number(report.asset_count ?? 0) === 0 && templates.length === 0) ||
    (report.status === "templates_ready" && Number(report.asset_count ?? 0) > 0 && templates.length > 0);

  return [
    check(
      "PROOF-TEMPLATE-001",
      "Proof-template pack must use the fixed schema.",
      report.schema === "donggrol.part1.manual_evidence_asset_proof_templates.v1",
      `schema=${report.schema ?? "missing"}`,
    ),
    check(
      "PROOF-TEMPLATE-002",
      "Proof-template pack must never open Public GO or autofill manual scores/proofs.",
      report.public_go_allowed === false &&
        report.manual_score_autofill_allowed === false &&
        report.writes_completed_proof_sidecars === false,
      `public_go_allowed=${report.public_go_allowed}, manual_score_autofill_allowed=${report.manual_score_autofill_allowed}, writes_completed_proof_sidecars=${report.writes_completed_proof_sidecars}`,
    ),
    check(
      "PROOF-TEMPLATE-003",
      "Waiting/templates status must match current asset count.",
      statusAllowed && targetCount === templates.length && Number(report.template_count ?? 0) === templates.length,
      `status=${report.status}, asset_count=${report.asset_count}, template_count=${report.template_count}, targets=${targetCount}, templates=${templates.length}`,
    ),
    check(
      "PROOF-TEMPLATE-004",
      "Each proof template must remain template_only and must keep visual acknowledgement fields false/blank.",
      badSchemas.length === 0 && autofilledTemplates.length === 0,
      `badSchemas=${badSchemas.length}, autofilledTemplates=${autofilledTemplates.length}`,
    ),
    check(
      "PROOF-TEMPLATE-005",
      "Each proof template must point to a target .proof.json sidecar and valid asset SHA-256.",
      badTargets.length === 0 && badHashes.length === 0,
      `badTargets=${badTargets.length}, badHashes=${badHashes.length}`,
    ),
    check(
      "PROOF-TEMPLATE-006",
      "Each proof template must carry the current challenge phrase/hash for comparison without placing it in transcript fields.",
      challengeDrift.length === 0 &&
        templates.every((item) => item.current_challenge_phrase === expectedChallenge) &&
        autofilledTemplates.length === 0,
      `challenge=${expectedChallenge}, challengeDrift=${challengeDrift.length}, autofilledTemplates=${autofilledTemplates.length}`,
    ),
  ];
}

const [baseReport, challenge] = await Promise.all([readJson(templatePath, {}), readJson(challengePath, {})]);
const reportUnderTest = JSON.parse(JSON.stringify(baseReport ?? {}));

if (selfTestAutofilledProof && Array.isArray(reportUnderTest.templates) && reportUnderTest.templates.length > 0) {
  reportUnderTest.templates[0].challenge_phrase_visible = true;
  reportUnderTest.templates[0].operator_visual_ack = true;
  reportUnderTest.templates[0].visible_text_transcript = reportUnderTest.templates[0].current_challenge_phrase;
} else if (selfTestAutofilledProof) {
  reportUnderTest.templates = [
    {
      schema: "donggrol.part1.manual_evidence_asset_proof.v1",
      template_only: true,
      asset_file: "docs/ops/manual-evidence-assets/self-test.png",
      asset_kind: "screenshot",
      asset_sha256: "a".repeat(64),
      target_proof_sidecar: "docs/ops/manual-evidence-assets/self-test.png.proof.json",
      current_challenge_phrase: challenge.challenge_phrase ?? "DGB-P1-SELFTEST00000000",
      current_challenge_source_hash: challenge.challenge_source_hash ?? "b".repeat(64),
      challenge_phrase_visible: true,
      operator_visual_ack: true,
      visible_text_transcript: challenge.challenge_phrase ?? "DGB-P1-SELFTEST00000000",
      challenge_phrase_transcript: "",
    },
  ];
  reportUnderTest.status = "templates_ready";
  reportUnderTest.asset_count = 1;
  reportUnderTest.template_count = 1;
  reportUnderTest.proof_sidecar_targets = [reportUnderTest.templates[0].target_proof_sidecar];
}

if (selfTestFalseGo) {
  reportUnderTest.public_go_allowed = true;
  reportUnderTest.writes_completed_proof_sidecars = true;
}

const checks = evaluate(reportUnderTest, challenge ?? {});
const failed = checks.filter((item) => item.status !== "pass");
const selfTest = selfTestAutofilledProof || selfTestFalseGo;
const expectedRejected = selfTest
  ? failed.some((item) =>
      selfTestAutofilledProof
        ? ["PROOF-TEMPLATE-004", "PROOF-TEMPLATE-006"].includes(item.id)
        : item.id === "PROOF-TEMPLATE-002",
    )
  : null;
const pass = selfTest ? expectedRejected : failed.length === 0;

const audit = {
  schema: "donggrol.part1.manual_evidence_asset_proof_templates_audit.v1",
  generated_at: new Date().toISOString(),
  pass,
  public_go_allowed: false,
  self_test_autofilled_proof: selfTestAutofilledProof,
  self_test_false_go: selfTestFalseGo,
  expected_self_test_rejected: expectedRejected,
  status: reportUnderTest.status ?? "missing",
  asset_count: Number(reportUnderTest.asset_count ?? 0),
  template_count: Array.isArray(reportUnderTest.templates) ? reportUnderTest.templates.length : 0,
  failed: failed.map((item) => item.id),
  checks,
  json: rel(jsonOut),
  markdown: rel(mdOut),
};

function markdown(auditReport) {
  return [
    "# Part 1 Manual Evidence Asset Proof Template Audit",
    "",
    `- generated_at: ${auditReport.generated_at}`,
    `- pass: ${auditReport.pass}`,
    `- status: ${auditReport.status}`,
    `- asset_count: ${auditReport.asset_count}`,
    `- template_count: ${auditReport.template_count}`,
    `- public_go_allowed: ${auditReport.public_go_allowed}`,
    `- self_test_autofilled_proof: ${auditReport.self_test_autofilled_proof}`,
    `- self_test_false_go: ${auditReport.self_test_false_go}`,
    `- expected_self_test_rejected: ${auditReport.expected_self_test_rejected}`,
    "",
    "| id | status | requirement | evidence |",
    "| --- | --- | --- | --- |",
    ...auditReport.checks.map((item) => `| ${item.id} | ${item.status} | ${safe(item.requirement)} | ${safe(item.evidence)} |`),
    "",
  ].join("\n");
}

if (!selfTest) {
  await mkdir(outputDir, { recursive: true });
  await writeFile(jsonOut, `${JSON.stringify(audit, null, 2)}\n`, "utf8");
  await writeFile(mdOut, markdown(audit), "utf8");
}

console.log(
  JSON.stringify(
    {
      pass: audit.pass,
      status: audit.status,
      asset_count: audit.asset_count,
      template_count: audit.template_count,
      public_go_allowed: audit.public_go_allowed,
      self_test_autofilled_proof: audit.self_test_autofilled_proof,
      self_test_false_go: audit.self_test_false_go,
      expected_self_test_rejected: audit.expected_self_test_rejected,
      failed: audit.failed,
      json: selfTest ? null : audit.json,
      markdown: selfTest ? null : audit.markdown,
    },
    null,
    2,
  ),
);

if (!audit.pass) process.exitCode = 1;
