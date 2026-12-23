import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { auditPcm16File } from "./pcm16-wav-audit.mjs";

export const P1_CANARY_IDS = [
  "tts_w11_001_yoon_haein_briefing",
  "tts_w11_006_han_somyeong_line_decision",
];
export const P1_CANARY_MODEL_ID = "Qwen/Qwen3-TTS-12Hz-0.6B-CustomVoice";
export const P1_CANARY_MODEL_REVISION = "8f9ebcf8826db6eeb9cdd4caa09d575a7f9ce4bd";
export const P1_CANARY_DTYPE = "float32";
export const P1_CANARY_REVIEW_SCHEMA = "donggrol.apr031.p1_voicebox_canary_listening_export.v2";
export const P1_CANARY_SESSION_SCHEMA = "donggrol.apr031.p1_voicebox_canary_review_session.v1";
export const P1_CANARY_ACCEPTANCE_SCHEMA = "donggrol.apr031.p1_voicebox_canary_listening_acceptance.v2";

const safeId = /^[A-Za-z0-9][A-Za-z0-9._-]{11,95}$/u;
const placeholderId = /^(?:p1[-_. ]?(?:human|listener)|anonymous|auto|automation|codex|agent|example|guest|none|null|operator|pending|placeholder|qa|sample|test|tester|unknown)(?:[-_. ]?[A-Za-z0-9]+)*$/iu;
const allowedEvents = new Set(["play", "timeupdate", "pause", "ended"]);

export function sha256Bytes(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function sha256File(file) {
  return sha256Bytes(fs.readFileSync(file));
}

export function readJsonFile(file) {
  return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/u, ""));
}

export function assertP1Canary(condition, message) {
  if (!condition) throw new Error(message);
}

export function isInside(parent, candidate) {
  const relative = path.relative(path.resolve(parent), path.resolve(candidate));
  return relative !== "" && relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

function isIso(value) {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function notesGood(value, minimum = 20) {
  const text = String(value ?? "").normalize("NFKC").trim();
  return text.length >= minimum && !/^(?:ok|good|fine|pass|keep|none|좋음|문제없음|테스트)(?:[.! ]*)$/iu.test(text);
}

function noteKey(row) {
  return `${row.scene_fit_notes}|${row.casting_notes}`.normalize("NFKC").toLowerCase().replace(/\s+/gu, " ").trim();
}

function bigrams(value) {
  const normalized = value.replace(/\s+/gu, "");
  const out = new Set();
  for (let index = 0; index < normalized.length - 1; index += 1) out.add(normalized.slice(index, index + 2));
  return out;
}

function similarity(left, right) {
  const a = bigrams(left);
  const b = bigrams(right);
  if (a.size === 0 || b.size === 0) return left === right ? 1 : 0;
  let intersection = 0;
  for (const token of a) if (b.has(token)) intersection += 1;
  return (2 * intersection) / (a.size + b.size);
}

function expectedCasting(casting, speakerId) {
  return casting.rows?.find((row) => row.npc_id === speakerId)?.preset_voice_id ?? null;
}

export function p1CanaryPaths(root) {
  return {
    report: path.join(root, "docs", "ops", "APR031_P1_VOICEBOX_CANARY.json"),
    voice: path.join(root, "public", "runtime-content", "voice-profiles.json"),
    casting: path.join(root, "public", "runtime-content", "voicebox-casting-candidates.json"),
    canaryRoot: path.join(root, "public", "generated", "audio", "tts", "wave12", "p1-canary", "v01"),
    session: path.join(root, "docs", "ops", "APR031_P1_VOICEBOX_CANARY_REVIEW_SESSION.json"),
    attemptsRoot: path.join(root, "docs", "ops", "attempts", "p1-voicebox-canary"),
  };
}

export function loadP1CanaryAuthority(root, overrides = {}) {
  const paths = p1CanaryPaths(root);
  const reportBytes = overrides.reportBytes ?? fs.readFileSync(paths.report);
  const voiceBytes = overrides.voiceBytes ?? fs.readFileSync(paths.voice);
  const castingBytes = overrides.castingBytes ?? fs.readFileSync(paths.casting);
  const report = overrides.report ?? JSON.parse(reportBytes.toString("utf8").replace(/^\uFEFF/u, ""));
  const voice = overrides.voice ?? JSON.parse(voiceBytes.toString("utf8").replace(/^\uFEFF/u, ""));
  const casting = overrides.casting ?? JSON.parse(castingBytes.toString("utf8").replace(/^\uFEFF/u, ""));

  assertP1Canary(report.schema === "donggrol.apr031.p1_voicebox_two_line_canary.v1", "technical_report_schema_drift");
  assertP1Canary(report.pass === true && report.state === "technical_pass_human_review_pending" && report.repo_import_performed === true, "technical_canary_authority_not_ready");
  assertP1Canary(report.model_id === P1_CANARY_MODEL_ID && report.model_revision === P1_CANARY_MODEL_REVISION && report.dtype === P1_CANARY_DTYPE, "technical_model_revision_or_dtype_drift");
  assertP1Canary(voice.schema === "donggrol.voice_profile_manifest.v1" && voice.anchor_count === 54, "voice_manifest_contract_drift");
  assertP1Canary(voice.tool_contract?.model_id === P1_CANARY_MODEL_ID && voice.tool_contract?.model_revision === P1_CANARY_MODEL_REVISION, "voice_manifest_model_contract_drift");
  assertP1Canary(casting.schema === "donggrol.voicebox.casting_candidates.v1" && casting.model_id === P1_CANARY_MODEL_ID && casting.model_revision === P1_CANARY_MODEL_REVISION, "casting_manifest_model_contract_drift");
  assertP1Canary(report.source_manifest_sha256 === sha256Bytes(voiceBytes), "source_manifest_sha256_drift");
  assertP1Canary(report.casting_manifest_sha256 === sha256Bytes(castingBytes), "casting_manifest_sha256_drift");
  assertP1Canary(Array.isArray(report.rows) && report.rows.length === P1_CANARY_IDS.length, "technical_canary_row_count_drift");

  const voiceById = new Map(voice.anchors.map((row) => [row.anchor_id, row]));
  const rows = report.rows.map((row, index) => {
    const expectedId = P1_CANARY_IDS[index];
    const anchor = voiceById.get(expectedId);
    assertP1Canary(row.anchor_id === expectedId && row.sequence === index + 1, `technical_canary_identity_drift:${expectedId}`);
    assertP1Canary(anchor?.part_id === "P1" && anchor.anchor_id === expectedId, `current_voice_anchor_missing:${expectedId}`);
    assertP1Canary(row.chapter_id === anchor.chapter_id && row.speaker_id === anchor.speaker_id && row.speaker_label === anchor.speaker_label && row.text === anchor.text, `current_voice_anchor_content_drift:${expectedId}`);
    assertP1Canary(row.text_sha256 === sha256Bytes(Buffer.from(anchor.text, "utf8")), `current_voice_anchor_text_hash_drift:${expectedId}`);
    const presetVoiceId = expectedCasting(casting, anchor.speaker_id);
    assertP1Canary(typeof presetVoiceId === "string" && row.preset_voice_id === presetVoiceId, `current_casting_preset_drift:${expectedId}`);
    assertP1Canary(typeof row.repo_file?.path === "string" && !path.isAbsolute(row.repo_file.path), `technical_report_path_invalid:${expectedId}`);
    const file = path.resolve(root, ...row.repo_file.path.split("/"));
    assertP1Canary(isInside(paths.canaryRoot, file), `technical_report_path_escape:${expectedId}`);
    assertP1Canary(fs.existsSync(file) && fs.statSync(file).isFile(), `canary_wav_missing:${expectedId}`);
    const bytes = fs.readFileSync(file);
    const technical = auditPcm16File(file, { bytes: row.repo_file.bytes, sha256: row.repo_file.sha256 });
    assertP1Canary(technical.pass === true, `canary_wav_technical_or_hash_drift:${expectedId}`);
    return {
      sequence: index + 1,
      anchor_id: expectedId,
      chapter_id: anchor.chapter_id,
      speaker_id: anchor.speaker_id,
      speaker_label: anchor.speaker_label,
      preset_voice_id: presetVoiceId,
      text: anchor.text,
      text_sha256: row.text_sha256,
      repo_file: row.repo_file.path,
      expected_bytes: bytes.length,
      expected_sha256: sha256Bytes(bytes),
      expected_duration_seconds: technical.metrics.duration_seconds,
    };
  });

  return {
    paths,
    report,
    voice,
    casting,
    rows,
    reportBytes,
    voiceBytes,
    castingBytes,
    report_sha256: sha256Bytes(reportBytes),
    source_manifest_sha256: sha256Bytes(voiceBytes),
    casting_manifest_sha256: sha256Bytes(castingBytes),
  };
}

export function loadP1CanarySession(root, file = p1CanaryPaths(root).session, { enforceExpiry = true } = {}) {
  assertP1Canary(fs.existsSync(file) && fs.statSync(file).isFile(), "playback_session_authority_missing");
  const bytes = fs.readFileSync(file);
  const session = JSON.parse(bytes.toString("utf8").replace(/^\uFEFF/u, ""));
  assertP1Canary(session.schema === P1_CANARY_SESSION_SCHEMA, "playback_session_schema_drift");
  assertP1Canary(safeId.test(String(session.capture_session_id ?? "")), "capture_session_id_invalid");
  assertP1Canary(/^[a-f0-9]{32}$/u.test(String(session.challenge_nonce ?? "")), "playback_challenge_nonce_invalid");
  assertP1Canary(isIso(session.issued_at) && isIso(session.expires_at) && Date.parse(session.issued_at) < Date.parse(session.expires_at), "playback_session_timestamps_invalid");
  if (enforceExpiry) assertP1Canary(Date.now() <= Date.parse(session.expires_at), "playback_session_expired");
  assertP1Canary(session.release_go_allowed === false && session.human_listening_approved === false, "playback_session_cannot_self_approve");
  return { session, bytes, sha256: sha256Bytes(bytes), file };
}

function validatePlaybackEvents(row, expected, started, completed) {
  assertP1Canary(Array.isArray(row.playback_events) && row.playback_events.length >= 4, `${expected.anchor_id}:playback_event_log_missing`);
  let active = false;
  let previous = null;
  let coverage = 0;
  let ended = false;
  for (const [index, event] of row.playback_events.entries()) {
    assertP1Canary(event.sequence === index + 1 && event.anchor_id === expected.anchor_id, `${expected.anchor_id}:playback_event_identity_drift`);
    assertP1Canary(allowedEvents.has(event.type), `${expected.anchor_id}:playback_event_type_rejected`);
    assertP1Canary(Number.isFinite(event.wall_time_ms) && event.wall_time_ms >= started && event.wall_time_ms <= completed + 1000, `${expected.anchor_id}:playback_event_wall_time_invalid`);
    assertP1Canary(Number.isFinite(event.media_time_seconds) && event.media_time_seconds >= 0 && event.media_time_seconds <= expected.expected_duration_seconds + 0.35, `${expected.anchor_id}:playback_event_media_time_invalid`);
    assertP1Canary(event.playback_rate === 1, `${expected.anchor_id}:playback_rate_must_be_one`);
    if (previous) {
      assertP1Canary(event.wall_time_ms >= previous.wall_time_ms, `${expected.anchor_id}:playback_event_wall_clock_reversed`);
      const mediaDelta = event.media_time_seconds - previous.media_time_seconds;
      const wallDelta = (event.wall_time_ms - previous.wall_time_ms) / 1000;
      assertP1Canary(mediaDelta >= -0.08, `${expected.anchor_id}:seek_or_rewind_detected`);
      if (active && ["timeupdate", "pause", "ended"].includes(event.type)) {
        assertP1Canary(mediaDelta <= wallDelta * 1.35 + 0.35, `${expected.anchor_id}:seek_to_end_or_rate_jump_detected`);
        coverage += Math.max(0, mediaDelta);
      }
    }
    if (event.type === "play") active = true;
    if (event.type === "pause") active = false;
    if (event.type === "ended") {
      ended = true;
      active = false;
      assertP1Canary(event.media_time_seconds >= expected.expected_duration_seconds - 0.35, `${expected.anchor_id}:ended_before_full_length`);
    }
    previous = event;
  }
  assertP1Canary(ended && coverage >= expected.expected_duration_seconds - 0.6, `${expected.anchor_id}:continuous_playback_coverage_short`);
  return Number(coverage.toFixed(3));
}

export function validateP1CanaryReview(review, authority, sessionAuthority, options = {}) {
  const allowSelfTestFixture = options.allowSelfTestFixture === true;
  assertP1Canary(review.schema === P1_CANARY_REVIEW_SCHEMA, "review_schema_mismatch");
  assertP1Canary(review.template_only === false && review.actual_human_session_attested === true, "actual_human_listening_attestation_required");
  assertP1Canary(review.self_test_fixture !== true || allowSelfTestFixture, "self_test_fixture_cannot_be_imported");
  assertP1Canary(safeId.test(String(review.evidence_id ?? "")), "evidence_id_invalid");
  assertP1Canary(safeId.test(String(review.reviewer_id ?? "")) && !placeholderId.test(review.reviewer_id), "reviewer_id_missing_or_placeholder");
  assertP1Canary(review.reviewer_id !== review.evidence_id, "reviewer_id_must_not_equal_evidence_id");
  assertP1Canary(typeof review.listening_device === "string" && review.listening_device.trim().length >= 12, "actual_listening_device_required");
  assertP1Canary(isIso(review.session_started_at) && isIso(review.session_completed_at), "listening_timestamps_invalid");
  const started = Date.parse(review.session_started_at);
  const completed = Date.parse(review.session_completed_at);
  assertP1Canary(started <= completed && completed <= Date.now() + 5 * 60 * 1000, "listening_timestamps_implausible");
  assertP1Canary(started >= Date.parse(sessionAuthority.session.issued_at) - 1000 && completed <= Date.parse(sessionAuthority.session.expires_at), "review_outside_issued_playback_session");
  assertP1Canary(review.capture_session_id === sessionAuthority.session.capture_session_id && review.challenge_nonce === sessionAuthority.session.challenge_nonce, "playback_session_challenge_mismatch");
  assertP1Canary(review.playback_session_authority_sha256 === sessionAuthority.sha256, "playback_session_authority_hash_drift");
  assertP1Canary(review.source_report_sha256 === authority.report_sha256 && review.source_manifest_sha256 === authority.source_manifest_sha256 && review.casting_manifest_sha256 === authority.casting_manifest_sha256, "voice_or_casting_authority_drift");
  assertP1Canary(Array.isArray(review.rows) && review.rows.length === authority.rows.length, "review_row_count_drift");
  const noteKeys = [];
  let minimumSeconds = 0;
  const normalizedEvents = [];
  for (const [index, expected] of authority.rows.entries()) {
    const row = review.rows[index];
    for (const key of ["sequence", "anchor_id", "chapter_id", "speaker_id", "speaker_label", "preset_voice_id", "text_sha256", "repo_file", "expected_bytes", "expected_sha256"]) {
      assertP1Canary(row?.[key] === expected[key], `${expected.anchor_id}:identity_drift:${key}`);
    }
    assertP1Canary(Math.abs(Number(row.expected_duration_seconds) - expected.expected_duration_seconds) <= 0.02, `${expected.anchor_id}:duration_identity_drift`);
    const observedCoverage = validatePlaybackEvents(row, expected, started, completed);
    assertP1Canary(Math.abs(Number(row.covered_playback_seconds) - observedCoverage) <= 0.25, `${expected.anchor_id}:aggregate_playback_coverage_unbound`);
    assertP1Canary(row.ended_observed === true && row.full_playback_completed === true, `${expected.anchor_id}:ended_or_full_playback_missing`);
    assertP1Canary(row.korean_pronunciation === "pass" && row.emotion_fit === "pass" && row.role_conflict === "none", `${expected.anchor_id}:pronunciation_emotion_or_role_not_approved`);
    assertP1Canary(row.critical_defect_count === 0, `${expected.anchor_id}:critical_defect_present`);
    assertP1Canary(notesGood(row.critical_defect_notes, 12) && notesGood(row.scene_fit_notes) && notesGood(row.casting_notes), `${expected.anchor_id}:notes_missing_or_generic`);
    assertP1Canary(row.decision === "keep", `${expected.anchor_id}:regeneration_required`);
    noteKeys.push(noteKey(row));
    minimumSeconds += expected.expected_duration_seconds;
    normalizedEvents.push(...row.playback_events);
  }
  assertP1Canary(new Set(noteKeys).size === noteKeys.length && similarity(noteKeys[0], noteKeys[1]) < 0.88, "row_notes_duplicate_or_near_duplicate");
  assertP1Canary((completed - started) / 1000 >= minimumSeconds - 1, "session_wall_clock_shorter_than_full_files");
  assertP1Canary(review.playback_event_log_sha256 === sha256Bytes(Buffer.from(JSON.stringify(normalizedEvents), "utf8")), "playback_event_log_hash_mismatch");
  assertP1Canary(review.human_listening_approved === false && review.casting_approved === false && review.p1_batch_14_allowed === false && review.release_approved === false && review.release_go_allowed === false, "operator_export_cannot_self_promote_protected_state");
  return { playback_event_log_sha256: review.playback_event_log_sha256, observed_rows: authority.rows.length };
}

export function validateP1CanaryAcceptanceArtifacts(root, options = {}) {
  const authority = options.authority ?? loadP1CanaryAuthority(root);
  const paths = authority.paths;
  const statusPath = options.statusPath ?? path.join(root, "docs", "ops", "APR031_P1_VOICEBOX_CANARY_LISTENING_STATUS.json");
  if (!fs.existsSync(statusPath)) return null;
  const statusBytes = fs.readFileSync(statusPath);
  const status = JSON.parse(statusBytes.toString("utf8").replace(/^\uFEFF/u, ""));
  assertP1Canary(safeId.test(String(status.evidence_id ?? "")), "acceptance_evidence_id_invalid");
  const attemptRoot = path.resolve(paths.attemptsRoot, status.evidence_id);
  assertP1Canary(isInside(paths.attemptsRoot, attemptRoot), "acceptance_evidence_path_escape");
  const acceptancePath = path.join(attemptRoot, "acceptance-audit.json");
  const operatorExportPath = path.join(attemptRoot, "operator-export.json");
  const sessionPath = path.join(attemptRoot, "playback-session-authority.json");
  for (const file of [acceptancePath, operatorExportPath, sessionPath]) assertP1Canary(fs.existsSync(file) && fs.statSync(file).isFile(), `acceptance_artifact_missing:${path.basename(file)}`);
  const acceptanceBytes = fs.readFileSync(acceptancePath);
  const operatorBytes = fs.readFileSync(operatorExportPath);
  const review = JSON.parse(operatorBytes.toString("utf8").replace(/^\uFEFF/u, ""));
  const sessionAuthority = loadP1CanarySession(root, sessionPath, { enforceExpiry: false });
  validateP1CanaryAcceptanceRecord({ status, statusBytes, acceptanceBytes, operatorBytes, review, sessionAuthority, authority });
  return { authority, status, statusPath, statusBytes, attemptRoot, acceptancePath, operatorExportPath, sessionPath, operatorBytes, sessionAuthority };
}

export function validateP1CanaryAcceptanceRecord({ status, statusBytes, acceptanceBytes, operatorBytes, review, sessionAuthority, authority, allowSelfTestFixture = false }) {
  validateP1CanaryReview(review, authority, sessionAuthority, { allowSelfTestFixture });
  assertP1Canary(acceptanceBytes.equals(statusBytes), "status_and_acceptance_bytes_drift");
  assertP1Canary(status.schema === P1_CANARY_ACCEPTANCE_SCHEMA && status.pass === true, "acceptance_schema_or_pass_invalid");
  assertP1Canary(status.reviewer_id === review.reviewer_id && status.listening_device === review.listening_device && status.actual_human_session_attested === true, "acceptance_human_identity_or_attestation_drift");
  assertP1Canary(status.capture_session_id === review.capture_session_id && status.playback_session_authority_sha256 === sessionAuthority.sha256 && status.playback_event_log_sha256 === review.playback_event_log_sha256, "acceptance_playback_proof_drift");
  assertP1Canary(status.source_report_sha256 === authority.report_sha256 && status.source_manifest_sha256 === authority.source_manifest_sha256 && status.casting_manifest_sha256 === authority.casting_manifest_sha256, "acceptance_source_authority_drift");
  assertP1Canary(status.review_export_sha256 === sha256Bytes(operatorBytes), "acceptance_review_export_hash_drift");
  assertP1Canary(JSON.stringify(status.accepted_anchor_ids) === JSON.stringify(authority.rows.map((row) => row.anchor_id)), "acceptance_anchor_ids_drift");
  assertP1Canary(JSON.stringify(status.accepted_wav_sha256) === JSON.stringify(authority.rows.map((row) => row.expected_sha256)), "acceptance_wav_hashes_drift");
  assertP1Canary(Array.isArray(status.accepted_rows) && JSON.stringify(status.accepted_rows) === JSON.stringify(authority.rows.map((row) => ({ anchor_id: row.anchor_id, speaker_id: row.speaker_id, preset_voice_id: row.preset_voice_id, text_sha256: row.text_sha256, wav_sha256: row.expected_sha256 }))), "acceptance_rows_drift");
  assertP1Canary(status.human_listening_approved === true && status.casting_approved === true && status.p1_batch_14_allowed === true, "acceptance_downstream_gate_not_approved");
  assertP1Canary(status.release_approved === false && status.release_go_allowed === false, "canary_acceptance_cannot_approve_release");
  return true;
}
