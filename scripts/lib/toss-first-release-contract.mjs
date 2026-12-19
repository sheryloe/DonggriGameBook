import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export const SURFACE_EVENT_NAME = "donggrol:toss-surface-state";
export const SURFACE_SCHEMA_ID = "donggrol.toss_surface_state.v1";
export const RELEASE_SCHEMA_ID = "donggrol.toss_release_manifest.v1";
export const OFFICIAL_TEST_AD_GROUP_ID = "ait-ad-test-banner-id";
export const MAX_TOSS_BUNDLE_BYTES = 90 * 1024 * 1024;
export const PART_ORDER = Object.freeze(["P1", "P2", "P3", "P4"]);
export const PART_CHAPTER_RANGES = Object.freeze({
  P1: Object.freeze([1, 5]),
  P2: Object.freeze([6, 10]),
  P3: Object.freeze([11, 15]),
  P4: Object.freeze([16, 20])
});

const MANUAL_RUBRIC_IDS = new Set(["950-05", "950-14", "950-17", "950-20"]);
const AD_ELIGIBLE_SCREENS = new Set([
  "world_map",
  "loot_resolution",
  "result_summary",
  "safehouse",
  "ending_gallery"
]);
const ALL_SCREENS = new Set([
  "boot",
  "chapter_briefing",
  "world_map",
  "event_dialogue",
  "loot_resolution",
  "boss_intro",
  "combat_arena",
  "result_summary",
  "route_select",
  "safehouse",
  "ending_gallery"
]);
const STAGING_ROOT = path.win32.normalize("F:\\DonggriPlatform_Asset\\staging\\DonggrolGameBook");
const STAGE_BY_PREFIX = new Map([
  ["", "draft"],
  ["P1", "P1"],
  ["P1,P2", "P1_P2"],
  ["P1,P2,P3", "P1_P3"],
  ["P1,P2,P3,P4", "P1_P4_FINAL"]
]);

export function stable(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((entry) => stable(entry)).join(",")}]`;
  return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stable(value[key])}`).join(",")}}`;
}

export function sha256(value) {
  return crypto.createHash("sha256").update(typeof value === "string" ? value : stable(value)).digest("hex");
}

export const EVIDENCE_RUBRIC = Object.freeze([
  ["950-01", "First 30-second hook", "early retention", "automatic"],
  ["950-02", "First 3-minute retention", "early retention", "automatic"],
  ["950-03", "Choice clarity", "choice UX", "automatic"],
  ["950-04", "Felt agency", "systems narrative", "automatic"],
  ["950-05", "Fairness and trust parity", "player trust", "manual_required"],
  ["950-06", "Chapter variety", "story structure", "automatic"],
  ["950-07", "Boss and climax freshness", "climax design", "automatic"],
  ["950-08", "Horror atmosphere", "mood and sensory writing", "automatic"],
  ["950-09", "NPC voice and text cadence", "app-game writing", "automatic"],
  ["950-10", "Replay motivation", "replay value", "automatic"],
  ["950-11", "BGM fit", "audio direction", "automatic"],
  ["950-12", "BGM variety and distribution", "audio direction", "automatic"],
  ["950-13", "SFX weight and responsiveness", "audio feedback", "automatic"],
  ["950-14", "TTS human listening readiness", "voice quality", "manual_required"],
  ["950-15", "Audio controls", "mobile audio UX", "automatic"],
  ["950-16", "Mobile layout", "mobile UX", "automatic"],
  ["950-17", "Toss/WebView back behavior", "Toss in-app feasibility", "manual_required"],
  ["950-18", "Background lifecycle", "Toss in-app feasibility", "automatic"],
  ["950-19", "Saved-session resume", "Toss in-app feasibility", "automatic"],
  ["950-20", "Release evidence and no-false-GO boundary", "release readiness", "manual_required"]
].map(([id, title, lens, proof_class]) => Object.freeze({
  id,
  title,
  lens,
  proof_class,
  maximum_score: 50,
  release_floor: 48
})));
export const EVIDENCE_RUBRIC_SHA256 = sha256(EVIDENCE_RUBRIC);

function chapterBelongsToPart(partId, chapterId) {
  const match = /^CH(\d{2})$/u.exec(chapterId ?? "");
  const range = PART_CHAPTER_RANGES[partId];
  if (!match || !range) return false;
  const chapter = Number(match[1]);
  return chapter >= range[0] && chapter <= range[1];
}

export function validateSurfaceEvent(eventName, detail) {
  const errors = [];
  if (eventName !== SURFACE_EVENT_NAME) errors.push("surface_event_name_mismatch");
  if (!detail || typeof detail !== "object" || Array.isArray(detail)) {
    return { pass: false, ad_eligible: false, errors: [...errors, "surface_payload_missing"] };
  }
  if (detail.schema !== SURFACE_SCHEMA_ID) errors.push("surface_schema_mismatch");
  if (!PART_ORDER.includes(detail.part_id)) errors.push("surface_part_invalid");
  if (!ALL_SCREENS.has(detail.screen)) errors.push("surface_screen_invalid");
  if (detail.screen === "boot") {
    if (detail.chapter_id !== null) errors.push("boot_chapter_must_be_null");
    if (detail.phase !== "boot") errors.push("boot_phase_mismatch");
    if (detail.checkpoint_id !== `boot:${detail.part_id}`) errors.push("boot_checkpoint_mismatch");
    if (detail.is_loading !== true) errors.push("boot_loading_must_be_true");
    if (detail.ad_eligible !== false) errors.push("boot_ad_must_be_false");
  } else if (!chapterBelongsToPart(detail.part_id, detail.chapter_id)) {
    errors.push("surface_chapter_part_mismatch");
  }
  if (typeof detail.phase !== "string" || detail.phase.length === 0) errors.push("surface_phase_missing");
  if (!(detail.checkpoint_id === null || (typeof detail.checkpoint_id === "string" && detail.checkpoint_id.length > 0))) {
    errors.push("surface_checkpoint_invalid");
  }
  for (const field of ["is_loading", "is_cutscene", "is_combat_critical", "is_ad_blackout", "has_blocking_modal", "ad_eligible"]) {
    if (typeof detail[field] !== "boolean") errors.push(`${field}_not_boolean`);
  }
  const safeToShow = errors.length === 0
    && AD_ELIGIBLE_SCREENS.has(detail.screen)
    && detail.is_loading === false
    && detail.is_cutscene === false
    && detail.is_combat_critical === false
    && detail.is_ad_blackout === false
    && detail.has_blocking_modal === false;
  if (detail.ad_eligible === true && !safeToShow) errors.push("surface_ad_eligibility_not_fail_closed");
  return {
    pass: errors.length === 0,
    ad_eligible: errors.length === 0 && detail.ad_eligible === true && safeToShow,
    errors
  };
}

export function failClosedAdEligibility(eventName, detail) {
  return validateSurfaceEvent(eventName, detail).ad_eligible === true;
}

function releaseContribution(item) {
  if (Number.isInteger(item?.release_score_contribution)) return item.release_score_contribution;
  return item?.floor_proven === true && Number.isInteger(item?.score) ? item.score : 0;
}

export function validateEvidenceRubric(scorecard) {
  const errors = [];
  const parts = Array.isArray(scorecard?.parts) ? scorecard.parts : [];
  if (parts.map((part) => part.part_id).join(",") !== PART_ORDER.join(",")) errors.push("scorecard_part_order_mismatch");
  const summaries = [];
  for (const partId of PART_ORDER) {
    const part = parts.find((entry) => entry.part_id === partId);
    const items = Array.isArray(part?.items) ? part.items : [];
    if (items.length !== EVIDENCE_RUBRIC.length) errors.push(`${partId}_rubric_row_count_invalid`);
    EVIDENCE_RUBRIC.forEach((expected, index) => {
      const actual = items[index];
      if (!actual || actual.id !== expected.id || actual.title !== expected.title) errors.push(`${partId}_${expected.id}_identity_mismatch`);
      if (actual?.max_score !== expected.maximum_score) errors.push(`${partId}_${expected.id}_maximum_mismatch`);
      if (actual?.floor !== undefined && actual.floor !== expected.release_floor) errors.push(`${partId}_${expected.id}_floor_mismatch`);
    });
    const releaseTotal = items.reduce((sum, item) => sum + releaseContribution(item), 0);
    const rows48 = items.filter((item) => item.floor_proven === true && Number(item.score ?? item.release_score_contribution ?? 0) >= 48).length;
    if (releaseTotal !== Number(part?.release_evidence_score ?? 0)) errors.push(`${partId}_release_total_mismatch`);
    if (Number(part?.item_count ?? items.length) !== 20) errors.push(`${partId}_reported_row_count_mismatch`);
    if (Number(part?.items_floor_proven ?? rows48) !== rows48) errors.push(`${partId}_reported_floor_count_mismatch`);
    summaries.push({
      part_id: partId,
      row_count: items.length,
      maximum_score: items.reduce((sum, item) => sum + Number(item.max_score ?? 0), 0),
      release_evidence_score: releaseTotal,
      rows_48_plus: rows48,
      every_row_48_plus: rows48 === 20
    });
  }
  return { pass: errors.length === 0, errors, summaries, rubric_sha256: EVIDENCE_RUBRIC_SHA256 };
}

function physicalEvidenceIds(seal, scorePart) {
  const deviceRow = (scorePart?.items ?? []).find((item) => item.id === "950-17");
  const lane = seal?.human_evidence_lanes?.physical_device;
  if (deviceRow?.physical_device_proven !== true || deviceRow?.floor_proven !== true || lane?.proven !== true) return [];
  return Array.isArray(lane.evidence_ids) ? lane.evidence_ids.filter((id) => typeof id === "string" && id.length > 0) : [];
}

function buildPartBinding(partId, seal, scorePart, included) {
  const items = Array.isArray(scorePart?.items) ? scorePart.items : [];
  const humanIds = Array.isArray(seal?.human_evidence_ids) ? [...seal.human_evidence_ids] : [];
  const manualRowsProven = [...MANUAL_RUBRIC_IDS].every((id) => items.find((item) => item.id === id)?.floor_proven === true);
  const deviceIds = physicalEvidenceIds(seal, scorePart);
  const rows48 = items.filter((item) => item.floor_proven === true && Number(item.score ?? item.release_score_contribution ?? 0) >= 48).length;
  return {
    part_id: partId,
    included,
    completion_seal_sha256: sha256(seal),
    seal_state: seal?.seal_state ?? "draft",
    seal_go_status: seal?.go_status ?? "NO_GO",
    source_fingerprint_sha256: seal?.source_fingerprint?.sha256 ?? "0".repeat(64),
    asset_closure_sha256: sha256({ part_id: partId, manifest_hashes: seal?.manifest_hashes ?? null }),
    scorecard: {
      rubric_sha256: EVIDENCE_RUBRIC_SHA256,
      row_count: items.length,
      maximum_score: items.reduce((sum, item) => sum + Number(item.max_score ?? 0), 0),
      release_evidence_score: Number(scorePart?.release_evidence_score ?? 0),
      rows_48_plus: rows48,
      every_row_48_plus: rows48 === 20,
      ad_score_contribution: 0
    },
    human_evidence: {
      proven: humanIds.length > 0 && manualRowsProven,
      evidence_ids: humanIds.length > 0 && manualRowsProven ? humanIds : []
    },
    physical_device_evidence: {
      proven: deviceIds.length > 0,
      evidence_ids: deviceIds
    }
  };
}

function bindingIsReleaseEligible(binding) {
  return binding.seal_state === "sealed"
    && binding.seal_go_status === "GO"
    && binding.scorecard.row_count === 20
    && binding.scorecard.maximum_score === 1000
    && binding.scorecard.release_evidence_score >= 950
    && binding.scorecard.rows_48_plus === 20
    && binding.scorecard.every_row_48_plus === true
    && binding.human_evidence.proven === true
    && binding.physical_device_evidence.proven === true;
}

function isSequentialPrefix(parts) {
  return Array.isArray(parts)
    && parts.every((partId, index) => partId === PART_ORDER[index])
    && parts.length <= PART_ORDER.length;
}

function productionAdReady(ad) {
  return ad?.mode === "production"
    && ad?.id_class === "production"
    && typeof ad?.ad_group_id === "string"
    && ad.ad_group_id.trim().length > 0
    && ad.ad_group_id !== OFFICIAL_TEST_AD_GROUP_ID
    && !/test/iu.test(ad.ad_group_id);
}

function normalizedBundle(bundle = {}) {
  if (bundle.kind !== "staged_ait") {
    return { kind: "none", included_parts: [], path: null, bytes: 0, sha256: null, deployed: false };
  }
  return {
    kind: "staged_ait",
    included_parts: Array.isArray(bundle.included_parts) ? [...bundle.included_parts] : [],
    path: bundle.path ?? null,
    bytes: Number(bundle.bytes ?? 0),
    sha256: bundle.sha256 ?? null,
    deployed: false
  };
}

function expectedAuthorityBindings(completionRegistry, scorecard, allowedParts) {
  return PART_ORDER.map((partId) => buildPartBinding(
    partId,
    (completionRegistry?.seals ?? []).find((seal) => seal.part_id === partId),
    (scorecard?.parts ?? []).find((part) => part.part_id === partId),
    allowedParts.includes(partId)
  ));
}

function currentSourceFingerprint(bindings) {
  return sha256(bindings.map((binding) => ({
    part_id: binding.part_id,
    source_fingerprint_sha256: binding.source_fingerprint_sha256,
    completion_seal_sha256: binding.completion_seal_sha256
  })));
}

function currentAssetClosure(bindings) {
  return sha256(bindings.map((binding) => ({ part_id: binding.part_id, asset_closure_sha256: binding.asset_closure_sha256 })));
}

function stagedBundleArtifactMatches(bundle) {
  if (bundle?.kind !== "staged_ait"
    || !bundlePathIsBounded(bundle.path)
    || !Number.isInteger(bundle.bytes)
    || bundle.bytes < 1
    || bundle.bytes > MAX_TOSS_BUNDLE_BYTES
    || !/^[a-f0-9]{64}$/u.test(bundle.sha256 ?? "")
    || !fs.existsSync(bundle.path)
    || !fs.statSync(bundle.path).isFile()) return false;
  const bytes = fs.readFileSync(bundle.path);
  return bytes.byteLength === bundle.bytes
    && crypto.createHash("sha256").update(bytes).digest("hex") === bundle.sha256;
}

function deriveBlockers({ bindings, allowedParts, ad, bundle, campaign }) {
  const blockers = [];
  if (allowedParts.length === 0) blockers.push("no_parts_authorized");
  const scopedBindings = allowedParts.length === 0 ? bindings.slice(0, 1) : bindings.filter((binding) => allowedParts.includes(binding.part_id));
  const firstIneligible = scopedBindings.find((binding) => !bindingIsReleaseEligible(binding));
  if (firstIneligible) blockers.push(`${firstIneligible.part_id}_not_release_eligible`);
  if (!productionAdReady(ad)) blockers.push("production_ad_id_pending");
  const eligible = allowedParts.length > 0
    && isSequentialPrefix(allowedParts)
    && allowedParts.every((partId) => bindingIsReleaseEligible(bindings.find((binding) => binding.part_id === partId)));
  if (allowedParts.length > 0 && eligible && productionAdReady(ad)) {
    if (bundle.kind !== "staged_ait") blockers.push("staged_ait_pending");
    else if (!stagedBundleArtifactMatches(bundle)) blockers.push("staged_ait_artifact_invalid");
  }
  if (allowedParts.length === 4 && (campaign.campaign_970_proven !== true || campaign.release_evidence_score < 970)) {
    blockers.push("campaign_970_pending");
  }
  return blockers;
}

export function buildTossReleaseManifest({ completionRegistry, scorecard }, options = {}) {
  const requestedParts = Array.isArray(options.allowed_parts) ? [...options.allowed_parts] : [];
  const initialBindings = expectedAuthorityBindings(completionRegistry, scorecard, requestedParts);
  const requestedEligible = requestedParts.length > 0
    && isSequentialPrefix(requestedParts)
    && requestedParts.every((partId) => bindingIsReleaseEligible(initialBindings.find((binding) => binding.part_id === partId)));
  const ad = {
    mode: options.ad?.mode ?? "disabled",
    id_class: options.ad?.id_class ?? "none",
    ad_group_id: options.ad?.ad_group_id ?? null,
    score_contribution: 0,
    go_contribution: false,
    gameplay_continues_on_failure: true,
    completion_independent: true
  };
  const allowedParts = requestedEligible && productionAdReady(ad) ? requestedParts : [];
  const bindings = expectedAuthorityBindings(completionRegistry, scorecard, allowedParts);
  const stagedAitEligible = allowedParts.length > 0
    && allowedParts.every((partId) => bindingIsReleaseEligible(bindings.find((binding) => binding.part_id === partId)))
    && productionAdReady(ad)
    && (allowedParts.length < 4 || completionRegistry?.campaign_970_proven === true);
  const requestedBundle = normalizedBundle(options.bundle);
  const bundle = stagedAitEligible ? requestedBundle : normalizedBundle();
  const campaign = {
    release_evidence_score: completionRegistry?.campaign_970_proven === true ? Number(options.campaign_score ?? 0) : 0,
    campaign_970_proven: completionRegistry?.campaign_970_proven === true && Number(options.campaign_score ?? 0) >= 970
  };
  const blockers = deriveBlockers({ bindings, allowedParts, ad, bundle, campaign });
  const releaseGo = stagedAitEligible
    && bundle.kind === "staged_ait"
    && bundle.included_parts.join(",") === allowedParts.join(",")
    && blockers.length === 0
    ? "GO"
    : "NO_GO";
  return {
    schema: RELEASE_SCHEMA_ID,
    generated_at: options.generated_at ?? new Date().toISOString(),
    release_id: options.release_id ?? "apr026-toss-first-current",
    release_stage: STAGE_BY_PREFIX.get(allowedParts.join(",")) ?? "draft",
    release_candidate: allowedParts.length > 0 && productionAdReady(ad),
    allowed_parts: allowedParts,
    source_fingerprint: {
      algorithm: "sha256-part-seal-source-set-v1",
      sha256: currentSourceFingerprint(bindings)
    },
    rubric_sha256: EVIDENCE_RUBRIC_SHA256,
    asset_closure_sha256: currentAssetClosure(bindings),
    part_seals: bindings,
    ad,
    bundle,
    campaign,
    staged_ait_eligible: stagedAitEligible,
    release_go: releaseGo,
    blockers
  };
}

function same(left, right) {
  return stable(left) === stable(right);
}

function bundlePathIsBounded(bundlePath) {
  if (typeof bundlePath !== "string" || bundlePath.length === 0) return false;
  const normalized = path.win32.normalize(bundlePath);
  const relative = path.win32.relative(STAGING_ROOT, normalized);
  return relative.length > 0 && !relative.startsWith("..") && !path.win32.isAbsolute(relative);
}

export function evaluateTossReleaseManifest(manifest, { completionRegistry, scorecard }) {
  const errors = [];
  const rubric = validateEvidenceRubric(scorecard);
  if (!rubric.pass) errors.push(...rubric.errors);
  if (manifest?.schema !== RELEASE_SCHEMA_ID) errors.push("release_schema_mismatch");
  const allowedParts = Array.isArray(manifest?.allowed_parts) ? manifest.allowed_parts : [];
  if (!isSequentialPrefix(allowedParts)) errors.push("allowed_parts_not_sequential_prefix");
  const expectedStage = STAGE_BY_PREFIX.get(allowedParts.join(","));
  if (!expectedStage || manifest?.release_stage !== expectedStage) errors.push("release_stage_allowed_parts_mismatch");
  const expectedBindings = expectedAuthorityBindings(completionRegistry, scorecard, allowedParts);
  if (!Array.isArray(manifest?.part_seals) || manifest.part_seals.length !== 4) {
    errors.push("part_seal_binding_count_invalid");
  } else {
    expectedBindings.forEach((expected, index) => {
      if (!same(manifest.part_seals[index], expected)) errors.push(`${expected.part_id}_part_seal_binding_mismatch`);
    });
  }
  if (manifest?.rubric_sha256 !== EVIDENCE_RUBRIC_SHA256) errors.push("rubric_hash_mismatch");
  if (manifest?.source_fingerprint?.sha256 !== currentSourceFingerprint(expectedBindings)) errors.push("source_fingerprint_mismatch");
  if (manifest?.asset_closure_sha256 !== currentAssetClosure(expectedBindings)) errors.push("asset_closure_mismatch");
  for (const partId of allowedParts) {
    const binding = expectedBindings.find((entry) => entry.part_id === partId);
    if (!bindingIsReleaseEligible(binding)) errors.push(`${partId}_unsealed_or_evidence_incomplete`);
  }
  const ad = manifest?.ad ?? {};
  if (ad.score_contribution !== 0) errors.push("ad_score_contribution_forbidden");
  if (ad.go_contribution !== false) errors.push("ad_go_contribution_forbidden");
  if (ad.gameplay_continues_on_failure !== true || ad.completion_independent !== true) errors.push("ad_failure_independence_missing");
  const releaseIntent = manifest?.release_candidate === true || allowedParts.length > 0 || manifest?.bundle?.kind === "staged_ait";
  if (releaseIntent && !productionAdReady(ad)) errors.push("release_candidate_requires_production_ad");
  if (ad.mode === "production" && !productionAdReady(ad)) errors.push("production_ad_id_invalid");
  const campaignProven = completionRegistry?.campaign_970_proven === true;
  if (manifest?.campaign?.campaign_970_proven !== campaignProven) errors.push("campaign_970_authority_mismatch");
  if (manifest?.campaign?.campaign_970_proven === true && Number(manifest?.campaign?.release_evidence_score ?? 0) < 970) {
    errors.push("campaign_970_score_below_floor");
  }
  if (allowedParts.length === 4 && (!campaignProven || Number(manifest?.campaign?.release_evidence_score ?? 0) < 970)) {
    errors.push("campaign_final_before_four_seals_and_970");
  }
  const eligible = allowedParts.length > 0
    && allowedParts.every((partId) => bindingIsReleaseEligible(expectedBindings.find((entry) => entry.part_id === partId)))
    && productionAdReady(ad)
    && (allowedParts.length < 4 || campaignProven);
  if (manifest?.staged_ait_eligible !== eligible) errors.push("staged_ait_eligibility_mismatch");
  const bundle = manifest?.bundle ?? {};
  if (bundle.kind === "staged_ait") {
    if (!eligible) errors.push("premature_staged_ait");
    if (!same(bundle.included_parts, allowedParts)) errors.push("bundle_part_set_mismatch");
    if (!bundlePathIsBounded(bundle.path)) errors.push("bundle_path_outside_staging_root");
    if (!Number.isInteger(bundle.bytes) || bundle.bytes < 1 || bundle.bytes > MAX_TOSS_BUNDLE_BYTES) errors.push("bundle_bytes_invalid");
    if (!/^[a-f0-9]{64}$/u.test(bundle.sha256 ?? "")) errors.push("bundle_hash_invalid");
    if (bundle.deployed !== false) errors.push("deployed_bundle_forbidden");
    if (bundlePathIsBounded(bundle.path)) {
      if (!fs.existsSync(bundle.path) || !fs.statSync(bundle.path).isFile()) {
        errors.push("bundle_file_missing");
      } else {
        const bytes = fs.readFileSync(bundle.path);
        const actualHash = crypto.createHash("sha256").update(bytes).digest("hex");
        if (bytes.byteLength !== bundle.bytes) errors.push("bundle_file_bytes_mismatch");
        if (actualHash !== bundle.sha256) errors.push("bundle_file_hash_mismatch");
      }
    }
  } else if (!same(bundle, normalizedBundle())) {
    errors.push("empty_bundle_contract_mismatch");
  }
  const expectedReleaseCandidate = eligible;
  if (manifest?.release_candidate !== expectedReleaseCandidate) errors.push("release_candidate_state_mismatch");
  const expectedBlockers = deriveBlockers({ bindings: expectedBindings, allowedParts, ad, bundle, campaign: manifest?.campaign ?? {} });
  if (!same(manifest?.blockers, expectedBlockers)) errors.push("release_blockers_mismatch");
  const expectedGo = eligible && bundle.kind === "staged_ait" && expectedBlockers.length === 0 ? "GO" : "NO_GO";
  if (manifest?.release_go !== expectedGo) errors.push("release_go_mismatch");
  return { pass: errors.length === 0, errors, staged_ait_eligible: eligible, release_go: expectedGo };
}

export function authorizePartRoute(manifest, requestedPartId) {
  const binding = (manifest?.part_seals ?? []).find((entry) => entry.part_id === requestedPartId);
  const allowed = PART_ORDER.includes(requestedPartId)
    && manifest?.release_candidate === true
    && manifest?.release_go === "GO"
    && manifest?.bundle?.kind === "staged_ait"
    && (manifest?.bundle?.included_parts ?? []).includes(requestedPartId)
    && (manifest?.allowed_parts ?? []).includes(requestedPartId)
    && binding?.included === true
    && bindingIsReleaseEligible(binding);
  return {
    allowed,
    requested_part_id: requestedPartId,
    redirect_to: allowed ? null : "/",
    reason: allowed ? "allowed_by_sealed_release_manifest" : "locked_or_unsealed_part"
  };
}
