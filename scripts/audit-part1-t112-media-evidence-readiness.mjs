import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const OPS = path.join(ROOT, "docs", "ops");
const WRITE = process.argv.includes("--write");
const SELF_TEST = process.argv.find((arg) => arg.startsWith("--self-test-"))?.slice("--self-test-".length) ?? null;

const PATHS = {
  voice: "public/runtime-content/voice-profiles.json",
  bgmSource: "apps/part1/src/utils/bgm.ts",
  bgmSystem: "docs/ops/PART1_BGM_SYSTEM_AUDIT.json",
  bgmPreflight: "docs/ops/PART1_BGM_TECHNICAL_PREFLIGHT.json",
  bgmConsole: "docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.json",
  bgmCloseout: "docs/ops/PART1_BGM_EVIDENCE_CLOSEOUT_RUNNER_STATUS.json",
  imageCandidates: "docs/ops/WAVE12_P1_IMAGE_CANDIDATES.json",
  p1Scorecard: "docs/ops/PART1_950_SCORECARD_AUDIT.json",
  allScorecards: "docs/ops/PART1_4_950_SCORECARD_AUDIT.json",
  completionSeals: "docs/ops/PART1_4_COMPLETION_SEALS.json",
  tossContract: "docs/ops/TOSS_FIRST_RELEASE_CONTRACT_CURRENT.json",
  packet: "docs/ops/PART1_T112_MEDIA_EVIDENCE_PACKET.template.json",
  reportJson: "docs/ops/PART1_T112_MEDIA_EVIDENCE_READINESS.json",
  reportMarkdown: "docs/ops/PART1_T112_MEDIA_EVIDENCE_READINESS.md"
};

function absolute(relativePath) {
  return path.join(ROOT, ...relativePath.split("/"));
}

function readText(relativePath) {
  return fs.readFileSync(absolute(relativePath), "utf8").replace(/^\uFEFF/u, "");
}

function readJson(relativePath) {
  return JSON.parse(readText(relativePath));
}

function sha256Buffer(buffer) {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

function sha256File(relativePath) {
  return sha256Buffer(fs.readFileSync(absolute(relativePath)));
}

function jsonBytes(value) {
  return Buffer.from(`${JSON.stringify(value, null, 2)}\n`, "utf8");
}

function sourceMeta(relativePath) {
  const full = absolute(relativePath);
  const bytes = fs.readFileSync(full);
  return {
    path: relativePath,
    bytes: bytes.length,
    sha256: sha256Buffer(bytes)
  };
}

function pngDimensions(relativePath) {
  const buffer = fs.readFileSync(absolute(relativePath));
  const signature = "89504e470d0a1a0a";
  if (buffer.length < 24 || buffer.subarray(0, 8).toString("hex") !== signature) return null;
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20)
  };
}

function deepClone(value) {
  return JSON.parse(JSON.stringify(value));
}

function deriveScreenId(relativePath) {
  return path.basename(relativePath, path.extname(relativePath))
    .replace(/Screen$/u, "")
    .replace(/([a-z0-9])([A-Z])/gu, "$1_$2")
    .toLowerCase();
}

function emptyEvidenceAssets() {
  return [];
}

function blindSession(number) {
  return {
    session_id: `P1-T112-BLIND-${String(number).padStart(2, "0")}`,
    completed: false,
    proof_eligible: false,
    participant_id: "",
    facilitator_id: "",
    independent_participant: false,
    no_coaching: false,
    facilitator_interventions: 0,
    started_at: "",
    ended_at: "",
    duration_seconds: 0,
    route_id: "",
    ending_or_result_id: "",
    fairness_and_trust_score: null,
    choice_clarity_score: null,
    consequence_readability_score: null,
    route_agency_score: null,
    critical_blockers: [],
    observation: "",
    evidence_asset_ids: emptyEvidenceAssets()
  };
}

const DEVICE_CHECK_IDS = [
  "mobile_layout",
  "no_horizontal_overflow",
  "bottom_ad_safe_area_reserved",
  "primary_actions_above_ad_slot",
  "hardware_back",
  "background_audio_pause",
  "resume_requires_gesture",
  "save_restore",
  "audio_unlock",
  "container_exit"
];

function deviceSession(platformMode) {
  const suffix = platformMode === "web_pwa" ? "WEB" : "TOSS";
  return {
    session_id: `P1-T112-DEVICE-${suffix}-01`,
    platform_mode: platformMode,
    completed: false,
    proof_eligible: false,
    is_physical_device: false,
    is_emulator: false,
    device_model: "",
    os_version: "",
    browser_or_container: "",
    viewport_width: 0,
    viewport_height: 0,
    started_at: "",
    ended_at: "",
    duration_seconds: 0,
    minimum_duration_seconds: 300,
    allowed_viewport_width: { minimum: 360, maximum: 430 },
    checks: DEVICE_CHECK_IDS.map((checkId) => ({
      check_id: checkId,
      pass: false,
      observed_at: "",
      note: "",
      evidence_asset_ids: emptyEvidenceAssets()
    })),
    evidence_asset_ids: emptyEvidenceAssets()
  };
}

function buildState() {
  const sourceInputPaths = [
    PATHS.voice,
    PATHS.bgmSource,
    PATHS.bgmSystem,
    PATHS.bgmPreflight,
    PATHS.bgmConsole,
    PATHS.bgmCloseout,
    PATHS.imageCandidates,
    PATHS.p1Scorecard,
    PATHS.allScorecards,
    PATHS.completionSeals,
    PATHS.tossContract
  ];
  const sourceInputs = sourceInputPaths.map(sourceMeta);
  const sourceFingerprint = sha256Buffer(Buffer.from(JSON.stringify(sourceInputs), "utf8"));

  const voiceManifest = readJson(PATHS.voice);
  const p1Anchors = (voiceManifest.anchors ?? [])
    .filter((anchor) => anchor.part_id === "P1")
    .sort((left, right) => Number(left.sequence) - Number(right.sequence));
  const voiceAnchors = p1Anchors.map((anchor) => {
    const runtimeFile = `public${anchor.runtime_path}`.replaceAll("\\", "/");
    const exists = fs.existsSync(absolute(runtimeFile));
    return {
      sequence: anchor.sequence,
      anchor_id: anchor.anchor_id,
      chapter_id: anchor.chapter_id,
      event_id: anchor.event_id,
      speaker_id: anchor.speaker_id,
      speaker_label: anchor.speaker_label,
      text_sha256: sha256Buffer(Buffer.from(anchor.text ?? "", "utf8")),
      runtime_path: anchor.runtime_path,
      runtime_file: runtimeFile,
      runtime_file_exists: exists,
      runtime_file_bytes: exists ? fs.statSync(absolute(runtimeFile)).size : 0,
      runtime_file_sha256: exists ? sha256File(runtimeFile) : null,
      production_state: anchor.production_state,
      generated: anchor.generated === true,
      human_listening_approved: anchor.human_listening_approved === true,
      casting_approved: anchor.casting_approved === true,
      release_approved: anchor.release_approved === true
    };
  });

  const bgmSource = readText(PATHS.bgmSource);
  const bgmSystem = readJson(PATHS.bgmSystem);
  const bgmPreflight = readJson(PATHS.bgmPreflight);
  const bgmConsole = readJson(PATHS.bgmConsole);
  const bgmCloseout = readJson(PATHS.bgmCloseout);
  const bgmTracks = (bgmSystem.tracks ?? []).map((track) => {
    const exists = fs.existsSync(absolute(track.file));
    const observedBytes = exists ? fs.statSync(absolute(track.file)).size : 0;
    const observedSha256 = exists ? sha256File(track.file) : null;
    return {
      slot: track.slot,
      title: track.title,
      file: track.file,
      expected_bytes: track.bytes,
      observed_bytes: observedBytes,
      expected_sha256: track.sha256,
      observed_sha256: observedSha256,
      exists,
      byte_size_match: observedBytes === track.bytes,
      exact_hash_match: observedSha256 === track.sha256,
      source_binding_present: bgmSource.includes(`/${track.file.replace(/^public\//u, "")}`),
      full_length_listened: false,
      human_listening_approved: false,
      release_approved: false
    };
  });
  const bgmBindings = (bgmSystem.screen_checks ?? []).map((binding) => ({
    binding_id: `screen:${deriveScreenId(binding.file)}`,
    screen_file: binding.file,
    source_sha256: fs.existsSync(absolute(binding.file)) ? sha256File(binding.file) : null,
    imports_bgm: binding.imports_bgm === true,
    calls_start_part1_bgm: binding.calls_startPart1Bgm === true
  }));

  const imageCandidates = readJson(PATHS.imageCandidates);
  const visualRows = (imageCandidates.assets ?? []).map((asset) => {
    const exists = fs.existsSync(absolute(asset.target_path));
    const observedBytes = exists ? fs.statSync(absolute(asset.target_path)).size : 0;
    const observedSha256 = exists ? sha256File(asset.target_path) : null;
    const observedDimensions = exists ? pngDimensions(asset.target_path) : null;
    return {
      review_id: `P1-T112-VISUAL-${asset.asset_id}`,
      asset_id: asset.asset_id,
      chapter_id: asset.chapter_id,
      asset_type: asset.asset_type,
      resolved_file: asset.target_path,
      runtime_targets: asset.runtime_targets,
      expected_bytes: asset.bytes,
      observed_bytes: observedBytes,
      expected_dimensions: asset.dimensions,
      observed_dimensions: observedDimensions,
      expected_sha256: asset.sha256,
      observed_sha256: observedSha256,
      file_exists: exists,
      byte_size_match: observedBytes === asset.bytes,
      dimensions_match: JSON.stringify(observedDimensions) === JSON.stringify(asset.dimensions),
      exact_hash_match: observedSha256 === asset.sha256,
      reviewer_id: "",
      reviewed_at: "",
      full_resolution_inspected: false,
      mobile_360_430_inspected: false,
      scores: {
        composition: null,
        readability: null,
        originality: null,
        mobile_legibility: null
      },
      decision: "pending",
      notes: "",
      human_visual_approval: false,
      release_approved: false,
      evidence_asset_ids: emptyEvidenceAssets()
    };
  });

  const p1Scorecard = readJson(PATHS.p1Scorecard);
  const allScorecards = readJson(PATHS.allScorecards);
  const canonicalP1 = (allScorecards.parts ?? []).find((part) => part.part_id === "P1");
  const completionSeals = readJson(PATHS.completionSeals);
  const p1Seal = (completionSeals.seals ?? completionSeals.parts ?? []).find((seal) => seal.part_id === "P1");
  const tossContract = readJson(PATHS.tossContract);
  const tossP1 = (tossContract.part_seals ?? []).find((seal) => seal.part_id === "P1");
  const scoreRows = p1Scorecard.items ?? [];
  const candidateProductScore = scoreRows.reduce((sum, item) => sum + Number(item.score ?? 0), 0);
  const floorProvenRows = scoreRows.filter((item) => item.floor_proven === true);
  const releaseEvidenceScore = floorProvenRows.reduce((sum, item) => sum + Number(item.score ?? 0), 0);

  const generatedAt = new Date().toISOString();
  const packet = {
    schema: "donggrol.part1.t112_media_evidence_packet.v1",
    generated_at: generatedAt,
    part_id: "P1",
    chapter_range: ["CH01", "CH05"],
    template_only: true,
    use_as_proof: false,
    importable_as_human_evidence: false,
    public_go_allowed: false,
    app_go_allowed: false,
    release_go_allowed: false,
    score_uplift_allowed: false,
    source_fingerprint: {
      algorithm: "sha256-stable-input-manifest-v1",
      sha256: sourceFingerprint,
      inputs: sourceInputs
    },
    operator: { operator_id: "", exported_at: "" },
    evidence_assets: [],
    lanes: {
      voice_contract: {
        anchor_count: voiceAnchors.length,
        generated_count: voiceAnchors.filter((anchor) => anchor.generated).length,
        runtime_file_count: voiceAnchors.filter((anchor) => anchor.runtime_file_exists).length,
        human_listening_approved: false,
        casting_approved: false,
        release_approved: false,
        canonical_manifest: PATHS.voice,
        existing_p1_comparison_contract: PATHS.p1Scorecard,
        anchors: voiceAnchors
      },
      bgm_contract: {
        track_count: bgmTracks.length,
        runtime_binding_count: bgmBindings.length,
        technical_preflight_pass: bgmPreflight.pass === true,
        listening_template_only: bgmConsole.template_only === true,
        listening_export_present: bgmCloseout.target_export_present === true,
        confirm_real_listening: bgmCloseout.confirm_real_listening === true,
        full_length_listening_complete: false,
        human_listening_approved: false,
        release_approved: false,
        canonical_system_audit: PATHS.bgmSystem,
        canonical_listening_console: PATHS.bgmConsole,
        tracks: bgmTracks,
        runtime_bindings: bgmBindings
      },
      visual_review: {
        completed: false,
        proof_eligible: false,
        exact_hash_required: true,
        candidate_count: visualRows.length,
        technical_exact_hash_ready: visualRows.every((row) => row.file_exists && row.byte_size_match && row.dimensions_match && row.exact_hash_match),
        human_visual_approval: false,
        release_approved: false,
        canonical_candidate_manifest: PATHS.imageCandidates,
        rows: visualRows
      },
      blind_playtest: {
        completed: false,
        proof_eligible: false,
        collection_target_sessions: 3,
        collection_target_distinct_routes: 2,
        duration_policy: "T112 does not invent a P1 blind-session duration gate; the dedicated P1 fairness contract remains authoritative.",
        no_score_autofill: true,
        sessions: [blindSession(1), blindSession(2), blindSession(3)]
      },
      physical_device: {
        completed: false,
        proof_eligible: false,
        physical_only: true,
        required_modes: ["web_pwa", "toss_webview"],
        minimum_duration_seconds_per_mode: 300,
        viewport_width_range: { minimum: 360, maximum: 430 },
        sessions: [deviceSession("web_pwa"), deviceSession("toss_webview")]
      }
    },
    score_recalculation: {
      row_count: scoreRows.length,
      candidate_product_score: candidateProductScore,
      release_evidence_score: releaseEvidenceScore,
      release_gap_to_950: Math.max(0, 950 - releaseEvidenceScore),
      floor_proven_rows: floorProvenRows.length,
      pending_item_ids: scoreRows.filter((item) => item.floor_proven !== true).map((item) => item.id),
      candidate_is_release_evidence: false,
      score_uplift_applied: false,
      source_scorecard: PATHS.p1Scorecard,
      canonical_cross_part_scorecard: PATHS.allScorecards
    },
    release_boundary: {
      human_evidence_ids: [],
      physical_device_evidence_ids: [],
      visual_human_approval: false,
      voice_human_listening_approved: false,
      bgm_human_listening_approved: false,
      completion_seal_state: p1Seal?.seal_state ?? null,
      completion_seal_go_status: p1Seal?.go_status ?? null,
      toss_part_included: tossP1?.included === true,
      toss_human_evidence_proven: tossP1?.human_evidence?.proven === true,
      toss_physical_device_proven: tossP1?.physical_device_evidence?.proven === true,
      release_go: false
    },
    safety_note: "This file is a technical preparation template. Empty, false, pending, or null operator fields must only be replaced by separately imported real human/listening/device evidence. It never authorizes score uplift, bundle, AIT, distribution, or GO."
  };

  return {
    generatedAt,
    sourceInputs,
    sourceFingerprint,
    packet,
    references: {
      voiceManifest,
      bgmSystem,
      bgmPreflight,
      bgmConsole,
      bgmCloseout,
      imageCandidates,
      p1Scorecard,
      canonicalP1,
      p1Seal,
      tossP1,
      tossContract
    }
  };
}

function applySelfTest(state, mode) {
  if (!mode) return;
  const packet = state.packet;
  if (mode === "false-human-proof") {
    packet.lanes.voice_contract.anchors[0].human_listening_approved = true;
  } else if (mode === "visual-hash-drift") {
    packet.lanes.visual_review.rows[0].observed_sha256 = "0".repeat(64);
    packet.lanes.visual_review.rows[0].exact_hash_match = true;
  } else if (mode === "false-device-proof") {
    const session = packet.lanes.physical_device.sessions[0];
    session.completed = true;
    session.proof_eligible = true;
    session.is_physical_device = true;
  } else if (mode === "candidate-as-release") {
    packet.score_recalculation.release_evidence_score = packet.score_recalculation.candidate_product_score;
    packet.release_boundary.release_go = true;
  } else if (mode === "missing-bgm-binding") {
    packet.lanes.bgm_contract.runtime_bindings.pop();
    packet.lanes.bgm_contract.runtime_binding_count -= 1;
  } else {
    throw new Error(`Unknown self-test mode: ${mode}`);
  }
}

function validate(state) {
  const errors = [];
  const { packet, references } = state;
  const voice = packet.lanes.voice_contract;
  const bgm = packet.lanes.bgm_contract;
  const visual = packet.lanes.visual_review;
  const blind = packet.lanes.blind_playtest;
  const device = packet.lanes.physical_device;
  const score = packet.score_recalculation;
  const boundary = packet.release_boundary;

  if (packet.template_only !== true || packet.use_as_proof !== false || packet.importable_as_human_evidence !== false) errors.push("packet must remain a non-proof template");
  if (packet.public_go_allowed || packet.app_go_allowed || packet.release_go_allowed || packet.score_uplift_allowed) errors.push("packet cannot authorize GO or score uplift");

  if (voice.anchor_count !== 14 || voice.anchors.length !== 14) errors.push("P1 Voice contract must contain exactly 14 anchors");
  if (new Set(voice.anchors.map((anchor) => anchor.anchor_id)).size !== 14) errors.push("P1 Voice anchor IDs must be unique");
  if (!["CH01", "CH02", "CH03", "CH04", "CH05"].every((chapterId) => voice.anchors.some((anchor) => anchor.chapter_id === chapterId))) errors.push("P1 Voice anchors must cover CH01-CH05");
  if (voice.anchors.some((anchor) => anchor.generated || anchor.human_listening_approved || anchor.casting_approved || anchor.release_approved)) errors.push("Voice generation/listening/casting/release proof must remain false");
  if (voice.generated_count !== 0 || voice.human_listening_approved || voice.casting_approved || voice.release_approved) errors.push("Voice lane summary must remain pending");
  if (references.voiceManifest.generated || references.voiceManifest.human_listening_approved || references.voiceManifest.casting_approved || references.voiceManifest.release_approved) errors.push("canonical Voice manifest unexpectedly claims approval");

  if (bgm.track_count !== 8 || bgm.tracks.length !== 8) errors.push("P1 BGM contract must contain exactly 8 tracks");
  if (bgm.runtime_binding_count !== 9 || bgm.runtime_bindings.length !== 9) errors.push("P1 BGM contract must contain exactly 9 screen bindings");
  if (bgm.tracks.some((track) => !track.exists || !track.byte_size_match || !track.exact_hash_match || !track.source_binding_present)) errors.push("P1 BGM track bytes/hash/source binding drift detected");
  if (bgm.runtime_bindings.some((binding) => !binding.source_sha256 || !binding.imports_bgm || !binding.calls_start_part1_bgm)) errors.push("P1 BGM screen binding drift detected");
  if (!bgm.technical_preflight_pass || !bgm.listening_template_only) errors.push("P1 BGM technical/listening template preflight is invalid");
  if (bgm.listening_export_present || bgm.confirm_real_listening || bgm.full_length_listening_complete || bgm.human_listening_approved || bgm.release_approved) errors.push("P1 BGM human listening/release state must remain false");
  if (references.bgmCloseout.public_go_allowed || references.bgmCloseout.app_go_allowed || references.bgmCloseout.release_go_allowed || references.bgmCloseout.score_lift_allowed) errors.push("canonical P1 BGM closeout unexpectedly authorizes GO or score uplift");

  if (visual.candidate_count !== 26 || visual.rows.length !== 26) errors.push("P1 exact-hash visual review must contain all 26 candidates");
  if (visual.rows.some((row) => !row.file_exists || row.observed_bytes !== row.expected_bytes || JSON.stringify(row.observed_dimensions) !== JSON.stringify(row.expected_dimensions) || row.observed_sha256 !== row.expected_sha256 || !row.byte_size_match || !row.dimensions_match || !row.exact_hash_match)) errors.push("P1 visual candidate exact bytes/dimensions/hash drift detected");
  if (!visual.technical_exact_hash_ready) errors.push("P1 visual technical exact-hash readiness must pass");
  if (visual.completed || visual.proof_eligible || visual.human_visual_approval || visual.release_approved) errors.push("P1 visual human/release proof must remain false");
  if (visual.rows.some((row) => row.full_resolution_inspected || row.mobile_360_430_inspected || row.decision !== "pending" || row.human_visual_approval || row.release_approved || row.evidence_asset_ids.length > 0)) errors.push("P1 visual operator rows must remain empty and pending");
  if (references.imageCandidates.summary?.human_visual_approval || references.imageCandidates.summary?.release_approved || references.imageCandidates.release_gate?.human_visual_approval || references.imageCandidates.release_gate?.release_approved) errors.push("canonical P1 image candidate manifest unexpectedly claims human/release approval");

  if (blind.completed || blind.proof_eligible || blind.sessions.length !== 3) errors.push("P1 blind-play template must remain three pending non-proof rows");
  if (blind.sessions.some((session) => session.completed || session.proof_eligible || session.independent_participant || session.no_coaching || session.duration_seconds !== 0 || session.evidence_asset_ids.length > 0)) errors.push("P1 blind-play evidence must remain unfilled");
  if (device.completed || device.proof_eligible || device.sessions.length !== 2) errors.push("P1 physical-device template must remain two pending non-proof rows");
  if (new Set(device.sessions.map((session) => session.platform_mode)).size !== 2 || !device.sessions.some((session) => session.platform_mode === "web_pwa") || !device.sessions.some((session) => session.platform_mode === "toss_webview")) errors.push("P1 physical-device template must cover Web/PWA and Toss WebView");
  if (device.sessions.some((session) => session.completed || session.proof_eligible || session.is_physical_device || session.is_emulator || session.duration_seconds !== 0 || session.evidence_asset_ids.length > 0 || session.checks.some((check) => check.pass || check.evidence_asset_ids.length > 0))) errors.push("P1 physical-device evidence must remain unfilled");

  const recomputedCandidate = references.p1Scorecard.items.reduce((sum, item) => sum + Number(item.score ?? 0), 0);
  const recomputedRelease = references.p1Scorecard.items.filter((item) => item.floor_proven === true).reduce((sum, item) => sum + Number(item.score ?? 0), 0);
  const recomputedFloorRows = references.p1Scorecard.items.filter((item) => item.floor_proven === true).length;
  if (score.row_count !== 20 || score.candidate_product_score !== 954 || score.candidate_product_score !== recomputedCandidate) errors.push("P1 candidate score recalculation must remain 954/1000 across 20 rows");
  if (score.release_evidence_score !== 787 || score.release_evidence_score !== recomputedRelease || score.floor_proven_rows !== 16 || score.floor_proven_rows !== recomputedFloorRows) errors.push("P1 release evidence recalculation must remain 787 with 16/20 floor-proven rows");
  if (score.pending_item_ids.join(",") !== "950-05,950-14,950-17,950-20") errors.push("P1 pending score rows drift detected");
  if (score.candidate_is_release_evidence || score.score_uplift_applied) errors.push("P1 candidate score cannot substitute for release evidence");
  if (!references.canonicalP1 || references.canonicalP1.candidate_product_score !== recomputedCandidate || references.canonicalP1.release_evidence_score !== recomputedRelease || references.canonicalP1.items_floor_proven !== recomputedFloorRows) errors.push("P1 cross-part scorecard is stale or inconsistent");
  if (!references.p1Seal || references.p1Seal.score_950 !== recomputedRelease || references.p1Seal.items_48_plus !== recomputedFloorRows || references.p1Seal.go_status !== "NO_GO" || references.p1Seal.human_evidence_ids?.length !== 0) errors.push("P1 completion seal must remain draft NO_GO without human evidence");
  if (!references.tossP1 || references.tossP1.included || references.tossP1.scorecard?.release_evidence_score !== recomputedRelease || references.tossP1.human_evidence?.proven || references.tossP1.physical_device_evidence?.proven) errors.push("Toss P1 release contract must remain excluded and evidence-pending");

  if (boundary.human_evidence_ids.length > 0 || boundary.physical_device_evidence_ids.length > 0 || boundary.visual_human_approval || boundary.voice_human_listening_approved || boundary.bgm_human_listening_approved || boundary.toss_part_included || boundary.toss_human_evidence_proven || boundary.toss_physical_device_proven || boundary.release_go) errors.push("P1 release boundary must remain NO_GO with no human/device/listening proof");
  return errors;
}

function buildReport(state, errors) {
  const packetBytes = jsonBytes(state.packet);
  const voice = state.packet.lanes.voice_contract;
  const bgm = state.packet.lanes.bgm_contract;
  const visual = state.packet.lanes.visual_review;
  const score = state.packet.score_recalculation;
  return {
    schema: "donggrol.part1.t112_media_evidence_readiness_audit.v1",
    generated_at: state.generatedAt,
    task_id: "T112",
    part_id: "P1",
    status: errors.length === 0 ? "technical_packet_ready_human_evidence_pending" : "failed_closed",
    pass: errors.length === 0,
    release_ready: false,
    public_go_allowed: false,
    app_go_allowed: false,
    release_go_allowed: false,
    source_fingerprint_sha256: state.sourceFingerprint,
    packet: {
      path: PATHS.packet,
      bytes: packetBytes.length,
      sha256: sha256Buffer(packetBytes),
      template_only: true,
      use_as_proof: false
    },
    automatic_state: {
      voice: {
        anchor_count: voice.anchor_count,
        generated_count: voice.generated_count,
        runtime_file_count: voice.runtime_file_count,
        human_listening_approved: false,
        casting_approved: false,
        release_approved: false
      },
      bgm: {
        track_count: bgm.track_count,
        runtime_binding_count: bgm.runtime_binding_count,
        exact_hash_tracks: bgm.tracks.filter((track) => track.exact_hash_match).length,
        technical_preflight_pass: bgm.technical_preflight_pass,
        full_length_listening_complete: false,
        human_listening_approved: false,
        release_approved: false
      },
      visual: {
        candidate_count: visual.candidate_count,
        exact_hash_ready_count: visual.rows.filter((row) => row.exact_hash_match && row.byte_size_match && row.dimensions_match).length,
        technical_exact_hash_ready: visual.technical_exact_hash_ready,
        human_visual_approval: false,
        release_approved: false
      },
      evidence_templates: {
        blind_session_rows: state.packet.lanes.blind_playtest.sessions.length,
        web_pwa_device_rows: state.packet.lanes.physical_device.sessions.filter((session) => session.platform_mode === "web_pwa").length,
        toss_webview_device_rows: state.packet.lanes.physical_device.sessions.filter((session) => session.platform_mode === "toss_webview").length,
        completed_rows: 0,
        proof_eligible_rows: 0
      },
      score: {
        candidate_product_score: score.candidate_product_score,
        release_evidence_score: score.release_evidence_score,
        release_gap_to_950: score.release_gap_to_950,
        floor_proven_rows: score.floor_proven_rows,
        pending_item_ids: score.pending_item_ids,
        score_uplift_applied: false
      }
    },
    protected_false_state: {
      voice_generated: false,
      voice_human_listening: false,
      voice_casting: false,
      voice_release: false,
      bgm_full_length_listening: false,
      bgm_human_listening: false,
      visual_human_review: false,
      blind_play_complete: false,
      web_physical_device_complete: false,
      toss_physical_device_complete: false,
      score_uplift: false,
      release_go: false,
      bundle_or_ait: false
    },
    blockers: [
      "voice_generation_pending_14",
      "voice_full_length_human_listening_pending",
      "voice_casting_and_release_approval_pending",
      "bgm_full_length_human_listening_pending_8_tracks",
      "visual_exact_hash_human_review_pending_26",
      "blind_play_human_sessions_pending",
      "web_pwa_physical_device_session_pending",
      "toss_webview_physical_device_session_pending",
      "score_rows_pending:950-05,950-14,950-17,950-20",
      "release_score_787_below_950"
    ],
    errors,
    next_safe_action: "Run the separate real operator listening, exact-hash visual review, blind play, and physical Web/Toss device sessions; import only their exact evidence through separately approved state transitions."
  };
}

function markdown(report) {
  return [
    "# P1 T112 Media Evidence Readiness",
    "",
    `- generated_at: ${report.generated_at}`,
    `- status: ${report.status}`,
    `- automatic audit pass: ${report.pass}`,
    "- release ready: false",
    "- GO: false",
    `- source fingerprint: ${report.source_fingerprint_sha256}`,
    `- evidence packet: ${report.packet.path}`,
    `- packet SHA256: ${report.packet.sha256}`,
    "",
    "| Lane | Automatic state | Human/release state |",
    "| --- | --- | --- |",
    `| Voice | ${report.automatic_state.voice.anchor_count} anchors, generated ${report.automatic_state.voice.generated_count} | listening/casting/release false |`,
    `| BGM | ${report.automatic_state.bgm.track_count} tracks, ${report.automatic_state.bgm.runtime_binding_count} screen bindings, exact hash ${report.automatic_state.bgm.exact_hash_tracks}/8 | full listening/release false |`,
    `| Visual | exact bytes/dimensions/hash ${report.automatic_state.visual.exact_hash_ready_count}/${report.automatic_state.visual.candidate_count} | human/release false |`,
    `| Blind/device | blind ${report.automatic_state.evidence_templates.blind_session_rows}, Web ${report.automatic_state.evidence_templates.web_pwa_device_rows}, Toss ${report.automatic_state.evidence_templates.toss_webview_device_rows} empty templates | completed/proof eligible 0 |`,
    `| Score | candidate ${report.automatic_state.score.candidate_product_score}, release evidence ${report.automatic_state.score.release_evidence_score}, floor ${report.automatic_state.score.floor_proven_rows}/20 | uplift false, GO false |`,
    "",
    "## Boundaries",
    "",
    "This T112 packet is technical preparation only. Candidate 954 is not release evidence. No generated Voice, human listening, visual acceptance, blind/device proof, bundle, AIT, distribution, or GO is created by this audit.",
    "",
    "## Remaining blockers",
    "",
    ...report.blockers.map((blocker) => `- ${blocker}`),
    ""
  ].join("\n");
}

const state = buildState();
applySelfTest(state, SELF_TEST);
const errors = validate(state);
const report = buildReport(state, errors);

if (SELF_TEST) {
  if (errors.length === 0) {
    console.error(`[part1-t112] self-test ${SELF_TEST} escaped validation`);
    process.exit(1);
  }
  console.log(`[part1-t112] negative mutation detected: ${SELF_TEST} -> ${errors.join("; ")}`);
  process.exit(0);
}

if (WRITE) {
  fs.mkdirSync(OPS, { recursive: true });
  fs.writeFileSync(absolute(PATHS.packet), jsonBytes(state.packet));
  fs.writeFileSync(absolute(PATHS.reportJson), jsonBytes(report));
  fs.writeFileSync(absolute(PATHS.reportMarkdown), `${markdown(report)}\n`, "utf8");
}

console.log(`[part1-t112] pass=${report.pass} voice=${report.automatic_state.voice.anchor_count}/${report.automatic_state.voice.generated_count} bgm=${report.automatic_state.bgm.track_count}/${report.automatic_state.bgm.runtime_binding_count} visual=${report.automatic_state.visual.exact_hash_ready_count}/${report.automatic_state.visual.candidate_count} score=${report.automatic_state.score.candidate_product_score}/${report.automatic_state.score.release_evidence_score} write=${WRITE}`);
if (!report.pass) {
  console.error(report.errors.join("\n"));
  process.exit(1);
}
