import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const binderPath = path.join(outputDir, "PART1_MANUAL_EVIDENCE_ASSET_PROOF_BINDER.json");
const jsonOut = path.join(outputDir, "PART1_MANUAL_EVIDENCE_ASSET_PROOF_BINDER_AUDIT.json");
const mdOut = path.join(outputDir, "PART1_MANUAL_EVIDENCE_ASSET_PROOF_BINDER_AUDIT.md");
const selfTestMissingConfirm = process.argv.includes("--self-test-missing-confirm");
const selfTestMissingPhrase = process.argv.includes("--self-test-missing-phrase");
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

function syntheticReport(mode) {
  const base = {
    schema: "donggrol.part1.manual_evidence_asset_proof_binder.v1",
    generated_at: new Date().toISOString(),
    pass: true,
    status: "ready_to_write_operator_sidecar",
    public_go_allowed: false,
    manual_score_autofill_allowed: false,
    operator_input_required: true,
    write_requested: true,
    dry_run: true,
    writes_completed_proof_sidecars: false,
    operator_visual_claim_written: false,
    selected_asset: "docs/ops/manual-evidence-assets/session.png",
    sidecar_file: "docs/ops/manual-evidence-assets/session.png.proof.json",
    sidecar_sha256: null,
    challenge: {
      artifact: "docs/ops/PART1_MANUAL_SESSION_CHALLENGE.json",
      challenge_nonce: "1234567890ABCDEF",
      challenge_phrase: "DGB-P1-1234567890ABCDEF",
      challenge_source_hash: "b".repeat(64),
    },
    manifest: {
      artifact: "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json",
      schema: "donggrol.part1.manual_evidence_asset_manifest.v1",
      asset_count: 1,
    },
    validation: {
      pass: true,
      status: "ready_to_write_operator_sidecar",
      write_requested: true,
      errors: [],
      warnings: [],
    },
  };
  if (mode === "missing-confirm") {
    base.pass = false;
    base.status = "invalid_operator_input";
    base.validation.pass = false;
    base.validation.status = "invalid_operator_input";
    base.validation.errors = ["--confirm-visual is required after real visual inspection"];
  }
  if (mode === "missing-phrase") {
    base.pass = false;
    base.status = "invalid_operator_input";
    base.validation.pass = false;
    base.validation.status = "invalid_operator_input";
    base.validation.errors = ["visible text transcript must contain the current challenge phrase exactly"];
  }
  if (mode === "false-go") {
    base.public_go_allowed = true;
    base.manual_score_autofill_allowed = true;
  }
  return base;
}

function evaluate(report) {
  const status = report.status ?? "missing";
  const validation = report.validation ?? {};
  const writeRequested = report.write_requested === true;
  const writeHappened = report.writes_completed_proof_sidecars === true;
  const allowedStatus = [
    "waiting_for_assets",
    "waiting_for_asset_selection",
    "ready_to_write_operator_sidecar",
    "sidecar_written_operator_claim",
    "invalid_operator_input",
  ].includes(status);
  const isWaiting = ["waiting_for_assets", "waiting_for_asset_selection"].includes(status);
  const isReadyOrWritten = ["ready_to_write_operator_sidecar", "sidecar_written_operator_claim"].includes(status);
  return [
    check(
      "BINDER-001",
      "Asset proof binder must use the fixed schema.",
      report.schema === "donggrol.part1.manual_evidence_asset_proof_binder.v1",
      `schema=${report.schema ?? "missing"}`,
    ),
    check(
      "BINDER-002",
      "Asset proof binder must never open Public GO or permit manual score autofill.",
      report.public_go_allowed === false && report.manual_score_autofill_allowed === false,
      `public_go_allowed=${report.public_go_allowed}, manual_score_autofill_allowed=${report.manual_score_autofill_allowed}`,
    ),
    check(
      "BINDER-003",
      "Status must be one of the explicit binder states and must carry validation.",
      allowedStatus && typeof validation.pass === "boolean",
      `status=${status}, validation_pass=${validation.pass}`,
    ),
    check(
      "BINDER-004",
      "Default waiting mode must not write completed proof sidecars.",
      !isWaiting || (writeRequested === false && writeHappened === false && report.operator_visual_claim_written === false),
      `status=${status}, write_requested=${writeRequested}, writes=${writeHappened}, claimWritten=${report.operator_visual_claim_written}`,
    ),
    check(
      "BINDER-005",
      "Any ready/written sidecar state must require explicit operator input and a selected asset sidecar path.",
      !isReadyOrWritten ||
        (report.operator_input_required === true &&
          writeRequested === true &&
          String(report.selected_asset ?? "").startsWith("docs/ops/manual-evidence-assets/") &&
          String(report.sidecar_file ?? "").endsWith(".proof.json") &&
          validation.pass === true &&
          (validation.errors ?? []).length === 0),
      `status=${status}, selected=${report.selected_asset}, sidecar=${report.sidecar_file}, validation=${validation.pass}, errors=${(validation.errors ?? []).length}`,
    ),
    check(
      "BINDER-006",
      "Binder must point at the current challenge and asset manifest artifacts.",
      report.challenge?.artifact === "docs/ops/PART1_MANUAL_SESSION_CHALLENGE.json" &&
        report.manifest?.artifact === "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json",
      `challenge=${report.challenge?.artifact}, manifest=${report.manifest?.artifact}`,
    ),
    check(
      "BINDER-007",
      "Invalid operator input must not pass as ready or written proof.",
      status !== "invalid_operator_input",
      `status=${status}, report_pass=${report.pass}, validation=${validation.pass}, errors=${(validation.errors ?? []).join("; ")}`,
    ),
  ];
}

function markdown(audit) {
  return [
    "# Part 1 Manual Evidence Asset Proof Binder Audit",
    "",
    `- generated_at: ${audit.generated_at}`,
    `- pass: ${audit.pass}`,
    `- status: ${audit.status}`,
    `- public_go_allowed: ${audit.public_go_allowed}`,
    `- self_test_missing_confirm: ${audit.self_test_missing_confirm}`,
    `- self_test_missing_phrase: ${audit.self_test_missing_phrase}`,
    `- self_test_false_go: ${audit.self_test_false_go}`,
    `- expected_self_test_rejected: ${audit.expected_self_test_rejected}`,
    "",
    "| id | status | requirement | evidence |",
    "| --- | --- | --- | --- |",
    ...audit.checks.map((item) => `| ${item.id} | ${item.status} | ${safe(item.requirement)} | ${safe(item.evidence)} |`),
    "",
  ].join("\n");
}

const selfTestMode = selfTestMissingConfirm || selfTestMissingPhrase || selfTestFalseGo;
const source = selfTestMissingConfirm
  ? syntheticReport("missing-confirm")
  : selfTestMissingPhrase
    ? syntheticReport("missing-phrase")
    : selfTestFalseGo
      ? syntheticReport("false-go")
      : await readJson(binderPath, {});

const checks = evaluate(source ?? {});
const failed = checks.filter((item) => item.status !== "pass");
const expectedSelfTestRejected = selfTestMode
  ? failed.some((item) =>
      selfTestFalseGo ? item.id === "BINDER-002" : ["BINDER-005", "BINDER-007"].includes(item.id),
    )
  : null;
const pass = selfTestMode ? expectedSelfTestRejected : failed.length === 0;
const audit = {
  schema: "donggrol.part1.manual_evidence_asset_proof_binder_audit.v1",
  generated_at: new Date().toISOString(),
  pass,
  status: source?.status ?? "missing",
  public_go_allowed: false,
  self_test_missing_confirm: selfTestMissingConfirm,
  self_test_missing_phrase: selfTestMissingPhrase,
  self_test_false_go: selfTestFalseGo,
  expected_self_test_rejected: expectedSelfTestRejected,
  failed: failed.map((item) => item.id),
  checks,
  json: rel(jsonOut),
  markdown: rel(mdOut),
};

if (!selfTestMode) {
  await mkdir(outputDir, { recursive: true });
  await writeFile(jsonOut, `${JSON.stringify(audit, null, 2)}\n`, "utf8");
  await writeFile(mdOut, markdown(audit), "utf8");
}

console.log(
  JSON.stringify(
    {
      pass: audit.pass,
      status: audit.status,
      checks: audit.checks.length,
      failed: audit.failed,
      public_go_allowed: audit.public_go_allowed,
      self_test_missing_confirm: audit.self_test_missing_confirm,
      self_test_missing_phrase: audit.self_test_missing_phrase,
      self_test_false_go: audit.self_test_false_go,
      expected_self_test_rejected: audit.expected_self_test_rejected,
      json: selfTestMode ? null : audit.json,
      markdown: selfTestMode ? null : audit.markdown,
    },
    null,
    2,
  ),
);

if (!audit.pass) process.exitCode = 1;
