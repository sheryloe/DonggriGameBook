import fs from "node:fs";
import path from "node:path";
import {
  PART_IDS,
  describeRuntimeAssetClosure,
  recomputeCurrentTossEvidenceSourceAuthority,
  expectedTossTechnicalOutRoot,
  resolveTossBuildContract,
  validateTossTechnicalBundleAuthority
} from "../apps/toss/toss-build-contract.mjs";
import {
  EVIDENCE_ONLY_MAX_BYTES,
  evidenceBuildState,
  isTechnicalAudioPresent
} from "./lib/apr029-toss-evidence-contract.mjs";

const root = process.cwd();
const write = !process.argv.includes("--no-write");
const ops = path.join(root, "docs", "ops");
const registryPath = path.join(ops, "PART1_4_COMPLETION_SEALS.json");
const outputPath = path.join(ops, "APR028_TOSS_EVIDENCE_BUILD_CONTRACT.json");

if (!fs.existsSync(registryPath)) throw new Error("Completion seal registry missing");
const registry = JSON.parse(fs.readFileSync(registryPath, "utf8"));
const audio = JSON.parse(fs.readFileSync(path.join(root, "public", "runtime-content", "part2-4-audio-manifest.json"), "utf8"));

const parts = [];
for (const partId of ["P2", "P3", "P4"]) {
  const releasedParts = PART_IDS.slice(0, PART_IDS.indexOf(partId) + 1);
  const contract = resolveTossBuildContract({
    TOSS_BUILD_PURPOSE: "evidence_only",
    TOSS_AD_MODE: "test",
    TOSS_RELEASE_PARTS: releasedParts.join(",")
  });
  const sourceAuthority = await recomputeCurrentTossEvidenceSourceAuthority(root, registry, contract);
  const sourceFingerprint = sourceAuthority.sourceFingerprint;
  const stagingPath = expectedTossTechnicalOutRoot(contract, sourceFingerprint);
  const executionAuditPath = path.join(path.dirname(stagingPath), "toss-evidence-build-execution-audit.json");
  const sizeClosurePath = path.join(stagingPath, "runtime-content", "toss-evidence-build-size-closure.json");
  let authorityPass = false;
  let authorityError = null;
  try {
    if (sourceAuthority.drift.length > 0) {
      throw new Error("toss_completion_seal_current_source_drift:" + sourceAuthority.drift.join(","));
    }
    validateTossTechnicalBundleAuthority(registry, contract, sourceFingerprint);
    authorityPass = true;
  } catch (error) {
    authorityError = error.message;
  }

  const rows = ["bgm", "sfx", "voice", "scene_voice"].flatMap((channel) =>
    (audio[channel] ?? [])
      .filter((row) => releasedParts.includes(row.part_id))
      .map((row) => ({ channel, ...row }))
  );
  const present = rows.filter(isTechnicalAudioPresent).length;
  let closurePreview = null;
  let closureError = null;
  try {
    closurePreview = await describeRuntimeAssetClosure(root, releasedParts, { requireCompleteAudio: false });
  } catch (error) {
    closureError = error.message;
  }

  const blockers = [
    ...(authorityPass ? [] : [`authority:${authorityError}`]),
    ...(present === rows.length ? [] : [`technical_audio:${present}/${rows.length}`]),
    ...(closurePreview ? [] : [`runtime_asset_closure:${closureError}`]),
    ...(closurePreview?.bytes > EVIDENCE_ONLY_MAX_BYTES
      ? [`evidence_size_preview:${closurePreview.bytes}/${EVIDENCE_ONLY_MAX_BYTES}`]
      : []),
    ...(fs.existsSync(stagingPath) ? ["fresh_staging_path_already_exists"] : []),
    ...(fs.existsSync(executionAuditPath) ? ["fresh_execution_audit_path_already_exists"] : [])
  ];

  parts.push({
    part_id: partId,
    released_parts: releasedParts,
    build_purpose: "evidence_only",
    technical_only: true,
    test_ad_group_id: contract.adGroupId,
    production_ad_allowed: false,
    source_fingerprint: sourceFingerprint,
    completion_registry_path: "docs/ops/PART1_4_COMPLETION_SEALS.json",
    staging_path: stagingPath,
    execution_audit_path: executionAuditPath,
    size_closure_path: sizeClosurePath,
    expected_runtime_asset_files: closurePreview?.files ?? 0,
    expected_runtime_asset_bytes: closurePreview?.bytes ?? 0,
    evidence_only_max_bytes: EVIDENCE_ONLY_MAX_BYTES,
    final_ait_90_mib_gate_applied: false,
    cumulative_audio_present: present,
    cumulative_audio_required: rows.length,
    build_allowed: blockers.length === 0,
    blockers,
    score_contribution: 0,
    bundle_eligible: false,
    completion_seal_contribution: false,
    release_go_allowed: false
  });
}

const report = {
  schema: "donggrol.toss_evidence_build_contract.v1",
  lifecycle_revision: "APR-029",
  generated_at: new Date().toISOString(),
  state: evidenceBuildState(parts),
  immutable_rules: {
    test_ad_only: true,
    fresh_f_staging_only: true,
    legacy_dist_or_ait_reuse: false,
    score_contribution: 0,
    bundle_or_release_candidate: false,
    deploy_allowed: false,
    overwrite_allowed: false,
    automatic_retry_allowed: false,
    accepted_technical_audio_states: ["present", "present_unreviewed"],
    evidence_only_max_bytes: EVIDENCE_ONLY_MAX_BYTES,
    evidence_only_size_closure_required: true,
    final_ait_90_mib_hard_gate_preserved: true,
    final_ait_90_mib_gate_applied_to_evidence_build: false
  },
  parts,
  build_command: "scripts\\run-apr029-toss-evidence-build.bat --part Pn --confirm-evidence-only --apply",
  public_go_allowed: false,
  app_go_allowed: false,
  release_go_allowed: false
};

if (write) {
  fs.writeFileSync(outputPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  fs.writeFileSync(path.join(ops, "APR028_TOSS_EVIDENCE_BUILD_CONTRACT.md"), `${[
    "# APR029 Toss Evidence-only Build Contract",
    "",
    `- state: \`${report.state}\``,
    "- test ad only: `true`",
    "- score/bundle/release contribution: `0/false/false`",
    `- non-deployed evidence cap: \`${EVIDENCE_ONLY_MAX_BYTES}\` bytes`,
    "- final AIT 90 MiB gate applied here: `false`",
    "",
    "| Part | Audio | Runtime bytes | Evidence cap | Authority | Build | F staging |",
    "| --- | ---: | ---: | ---: | --- | --- | --- |",
    ...parts.map((part) => `| ${part.part_id} | ${part.cumulative_audio_present}/${part.cumulative_audio_required} | ${part.expected_runtime_asset_bytes} | ${part.evidence_only_max_bytes} | ${!part.blockers.some((row) => row.startsWith("authority:"))} | ${part.build_allowed} | \`${part.staging_path}\` |`),
    ""
  ].join("\n")}\n`, "utf8");
}

console.log(`[toss-evidence-build-contract] revision=APR-029 state=${report.state} allowed=${parts.filter((part) => part.build_allowed).map((part) => part.part_id).join(",") || "none"} write=${write} releaseGo=false`);
