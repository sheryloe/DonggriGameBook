import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  DEVICE_CHECK_IDS,
  HUMAN_EVIDENCE_SCHEMA,
  LANE_IDS,
  OPERATOR_DECLARATION,
  PART_CONTRACTS,
  PART_IDS,
  SCORECARD_GAMEPLAY_IDS,
  TOSS_DEVICE_CHECK_IDS,
  buildHumanEvidenceTemplate,
  buildSourcePacket,
  loadHumanEvidenceSources,
  validateHumanEvidence
} from "./part2-4-human-evidence.mjs";

export const ACCOUNTABLE_EVIDENCE_SCHEMA = "donggrol.part_human_evidence.v2";
export const ACCOUNTABLE_AUDIT_SCHEMA = "donggrol.part_human_evidence_import_audit.v2";
export const ATTEMPT_ROOT = path.join("docs", "ops", "attempts", "part-human-evidence-v2");

const PART_RANGES = { P2: [6, 10], P3: [11, 15], P4: [16, 20] };
const VOLATILE_KEYS = new Set([
  "generated_at", "created_at", "updated_at", "audited_at", "quality_analyzed_at",
  "human_listening_approved", "casting_approved", "human_casting_approved", "human_visual_quality_proven", "human_visual_approval",
  "release_approved", "release_go_allowed", "next_batch_allowed", "review_state", "generation_status"
]);
const RECORD_ERROR_CODES = new Set([
  "invalid_part",
  "template_not_fillable_evidence",
  "proof_intent_not_confirmed",
  "forged_release_go",
  "missing_cli_confirmation",
  "invalid_operator_identity",
  "operator_declaration_missing",
  "stale_source_packet",
  "invalid_export_timestamp",
  "duplicate_or_missing_asset_id",
  "asset_outside_allowed_roots",
  "asset_file_missing",
  "asset_hash_or_size_mismatch",
  "invalid_asset_sha256",
  "invalid_asset_timestamp",
  "invalid_asset_lane_ids",
  "missing_evidence_assets",
  "unknown_evidence_asset",
  "evidence_asset_lane_mismatch",
  "audio_row_coverage_mismatch",
  "unknown_audio_asset",
  "audio_binding_or_hash_mismatch",
  "visual_row_coverage_mismatch",
  "unknown_visual_review",
  "visual_hash_or_path_mismatch",
  "technical_build_fingerprint_mismatch",
  "technical_build_manifest_asset_unknown",
  "technical_build_manifest_contract_mismatch"
]);

function stable(value) {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, stable(value[key])]));
  }
  return value;
}

function stripVolatile(value) {
  if (Array.isArray(value)) return value.map(stripVolatile);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value)
      .filter(([key]) => !VOLATILE_KEYS.has(key))
      .map(([key, entry]) => [key, stripVolatile(entry)]));
  }
  return value;
}

export function hashValue(value) {
  return crypto.createHash("sha256").update(JSON.stringify(stable(stripVolatile(value)))).digest("hex");
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/u, ""));
}

function chapterIds(partId) {
  const [first, last] = PART_RANGES[partId];
  return Array.from({ length: last - first + 1 }, (_, index) => `CH${String(first + index).padStart(2, "0")}`);
}

function belongs(row, partId, ids) {
  return row?.part_id === partId
    || (row?.parts ?? []).includes(partId)
    || ids.includes(row?.chapter_id)
    || (row?.chapters ?? []).some((chapterId) => ids.includes(chapterId));
}

function projectContentPack(pack, ids) {
  if (Array.isArray(pack.chapters)) {
    return { ...pack, chapters: pack.chapters.filter((chapter) => ids.includes(chapter.chapter_id ?? chapter.id)) };
  }
  return {
    ...pack,
    chapters: Object.fromEntries(Object.entries(pack.chapters ?? {}).filter(([chapterId]) => ids.includes(chapterId)))
  };
}

function scorecardRubricProjection(scorecard, partId) {
  const part = (scorecard.parts ?? []).find((row) => row.part_id === partId) ?? {};
  return {
    schema: scorecard.schema,
    part_id: partId,
    items: (part.items ?? []).map((item) => ({
      id: item.id,
      title: item.title,
      max_score: item.max_score,
      floor: item.floor ?? 48
    }))
  };
}

export function projectHumanEvidenceSources(partId, root = process.cwd()) {
  if (!PART_IDS.includes(partId)) throw new Error(`Unsupported Part: ${partId}`);
  const sources = loadHumanEvidenceSources(root);
  const ids = chapterIds(partId);
  const audioManifest = {
    ...sources.audio_manifest,
    bgm: (sources.audio_manifest.bgm ?? []).filter((row) => belongs(row, partId, ids)),
    sfx: (sources.audio_manifest.sfx ?? []).filter((row) => belongs(row, partId, ids)),
    voice: (sources.audio_manifest.voice ?? []).filter((row) => belongs(row, partId, ids)),
    scene_voice: (sources.audio_manifest.scene_voice ?? []).filter((row) => belongs(row, partId, ids))
  };
  const voiceProfiles = {
    ...sources.voice_profiles,
    anchors: (sources.voice_profiles.anchors ?? []).filter((row) => belongs(row, partId, ids))
  };
  const musicRowsKey = Array.isArray(sources.music_making.cues) ? "cues" : "tracks";
  const musicMaking = {
    ...sources.music_making,
    [musicRowsKey]: (sources.music_making[musicRowsKey] ?? []).filter((row) => belongs(row, partId, ids))
  };
  const visualWorkbench = {
    ...sources.visual_workbench,
    items: (sources.visual_workbench.items ?? []).filter((row) => belongs(row, partId, ids))
  };
  const contentPack = projectContentPack(sources.content_pack, ids);
  const scorecard = scorecardRubricProjection(sources.scorecard, partId);
  return {
    ...sources,
    audio_manifest: audioManifest,
    voice_profiles: voiceProfiles,
    music_making: musicMaking,
    visual_workbench: visualWorkbench,
    content_pack: contentPack,
    scorecard,
    hashes: {
      audio_manifest: hashValue(audioManifest),
      voice_profiles: hashValue(voiceProfiles),
      music_making: hashValue(musicMaking),
      visual_workbench: hashValue(visualWorkbench),
      content_pack: hashValue(contentPack),
      scorecard: hashValue(scorecard)
    }
  };
}

export function sharedEvidenceContractSha256() {
  return hashValue({
    schema: ACCOUNTABLE_EVIDENCE_SCHEMA,
    operator_declaration: OPERATOR_DECLARATION,
    part_contracts: PART_CONTRACTS,
    lane_ids: LANE_IDS,
    scorecard_gameplay_ids: SCORECARD_GAMEPLAY_IDS,
    web_device_checks: DEVICE_CHECK_IDS,
    toss_device_checks: TOSS_DEVICE_CHECK_IDS,
    audio_manifest_schema: "donggrol.runtime.part2_4_audio_manifest.v3",
    quality_floor: 48,
    release_go_allowed: false
  });
}

export function buildPartEvidenceContext(partId, root = process.cwd(), generatedAt = new Date().toISOString()) {
  const sources = projectHumanEvidenceSources(partId, root);
  const packet = buildSourcePacket(root, generatedAt, sources);
  return {
    sources,
    packet,
    source_binding: {
      mode: "part_projection_no_volatile_timestamps_v1",
      part_id: partId,
      part_projection_sha256: packet.packet_fingerprint,
      shared_contract_sha256: sharedEvidenceContractSha256()
    }
  };
}

function canaryApprovals(root) {
  const manifestPath = path.join(root, "docs", "ops", "WAVE11_IMAGE_CANARY_MANIFEST.json");
  const mediaPath = path.join(root, "public", "runtime-content", "media-pack.json");
  if (!fs.existsSync(manifestPath) || !fs.existsSync(mediaPath)) return new Map();
  const manifest = readJson(manifestPath);
  const media = readJson(mediaPath);
  const mediaByPath = new Map((media.assets ?? []).map((row) => [row.source_path, row]));
  const authoritySha256 = crypto.createHash("sha256").update(fs.readFileSync(manifestPath)).digest("hex");
  return new Map((manifest.assets ?? []).flatMap((row) => {
    const mediaRow = mediaByPath.get(row.runtime_path);
    const absolute = path.join(root, row.runtime_path);
    if (row.part_id !== "P4"
      || row.human_visual_approval !== true
      || mediaRow?.human_visual_approval !== true
      || mediaRow.sha256 !== row.sha256
      || !fs.existsSync(absolute)) return [];
    const bytes = fs.readFileSync(absolute);
    const actualSha = crypto.createHash("sha256").update(bytes).digest("hex");
    if (actualSha !== row.sha256 || bytes.byteLength !== row.bytes) return [];
    return [[row.runtime_path, {
      authority_path: "docs/ops/WAVE11_IMAGE_CANARY_MANIFEST.json",
      authority_sha256: authoritySha256,
      asset_id: row.asset_id,
      approved_at: manifest.human_approval?.approved_at ?? null,
      approval_scope: manifest.human_approval?.scope ?? null,
      runtime_path: row.runtime_path,
      bytes: row.bytes,
      sha256: row.sha256
    }]];
  }));
}

export function buildAccountableEvidenceTemplate(partId, root = process.cwd(), generatedAt = new Date().toISOString()) {
  const context = buildPartEvidenceContext(partId, root, generatedAt);
  const template = buildHumanEvidenceTemplate(partId, root, context.packet, context.sources);
  template.schema = ACCOUNTABLE_EVIDENCE_SCHEMA;
  template.attempt_id = "";
  template.attempt_complete = false;
  template.source_binding = context.source_binding;
  template.record_outcome = {
    declared_status: "pending",
    summary: "",
    critical_defects: []
  };
  const approvals = canaryApprovals(root);
  for (const row of template.lanes.visual_review.rows) {
    const inherited = approvals.get(row.resolved_file) ?? null;
    row.inherited_exact_hash_approval = inherited;
    if (inherited) row.decision = "inherited_approve";
  }
  for (const session of template.lanes.physical_device.sessions) {
    session.technical_build = {
      purpose: session.platform_mode === "toss_webview" ? "evidence_only" : "web_pwa_physical",
      source_fingerprint: "",
      manifest_evidence_asset_id: ""
    };
  }
  return { template, context };
}

function same(valueA, valueB) {
  return JSON.stringify(stable(valueA)) === JSON.stringify(stable(valueB));
}

function inheritedVisualResult(data, expectedTemplate, root) {
  const expected = new Map(expectedTemplate.lanes.visual_review.rows
    .filter((row) => row.inherited_exact_hash_approval)
    .map((row) => [row.review_id, row]));
  const actual = new Map((data.lanes?.visual_review?.rows ?? []).map((row) => [row.review_id, row]));
  const errors = [];
  for (const [reviewId, expectedRow] of expected) {
    const row = actual.get(reviewId);
    const approval = expectedRow.inherited_exact_hash_approval;
    const absolute = path.join(root, approval.runtime_path);
    if (!row
      || row.decision !== "inherited_approve"
      || !same(row.inherited_exact_hash_approval, approval)
      || !fs.existsSync(absolute)) {
      errors.push({ lane: "visual_review", code: "inherited_visual_authority_mismatch", detail: reviewId });
      continue;
    }
    const bytes = fs.readFileSync(absolute);
    const sha256 = crypto.createHash("sha256").update(bytes).digest("hex");
    if (bytes.byteLength !== approval.bytes || sha256 !== approval.sha256) {
      errors.push({ lane: "visual_review", code: "inherited_visual_file_drift", detail: reviewId });
    }
  }
  return { pass: errors.length === 0, count: expected.size, errors };
}

function legacyValidationInput(data, context, expectedTemplate) {
  const input = structuredClone(data);
  input.schema = HUMAN_EVIDENCE_SCHEMA;
  delete input.attempt_id;
  delete input.attempt_complete;
  delete input.source_binding;
  delete input.record_outcome;
  const inheritedIds = new Set(expectedTemplate.lanes.visual_review.rows
    .filter((row) => row.inherited_exact_hash_approval)
    .map((row) => row.review_id));
  input.lanes.visual_review.rows = (input.lanes.visual_review.rows ?? [])
    .filter((row) => !inheritedIds.has(row.review_id))
    .map((row) => {
      const copy = { ...row };
      delete copy.inherited_exact_hash_approval;
      return copy;
    });
  const sources = structuredClone(context.sources);
  sources.visual_workbench.items = sources.visual_workbench.items.filter((row) => !inheritedIds.has(row.review_id));
  return { input, sources };
}

function basicRecordErrors(data, expectedBinding) {
  const errors = [];
  if (data?.schema !== ACCOUNTABLE_EVIDENCE_SCHEMA) errors.push({ lane: "global", code: "v2_schema_mismatch", detail: data?.schema ?? "missing" });
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{2,79}$/u.test(String(data?.attempt_id ?? ""))) errors.push({ lane: "global", code: "invalid_attempt_id", detail: data?.attempt_id ?? "missing" });
  if (!same(data?.source_binding, expectedBinding)) errors.push({ lane: "global", code: "part_source_binding_mismatch", detail: data?.part_id ?? "missing" });
  if (!["pass", "fail", "incomplete"].includes(data?.record_outcome?.declared_status)) errors.push({ lane: "global", code: "invalid_declared_status", detail: data?.record_outcome?.declared_status ?? "missing" });
  if (typeof data?.record_outcome?.summary !== "string" || data.record_outcome.summary.trim().length < 24) errors.push({ lane: "global", code: "thin_attempt_summary", detail: "record_outcome.summary" });
  if (!Array.isArray(data?.record_outcome?.critical_defects)) errors.push({ lane: "global", code: "invalid_critical_defects", detail: "record_outcome.critical_defects" });
  return errors;
}

function assetEvidenceIds(data, ids) {
  const byId = new Map((data.evidence_assets ?? []).map((asset) => [asset.asset_id, asset]));
  return [...new Set((ids ?? []).flatMap((id) => {
    const asset = byId.get(id);
    return asset && /^[a-f0-9]{64}$/u.test(asset.sha256) ? [`asset:${asset.asset_id}:${asset.sha256}`] : [];
  }))].sort();
}

function referencedIds(session) {
  return [...new Set([
    ...(session?.evidence_asset_ids ?? []),
    ...(session?.checks ?? []).flatMap((check) => check.evidence_asset_ids ?? [])
  ])];
}

function technicalBuildBindingResult(data, context, root) {
  const errors = [];
  const assets = new Map((data.evidence_assets ?? []).map((asset) => [asset.asset_id, asset]));
  const sessions = data.lanes?.physical_device?.sessions ?? [];
  const contractPath = path.join(root, "docs", "ops", "APR028_TOSS_EVIDENCE_BUILD_CONTRACT.json");
  const buildContract = fs.existsSync(contractPath) ? readJson(contractPath) : null;
  const partContract = (buildContract?.parts ?? []).find((row) => row.part_id === data.part_id);
  for (const session of sessions) {
    const binding = session.technical_build;
    if (!binding || !binding.source_fingerprint || !binding.manifest_evidence_asset_id) {
      errors.push({ lane: "physical_device", code: "technical_build_binding_missing", detail: session.session_id ?? session.platform_mode });
      continue;
    }
    const expectedPurpose = session.platform_mode === "toss_webview" ? "evidence_only" : "web_pwa_physical";
    const expectedFingerprint = session.platform_mode === "toss_webview"
      ? partContract?.source_fingerprint
      : context.source_binding.part_projection_sha256;
    if (binding.purpose !== expectedPurpose || binding.source_fingerprint !== expectedFingerprint) {
      errors.push({ lane: "physical_device", code: "technical_build_fingerprint_mismatch", detail: session.session_id ?? session.platform_mode });
      continue;
    }
    const asset = assets.get(binding.manifest_evidence_asset_id);
    if (!asset || asset.media_type !== "application/json" || !asset.lane_ids?.includes("physical_device")) {
      errors.push({ lane: "physical_device", code: "technical_build_manifest_asset_unknown", detail: binding.manifest_evidence_asset_id });
      continue;
    }
    try {
      const manifest = readJson(asset.absolute_path);
      const tossValid = session.platform_mode !== "toss_webview" || (manifest.release_kind === "evidence-only-technical-build"
        && manifest.evidence_only === true
        && manifest.technical_only === true
        && manifest.bundle_eligible === false
        && manifest.ad_configuration_mode === "test"
        && manifest.score_delta_from_ads === 0
        && manifest.source_fingerprint === expectedFingerprint);
      const webValid = session.platform_mode !== "web_pwa" || (manifest.purpose === "web_pwa_physical"
        && manifest.part_id === data.part_id
        && manifest.source_projection_sha256 === expectedFingerprint
        && manifest.release_go_allowed === false);
      if (!tossValid || !webValid) errors.push({ lane: "physical_device", code: "technical_build_manifest_contract_mismatch", detail: binding.manifest_evidence_asset_id });
    } catch {
      errors.push({ lane: "physical_device", code: "technical_build_manifest_contract_mismatch", detail: binding.manifest_evidence_asset_id });
    }
  }
  return { pass: sessions.length === 2 && errors.length === 0, errors };
}

function laneEvidenceSummary(data, legacy, inheritedPass, technicalBuildPass) {
  const audioPass = legacy.lanes?.audio_listening?.pass === true;
  const blindPass = legacy.lanes?.blind_playtest?.pass === true;
  const visualPass = legacy.lanes?.visual_review?.pass === true && inheritedPass;
  const devicePass = legacy.lanes?.physical_device?.pass === true && technicalBuildPass;
  const deviceSessions = data.lanes?.physical_device?.sessions ?? [];
  const web = deviceSessions.find((row) => row.platform_mode === "web_pwa");
  const toss = deviceSessions.find((row) => row.platform_mode === "toss_webview");
  const tossCheck = (id) => toss?.checks?.find((row) => row.check_id === id)?.pass === true;
  const laneIds = (lane) => (data.evidence_assets ?? []).filter((asset) => asset.lane_ids?.includes(lane)).map((asset) => asset.asset_id);
  const make = (proven, ids) => ({ proven, evidence_ids: proven ? assetEvidenceIds(data, ids) : [] });
  return {
    audio: make(audioPass, laneIds("audio_listening")),
    visual: make(visualPass, laneIds("visual_review")),
    blind_playtest: make(blindPass, laneIds("blind_playtest")),
    physical_device: make(devicePass, [...referencedIds(web), ...referencedIds(toss)]),
    web_pwa: make(devicePass && Boolean(web), referencedIds(web)),
    toss_webview: make(devicePass && Boolean(toss), referencedIds(toss)),
    toss_ad_blackout: make(devicePass && tossCheck("toss_ad_callback") && tossCheck("ad_blackout"), referencedIds(toss)),
    save_restore: make(devicePass && tossCheck("save_restore"), referencedIds(toss)),
    hardware_back: make(devicePass && tossCheck("hardware_back"), referencedIds(toss))
  };
}

export function evaluateAccountableEvidence(data, options = {}) {
  const root = options.root ?? process.cwd();
  const partId = data?.part_id;
  const generatedAt = data?.source_packet?.generated_at ?? new Date().toISOString();
  let built;
  try {
    built = buildAccountableEvidenceTemplate(partId, root, generatedAt);
  } catch (error) {
    return {
      schema: ACCOUNTABLE_AUDIT_SCHEMA,
      generated_at: new Date().toISOString(),
      part_id: partId ?? null,
      attempt_id: data?.attempt_id ?? null,
      record_valid: false,
      quality_pass: false,
      status: "invalid_record",
      errors: [{ lane: "global", code: "context_build_failed", detail: error.message }],
      human_evidence_lanes: {},
      accepted_for_downstream_review: false,
      scorecard_recompute_allowed: false,
      public_go_allowed: false,
      app_go_allowed: false,
      release_go_allowed: false
    };
  }
  const { template, context } = built;
  const basicErrors = basicRecordErrors(data, context.source_binding);
  const inherited = inheritedVisualResult(data, template, root);
  const technicalBuild = technicalBuildBindingResult(data, context, root);
  const prepared = legacyValidationInput(data, context, template);
  const legacy = validateHumanEvidence(prepared.input, {
    root,
    sources: prepared.sources,
    packet: context.packet,
    confirmRealEvidence: options.confirmRealEvidence === true,
    assetResolver: options.assetResolver
  });
  const allErrors = [...basicErrors, ...legacy.errors, ...inherited.errors, ...technicalBuild.errors];
  const recordErrors = allErrors.filter((error) => error.lane === "global"
    || RECORD_ERROR_CODES.has(error.code)
    || error.code.startsWith("inherited_visual_"));
  const recordValid = recordErrors.length === 0;
  const declaredPass = data?.record_outcome?.declared_status === "pass"
    && (data?.record_outcome?.critical_defects ?? []).length === 0;
  const qualityPass = recordValid
    && data?.attempt_complete === true
    && declaredPass
    && legacy.pass === true
    && inherited.pass === true
    && technicalBuild.pass === true;
  const humanEvidenceLanes = laneEvidenceSummary(data, legacy, inherited.pass, technicalBuild.pass);
  return {
    schema: ACCOUNTABLE_AUDIT_SCHEMA,
    generated_at: new Date().toISOString(),
    part_id: partId ?? null,
    attempt_id: data?.attempt_id ?? null,
    source_binding: context.source_binding,
    record_valid: recordValid,
    quality_pass: qualityPass,
    status: !recordValid ? "invalid_record" : qualityPass ? "accepted_for_downstream_review" : "valid_no_go",
    declared_status: data?.record_outcome?.declared_status ?? null,
    attempt_complete: data?.attempt_complete === true,
    inherited_exact_hash_approvals: inherited.count,
    lanes: {
      ...legacy.lanes,
      visual_review: {
        pass: humanEvidenceLanes.visual.proven,
        error_count: (legacy.lanes?.visual_review?.error_count ?? 0) + inherited.errors.length
      }
    },
    human_evidence_lanes: humanEvidenceLanes,
    evidence_asset_count: Array.isArray(data?.evidence_assets) ? data.evidence_assets.length : 0,
    record_errors: recordErrors,
    quality_errors: allErrors.filter((error) => !recordErrors.includes(error)),
    errors: allErrors,
    accepted_for_downstream_review: qualityPass,
    scorecard_recompute_allowed: qualityPass,
    public_go_allowed: false,
    app_go_allowed: false,
    release_go_allowed: false
  };
}

export function currentAcceptedEvidenceAudit(root, partId) {
  const context = buildPartEvidenceContext(partId, root, new Date().toISOString());
  const partRoot = path.join(root, ATTEMPT_ROOT, partId);
  if (!fs.existsSync(partRoot)) return null;
  const candidates = [];
  for (const attemptId of fs.readdirSync(partRoot)) {
    const auditPath = path.join(partRoot, attemptId, "audit.json");
    if (!fs.existsSync(auditPath)) continue;
    try {
      const audit = readJson(auditPath);
      if (audit.schema === ACCOUNTABLE_AUDIT_SCHEMA
        && audit.part_id === partId
        && audit.record_valid === true
        && audit.quality_pass === true
        && audit.accepted_for_downstream_review === true
        && audit.release_go_allowed === false
        && audit.source_binding?.part_projection_sha256 === context.source_binding.part_projection_sha256
        && audit.source_binding?.shared_contract_sha256 === context.source_binding.shared_contract_sha256) {
        candidates.push({ audit, auditPath });
      }
    } catch {
      // A malformed attempt is ignored and remains preserved for manual inspection.
    }
  }
  candidates.sort((a, b) => String(b.audit.generated_at).localeCompare(String(a.audit.generated_at)));
  return candidates[0] ?? null;
}
