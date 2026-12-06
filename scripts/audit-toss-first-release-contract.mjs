import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import {
  EVIDENCE_RUBRIC,
  EVIDENCE_RUBRIC_SHA256,
  OFFICIAL_TEST_AD_GROUP_ID,
  PART_ORDER,
  RELEASE_SCHEMA_ID,
  SURFACE_EVENT_NAME,
  SURFACE_SCHEMA_ID,
  authorizePartRoute,
  buildTossReleaseManifest,
  evaluateTossReleaseManifest,
  failClosedAdEligibility,
  sha256,
  validateEvidenceRubric,
  validateSurfaceEvent
} from "./lib/toss-first-release-contract.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ops = path.join(root, "docs", "ops");
const noWrite = process.argv.includes("--no-write");
const selfTest = process.argv.find((arg) => arg.startsWith("--self-test-")) ?? null;

function readJson(relativePath) {
  return JSON.parse(fs.readFileSync(path.join(root, relativePath), "utf8"));
}

const completionRegistry = readJson("docs/ops/PART1_4_COMPLETION_SEALS.json");
const scorecard = readJson("docs/ops/PART1_4_950_SCORECARD_AUDIT.json");
const surfaceSchema = readJson("schemas/toss-surface-state.schema.json");
const releaseSchema = readJson("schemas/toss-release-manifest.schema.json");
const ajv = new Ajv2020({ allErrors: true, strict: false, validateFormats: false });
const validateSurfaceSchema = ajv.compile(surfaceSchema);
const validateReleaseSchema = ajv.compile(releaseSchema);
const generatedAt = new Date().toISOString();
const currentManifest = buildTossReleaseManifest(
  { completionRegistry, scorecard },
  { generated_at: generatedAt, release_id: "apr026-toss-first-current" }
);
const rubricAudit = validateEvidenceRubric(scorecard);
const releaseSemantic = evaluateTossReleaseManifest(currentManifest, { completionRegistry, scorecard });

const eligibleSurface = {
  schema: SURFACE_SCHEMA_ID,
  part_id: "P1",
  chapter_id: "CH01",
  screen: "world_map",
  phase: "stable",
  checkpoint_id: "CH01:world_map:stable",
  is_loading: false,
  is_cutscene: false,
  is_combat_critical: false,
  is_ad_blackout: false,
  has_blocking_modal: false,
  ad_eligible: true
};
const blockedSurface = {
  ...eligibleSurface,
  screen: "boss_intro",
  phase: "cutscene",
  checkpoint_id: "CH01:boss_intro:cutscene",
  is_cutscene: true,
  ad_eligible: false
};
const unsafeSurface = { ...blockedSurface, ad_eligible: true };
const blackoutSurface = { ...eligibleSurface, is_ad_blackout: true, ad_eligible: false };
const unsafeBlackoutSurface = { ...eligibleSurface, is_ad_blackout: true, ad_eligible: true };
const bootSurface = {
  schema: SURFACE_SCHEMA_ID,
  part_id: "P1",
  chapter_id: null,
  screen: "boot",
  phase: "boot",
  checkpoint_id: "boot:P1",
  is_loading: true,
  is_cutscene: false,
  is_combat_critical: false,
  is_ad_blackout: false,
  has_blocking_modal: false,
  ad_eligible: false
};
const eligibleSurfaceResult = validateSurfaceEvent(SURFACE_EVENT_NAME, eligibleSurface);
const blockedSurfaceResult = validateSurfaceEvent(SURFACE_EVENT_NAME, blockedSurface);
const blackoutSurfaceResult = validateSurfaceEvent(SURFACE_EVENT_NAME, blackoutSurface);
const bootSurfaceResult = validateSurfaceEvent(SURFACE_EVENT_NAME, bootSurface);

function releaseValidation(candidate) {
  const schemaPass = Boolean(validateReleaseSchema(candidate));
  const schemaErrors = schemaPass
    ? []
    : (validateReleaseSchema.errors ?? []).map((error) => `${error.instancePath || "/"}:${error.keyword}`);
  const semantic = evaluateTossReleaseManifest(candidate, { completionRegistry, scorecard });
  return { pass: schemaPass && semantic.pass, schema_pass: schemaPass, schema_errors: schemaErrors, semantic_errors: semantic.errors };
}

function mutation(id, mutate, expectedSignals) {
  const candidate = structuredClone(currentManifest);
  mutate(candidate);
  const result = releaseValidation(candidate);
  const evidence = [...result.schema_errors, ...result.semantic_errors].join("|");
  return {
    id,
    caught: result.pass === false && expectedSignals.some((signal) => evidence.includes(signal)),
    schema_pass: result.schema_pass,
    semantic_errors: result.semantic_errors,
    expected_signals: expectedSignals
  };
}

const stagedPath = "F:\\DonggriPlatform_Asset\\staging\\DonggrolGameBook\\apr026\\P1\\donggrol-p1.ait";
const mutations = [
  mutation("false_release_score", (candidate) => {
    candidate.part_seals[0].scorecard.release_evidence_score = 950;
    candidate.part_seals[0].scorecard.rows_48_plus = 20;
    candidate.part_seals[0].scorecard.every_row_48_plus = true;
  }, ["P1_part_seal_binding_mismatch"]),
  mutation("forged_human_proof", (candidate) => {
    candidate.part_seals[0].human_evidence = { proven: true, evidence_ids: ["fabricated-human-P1"] };
  }, ["P1_part_seal_binding_mismatch"]),
  mutation("forged_physical_device_proof", (candidate) => {
    candidate.part_seals[0].physical_device_evidence = { proven: true, evidence_ids: ["fabricated-device-P1"] };
  }, ["P1_part_seal_binding_mismatch"]),
  mutation("direct_link_unsealed_part", (candidate) => {
    candidate.release_stage = "P1";
    candidate.allowed_parts = ["P1"];
    candidate.part_seals[0].included = true;
    candidate.release_candidate = true;
    candidate.ad = {
      ...candidate.ad,
      mode: "production",
      id_class: "production",
      ad_group_id: "prod-banner-release-001"
    };
  }, ["P1_unsealed_or_evidence_incomplete", "staged_ait_eligibility_mismatch"]),
  mutation("test_id_in_release", (candidate) => {
    candidate.release_candidate = true;
    candidate.ad = {
      ...candidate.ad,
      mode: "test",
      id_class: "official_test",
      ad_group_id: OFFICIAL_TEST_AD_GROUP_ID
    };
  }, ["release_candidate_requires_production_ad"]),
  mutation("missing_production_id", (candidate) => {
    candidate.release_candidate = true;
    candidate.ad = {
      ...candidate.ad,
      mode: "production",
      id_class: "production",
      ad_group_id: null
    };
  }, ["release_candidate_requires_production_ad", "production_ad_id_invalid"]),
  mutation("ad_derived_score_and_go", (candidate) => {
    candidate.ad.score_contribution = 50;
    candidate.ad.go_contribution = true;
  }, ["ad_score_contribution_forbidden", "ad_go_contribution_forbidden"]),
  mutation("premature_staged_ait", (candidate) => {
    candidate.bundle = {
      kind: "staged_ait",
      included_parts: ["P1"],
      path: stagedPath,
      bytes: 1024,
      sha256: "a".repeat(64),
      deployed: false
    };
    candidate.staged_ait_eligible = true;
  }, ["premature_staged_ait"]),
  mutation("campaign_final_before_four_seals_and_970", (candidate) => {
    candidate.release_stage = "P1_P4_FINAL";
    candidate.allowed_parts = [...PART_ORDER];
    candidate.part_seals.forEach((binding) => { binding.included = true; });
    candidate.release_candidate = true;
    candidate.ad = {
      ...candidate.ad,
      mode: "production",
      id_class: "production",
      ad_group_id: "prod-banner-release-001"
    };
    candidate.campaign = { release_evidence_score: 970, campaign_970_proven: true };
  }, ["campaign_970_authority_mismatch", "campaign_final_before_four_seals_and_970"])
];

const lockedRoutes = Object.fromEntries(PART_ORDER.map((partId) => [partId, authorizePartRoute(currentManifest, partId)]));
const checks = [
  {
    id: "TOSS-REL-001",
    pass: surfaceSchema.$id === SURFACE_SCHEMA_ID
      && surfaceSchema["x-event-name"] === SURFACE_EVENT_NAME
      && eligibleSurfaceResult.pass
      && Boolean(validateSurfaceSchema(eligibleSurface)),
    detail: `event=${SURFACE_EVENT_NAME}; schema=${surfaceSchema.$id}`
  },
  {
    id: "TOSS-REL-002",
    pass: blockedSurfaceResult.pass
      && blockedSurfaceResult.ad_eligible === false
      && bootSurfaceResult.pass
      && Boolean(validateSurfaceSchema(bootSurface))
      && failClosedAdEligibility(SURFACE_EVENT_NAME, bootSurface) === false
      && failClosedAdEligibility(SURFACE_EVENT_NAME, blockedSurface) === false
      && blackoutSurfaceResult.pass
      && blackoutSurfaceResult.ad_eligible === false
      && failClosedAdEligibility(SURFACE_EVENT_NAME, blackoutSurface) === false
      && failClosedAdEligibility("donggrol:toss-surface-state-forged", eligibleSurface) === false
      && failClosedAdEligibility(SURFACE_EVENT_NAME, null) === false
      && Boolean(validateSurfaceSchema(unsafeSurface)) === false
      && Boolean(validateSurfaceSchema(unsafeBlackoutSurface)) === false,
    detail: "missing, forged-name, loading/cutscene/combat/event-blackout/modal, and ineligible-screen states default to ad_eligible=false"
  },
  {
    id: "TOSS-REL-003",
    pass: releaseSchema.$id === RELEASE_SCHEMA_ID
      && Boolean(validateReleaseSchema(currentManifest))
      && releaseSemantic.pass,
    detail: `schema=${releaseSchema.$id}; semanticErrors=${releaseSemantic.errors.length}`
  },
  {
    id: "TOSS-REL-004",
    pass: rubricAudit.pass
      && EVIDENCE_RUBRIC.length === 20
      && EVIDENCE_RUBRIC.every((row) => row.maximum_score === 50 && row.release_floor === 48)
      && EVIDENCE_RUBRIC.reduce((sum, row) => sum + row.maximum_score, 0) === 1000,
    detail: `rows=${EVIDENCE_RUBRIC.length}; maximum=1000; floor=48; rubricSha256=${EVIDENCE_RUBRIC_SHA256}`
  },
  {
    id: "TOSS-REL-005",
    pass: currentManifest.allowed_parts.length === 0
      && currentManifest.part_seals.every((binding) => binding.included === false && binding.seal_state !== "sealed")
      && Object.values(lockedRoutes).every((route) => route.allowed === false && route.redirect_to === "/"),
    detail: "unsealed/direct-link Parts are redirected to the locked catalog"
  },
  {
    id: "TOSS-REL-006",
    pass: currentManifest.part_seals.every((binding) => binding.human_evidence.proven === false
      && binding.human_evidence.evidence_ids.length === 0
      && binding.physical_device_evidence.proven === false
      && binding.physical_device_evidence.evidence_ids.length === 0),
    detail: "current human and physical-device proof remains false and empty"
  },
  {
    id: "TOSS-REL-007",
    pass: currentManifest.ad.mode === "disabled"
      && currentManifest.ad.ad_group_id === null
      && currentManifest.ad.score_contribution === 0
      && currentManifest.ad.go_contribution === false
      && currentManifest.ad.gameplay_continues_on_failure === true
      && currentManifest.ad.completion_independent === true,
    detail: "ad state cannot add score/GO and unsupported/no-fill/failure leaves gameplay independent"
  },
  {
    id: "TOSS-REL-008",
    pass: currentManifest.bundle.kind === "none"
      && currentManifest.bundle.bytes === 0
      && currentManifest.bundle.sha256 === null
      && currentManifest.staged_ait_eligible === false
      && currentManifest.campaign.campaign_970_proven === false
      && currentManifest.release_go === "NO_GO",
    detail: "no staged AIT or campaign-final GO exists before sealed prefix and campaign 970"
  },
  {
    id: "TOSS-REL-009",
    pass: mutations.every((entry) => entry.caught),
    detail: `negativeMutations=${mutations.filter((entry) => entry.caught).length}/${mutations.length}`
  },
  {
    id: "TOSS-REL-010",
    pass: currentManifest.part_seals.every((binding) => /^[a-f0-9]{64}$/u.test(binding.completion_seal_sha256))
      && /^[a-f0-9]{64}$/u.test(currentManifest.source_fingerprint.sha256)
      && /^[a-f0-9]{64}$/u.test(currentManifest.asset_closure_sha256),
    detail: "Part seal, source-set, and asset-closure hashes are bound with SHA-256"
  }
];

const pass = checks.every((check) => check.pass);
const audit = {
  schema: "donggrol.toss_first_release_contract_audit.v1",
  generated_at: generatedAt,
  pass,
  approval_ref: "APR-026",
  task_id: "T-111",
  surface_contract: {
    event_name: SURFACE_EVENT_NAME,
    schema: SURFACE_SCHEMA_ID,
    fail_closed_default: true
  },
  release_contract: {
    schema: RELEASE_SCHEMA_ID,
    manifest_sha256: sha256(currentManifest),
    allowed_parts: currentManifest.allowed_parts,
    release_stage: currentManifest.release_stage,
    staged_ait_eligible: currentManifest.staged_ait_eligible,
    release_go: currentManifest.release_go
  },
  rubric: {
    row_count: EVIDENCE_RUBRIC.length,
    maximum_score: 1000,
    per_row_floor: 48,
    sha256: EVIDENCE_RUBRIC_SHA256,
    rows: EVIDENCE_RUBRIC
  },
  current_part_states: currentManifest.part_seals.map((binding) => ({
    part_id: binding.part_id,
    seal_state: binding.seal_state,
    release_evidence_score: binding.scorecard.release_evidence_score,
    rows_48_plus: binding.scorecard.rows_48_plus,
    human_evidence_proven: binding.human_evidence.proven,
    physical_device_proven: binding.physical_device_evidence.proven,
    included: binding.included
  })),
  locked_routes: lockedRoutes,
  checks,
  negative_mutations: mutations
};

if (selfTest) {
  const id = selfTest.slice("--self-test-".length).replaceAll("-", "_");
  const result = mutations.find((entry) => entry.id === id);
  if (!result) throw new Error(`Unknown self-test: ${selfTest}`);
  if (!result.caught) {
    console.error(`[toss-first-release] negative mutation escaped: ${result.id}`);
    process.exit(1);
  }
  console.log(`[toss-first-release] negative mutation detected: ${result.id}`);
  process.exit(0);
}

if (!noWrite) {
  fs.writeFileSync(path.join(ops, "TOSS_FIRST_RELEASE_CONTRACT_CURRENT.json"), `${JSON.stringify(currentManifest, null, 2)}\n`, "utf8");
  fs.writeFileSync(path.join(ops, "TOSS_FIRST_RELEASE_CONTRACT_AUDIT.json"), `${JSON.stringify(audit, null, 2)}\n`, "utf8");
  fs.writeFileSync(path.join(ops, "TOSS_FIRST_RELEASE_CONTRACT_AUDIT.md"), `${[
    "# Toss-First Release Contract Audit",
    "",
    `- approval/task: APR-026 / T-111`,
    `- pass: ${pass}`,
    `- surface event: \`${SURFACE_EVENT_NAME}\``,
    `- surface schema: \`${SURFACE_SCHEMA_ID}\``,
    `- release schema: \`${RELEASE_SCHEMA_ID}\``,
    `- allowed Parts now: ${currentManifest.allowed_parts.length === 0 ? "none" : currentManifest.allowed_parts.join(", ")}`,
    `- staged AIT eligible: ${currentManifest.staged_ait_eligible}`,
    `- release GO: ${currentManifest.release_go}`,
    `- human/device proof: false / false for all Parts`,
    "",
    "## Current Part guards",
    "",
    "| Part | Seal | Release score | Rows 48+ | Human | Device | Included |",
    "| --- | --- | ---: | ---: | --- | --- | --- |",
    ...audit.current_part_states.map((part) => `| ${part.part_id} | ${part.seal_state} | ${part.release_evidence_score} | ${part.rows_48_plus}/20 | ${part.human_evidence_proven} | ${part.physical_device_proven} | ${part.included} |`),
    "",
    "## Contract checks",
    "",
    "| Check | Pass | Detail |",
    "| --- | --- | --- |",
    ...checks.map((check) => `| ${check.id} | ${check.pass} | ${check.detail} |`),
    "",
    "## Negative mutations",
    "",
    "| Mutation | Caught |",
    "| --- | --- |",
    ...mutations.map((entry) => `| ${entry.id} | ${entry.caught} |`),
    ""
  ].join("\n")}\n`, "utf8");
}

console.log(`[toss-first-release] pass=${pass} checks=${checks.filter((check) => check.pass).length}/${checks.length} mutations=${mutations.filter((entry) => entry.caught).length}/${mutations.length} allowed=${currentManifest.allowed_parts.join(",") || "none"} ait=${currentManifest.staged_ait_eligible} go=${currentManifest.release_go}`);
if (!pass) process.exit(1);
