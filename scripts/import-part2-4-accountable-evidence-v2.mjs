import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  ACCOUNTABLE_AUDIT_SCHEMA,
  ACCOUNTABLE_EVIDENCE_SCHEMA,
  ATTEMPT_ROOT,
  buildAccountableEvidenceTemplate,
  evaluateAccountableEvidence
} from "./part2-4-accountable-evidence-v2.mjs";
import { OPERATOR_DECLARATION } from "./part2-4-human-evidence.mjs";

const root = process.cwd();

function parseArgs(argv) {
  const args = { input: null, confirm: false, apply: false, contract: false, selfTest: null };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--input") {
      if (!argv[index + 1]) throw new Error("--input requires a path");
      args.input = path.resolve(root, argv[++index]);
    } else if (token === "--confirm-real-evidence") args.confirm = true;
    else if (token === "--apply") args.apply = true;
    else if (token === "--contract" || token === "--help") args.contract = true;
    else if (token === "--self-test-all") args.selfTest = "all";
    else throw new Error(`Unknown argument: ${token}`);
  }
  return args;
}

function sha256(bytes) {
  return crypto.createHash("sha256").update(bytes).digest("hex");
}

function contract() {
  return {
    schema: "donggrol.part_human_evidence_importer_contract.v2",
    input_schema: ACCOUNTABLE_EVIDENCE_SCHEMA,
    command: "npm run ops:part2-4:import-accountable-evidence -- --input <filled.json> --confirm-real-evidence --apply",
    writes: `${ATTEMPT_ROOT}/<Part>/<attempt-id>/audit.{json,md}`,
    overwrite_allowed: false,
    outcomes: {
      invalid_record: "preserved when safe identifiers exist; never reaches completion seals",
      valid_no_go: "authentic source-bound failed or incomplete attempt preserved",
      accepted_for_downstream_review: "all human lanes passed; still release_go_allowed=false"
    },
    no_automatic_human_claims: true,
    release_go_allowed: false
  };
}

function markdown(report) {
  return [
    `# ${report.part_id ?? "Unknown Part"} Accountable Evidence Attempt`,
    "",
    `- attempt: \`${report.attempt_id ?? "invalid"}\``,
    `- record valid: ${report.record_valid}`,
    `- quality pass: ${report.quality_pass}`,
    `- status: \`${report.status}\``,
    `- input SHA-256: \`${report.input_sha256}\``,
    "- release GO: `false`",
    "",
    "| Lane | Proven | Evidence IDs |",
    "| --- | --- | ---: |",
    ...Object.entries(report.human_evidence_lanes ?? {}).map(([laneId, lane]) => `| ${laneId} | ${lane.proven === true} | ${(lane.evidence_ids ?? []).length} |`),
    "",
    ...(report.record_errors?.length ? ["## Record errors", "", ...report.record_errors.map((row) => `- \`${row.lane}/${row.code}\`: ${row.detail}`), ""] : []),
    ...(report.quality_errors?.length ? ["## Quality blockers", "", ...report.quality_errors.map((row) => `- \`${row.lane}/${row.code}\`: ${row.detail}`), ""] : [])
  ].join("\n");
}

function safeAttemptLocation(report, inputHash) {
  const safePart = ["P2", "P3", "P4"].includes(report.part_id) ? report.part_id : null;
  const safeAttempt = /^[A-Za-z0-9][A-Za-z0-9._-]{2,79}$/u.test(String(report.attempt_id ?? "")) ? report.attempt_id : null;
  return safePart && safeAttempt
    ? path.join(root, ATTEMPT_ROOT, safePart, safeAttempt)
    : path.join(root, ATTEMPT_ROOT, "rejected", inputHash);
}

function writeNoOverwrite(report, inputHash, inputBytes) {
  const directory = safeAttemptLocation(report, inputHash);
  const jsonPath = path.join(directory, "audit.json");
  const mdPath = path.join(directory, "audit.md");
  const exportPath = path.join(directory, "operator-export.json");
  if (fs.existsSync(jsonPath)) {
    const existing = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
    if (existing.input_sha256 !== report.input_sha256) throw new Error(`Attempt path already exists with different input: ${directory}`);
    if (!fs.existsSync(exportPath) || sha256(fs.readFileSync(exportPath)) !== inputHash) throw new Error(`Attempt export bytes drift: ${directory}`);
    console.log(`[accountable-evidence-import] idempotent existing attempt ${directory}`);
    return { directory, jsonPath, mdPath, exportPath, idempotent: true };
  }
  fs.mkdirSync(directory, { recursive: true });
  fs.writeFileSync(exportPath, inputBytes, { flag: "wx" });
  fs.writeFileSync(jsonPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  fs.writeFileSync(mdPath, `${markdown(report)}\n`, "utf8");
  return { directory, jsonPath, mdPath, exportPath, idempotent: false };
}

function fakeAssetResolver(_root, absolutePath) {
  const digit = /([1-4])\.bin$/u.exec(absolutePath)?.[1];
  return digit
    ? { allowed: true, exists: true, bytes: Number(digit) * 100, sha256: digit.repeat(64) }
    : { allowed: false, exists: false, bytes: 0, sha256: "" };
}

function buildIncompleteFixture(partId = "P2") {
  const { template } = buildAccountableEvidenceTemplate(partId, root, new Date(Date.now() - 60_000).toISOString());
  const fixture = structuredClone(template);
  fixture.attempt_id = `${partId}-selftest-incomplete`;
  fixture.attempt_complete = false;
  fixture.template_only = false;
  fixture.use_as_proof = true;
  fixture.operator = {
    operator_id: "qa-human-contract-alpha",
    role: "qa",
    real_person_confirmation: true,
    declaration: OPERATOR_DECLARATION
  };
  fixture.exported_at = new Date().toISOString();
  fixture.record_outcome = {
    declared_status: "incomplete",
    summary: "실제 시도가 중단되거나 품질 기준을 넘지 못한 경우도 source-bound 기록으로 남기는 계약 검증입니다.",
    critical_defects: ["selftest_incomplete_attempt"]
  };
  fixture.evidence_assets = [
    ["audio", "audio_listening", "1"],
    ["blind", "blind_playtest", "2"],
    ["visual", "visual_review", "3"],
    ["device", "physical_device", "4"]
  ].map(([assetId, laneId, digit]) => ({
    asset_id: `selftest-${assetId}`,
    absolute_path: `X:\\selftest\\${digit}.bin`,
    sha256: digit.repeat(64),
    bytes: Number(digit) * 100,
    media_type: "application/json",
    captured_at: new Date(Date.now() - 30_000).toISOString(),
    lane_ids: [laneId]
  }));
  return fixture;
}

function selfTest() {
  const incomplete = buildIncompleteFixture("P2");
  const validNoGo = evaluateAccountableEvidence(incomplete, { root, confirmRealEvidence: true, assetResolver: fakeAssetResolver });
  if (!validNoGo.record_valid || validNoGo.quality_pass || validNoGo.status !== "valid_no_go") {
    throw new Error(`valid_no_go fixture failed: ${JSON.stringify(validNoGo.record_errors)}`);
  }

  const template = buildAccountableEvidenceTemplate("P2", root).template;
  const templateResult = evaluateAccountableEvidence(template, { root, confirmRealEvidence: true, assetResolver: fakeAssetResolver });
  if (templateResult.record_valid) throw new Error("template escaped record guard");

  const drift = structuredClone(incomplete);
  drift.source_binding.part_projection_sha256 = "f".repeat(64);
  const driftResult = evaluateAccountableEvidence(drift, { root, confirmRealEvidence: true, assetResolver: fakeAssetResolver });
  if (driftResult.record_valid) throw new Error("source-binding drift escaped");

  const falseGo = structuredClone(incomplete);
  falseGo.release_go_allowed = true;
  const falseGoResult = evaluateAccountableEvidence(falseGo, { root, confirmRealEvidence: true, assetResolver: fakeAssetResolver });
  if (falseGoResult.record_valid) throw new Error("false GO escaped");

  const inherited = buildIncompleteFixture("P4");
  const inheritedRow = inherited.lanes.visual_review.rows.find((row) => row.inherited_exact_hash_approval);
  if (!inheritedRow) throw new Error("P4 inherited canary approvals missing");
  inheritedRow.inherited_exact_hash_approval.sha256 = "e".repeat(64);
  const inheritedResult = evaluateAccountableEvidence(inherited, { root, confirmRealEvidence: true, assetResolver: fakeAssetResolver });
  if (inheritedResult.record_valid) throw new Error("inherited exact-hash drift escaped");

  console.log("[accountable-evidence-import] self-test PASS valid_no_go/template/source/false-go/inherited-hash");
}

const args = parseArgs(process.argv.slice(2));
if (args.contract) {
  console.log(JSON.stringify(contract(), null, 2));
  process.exit(0);
}
if (args.selfTest) {
  selfTest();
  process.exit(0);
}
if (!args.input) throw new Error("--input is required; use --contract for the guarded workflow");
if (!fs.existsSync(args.input) || !fs.statSync(args.input).isFile()) throw new Error(`Input not found: ${args.input}`);

const inputBytes = fs.readFileSync(args.input);
const inputHash = sha256(inputBytes);
const data = JSON.parse(inputBytes.toString("utf8").replace(/^\uFEFF/u, ""));
const evaluated = evaluateAccountableEvidence(data, { root, confirmRealEvidence: args.confirm });
const report = {
  ...evaluated,
  schema: ACCOUNTABLE_AUDIT_SCHEMA,
  input_file: path.relative(root, args.input).replaceAll(path.sep, "/"),
  input_sha256: inputHash,
  operator_id: data?.operator?.operator_id ?? null,
  exported_at: data?.exported_at ?? null,
  applied: args.apply,
  release_go_allowed: false
};

if (args.apply) {
  const written = writeNoOverwrite(report, inputHash, inputBytes);
  report.audit_path = path.relative(root, written.jsonPath).replaceAll(path.sep, "/");
  console.log(`[accountable-evidence-import] wrote=${report.audit_path} idempotent=${written.idempotent}`);
}
console.log(`[accountable-evidence-import] part=${report.part_id ?? "invalid"} record=${report.record_valid} quality=${report.quality_pass} status=${report.status} applied=${args.apply} releaseGo=false`);
if (!report.record_valid) process.exit(1);
if (!report.quality_pass) process.exit(2);
