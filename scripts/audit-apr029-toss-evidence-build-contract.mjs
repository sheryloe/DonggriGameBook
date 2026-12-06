import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  PART_IDS,
  describeRuntimeAssetClosure,
  expectedTossTechnicalOutRoot,
  recomputeCurrentTossEvidenceSourceAuthority,
  resolveTossBuildContract,
  validateRuntimeAssetTargetTree,
  validateTossTechnicalBundleAuthority
} from "../apps/toss/toss-build-contract.mjs";
import {
  EVIDENCE_ONLY_MAX_BYTES,
  evidenceBuildState,
  isTechnicalAudioPresent
} from "./lib/apr029-toss-evidence-contract.mjs";

const root = process.cwd();
const ops = path.join(root, "docs", "ops");
const contractPath = path.join(ops, "APR028_TOSS_EVIDENCE_BUILD_CONTRACT.json");
const registry = JSON.parse(fs.readFileSync(path.join(ops, "PART1_4_COMPLETION_SEALS.json"), "utf8"));
const audio = JSON.parse(fs.readFileSync(path.join(root, "public", "runtime-content", "part2-4-audio-manifest.json"), "utf8"));
const report = JSON.parse(fs.readFileSync(contractPath, "utf8"));
const mutation = process.argv.find((arg) => arg.startsWith("--self-test-")) ?? null;
const noWrite = process.argv.includes("--no-write");

if (mutation === "--self-test-source-projection") {
  const seal = registry.seals?.find((row) => row.part_id === "P2");
  if (!seal?.source_fingerprint?.files?.[0]) throw new Error("source projection self-test fixture missing");
  seal.source_fingerprint.files[0].sha256 = "f".repeat(64);
}

if (mutation === "--self-test-target-tree-same-size") {
  const closure = {
    schema: "donggrol.toss_runtime_asset_closure.v2",
    allowed_parts: ["P1"],
    files: 1,
    bytes: 4,
    rows: [{ path: "/generated/images/test.png", bytes: 4, sha256: "a".repeat(64) }]
  };
  const tree = {
    schema: "donggrol.toss_runtime_asset_target_tree.v1",
    allowed_parts: ["P1"],
    source_closure_sha256: crypto.createHash("sha256").update(JSON.stringify(closure, null, 2) + "\n").digest("hex"),
    files: 1,
    bytes: 4,
    rows: [{ path: "/generated/images/test.png", bytes: 4, sha256: "b".repeat(64) }]
  };
  try {
    validateRuntimeAssetTargetTree(closure, tree);
  } catch (error) {
    if (!String(error.message).startsWith("toss_runtime_asset_target_tree_row_mismatch:")) throw error;
    console.log("[toss-evidence-build-audit] APR-029 negative detected target-tree-same-size");
    process.exit(0);
  }
  throw new Error("--self-test-target-tree-same-size escaped APR-029 evidence-build validation");
}

if (mutation === "--self-test-production-ad") report.parts[0].test_ad_group_id = "prod-banner";
if (mutation === "--self-test-fingerprint") report.parts[1].source_fingerprint = "f".repeat(64);
if (mutation === "--self-test-release-contribution") report.parts[2].score_contribution = 50;
if (mutation === "--self-test-readiness-toggle") report.parts[0].build_allowed = !report.parts[0].build_allowed;
if (mutation === "--self-test-legacy-path") report.parts[1].staging_path = path.join(root, "dist", "toss");
if (mutation === "--self-test-evidence-cap") report.parts[2].evidence_only_max_bytes = 90 * 1024 * 1024;
if (mutation === "--self-test-false-go") report.release_go_allowed = true;
if (mutation === "--self-test-technical-state") {
  const generated = ["bgm", "sfx", "voice", "scene_voice"]
    .flatMap((channel) => audio[channel] ?? [])
    .find(isTechnicalAudioPresent);
  if (!generated) throw new Error("technical-state self-test requires one current technical row");
  generated.technical_file.state = "unsupported_state";
}

const partResults = [];
for (const row of report.parts) {
  const releasedParts = PART_IDS.slice(0, PART_IDS.indexOf(row.part_id) + 1);
  const buildContract = resolveTossBuildContract({
    TOSS_BUILD_PURPOSE: "evidence_only",
    TOSS_AD_MODE: "test",
    TOSS_RELEASE_PARTS: releasedParts.join(",")
  });
  const sourceAuthority = await recomputeCurrentTossEvidenceSourceAuthority(root, registry, buildContract);
  const fingerprint = sourceAuthority.sourceFingerprint;
  const expectedPath = expectedTossTechnicalOutRoot(buildContract, fingerprint);
  const expectedExecutionAuditPath = path.join(path.dirname(expectedPath), "toss-evidence-build-execution-audit.json");
  const expectedSizeClosurePath = path.join(expectedPath, "runtime-content", "toss-evidence-build-size-closure.json");
  let authorityPass = false;
  try {
    if (sourceAuthority.drift.length > 0) {
      throw new Error("toss_completion_seal_current_source_drift:" + sourceAuthority.drift.join(","));
    }
    validateTossTechnicalBundleAuthority(registry, buildContract, fingerprint);
    authorityPass = true;
  } catch {
    authorityPass = false;
  }
  const audioRows = ["bgm", "sfx", "voice", "scene_voice"].flatMap((channel) =>
    (audio[channel] ?? []).filter((entry) => releasedParts.includes(entry.part_id))
  );
  const present = audioRows.filter(isTechnicalAudioPresent).length;
  let closurePreview = null;
  try {
    closurePreview = await describeRuntimeAssetClosure(root, releasedParts, { requireCompleteAudio: false });
  } catch {
    closurePreview = null;
  }
  const previewPass = closurePreview !== null
    && row.expected_runtime_asset_files === closurePreview.files
    && row.expected_runtime_asset_bytes === closurePreview.bytes
    && row.expected_runtime_asset_bytes > 0
    && row.expected_runtime_asset_bytes <= EVIDENCE_ONLY_MAX_BYTES;
  const expectedAllowed = authorityPass
    && present === audioRows.length
    && previewPass
    && !fs.existsSync(expectedPath)
    && !fs.existsSync(expectedExecutionAuditPath);
  const pass = JSON.stringify(row.released_parts) === JSON.stringify(releasedParts)
    && row.build_purpose === "evidence_only"
    && row.technical_only === true
    && row.test_ad_group_id === "ait-ad-test-banner-id"
    && row.production_ad_allowed === false
    && row.source_fingerprint === fingerprint
    && sourceAuthority.drift.length === 0
    && path.resolve(row.staging_path) === expectedPath
    && path.resolve(row.execution_audit_path) === expectedExecutionAuditPath
    && path.resolve(row.size_closure_path) === expectedSizeClosurePath
    && row.evidence_only_max_bytes === EVIDENCE_ONLY_MAX_BYTES
    && row.final_ait_90_mib_gate_applied === false
    && row.cumulative_audio_present === present
    && row.cumulative_audio_required === audioRows.length
    && previewPass
    && row.build_allowed === expectedAllowed
    && row.score_contribution === 0
    && row.bundle_eligible === false
    && row.completion_seal_contribution === false
    && row.release_go_allowed === false;
  partResults.push({
    part_id: row.part_id,
    pass,
    source_projection_current: sourceAuthority.drift.length === 0,
    source_projection_drift: sourceAuthority.drift,
    authority_pass: authorityPass,
    audio_present: present,
    audio_required: audioRows.length,
    expected_build_allowed: expectedAllowed,
    evidence_only_max_bytes: row.evidence_only_max_bytes,
    expected_runtime_asset_files: row.expected_runtime_asset_files,
    observed_runtime_asset_files: closurePreview?.files ?? 0,
    expected_runtime_asset_bytes: row.expected_runtime_asset_bytes,
    observed_runtime_asset_bytes: closurePreview?.bytes ?? 0,
    final_ait_90_mib_gate_applied: row.final_ait_90_mib_gate_applied
  });
}

const expectedState = evidenceBuildState(partResults.map((row) => ({ build_allowed: row.expected_build_allowed })));
const checks = [
  { id: "TOSS-EVIDENCE-001", pass: report.schema === "donggrol.toss_evidence_build_contract.v1" && report.lifecycle_revision === "APR-029" && report.parts.map((row) => row.part_id).join(",") === "P2,P3,P4", detail: "P2-P4 APR-029 evidence build rows are exact" },
  { id: "TOSS-EVIDENCE-002", pass: partResults.every((row) => row.pass), detail: "test-ad, fingerprint, current technical audio, size preview, and fresh F paths match" },
  { id: "TOSS-EVIDENCE-003", pass: report.immutable_rules?.test_ad_only === true && report.immutable_rules?.legacy_dist_or_ait_reuse === false && report.immutable_rules?.score_contribution === 0, detail: "evidence build cannot reuse legacy output or contribute score" },
  { id: "TOSS-EVIDENCE-004", pass: report.immutable_rules?.bundle_or_release_candidate === false && report.immutable_rules?.deploy_allowed === false && report.release_go_allowed === false, detail: "evidence build is never a deploy or release candidate" },
  { id: "TOSS-EVIDENCE-005", pass: report.immutable_rules?.evidence_only_max_bytes === EVIDENCE_ONLY_MAX_BYTES && report.immutable_rules?.evidence_only_size_closure_required === true && report.immutable_rules?.final_ait_90_mib_hard_gate_preserved === true && report.immutable_rules?.final_ait_90_mib_gate_applied_to_evidence_build === false, detail: "non-deployed evidence cap is separate from the final AIT 90 MiB hard gate" },
  { id: "TOSS-EVIDENCE-006", pass: report.state === expectedState && ["failed_closed_prerequisites_pending", "evidence_build_available"].includes(report.state), detail: "readiness state follows current prerequisites and does not hard-code pending" },
  { id: "TOSS-EVIDENCE-007", pass: isTechnicalAudioPresent({ generated: true, technical_file: { state: "present_unreviewed", bytes: 45, sha256: "a".repeat(64) } }) && !isTechnicalAudioPresent({ generated: true, technical_file: { state: "unknown", bytes: 45, sha256: "a".repeat(64) } }), detail: "present_unreviewed is technical presence while unknown states fail closed" },
  { id: "TOSS-EVIDENCE-008", pass: partResults.every((row) => row.source_projection_current && row.expected_runtime_asset_files === row.observed_runtime_asset_files && row.expected_runtime_asset_bytes === row.observed_runtime_asset_bytes), detail: "current source projections and runtime closure bytes are independently recomputed and exact" }
];
const pass = checks.every((check) => check.pass);

if (mutation) {
  if (pass) throw new Error(`${mutation} escaped APR-029 evidence-build validation`);
  console.log(`[toss-evidence-build-audit] APR-029 negative detected ${mutation.slice(12)}`);
  process.exit(0);
}

const audit = {
  schema: "donggrol.toss_evidence_build_contract_audit.v1",
  lifecycle_revision: "APR-029",
  generated_at: new Date().toISOString(),
  pass,
  state: pass ? report.state : "contract_failure",
  checks,
  parts: partResults,
  public_go_allowed: false,
  app_go_allowed: false,
  release_go_allowed: false
};
if (!noWrite) fs.writeFileSync(path.join(ops, "APR028_TOSS_EVIDENCE_BUILD_CONTRACT_AUDIT.json"), `${JSON.stringify(audit, null, 2)}\n`, "utf8");
console.log(`[toss-evidence-build-audit] revision=APR-029 pass=${pass} checks=${checks.filter((row) => row.pass).length}/${checks.length} allowed=${partResults.filter((row) => row.expected_build_allowed).map((row) => row.part_id).join(",") || "none"} releaseGo=false`);
if (!pass) process.exit(1);
