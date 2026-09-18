import fs from "node:fs";
import path from "node:path";
import {
  PART_IDS,
  expectedTossEvidenceSourceFingerprint,
  expectedTossTechnicalOutRoot,
  resolveTossBuildContract,
  validateTossTechnicalBundleAuthority,
} from "../apps/toss/toss-build-contract.mjs";
import { isTechnicalAudioPresent } from "./lib/apr029-toss-evidence-contract.mjs";

const root = process.cwd();
const ops = path.join(root, "docs", "ops");
const contractPath = path.join(ops, "APR028_TOSS_EVIDENCE_BUILD_CONTRACT.json");
const registry = JSON.parse(
  fs.readFileSync(path.join(ops, "PART1_4_COMPLETION_SEALS.json"), "utf8"),
);
const audio = JSON.parse(
  fs.readFileSync(
    path.join(root, "public", "runtime-content", "part2-4-audio-manifest.json"),
    "utf8",
  ),
);
const packageJson = JSON.parse(
  fs.readFileSync(path.join(root, "package.json"), "utf8"),
);
const report = JSON.parse(fs.readFileSync(contractPath, "utf8"));
const mutation =
  process.argv.find((arg) => arg.startsWith("--self-test-")) ?? null;
const noWrite = process.argv.includes("--no-write");

if (mutation === "--self-test-production-ad")
  report.parts[0].test_ad_group_id = "prod-banner";
if (mutation === "--self-test-fingerprint")
  report.parts[1].source_fingerprint = "f".repeat(64);
if (mutation === "--self-test-release-contribution")
  report.parts[2].score_contribution = 50;
if (mutation === "--self-test-false-allowed")
  report.parts[0].build_allowed = true;
if (mutation === "--self-test-legacy-path")
  report.parts[1].staging_path = path.join(root, "dist", "toss");

const partResults = report.parts.map((row) => {
  const releasedParts = PART_IDS.slice(0, PART_IDS.indexOf(row.part_id) + 1);
  const contract = resolveTossBuildContract({
    TOSS_BUILD_PURPOSE: "evidence_only",
    TOSS_AD_MODE: "test",
    TOSS_RELEASE_PARTS: releasedParts.join(","),
  });
  const fingerprint = expectedTossEvidenceSourceFingerprint(registry, contract);
  const expectedPath = expectedTossTechnicalOutRoot(contract, fingerprint);
  let authorityPass = false;
  try {
    validateTossTechnicalBundleAuthority(registry, contract, fingerprint);
    authorityPass = true;
  } catch {
    authorityPass = false;
  }
  const audioRows = ["bgm", "sfx", "voice", "scene_voice"].flatMap((channel) =>
    (audio[channel] ?? []).filter((entry) =>
      releasedParts.includes(entry.part_id),
    ),
  );
  const present = audioRows.filter(isTechnicalAudioPresent).length;
  const expectedAllowed =
    authorityPass &&
    present === audioRows.length &&
    !fs.existsSync(expectedPath);
  return {
    part_id: row.part_id,
    pass:
      JSON.stringify(row.released_parts) === JSON.stringify(releasedParts) &&
      row.build_purpose === "evidence_only" &&
      row.technical_only === true &&
      row.test_ad_group_id === "ait-ad-test-banner-id" &&
      row.production_ad_allowed === false &&
      row.source_fingerprint === fingerprint &&
      path.resolve(row.staging_path) === expectedPath &&
      row.cumulative_audio_present === present &&
      row.cumulative_audio_required === audioRows.length &&
      row.build_allowed === expectedAllowed &&
      row.score_contribution === 0 &&
      row.bundle_eligible === false &&
      row.completion_seal_contribution === false &&
      row.release_go_allowed === false,
    authority_pass: authorityPass,
    audio_present: present,
    audio_required: audioRows.length,
    expected_build_allowed: expectedAllowed,
  };
});

const aliases = [
  "ops:apr028:toss-evidence-build-contract",
  "qa:apr028:toss-evidence-build-contract",
  "qa:apr028:toss-evidence-build-contract-negative",
  "build:apr028:toss-evidence-only",
];
const checks = [
  {
    id: "TOSS-EVIDENCE-001",
    pass:
      report.schema === "donggrol.toss_evidence_build_contract.v1" &&
      report.parts.map((row) => row.part_id).join(",") === "P2,P3,P4",
    detail: "P2-P4 evidence build rows are exact",
  },
  {
    id: "TOSS-EVIDENCE-002",
    pass: partResults.every((row) => row.pass),
    detail:
      "test-ad, source fingerprint, fresh F staging, and current audio readiness match",
  },
  {
    id: "TOSS-EVIDENCE-003",
    pass:
      report.immutable_rules?.test_ad_only === true &&
      report.immutable_rules?.legacy_dist_or_ait_reuse === false &&
      report.immutable_rules?.score_contribution === 0 &&
      JSON.stringify(
        report.immutable_rules?.accepted_technical_audio_states,
      ) === JSON.stringify(["present", "present_unreviewed"]),
    detail:
      "evidence build cannot reuse legacy output or contribute score, and accepts only the two frozen technical audio states",
  },
  {
    id: "TOSS-EVIDENCE-004",
    pass:
      report.immutable_rules?.bundle_or_release_candidate === false &&
      report.immutable_rules?.deploy_allowed === false &&
      report.release_go_allowed === false,
    detail: "evidence build is never a bundle, deploy, or release candidate",
  },
  {
    id: "TOSS-EVIDENCE-005",
    pass: aliases.every(
      (key) => typeof packageJson.scripts?.[key] === "string",
    ),
    detail:
      "writer, audit, negative, and guarded BAT executor aliases are registered",
  },
  {
    id: "TOSS-EVIDENCE-006",
    pass: partResults.every(
      (row) =>
        row.audio_present < row.audio_required &&
        row.expected_build_allowed === false,
    ),
    detail: "current deterministic audio gaps fail closed without retry",
  },
];
const pass = checks.every((check) => check.pass);
if (mutation) {
  if (pass) throw new Error(`${mutation} escaped evidence-build validation`);
  console.log(
    `[toss-evidence-build-audit] negative detected ${mutation.slice(12)}`,
  );
  process.exit(0);
}
const audit = {
  schema: "donggrol.toss_evidence_build_contract_audit.v1",
  generated_at: new Date().toISOString(),
  pass,
  state: pass ? "failed_closed_prerequisites_pending" : "contract_failure",
  checks,
  parts: partResults,
  release_go_allowed: false,
};
if (!noWrite)
  fs.writeFileSync(
    path.join(ops, "APR028_TOSS_EVIDENCE_BUILD_CONTRACT_AUDIT.json"),
    `${JSON.stringify(audit, null, 2)}\n`,
    "utf8",
  );
console.log(
  `[toss-evidence-build-audit] pass=${pass} checks=${checks.filter((row) => row.pass).length}/${checks.length} allowed=none releaseGo=false`,
);
if (!pass) process.exit(1);
