import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(SCRIPT_DIR, "..");
const AUTHORITY_ROOT = "F:\\DonggriPlatform_Asset\\codex\\logs\\DonggrolGameBook\\20260729-wave12-closeout";
const AUTHORITY_MANIFEST = path.join(AUTHORITY_ROOT, "P4_SIX_LINE_CANARY_V1.json");
const AUTHORITY_MANIFEST_SHA256 = "245d4e69fbf018f41d8524686add4a4af3eeaff061058cd1f7daf86b1ac24b07";
const BLANK_TEMPLATE = path.join(ROOT, "docs", "ops", "P4_VOICEBOX_SIX_LINE_CANARY_LISTENING_EXPORT.template.json");
const DEFAULT_EXPORT_NAME = "P4_VOICEBOX_SIX_LINE_CANARY_LISTENING_EXPORT.json";
const EXPORT_SCHEMA = "donggrol.p4.voicebox_six_line_canary_listening_export.v1";
const REPORT_SCHEMA = "donggrol.p4.voicebox_six_line_canary_listening_import_check.v1";
const EXPECTED_ANCHORS = [
  "tts_w11_021_shin_dogyeom_entry",
  "tts_w11_022_mo_eunjae_registry",
  "tts_w11_023_moon_rahee_registry",
  "tts_w11_037_shin_dogyeom_route",
  "tts_w11_024_cha_munsik_entry",
  "tts_w11_038_yoon_haein_ch19_route"
];
const VALID_PRONUNCIATION = new Set(["pass", "review", "fail"]);
const VALID_EMOTION = new Set(["pass", "review", "fail"]);
const VALID_ROLE_CONFLICT = new Set(["none", "present"]);
const VALID_DECISIONS = new Set(["keep", "regen"]);
const ALLOWED_TOP_LEVEL_KEYS = new Set([
  "schema", "generated_at", "template_only", "use_as_proof", "import_performed", "import_allowed_by_this_packet",
  "source_authority", "operator", "row_count", "completed_playback_count", "completed_assessment_count",
  "all_six_full_playback_completed", "all_six_human_assessments_completed", "human_listening_completed",
  "human_listening_approved", "casting_approved", "release_approved", "next_batch_allowed", "rows", "safety_boundary"
]);
const ALLOWED_SOURCE_KEYS = new Set(["manifest_path", "manifest_sha256", "model_id", "model_revision", "dtype"]);
const ALLOWED_OPERATOR_KEYS = new Set(["reviewer_id", "listening_device", "session_started_at", "exported_at", "actual_human_session_attested"]);
const ALLOWED_ROW_KEYS = new Set([
  "sequence", "anchor_id", "chapter_id", "event_id", "speaker_id", "speaker_label", "preset_voice_id", "text", "text_sha256",
  "filename", "authority_file", "repo_file", "runtime_path", "expected_bytes", "expected_sha256", "expected_duration_seconds",
  "selected_file_bytes", "selected_file_sha256", "exact_bytes_match", "exact_sha256_match", "browser_duration_seconds",
  "duration_match", "covered_playback_seconds", "ended_observed", "full_playback_completed", "assessment",
  "assessment_completed", "evidence_asset_ids"
]);
const ALLOWED_ASSESSMENT_KEYS = new Set([
  "korean_pronunciation", "emotion_fit", "role_conflict", "critical_defect_count", "critical_defect_notes",
  "scene_fit_notes", "casting_notes", "decision"
]);
const ALLOWED_SAFETY_KEYS = new Set([
  "automatic_score_allowed", "automatic_human_approval_allowed", "automatic_casting_approval_allowed",
  "automatic_release_approval_allowed", "automatic_next_batch_allowed", "note"
]);
const GENERIC_NOTES = new Set([
  "ok",
  "good",
  "fine",
  "pass",
  "keep",
  "regen",
  "n a",
  "na",
  "none",
  "test",
  "testing",
  "placeholder",
  "todo",
  "좋음",
  "괜찮음",
  "문제 없음",
  "문제없음",
  "통과",
  "테스트",
  "없음"
]);
const PLACEHOLDER_ID = /^(?:anonymous|auto|automation|codex|agent|example|guest|none|null|operator|pending|placeholder|qa|sample|test|tester|unknown|미정|익명|자동|에이전트|테스트)$/iu;
const GENERIC_DEVICE = /^(?:device|earphones?|headphones?|phone|speaker|pc|mobile|기기|이어폰|헤드폰|휴대폰|스피커|노트북)$/iu;

function parseArgs(argv) {
  const args = { check: false, contract: false, input: "", selfTest: "" };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--check") {
      args.check = true;
      if (argv[index + 1] && !argv[index + 1].startsWith("--")) args.input = argv[++index];
    } else if (token === "--input") {
      args.input = argv[++index] ?? "";
    } else if (token === "--contract") {
      args.contract = true;
    } else if (token === "--self-test-all") {
      args.selfTest = "all";
    } else if (token.startsWith("--self-test-")) {
      args.selfTest = token.slice("--self-test-".length);
    } else {
      throw new Error(`Unknown argument: ${token}`);
    }
  }
  return args;
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/u, ""));
}

function sha256(buffer) {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

function round(value, digits = 3) {
  return Number(Number(value).toFixed(digits));
}

function normalizedPath(value) {
  return path.win32.normalize(String(value ?? "")).toLowerCase();
}

function repoRelative(file) {
  return path.relative(ROOT, file).replaceAll("\\", "/");
}

function parseWav(file) {
  const buffer = fs.readFileSync(file);
  if (buffer.length < 44 || buffer.toString("ascii", 0, 4) !== "RIFF" || buffer.toString("ascii", 8, 12) !== "WAVE") {
    return { pass: false, error: "not_riff_wave" };
  }
  let offset = 12;
  let format = null;
  let dataBytes = null;
  while (offset + 8 <= buffer.length) {
    const id = buffer.toString("ascii", offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4);
    const body = offset + 8;
    if (body + size > buffer.length) return { pass: false, error: `truncated_${id.trim() || "chunk"}` };
    if (id === "fmt " && size >= 16) {
      format = {
        audio_format: buffer.readUInt16LE(body),
        channels: buffer.readUInt16LE(body + 2),
        sample_rate_hz: buffer.readUInt32LE(body + 4),
        byte_rate: buffer.readUInt32LE(body + 8),
        block_align: buffer.readUInt16LE(body + 12),
        bits_per_sample: buffer.readUInt16LE(body + 14)
      };
    }
    if (id === "data") dataBytes = size;
    offset = body + size + (size % 2);
  }
  if (!format || dataBytes === null || format.byte_rate <= 0 || format.block_align <= 0) {
    return { pass: false, error: "missing_fmt_or_data" };
  }
  return {
    pass: true,
    file_bytes: buffer.length,
    data_bytes: dataBytes,
    samples: dataBytes / format.block_align,
    duration_seconds: round(dataBytes / format.byte_rate),
    ...format
  };
}

function addError(errors, code, detail, anchorId = null) {
  errors.push({ code, detail, ...(anchorId ? { anchor_id: anchorId } : {}) });
}

function withinRoot(root, candidate) {
  const relative = path.relative(root, candidate);
  return relative !== "" && !relative.startsWith("..") && !path.isAbsolute(relative);
}

function buildAuthority() {
  const errors = [];
  const manifestBytes = fs.readFileSync(AUTHORITY_MANIFEST);
  const manifestSha256 = sha256(manifestBytes);
  const manifest = JSON.parse(manifestBytes.toString("utf8").replace(/^\uFEFF/u, ""));
  if (manifestSha256 !== AUTHORITY_MANIFEST_SHA256) {
    addError(errors, "authority_manifest_hash_mismatch", `expected ${AUTHORITY_MANIFEST_SHA256}, observed ${manifestSha256}`);
  }
  if (manifest.schema !== "donggrol.wave12.p4_six_line_voicebox_canary.v1" || manifest.pass !== true || manifest.state !== "technical_pass_human_review_pending") {
    addError(errors, "authority_manifest_state_invalid", "authority must remain technical_pass_human_review_pending");
  }
  if (manifest.generated_count !== 6 || !Array.isArray(manifest.generated) || manifest.generated.length !== 6) {
    addError(errors, "authority_row_count_invalid", "authority must contain exactly six generated rows");
  }
  if (manifest.human_listening_approved || manifest.casting_approved || manifest.release_ready || manifest.next_batch_allowed) {
    addError(errors, "authority_protected_state_true", "authority human/casting/release/next-batch state must remain false");
  }
  if (manifest.preset_reuse_is_intentional_and_requires_human_casting !== true) {
    addError(errors, "authority_casting_boundary_missing", "preset reuse must continue to require human casting");
  }

  const rows = (manifest.generated ?? []).map((entry) => {
    const authorityFile = path.resolve(AUTHORITY_ROOT, ...String(entry.attempt_file?.path ?? "").split("/"));
    const repoFile = path.resolve(ROOT, ...String(entry.repo_file?.path ?? "").split("/"));
    const authorityExists = withinRoot(AUTHORITY_ROOT, authorityFile) && fs.existsSync(authorityFile);
    const repoExists = withinRoot(ROOT, repoFile) && fs.existsSync(repoFile);
    const authorityBytes = authorityExists ? fs.readFileSync(authorityFile) : null;
    const repoBytes = repoExists ? fs.readFileSync(repoFile) : null;
    const wav = authorityExists ? parseWav(authorityFile) : { pass: false, error: "missing" };
    const observedSha256 = authorityBytes ? sha256(authorityBytes) : null;
    const repoSha256 = repoBytes ? sha256(repoBytes) : null;
    if (!authorityExists || authorityBytes.length !== entry.attempt_file?.bytes || observedSha256 !== entry.attempt_file?.sha256) {
      addError(errors, "authority_wav_mismatch", "F WAV bytes or SHA256 differ from authority manifest", entry.anchor_id);
    }
    if (!repoExists || repoBytes.length !== entry.repo_file?.bytes || repoSha256 !== entry.repo_file?.sha256) {
      addError(errors, "repo_wav_mismatch", "repo WAV bytes or SHA256 differ from authority manifest", entry.anchor_id);
    }
    if (!authorityBytes || !repoBytes || !authorityBytes.equals(repoBytes)) {
      addError(errors, "authority_repo_wav_not_exact", "F and repo WAV bytes are not identical", entry.anchor_id);
    }
    if (!wav.pass || wav.audio_format !== 1 || wav.channels !== 1 || wav.sample_rate_hz !== 24000 || wav.bits_per_sample !== 16 || wav.duration_seconds <= 0) {
      addError(errors, "authority_wav_format_invalid", "WAV must be PCM16 mono 24kHz with positive duration", entry.anchor_id);
    }
    if (sha256(Buffer.from(String(entry.text ?? ""), "utf8")) !== entry.text_sha256) {
      addError(errors, "authority_text_hash_mismatch", "locked Korean text SHA256 differs", entry.anchor_id);
    }
    return {
      sequence: entry.sequence,
      anchor_id: entry.anchor_id,
      part_id: entry.part_id,
      chapter_id: entry.chapter_id,
      event_id: entry.event_id,
      speaker_id: entry.speaker_id,
      speaker_label: entry.speaker_label,
      preset_voice_id: entry.preset_voice_id,
      text: entry.text,
      text_sha256: entry.text_sha256,
      filename: path.basename(authorityFile),
      authority_file: authorityFile,
      repo_file: repoRelative(repoFile),
      runtime_path: entry.runtime_path,
      expected_bytes: entry.attempt_file?.bytes,
      expected_sha256: entry.attempt_file?.sha256,
      expected_duration_seconds: wav.duration_seconds,
      wav
    };
  });
  if (rows.map((row) => row.anchor_id).join(",") !== EXPECTED_ANCHORS.join(",")) {
    addError(errors, "authority_anchor_order_mismatch", "authority anchor set or order differs from the frozen six-line contract");
  }
  return { errors, manifest, manifestBytes, manifestSha256, rows };
}

function noteKey(value) {
  return String(value ?? "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/gu, " ");
}

function noteQuality(value) {
  const raw = String(value ?? "").trim();
  const key = noteKey(raw);
  const signalLength = key.replaceAll(" ", "").length;
  return raw.length >= 12 && signalLength >= 10 && !GENERIC_NOTES.has(key) && /[\p{L}\p{N}]/u.test(raw);
}

function validIso(value) {
  return typeof value === "string" && value.trim() !== "" && Number.isFinite(Date.parse(value));
}

function rejectUnknownKeys(errors, object, allowed, code, label, anchorId = null) {
  if (!object || typeof object !== "object" || Array.isArray(object)) return;
  const unknown = Object.keys(object).filter((key) => !allowed.has(key));
  if (unknown.length > 0) addError(errors, code, `${label} contains unknown keys: ${unknown.join(", ")}`, anchorId);
}

function validateExport(data, authority) {
  const errors = [...authority.errors];
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    addError(errors, "export_not_object", "export must be a JSON object");
    return errors;
  }
  rejectUnknownKeys(errors, data, ALLOWED_TOP_LEVEL_KEYS, "export_unknown_top_level_key", "export");
  if (data.schema !== EXPORT_SCHEMA) addError(errors, "export_schema_mismatch", `expected ${EXPORT_SCHEMA}`);
  if (data.template_only !== false) addError(errors, "export_template_only", "operator export must set template_only=false");
  if (data.use_as_proof !== false || data.import_performed !== false || data.import_allowed_by_this_packet !== false) {
    addError(errors, "export_boundary_invalid", "export must remain non-proof and non-imported");
  }
  const source = data.source_authority ?? {};
  rejectUnknownKeys(errors, source, ALLOWED_SOURCE_KEYS, "export_unknown_source_key", "source_authority");
  if (normalizedPath(source.manifest_path) !== normalizedPath(AUTHORITY_MANIFEST)) {
    addError(errors, "export_authority_path_mismatch", "source authority manifest path differs");
  }
  if (source.manifest_sha256 !== AUTHORITY_MANIFEST_SHA256) {
    addError(errors, "export_authority_hash_mismatch", "source authority manifest SHA256 differs");
  }
  if (source.model_id !== authority.manifest.model_id || source.model_revision !== authority.manifest.model_revision || source.dtype !== authority.manifest.dtype) {
    addError(errors, "export_model_identity_mismatch", "model id, revision, or dtype differs from authority");
  }

  const operator = data.operator ?? {};
  rejectUnknownKeys(errors, operator, ALLOWED_OPERATOR_KEYS, "export_unknown_operator_key", "operator");
  const reviewerId = String(operator.reviewer_id ?? "").trim();
  const listeningDevice = String(operator.listening_device ?? "").trim();
  if (reviewerId.length < 3 || PLACEHOLDER_ID.test(reviewerId)) {
    addError(errors, "operator_identity_invalid", "reviewer_id must identify a real accountable operator");
  }
  if (listeningDevice.length < 6 || GENERIC_DEVICE.test(listeningDevice)) {
    addError(errors, "operator_device_invalid", "listening_device must name the actual device or model");
  }
  if (operator.actual_human_session_attested !== true) {
    addError(errors, "operator_attestation_missing", "actual_human_session_attested must be true");
  }
  const timestamps = [data.generated_at, operator.session_started_at, operator.exported_at];
  if (!timestamps.every(validIso)) {
    addError(errors, "operator_timestamps_invalid", "generated, session-start, and export timestamps must be valid ISO timestamps");
  } else {
    const startedAt = Date.parse(operator.session_started_at);
    const exportedAt = Date.parse(operator.exported_at);
    const generatedAt = Date.parse(data.generated_at);
    const totalDurationMs = authority.rows.reduce((sum, row) => sum + row.expected_duration_seconds, 0) * 1000;
    if (exportedAt < startedAt || generatedAt < startedAt || Math.abs(generatedAt - exportedAt) > 10_000) {
      addError(errors, "operator_timestamp_order_invalid", "session/export/generated timestamps are not chronologically consistent");
    }
    if (exportedAt - startedAt + 500 < totalDurationMs) {
      addError(errors, "operator_session_too_short", "session elapsed time is shorter than the six WAV durations");
    }
  }

  if (data.row_count !== 6 || data.completed_playback_count !== 6 || data.completed_assessment_count !== 6) {
    addError(errors, "export_completion_counts_invalid", "row, playback, and assessment counts must all equal six");
  }
  if (!data.all_six_full_playback_completed || !data.all_six_human_assessments_completed || !data.human_listening_completed) {
    addError(errors, "export_completion_flags_invalid", "all six playback and assessment completion flags must be true");
  }
  if (data.human_listening_approved || data.casting_approved || data.release_approved || data.next_batch_allowed) {
    addError(errors, "export_protected_state_true", "export cannot grant human, casting, release, or next-batch approval");
  }

  const rows = Array.isArray(data.rows) ? data.rows : [];
  if (rows.length !== 6) addError(errors, "export_row_count_invalid", "export must contain exactly six rows");
  const anchorIds = rows.map((row) => row?.anchor_id);
  if (new Set(anchorIds).size !== anchorIds.length) addError(errors, "export_duplicate_anchor", "duplicate anchor_id detected");
  if (anchorIds.join(",") !== EXPECTED_ANCHORS.join(",")) {
    addError(errors, "export_anchor_order_mismatch", "all six anchors must appear once in frozen order");
  }

  const notePairs = [];
  for (let index = 0; index < authority.rows.length; index += 1) {
    const expected = authority.rows[index];
    const row = rows[index];
    if (!row || typeof row !== "object") {
      addError(errors, "export_row_missing", `row ${index + 1} is missing`, expected.anchor_id);
      continue;
    }
    rejectUnknownKeys(errors, row, ALLOWED_ROW_KEYS, "export_unknown_row_key", "row", expected.anchor_id);
    const exactFields = [
      "sequence",
      "anchor_id",
      "chapter_id",
      "event_id",
      "speaker_id",
      "speaker_label",
      "preset_voice_id",
      "text",
      "text_sha256",
      "filename",
      "repo_file",
      "runtime_path",
      "expected_bytes",
      "expected_sha256"
    ];
    for (const field of exactFields) {
      if (row[field] !== expected[field]) addError(errors, "export_row_authority_mismatch", `${field} differs from authority`, expected.anchor_id);
    }
    if (normalizedPath(row.authority_file) !== normalizedPath(expected.authority_file)) {
      addError(errors, "export_row_authority_path_mismatch", "authority_file differs from frozen path", expected.anchor_id);
    }
    if (!Number.isFinite(Number(row.expected_duration_seconds)) || Math.abs(Number(row.expected_duration_seconds) - expected.expected_duration_seconds) > 0.001) {
      addError(errors, "export_row_expected_duration_mismatch", "expected duration differs from parsed authority WAV", expected.anchor_id);
    }
    if (row.selected_file_bytes !== expected.expected_bytes || row.selected_file_sha256 !== expected.expected_sha256 || row.exact_bytes_match !== true || row.exact_sha256_match !== true) {
      addError(errors, "export_selected_file_mismatch", "selected file bytes/SHA256 are not the exact authority WAV", expected.anchor_id);
    }
    const browserDuration = Number(row.browser_duration_seconds);
    if (!Number.isFinite(browserDuration) || Math.abs(browserDuration - expected.expected_duration_seconds) > 0.1 || row.duration_match !== true) {
      addError(errors, "export_browser_duration_mismatch", "browser duration does not match authority WAV", expected.anchor_id);
    }
    const covered = Number(row.covered_playback_seconds);
    if (!Number.isFinite(covered) || covered + 0.35 < expected.expected_duration_seconds || covered > expected.expected_duration_seconds + 0.5 || row.ended_observed !== true || row.full_playback_completed !== true) {
      addError(errors, "export_playback_incomplete", "full continuous playback coverage and ended observation are required", expected.anchor_id);
    }

    const assessment = row.assessment ?? {};
    rejectUnknownKeys(errors, assessment, ALLOWED_ASSESSMENT_KEYS, "export_unknown_assessment_key", "assessment", expected.anchor_id);
    if (!VALID_PRONUNCIATION.has(assessment.korean_pronunciation)) {
      addError(errors, "assessment_pronunciation_invalid", "Korean pronunciation must be pass, review, or fail", expected.anchor_id);
    }
    if (!VALID_EMOTION.has(assessment.emotion_fit)) {
      addError(errors, "assessment_emotion_invalid", "emotion fit must be pass, review, or fail", expected.anchor_id);
    }
    if (!VALID_ROLE_CONFLICT.has(assessment.role_conflict)) {
      addError(errors, "assessment_role_conflict_invalid", "role conflict must be none or present", expected.anchor_id);
    }
    const defectCount = assessment.critical_defect_count;
    if (!Number.isInteger(defectCount) || defectCount < 0) {
      addError(errors, "assessment_defect_count_invalid", "critical defect count must be a non-negative integer", expected.anchor_id);
    }
    if (!VALID_DECISIONS.has(assessment.decision)) {
      addError(errors, "assessment_decision_invalid", "decision must be keep or regen", expected.anchor_id);
    }
    if (!noteQuality(assessment.scene_fit_notes) || !noteQuality(assessment.casting_notes)) {
      addError(errors, "assessment_notes_too_thin", "scene and casting notes must be specific and at least 12 characters", expected.anchor_id);
    }
    if (defectCount > 0 && !noteQuality(assessment.critical_defect_notes)) {
      addError(errors, "assessment_critical_notes_missing", "critical defects require a specific note", expected.anchor_id);
    }
    const rejectionSignal = assessment.korean_pronunciation === "fail"
      || assessment.emotion_fit === "fail"
      || assessment.role_conflict === "present"
      || defectCount > 0;
    if (rejectionSignal && assessment.decision !== "regen") {
      addError(errors, "assessment_decision_inconsistent", "fail/conflict/critical-defect rows must choose regen", expected.anchor_id);
    }
    if (row.assessment_completed !== true) {
      addError(errors, "assessment_completion_missing", "assessment_completed must be true", expected.anchor_id);
    }
    if (!Array.isArray(row.evidence_asset_ids) || row.evidence_asset_ids.length !== 0) {
      addError(errors, "export_untrusted_evidence_assets", "guarded console export must not inject evidence asset ids", expected.anchor_id);
    }
    notePairs.push(`${noteKey(assessment.scene_fit_notes)}|${noteKey(assessment.casting_notes)}`);
  }
  const noteCounts = new Map();
  for (const key of notePairs.filter(Boolean)) noteCounts.set(key, (noteCounts.get(key) ?? 0) + 1);
  if ([...noteCounts.values()].some((count) => count > 1)) {
    addError(errors, "assessment_duplicate_notes", "row-specific scene/casting notes cannot be duplicated");
  }

  const safety = data.safety_boundary ?? {};
  rejectUnknownKeys(errors, safety, ALLOWED_SAFETY_KEYS, "export_unknown_safety_key", "safety_boundary");
  const automaticKeys = [
    "automatic_score_allowed",
    "automatic_human_approval_allowed",
    "automatic_casting_approval_allowed",
    "automatic_release_approval_allowed",
    "automatic_next_batch_allowed"
  ];
  if (automaticKeys.some((key) => safety[key] !== false)) {
    addError(errors, "export_safety_boundary_invalid", "all automatic approval and next-batch fields must remain false");
  }
  return errors;
}

function reportFor({ mode, inputPath = null, inputBytes = null, authority, errors }) {
  return {
    schema: REPORT_SCHEMA,
    checked_at: new Date().toISOString(),
    mode,
    pass: errors.length === 0,
    status: errors.length === 0 ? "observation_export_validated_no_state_transition" : "failed_closed",
    input: inputPath ? {
      path: inputPath,
      bytes: inputBytes?.length ?? 0,
      sha256: inputBytes ? sha256(inputBytes) : null
    } : null,
    authority: {
      manifest_path: AUTHORITY_MANIFEST,
      manifest_sha256: authority.manifestSha256,
      row_count: authority.rows.length,
      total_duration_seconds: round(authority.rows.reduce((sum, row) => sum + row.expected_duration_seconds, 0)),
      exact_technical_wavs: authority.errors.length === 0
    },
    protected_state: {
      import_performed: false,
      human_listening_approved: false,
      casting_approved: false,
      release_approved: false,
      next_batch_allowed: false
    },
    errors
  };
}

function makeValidFixture() {
  const fixture = readJson(BLANK_TEMPLATE);
  fixture.generated_at = "2026-08-01T12:02:00.000Z";
  fixture.template_only = false;
  fixture.operator = {
    reviewer_id: "human-reviewer-001",
    listening_device: "Sony MDR-7506 wired headphones",
    session_started_at: "2026-08-01T12:00:00.000Z",
    exported_at: "2026-08-01T12:02:00.000Z",
    actual_human_session_attested: true
  };
  fixture.completed_playback_count = 6;
  fixture.completed_assessment_count = 6;
  fixture.all_six_full_playback_completed = true;
  fixture.all_six_human_assessments_completed = true;
  fixture.human_listening_completed = true;
  fixture.rows = fixture.rows.map((row, index) => ({
    ...row,
    selected_file_bytes: row.expected_bytes,
    selected_file_sha256: row.expected_sha256,
    exact_bytes_match: true,
    exact_sha256_match: true,
    browser_duration_seconds: row.expected_duration_seconds,
    duration_match: true,
    covered_playback_seconds: row.expected_duration_seconds,
    ended_observed: true,
    full_playback_completed: true,
    assessment: {
      korean_pronunciation: "pass",
      emotion_fit: "pass",
      role_conflict: "none",
      critical_defect_count: 0,
      critical_defect_notes: "",
      scene_fit_notes: `${index + 1}번 장면의 문장 종결과 감정 압력을 전 구간 확인함`,
      casting_notes: `${row.speaker_label} 화자의 프리셋 음색과 역할 구분을 전 구간 확인함`,
      decision: "keep"
    },
    assessment_completed: true,
    evidence_asset_ids: []
  }));
  return fixture;
}

const SELF_TESTS = {
  "authority-hash": {
    expected: "export_authority_hash_mismatch",
    mutate: (fixture) => { fixture.source_authority.manifest_sha256 = "0".repeat(64); }
  },
  "missing-row": {
    expected: "export_row_count_invalid",
    mutate: (fixture) => { fixture.rows.pop(); }
  },
  "row-order": {
    expected: "export_anchor_order_mismatch",
    mutate: (fixture) => { [fixture.rows[0], fixture.rows[1]] = [fixture.rows[1], fixture.rows[0]]; }
  },
  "selected-hash": {
    expected: "export_selected_file_mismatch",
    mutate: (fixture) => { fixture.rows[0].selected_file_sha256 = "0".repeat(64); }
  },
  "partial-playback": {
    expected: "export_playback_incomplete",
    mutate: (fixture) => { fixture.rows[0].covered_playback_seconds = 1; }
  },
  "placeholder-operator": {
    expected: "operator_identity_invalid",
    mutate: (fixture) => { fixture.operator.reviewer_id = "test"; }
  },
  "generic-device": {
    expected: "operator_device_invalid",
    mutate: (fixture) => { fixture.operator.listening_device = "headphones"; }
  },
  "missing-attestation": {
    expected: "operator_attestation_missing",
    mutate: (fixture) => { fixture.operator.actual_human_session_attested = false; }
  },
  "short-session": {
    expected: "operator_session_too_short",
    mutate: (fixture) => { fixture.operator.exported_at = "2026-08-01T12:00:10.000Z"; fixture.generated_at = fixture.operator.exported_at; }
  },
  "thin-notes": {
    expected: "assessment_notes_too_thin",
    mutate: (fixture) => { fixture.rows[0].assessment.scene_fit_notes = "ok"; }
  },
  "duplicate-notes": {
    expected: "assessment_duplicate_notes",
    mutate: (fixture) => {
      const scene = "모든 행에 똑같이 복제된 장면 적합성 확인 메모입니다";
      const casting = "모든 행에 똑같이 복제된 캐스팅 적합성 확인 메모입니다";
      fixture.rows.forEach((row) => { row.assessment.scene_fit_notes = scene; row.assessment.casting_notes = casting; });
    }
  },
  "inconsistent-decision": {
    expected: "assessment_decision_inconsistent",
    mutate: (fixture) => { fixture.rows[0].assessment.role_conflict = "present"; fixture.rows[0].assessment.decision = "keep"; }
  },
  "false-approval": {
    expected: "export_protected_state_true",
    mutate: (fixture) => { fixture.human_listening_approved = true; fixture.next_batch_allowed = true; }
  },
  "forged-go-key": {
    expected: "export_unknown_top_level_key",
    mutate: (fixture) => { fixture.public_go_allowed = true; }
  }
};

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function runSelfTests(authority, requested) {
  const validFixture = makeValidFixture();
  const validErrors = validateExport(validFixture, authority);
  const results = [{ name: "valid", expected: "accept", pass: validErrors.length === 0, errors: validErrors }];
  const names = requested === "all" ? Object.keys(SELF_TESTS) : requested === "valid" ? [] : [requested];
  for (const name of names) {
    const definition = SELF_TESTS[name];
    if (!definition) throw new Error(`Unknown self-test: ${name}`);
    const fixture = clone(validFixture);
    definition.mutate(fixture);
    const errors = validateExport(fixture, authority);
    results.push({
      name,
      expected: definition.expected,
      pass: errors.some((error) => error.code === definition.expected),
      observed_codes: [...new Set(errors.map((error) => error.code))]
    });
  }
  const pass = results.every((result) => result.pass);
  console.log(JSON.stringify({ schema: `${REPORT_SCHEMA}.self_test`, pass, results }, null, 2));
  if (!pass) process.exitCode = 1;
}

function contract() {
  return {
    schema: "donggrol.p4.voicebox_six_line_canary_listening_importer_contract.v1",
    check_command: `node scripts/import-p4-voicebox-six-line-listening-export.mjs --check --input "${path.join(os.homedir(), "Downloads", DEFAULT_EXPORT_NAME)}"`,
    default_input: path.join(os.homedir(), "Downloads", DEFAULT_EXPORT_NAME),
    input_schema: EXPORT_SCHEMA,
    exact_authority_manifest: AUTHORITY_MANIFEST,
    exact_authority_sha256: AUTHORITY_MANIFEST_SHA256,
    required_rows: EXPECTED_ANCHORS,
    behavior: "read-only validation; emits a report to stdout and writes no evidence or state",
    protected_state: "human, casting, release, import, and next-batch approval always remain false",
    self_test_command: "node scripts/import-p4-voicebox-six-line-listening-export.mjs --self-test-all"
  };
}

function resolveInput(value) {
  if (!value) return path.join(os.homedir(), "Downloads", DEFAULT_EXPORT_NAME);
  return path.isAbsolute(value) ? value : path.resolve(ROOT, value);
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.contract) {
    console.log(JSON.stringify(contract(), null, 2));
    return;
  }
  const authority = buildAuthority();
  if (args.selfTest) {
    runSelfTests(authority, args.selfTest);
    return;
  }
  if (!args.check) throw new Error("Use --check [path], --contract, or --self-test-all. This tool never performs a state transition.");
  const inputPath = resolveInput(args.input);
  let inputBytes = null;
  let data = null;
  const readErrors = [];
  try {
    inputBytes = fs.readFileSync(inputPath);
    data = JSON.parse(inputBytes.toString("utf8").replace(/^\uFEFF/u, ""));
  } catch (error) {
    addError(readErrors, "input_read_failed", error instanceof Error ? error.message : String(error));
  }
  const errors = data ? validateExport(data, authority) : [...authority.errors, ...readErrors];
  const report = reportFor({ mode: "check", inputPath, inputBytes, authority, errors });
  console.log(JSON.stringify(report, null, 2));
  if (!report.pass) process.exitCode = 1;
}

try {
  main();
} catch (error) {
  console.error(`[p4-six-line-listening-import] ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
