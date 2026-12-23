import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

export const HUMAN_EVIDENCE_SCHEMA = "donggrol.part2_4.human_evidence_export.v1";
export const PACKET_SCHEMA = "donggrol.part2_4.human_evidence_packet.v1";
export const OPERATOR_DECLARATION = "본인은 이 증거를 실제로 직접 수행하고 기록했으며 자동 생성 평가가 아님을 확인합니다.";
export const PART_IDS = ["P2", "P3", "P4"];
export const LANE_IDS = ["audio_listening", "blind_playtest", "visual_review", "physical_device"];
export const SCORECARD_GAMEPLAY_IDS = Array.from({ length: 10 }, (_, index) => `950-${String(index + 1).padStart(2, "0")}`);
export const DEVICE_CHECK_IDS = [
  "mobile_layout",
  "no_horizontal_overflow",
  "hardware_back",
  "background_audio_pause",
  "resume_requires_gesture",
  "save_restore",
  "audio_unlock",
  "container_exit"
];
export const TOSS_DEVICE_CHECK_IDS = [...DEVICE_CHECK_IDS, "toss_ad_callback", "ad_blackout"];

function deviceCheckIds(platformMode) {
  return platformMode === "toss_webview" ? TOSS_DEVICE_CHECK_IDS : DEVICE_CHECK_IDS;
}

export const PART_CONTRACTS = {
  P2: {
    chapter_range: "CH06-CH10",
    blind_play_minutes: 10,
    questions: [
      ["P2-FLOOD-READABLE", "Flood and queue pressure was readable before committing to a choice."],
      ["P2-ROUTE-AGENCY", "Official, broker, and witness intentions remained meaningfully selectable."],
      ["P2-QUEUE-FAIR", "Emergency fallbacks felt costly but fair rather than coercive."]
    ]
  },
  P3: {
    chapter_range: "CH11-CH15",
    blind_play_minutes: 10,
    questions: [
      ["P3-POWER-TRADEOFF", "Power spending changed the route without making hoarding dominant."],
      ["P3-EVIDENCE-TRUST", "Evidence quality, preservation, and disclosure costs were understandable."],
      ["P3-NOT-P2", "The investigation rhythm felt distinct from P2 pursuit and checkpoint play."]
    ]
  },
  P4: {
    chapter_range: "CH16-CH20",
    blind_play_minutes: 15,
    questions: [
      ["P4-CH19-CH20-CAUSE", "The CH19 lock clearly caused the matching CH20 route and result."],
      ["P4-ENDING-PAYOFF", "The verdict and ending felt emotionally earned by prior decisions."],
      ["P4-REPLAY-INTENT", "The player could name a different route worth replaying."]
    ]
  }
};

const canonicalFiles = {
  audio_manifest: path.join("public", "runtime-content", "part2-4-audio-manifest.json"),
  voice_profiles: path.join("public", "runtime-content", "voice-profiles.json"),
  music_making: path.join("public", "runtime-content", "music-making.json"),
  visual_workbench: path.join("docs", "ops", "PART1_4_VISUAL_QUALITY_WORKBENCH.json"),
  content_pack: path.join("public", "runtime-content", "game-content-pack.json"),
  scorecard: path.join("docs", "ops", "PART1_4_950_SCORECARD_AUDIT.json")
};

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

export function sha256Buffer(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function sha256File(filePath) {
  return sha256Buffer(fs.readFileSync(filePath));
}

function wavDuration(filePath) {
  const bytes = fs.readFileSync(filePath);
  if (bytes.length < 44 || bytes.subarray(0, 4).toString("ascii") !== "RIFF" || bytes.subarray(8, 12).toString("ascii") !== "WAVE") return null;
  const byteRate = bytes.readUInt32LE(28);
  const dataSize = bytes.readUInt32LE(40);
  return byteRate > 0 ? Number((dataSize / byteRate).toFixed(3)) : null;
}

function probedDuration(filePath) {
  if (path.extname(filePath).toLowerCase() === ".wav") return wavDuration(filePath);
  const result = spawnSync("ffprobe", [
    "-v",
    "error",
    "-show_entries",
    "format=duration",
    "-of",
    "default=noprint_wrappers=1:nokey=1",
    filePath
  ], { encoding: "utf8", windowsHide: true });
  if (result.status !== 0) return null;
  const duration = Number(result.stdout.trim());
  return Number.isFinite(duration) && duration > 0 ? Number(duration.toFixed(3)) : null;
}

export function loadHumanEvidenceSources(root = process.cwd()) {
  const absolute = Object.fromEntries(Object.entries(canonicalFiles).map(([key, value]) => [key, path.join(root, value)]));
  for (const [key, filePath] of Object.entries(absolute)) {
    if (!fs.existsSync(filePath)) throw new Error(`Missing canonical ${key}: ${filePath}`);
  }
  return {
    paths: absolute,
    hashes: Object.fromEntries(Object.entries(absolute).map(([key, filePath]) => [key, sha256File(filePath)])),
    audio_manifest: readJson(absolute.audio_manifest),
    voice_profiles: readJson(absolute.voice_profiles),
    music_making: readJson(absolute.music_making),
    visual_workbench: readJson(absolute.visual_workbench),
    content_pack: readJson(absolute.content_pack),
    scorecard: readJson(absolute.scorecard)
  };
}

export function buildSourcePacket(root = process.cwd(), generatedAt = new Date().toISOString(), sources = loadHumanEvidenceSources(root)) {
  const packetFingerprint = sha256Buffer([
    HUMAN_EVIDENCE_SCHEMA,
    sources.hashes.audio_manifest,
    sources.hashes.voice_profiles,
    sources.hashes.music_making,
    sources.hashes.visual_workbench,
    sources.hashes.content_pack,
    sources.hashes.scorecard
  ].join("\n"));
  return {
    schema: PACKET_SCHEMA,
    generated_at: generatedAt,
    packet_fingerprint: packetFingerprint,
    audio_manifest_sha256: sources.hashes.audio_manifest,
    voice_profiles_sha256: sources.hashes.voice_profiles,
    music_making_sha256: sources.hashes.music_making,
    visual_workbench_sha256: sources.hashes.visual_workbench,
    content_pack_sha256: sources.hashes.content_pack,
    scorecard_sha256: sources.hashes.scorecard
  };
}

function runtimeFile(root, runtimePath) {
  return path.join(root, "public", runtimePath.replace(/^\/+/, ""));
}

export function expectedAudioRows(partId, root, sources) {
  if (sources.audio_manifest.schema !== "donggrol.runtime.part2_4_audio_manifest.v3") {
    throw new Error(`Human evidence requires audio manifest v3, got ${sources.audio_manifest.schema}`);
  }
  return ["bgm", "sfx", "voice", "scene_voice"]
    .flatMap((channel) => sources.audio_manifest[channel]
      .filter((binding) => binding.part_id === partId)
      .map((binding) => {
      const filePath = runtimeFile(root, binding.runtime_path);
      const exists = fs.existsSync(filePath);
      return {
        cue_id: binding.cue_id ?? binding.anchor_id ?? binding.asset_id,
        asset_id: binding.asset_id,
        channel,
        runtime_path: binding.runtime_path,
        expected_sha256: exists ? sha256File(filePath) : "",
        duration_seconds: exists ? probedDuration(filePath) : null,
        listened_seconds: 0,
        scores: {
          scene_fit: null,
          clarity: null,
          distinctiveness: null,
          fatigue_control: null,
          mobile_speaker_translation: null
        },
        decision: "pending",
        casting_decision: ["voice", "scene_voice"].includes(channel) ? "pending" : "not_applicable",
        critical_defect: false,
        notes: ""
      };
    }));
}

export function expectedVisualRows(partId, sources) {
  return sources.visual_workbench.items
    .filter((item) => item.parts?.includes(partId))
    .map((item) => ({
      review_id: item.review_id,
      resolved_file: item.resolved_file,
      expected_sha256: item.sha256,
      scores: {
        composition: null,
        readability: null,
        originality: null,
        mobile_legibility: null
      },
      decision: "pending",
      notes: "",
      evidence_asset_ids: []
    }));
}

function blankBlindSession(partId, index) {
  return {
    session_id: `${partId}-BLIND-${String(index + 1).padStart(2, "0")}`,
    participant_id: "",
    facilitator_id: "",
    no_coaching: false,
    facilitator_interventions: 0,
    started_at: "",
    ended_at: "",
    duration_seconds: 0,
    route_id: "",
    reached_ending_id: "",
    metrics: SCORECARD_GAMEPLAY_IDS.map((scorecardId) => ({ scorecard_id: scorecardId, score: null, note: "" })),
    part_questions: PART_CONTRACTS[partId].questions.map(([questionId]) => ({ question_id: questionId, score: null, note: "" })),
    critical_blockers: [],
    session_observation: "",
    evidence_asset_ids: []
  };
}

function blankDeviceSession(partId, platformMode) {
  const suffix = platformMode === "web_pwa" ? "WEB" : "TOSS";
  return {
    session_id: `${partId}-DEVICE-${suffix}-01`,
    platform_mode: platformMode,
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
    checks: deviceCheckIds(platformMode).map((checkId) => ({ check_id: checkId, pass: false, observed_at: "", note: "", evidence_asset_ids: [] })),
    evidence_asset_ids: []
  };
}

export function buildHumanEvidenceTemplate(partId, root = process.cwd(), packet = null, sources = null) {
  if (!PART_IDS.includes(partId)) throw new Error(`Unsupported part: ${partId}`);
  const currentSources = sources ?? loadHumanEvidenceSources(root);
  const sourcePacket = packet ?? buildSourcePacket(root, new Date().toISOString(), currentSources);
  return {
    schema: HUMAN_EVIDENCE_SCHEMA,
    template_only: true,
    use_as_proof: false,
    release_go_allowed: false,
    part_id: partId,
    source_packet: sourcePacket,
    operator: {
      operator_id: "",
      role: "pending",
      real_person_confirmation: false,
      declaration: ""
    },
    exported_at: "",
    evidence_assets: [],
    lanes: {
      audio_listening: {
        completed: false,
        session_started_at: "",
        session_ended_at: "",
        playback_device: "",
        evidence_asset_ids: [],
        rows: expectedAudioRows(partId, root, currentSources),
        part_summary: {
          bgm_variety: null,
          mix_readability: null,
          voice_casting_consistency: null,
          notes: ""
        }
      },
      blind_playtest: {
        completed: false,
        sessions: Array.from({ length: 3 }, (_, index) => blankBlindSession(partId, index))
      },
      visual_review: {
        completed: false,
        review_display: "",
        rows: expectedVisualRows(partId, currentSources)
      },
      physical_device: {
        completed: false,
        sessions: [blankDeviceSession(partId, "web_pwa"), blankDeviceSession(partId, "toss_webview")]
      }
    }
  };
}

function validTimestamp(value) {
  return typeof value === "string" && value.length > 0 && Number.isFinite(Date.parse(value));
}

function timestampOrder(start, end, minimumSeconds = 0) {
  if (!validTimestamp(start) || !validTimestamp(end)) return false;
  return Date.parse(end) - Date.parse(start) >= minimumSeconds * 1000;
}

function normalizeText(value) {
  return String(value ?? "").normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function substantiveText(value, minimumLength = 24) {
  const text = normalizeText(value);
  if (text.length < minimumLength) return false;
  return !/(?:todo|tbd|pending|placeholder|sample|example|test note|same as above|문제 없음|이상 없음|좋았음|괜찮음|나중에|미정)/iu.test(text);
}

function placeholderIdentity(value) {
  const text = normalizeText(value);
  return text.length < 3 || /^(?:operator|tester|player|user|owner|qa|test|sample|pending|unknown|anonymous|익명|테스트|운영자)$/u.test(text);
}

function allDistinct(values) {
  const normalized = values.map(normalizeText);
  return normalized.length === new Set(normalized).size;
}

function allFloorScores(values) {
  return values.length > 0 && values.every((value) => Number.isInteger(value) && value >= 48 && value <= 50);
}

function isUnder(candidate, parent) {
  const relative = path.relative(path.resolve(parent), path.resolve(candidate));
  return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
}

function defaultAssetResolver(root, absolutePath) {
  const reportsRoot = path.resolve(root, "..", "..", "storage", "codex-control", "reports", "DonggrolGameBook");
  const largeEvidenceRoot = path.resolve("E:\\DonggriPlatform_Asset\\evidence\\DonggrolGameBook");
  const resolved = path.resolve(absolutePath);
  const allowed = isUnder(resolved, reportsRoot) || isUnder(resolved, largeEvidenceRoot);
  if (!allowed || !fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) return { allowed, exists: false, bytes: 0, sha256: "" };
  return { allowed: true, exists: true, bytes: fs.statSync(resolved).size, sha256: sha256File(resolved) };
}

function addError(errors, lane, code, detail) {
  errors.push({ lane, code, detail });
}

function verifyAssetReferences(ids, laneId, assetById, errors, context) {
  if (!Array.isArray(ids) || ids.length === 0) {
    addError(errors, laneId, "missing_evidence_asset_reference", context);
    return;
  }
  for (const assetId of ids) {
    const asset = assetById.get(assetId);
    if (!asset) addError(errors, laneId, "unknown_evidence_asset", `${context}: ${assetId}`);
    else if (!asset.lane_ids.includes(laneId)) addError(errors, laneId, "evidence_asset_lane_mismatch", `${context}: ${assetId}`);
  }
}

function validateSourcePacket(actual, expected, errors) {
  for (const key of [
    "schema",
    "generated_at",
    "packet_fingerprint",
    "audio_manifest_sha256",
    "voice_profiles_sha256",
    "music_making_sha256",
    "visual_workbench_sha256",
    "content_pack_sha256",
    "scorecard_sha256"
  ]) {
    if (actual?.[key] !== expected?.[key]) addError(errors, "global", "stale_source_packet", key);
  }
}

function validateEvidenceAssets(data, root, errors, resolver) {
  const assets = Array.isArray(data.evidence_assets) ? data.evidence_assets : [];
  const assetById = new Map();
  for (const asset of assets) {
    if (!asset.asset_id || assetById.has(asset.asset_id)) addError(errors, "global", "duplicate_or_missing_asset_id", asset.asset_id || "missing");
    assetById.set(asset.asset_id, asset);
    const current = resolver(root, asset.absolute_path);
    if (!current.allowed) addError(errors, "global", "asset_outside_allowed_roots", asset.absolute_path);
    if (!current.exists) addError(errors, "global", "asset_file_missing", asset.absolute_path);
    if (current.exists && (current.sha256 !== asset.sha256 || current.bytes !== asset.bytes)) addError(errors, "global", "asset_hash_or_size_mismatch", asset.asset_id);
    if (!/^[a-f0-9]{64}$/u.test(asset.sha256)) addError(errors, "global", "invalid_asset_sha256", asset.asset_id);
    if (!validTimestamp(asset.captured_at)) addError(errors, "global", "invalid_asset_timestamp", asset.asset_id);
    if (!Array.isArray(asset.lane_ids) || asset.lane_ids.length === 0 || asset.lane_ids.some((lane) => !LANE_IDS.includes(lane))) {
      addError(errors, "global", "invalid_asset_lane_ids", asset.asset_id);
    }
  }
  if (assets.length === 0) addError(errors, "global", "missing_evidence_assets", "At least one hashed capture is required per lane.");
  return assetById;
}

function validateAudioLane(data, expectedRows, assetById, errors) {
  const laneId = "audio_listening";
  const lane = data.lanes?.[laneId] ?? {};
  if (lane.completed !== true) addError(errors, laneId, "lane_not_completed", "audio_listening.completed");
  if (!timestampOrder(lane.session_started_at, lane.session_ended_at, 60)) addError(errors, laneId, "invalid_session_time", "audio listening chronology");
  if (!substantiveText(lane.playback_device, 8)) addError(errors, laneId, "missing_playback_device", lane.playback_device);
  verifyAssetReferences(lane.evidence_asset_ids, laneId, assetById, errors, "audio listening lane");

  const expectedById = new Map(expectedRows.map((row) => [row.asset_id, row]));
  const rows = Array.isArray(lane.rows) ? lane.rows : [];
  const rowIds = rows.map((row) => row.asset_id);
  if (rows.length !== expectedRows.length || new Set(rowIds).size !== expectedRows.length || expectedRows.some((row) => !rowIds.includes(row.asset_id))) {
    addError(errors, laneId, "audio_row_coverage_mismatch", `expected=${expectedRows.length}, actual=${rows.length}`);
  }
  const notes = [];
  let listenedTotal = 0;
  for (const row of rows) {
    const expected = expectedById.get(row.asset_id);
    if (!expected) {
      addError(errors, laneId, "unknown_audio_asset", row.asset_id);
      continue;
    }
    if (!expected.expected_sha256 || !expected.duration_seconds) addError(errors, laneId, "technical_audio_file_missing", row.asset_id);
    if (row.cue_id !== expected.cue_id || row.channel !== expected.channel || row.runtime_path !== expected.runtime_path || row.expected_sha256 !== expected.expected_sha256) {
      addError(errors, laneId, "audio_binding_or_hash_mismatch", row.asset_id);
    }
    if (!Number.isFinite(row.duration_seconds) || !expected.duration_seconds || Math.abs(row.duration_seconds - expected.duration_seconds) > 0.35) {
      addError(errors, laneId, "audio_duration_mismatch", row.asset_id);
    }
    if (!Number.isFinite(row.listened_seconds) || !row.duration_seconds || row.listened_seconds < row.duration_seconds * 0.95) {
      addError(errors, laneId, "audio_playback_too_short", row.asset_id);
    }
    listenedTotal += Number(row.listened_seconds) || 0;
    if (!allFloorScores(Object.values(row.scores ?? {}))) addError(errors, laneId, "audio_score_below_48", row.asset_id);
    if (row.decision !== "accept" || row.critical_defect !== false) addError(errors, laneId, "audio_not_accepted", row.asset_id);
    if ((["voice", "scene_voice"].includes(row.channel) && row.casting_decision !== "accept") || (!["voice", "scene_voice"].includes(row.channel) && row.casting_decision !== "not_applicable")) {
      addError(errors, laneId, "invalid_casting_decision", row.asset_id);
    }
    if (!substantiveText(row.notes, 32)) addError(errors, laneId, "thin_audio_note", row.asset_id);
    notes.push(row.notes);
  }
  if (!allDistinct(notes)) addError(errors, laneId, "duplicate_audio_notes", "Audio notes must be independently observed.");
  if (timestampOrder(lane.session_started_at, lane.session_ended_at)) {
    const elapsed = (Date.parse(lane.session_ended_at) - Date.parse(lane.session_started_at)) / 1000;
    if (elapsed + 5 < listenedTotal) addError(errors, laneId, "audio_session_shorter_than_playback", `elapsed=${elapsed}, listened=${listenedTotal}`);
  }
  const summary = lane.part_summary ?? {};
  if (!allFloorScores([summary.bgm_variety, summary.mix_readability, summary.voice_casting_consistency])) addError(errors, laneId, "audio_summary_below_48", "part summary");
  if (!substantiveText(summary.notes, 60)) addError(errors, laneId, "thin_audio_summary", "part summary");
}

function validateBlindPlayLane(data, assetById, errors) {
  const laneId = "blind_playtest";
  const lane = data.lanes?.[laneId] ?? {};
  const partId = data.part_id;
  const contract = PART_CONTRACTS[partId];
  if (lane.completed !== true) addError(errors, laneId, "lane_not_completed", "blind_playtest.completed");
  const sessions = Array.isArray(lane.sessions) ? lane.sessions : [];
  if (sessions.length < 3) addError(errors, laneId, "insufficient_blind_sessions", `actual=${sessions.length}`);
  if (!allDistinct(sessions.map((session) => session.session_id)) || !allDistinct(sessions.map((session) => session.participant_id))) {
    addError(errors, laneId, "duplicate_session_or_participant", "Three independent participants are required.");
  }
  if (new Set(sessions.map((session) => session.route_id)).size < 2) addError(errors, laneId, "insufficient_route_diversity", "At least two routes are required.");
  const sessionNotes = [];
  for (const session of sessions) {
    if (placeholderIdentity(session.participant_id) || placeholderIdentity(session.facilitator_id)) addError(errors, laneId, "placeholder_playtest_identity", session.session_id);
    if (session.no_coaching !== true || session.facilitator_interventions !== 0) addError(errors, laneId, "coached_or_interrupted_session", session.session_id);
    const minimumSeconds = contract.blind_play_minutes * 60;
    if (!timestampOrder(session.started_at, session.ended_at, minimumSeconds) || session.duration_seconds < minimumSeconds) addError(errors, laneId, "blind_session_too_short", session.session_id);
    if (timestampOrder(session.started_at, session.ended_at)) {
      const elapsed = (Date.parse(session.ended_at) - Date.parse(session.started_at)) / 1000;
      if (Math.abs(elapsed - session.duration_seconds) > 30) addError(errors, laneId, "blind_session_duration_mismatch", session.session_id);
    }
    if (!substantiveText(session.route_id, 3) || !substantiveText(session.reached_ending_id, 3)) addError(errors, laneId, "missing_route_or_ending_state", session.session_id);
    const metrics = Array.isArray(session.metrics) ? session.metrics : [];
    const metricIds = metrics.map((metric) => metric.scorecard_id);
    if (metrics.length !== 10 || new Set(metricIds).size !== 10 || SCORECARD_GAMEPLAY_IDS.some((id) => !metricIds.includes(id))) {
      addError(errors, laneId, "gameplay_metric_coverage_mismatch", session.session_id);
    }
    if (!allFloorScores(metrics.map((metric) => metric.score))) addError(errors, laneId, "gameplay_metric_below_48", session.session_id);
    if (metrics.some((metric) => !substantiveText(metric.note, 28)) || !allDistinct(metrics.map((metric) => metric.note))) {
      addError(errors, laneId, "thin_or_duplicate_gameplay_notes", session.session_id);
    }
    const questions = Array.isArray(session.part_questions) ? session.part_questions : [];
    const expectedQuestionIds = contract.questions.map(([questionId]) => questionId);
    const actualQuestionIds = questions.map((question) => question.question_id);
    if (questions.length !== expectedQuestionIds.length || expectedQuestionIds.some((id) => !actualQuestionIds.includes(id))) {
      addError(errors, laneId, "part_question_coverage_mismatch", session.session_id);
    }
    if (!allFloorScores(questions.map((question) => question.score)) || questions.some((question) => !substantiveText(question.note, 28))) {
      addError(errors, laneId, "part_question_below_48_or_thin", session.session_id);
    }
    if ((session.critical_blockers ?? []).length > 0) addError(errors, laneId, "critical_playtest_blocker", session.session_id);
    if (!substantiveText(session.session_observation, 80)) addError(errors, laneId, "thin_session_observation", session.session_id);
    sessionNotes.push(session.session_observation);
    verifyAssetReferences(session.evidence_asset_ids, laneId, assetById, errors, session.session_id);
  }
  if (!allDistinct(sessionNotes)) addError(errors, laneId, "duplicate_session_observations", "Blind-play observations must be independent.");
}

function validateVisualLane(data, expectedRows, assetById, errors) {
  const laneId = "visual_review";
  const lane = data.lanes?.[laneId] ?? {};
  if (lane.completed !== true) addError(errors, laneId, "lane_not_completed", "visual_review.completed");
  if (!substantiveText(lane.review_display, 8)) addError(errors, laneId, "missing_review_display", lane.review_display);
  const expectedById = new Map(expectedRows.map((row) => [row.review_id, row]));
  const rows = Array.isArray(lane.rows) ? lane.rows : [];
  const rowIds = rows.map((row) => row.review_id);
  if (rows.length !== expectedRows.length || new Set(rowIds).size !== expectedRows.length || expectedRows.some((row) => !rowIds.includes(row.review_id))) {
    addError(errors, laneId, "visual_row_coverage_mismatch", `expected=${expectedRows.length}, actual=${rows.length}`);
  }
  const notes = [];
  for (const row of rows) {
    const expected = expectedById.get(row.review_id);
    if (!expected) {
      addError(errors, laneId, "unknown_visual_review", row.review_id);
      continue;
    }
    if (row.resolved_file !== expected.resolved_file || row.expected_sha256 !== expected.expected_sha256) addError(errors, laneId, "visual_hash_or_path_mismatch", row.review_id);
    if (!allFloorScores(Object.values(row.scores ?? {}))) addError(errors, laneId, "visual_score_below_48", row.review_id);
    if (row.decision !== "approve") addError(errors, laneId, "visual_not_approved", row.review_id);
    if (!substantiveText(row.notes, 32)) addError(errors, laneId, "thin_visual_note", row.review_id);
    notes.push(row.notes);
    verifyAssetReferences(row.evidence_asset_ids, laneId, assetById, errors, row.review_id);
  }
  if (!allDistinct(notes)) addError(errors, laneId, "duplicate_visual_notes", "Visual notes must identify asset-specific observations.");
}

function validateDeviceLane(data, assetById, errors) {
  const laneId = "physical_device";
  const lane = data.lanes?.[laneId] ?? {};
  if (lane.completed !== true) addError(errors, laneId, "lane_not_completed", "physical_device.completed");
  const sessions = Array.isArray(lane.sessions) ? lane.sessions : [];
  for (const requiredMode of ["web_pwa", "toss_webview"]) {
    if (!sessions.some((session) => session.platform_mode === requiredMode)) addError(errors, laneId, "missing_platform_mode", requiredMode);
  }
  if (!allDistinct(sessions.map((session) => session.session_id))) addError(errors, laneId, "duplicate_device_session", "session_id");
  for (const session of sessions) {
    if (session.is_physical_device !== true || session.is_emulator !== false) addError(errors, laneId, "non_physical_device", session.session_id);
    if (!substantiveText(session.device_model, 4) || !substantiveText(session.os_version, 3) || !substantiveText(session.browser_or_container, 4)) {
      addError(errors, laneId, "thin_device_identity", session.session_id);
    }
    if (session.viewport_width < 360 || session.viewport_width > 430 || session.viewport_height < 640) addError(errors, laneId, "viewport_out_of_contract", session.session_id);
    if (!timestampOrder(session.started_at, session.ended_at, 300) || session.duration_seconds < 300) addError(errors, laneId, "device_session_too_short", session.session_id);
    if (timestampOrder(session.started_at, session.ended_at)) {
      const elapsed = (Date.parse(session.ended_at) - Date.parse(session.started_at)) / 1000;
      if (Math.abs(elapsed - session.duration_seconds) > 30) addError(errors, laneId, "device_session_duration_mismatch", session.session_id);
    }
    const checks = Array.isArray(session.checks) ? session.checks : [];
    const expectedCheckIds = deviceCheckIds(session.platform_mode);
    const checkIds = checks.map((check) => check.check_id);
    if (checks.length !== expectedCheckIds.length || new Set(checkIds).size !== expectedCheckIds.length || expectedCheckIds.some((id) => !checkIds.includes(id))) {
      addError(errors, laneId, "device_check_coverage_mismatch", session.session_id);
    }
    for (const check of checks) {
      if (check.pass !== true || !substantiveText(check.note, 24) || !validTimestamp(check.observed_at)) addError(errors, laneId, "device_check_not_proven", `${session.session_id}/${check.check_id}`);
      if (validTimestamp(check.observed_at) && validTimestamp(session.started_at) && validTimestamp(session.ended_at)
        && (Date.parse(check.observed_at) < Date.parse(session.started_at) || Date.parse(check.observed_at) > Date.parse(session.ended_at))) {
        addError(errors, laneId, "device_check_outside_session", `${session.session_id}/${check.check_id}`);
      }
      verifyAssetReferences(check.evidence_asset_ids, laneId, assetById, errors, `${session.session_id}/${check.check_id}`);
    }
    verifyAssetReferences(session.evidence_asset_ids, laneId, assetById, errors, session.session_id);
  }
}

export function validateHumanEvidence(data, options = {}) {
  const root = options.root ?? process.cwd();
  const sources = options.sources ?? loadHumanEvidenceSources(root);
  const expectedPacket = options.packet ?? buildSourcePacket(root, data?.source_packet?.generated_at ?? new Date().toISOString(), sources);
  const errors = [];
  const warnings = [];

  if (!PART_IDS.includes(data?.part_id)) addError(errors, "global", "invalid_part", data?.part_id ?? "missing");
  if (data?.template_only !== false) addError(errors, "global", "template_not_fillable_evidence", "template_only must be false");
  if (data?.use_as_proof !== true) addError(errors, "global", "proof_intent_not_confirmed", "use_as_proof must be true");
  if (data?.release_go_allowed !== false) addError(errors, "global", "forged_release_go", "Input must keep release_go_allowed=false");
  if (options.confirmRealEvidence !== true) addError(errors, "global", "missing_cli_confirmation", "--confirm-real-evidence is required");
  if (placeholderIdentity(data?.operator?.operator_id) || !["owner", "qa", "external_playtester"].includes(data?.operator?.role)) {
    addError(errors, "global", "invalid_operator_identity", data?.operator?.operator_id ?? "missing");
  }
  if (data?.operator?.real_person_confirmation !== true || data?.operator?.declaration !== OPERATOR_DECLARATION) {
    addError(errors, "global", "operator_declaration_missing", "Exact declaration and real-person confirmation are required.");
  }
  validateSourcePacket(data?.source_packet, expectedPacket, errors);
  if (!validTimestamp(data?.exported_at) || Date.parse(data.exported_at) < Date.parse(expectedPacket.generated_at) || Date.parse(data.exported_at) > Date.now() + 5 * 60 * 1000) {
    addError(errors, "global", "invalid_export_timestamp", data?.exported_at ?? "missing");
  }

  const resolver = options.assetResolver ?? defaultAssetResolver;
  const assetById = validateEvidenceAssets(data, root, errors, resolver);
  if (PART_IDS.includes(data?.part_id)) {
    const expectedAudio = expectedAudioRows(data.part_id, root, sources);
    const expectedVisual = expectedVisualRows(data.part_id, sources);
    validateAudioLane(data, expectedAudio, assetById, errors);
    validateBlindPlayLane(data, assetById, errors);
    validateVisualLane(data, expectedVisual, assetById, errors);
    validateDeviceLane(data, assetById, errors);
  }

  const laneErrorCounts = Object.fromEntries(LANE_IDS.map((laneId) => [laneId, errors.filter((error) => error.lane === laneId).length]));
  const lanes = Object.fromEntries(LANE_IDS.map((laneId) => [laneId, {
    pass: laneErrorCounts[laneId] === 0,
    error_count: laneErrorCounts[laneId]
  }]));
  const pass = errors.length === 0;
  return {
    pass,
    status: pass ? "human_evidence_valid_for_scorecard_review" : "human_evidence_rejected",
    part_id: data?.part_id ?? null,
    source_packet_fingerprint: expectedPacket.packet_fingerprint,
    lanes,
    evidence_asset_count: Array.isArray(data?.evidence_assets) ? data.evidence_assets.length : 0,
    errors,
    warnings,
    accepted_for_downstream_review: pass,
    scorecard_recompute_allowed: pass,
    public_go_allowed: false,
    app_go_allowed: false,
    release_go_allowed: false
  };
}

export function humanEvidenceCoverage(partId) {
  return {
    audio_listening: ["950-08", "950-09", "950-11", "950-12", "950-13", "950-14", "950-15"],
    blind_playtest: SCORECARD_GAMEPLAY_IDS,
    visual_review: ["950-06", "950-07", "950-08", "950-09", "950-16"],
    physical_device: ["950-15", "950-16", "950-17", "950-18", "950-19"],
    aggregate_only: ["950-20"],
    part_id: partId
  };
}
