import crypto from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";

export const CHALLENGE_SCHEMA = "donggrol.part1.manual_session_challenge.v1";
export const CHALLENGE_EVIDENCE_SCHEMA = "donggrol.part1.manual_session_challenge_evidence.v1";
export const CHALLENGE_JSON = "docs/ops/PART1_MANUAL_SESSION_CHALLENGE.json";
export const CHALLENGE_MD = "docs/ops/PART1_MANUAL_SESSION_CHALLENGE.md";

export async function readJsonOrNull(root, relativePath) {
  try {
    const text = await readFile(path.join(root, relativePath), "utf8");
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch {
    return null;
  }
}

export function stableJson(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  return `{${Object.keys(value)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${stableJson(value[key])}`)
    .join(",")}}`;
}

export function sha256Text(value) {
  return crypto.createHash("sha256").update(String(value ?? "")).digest("hex");
}

function stableManualPacketFingerprint(packet) {
  const source = packet?.source_fingerprint ?? {};
  const ttsLines = Array.isArray(packet?.tts_lines)
    ? packet.tts_lines.map((line) => ({
        no: line.no ?? null,
        event_id: line.event_id ?? "",
        runtime_event_id: line.runtime_event_id ?? "",
        chapter_id: line.chapter_id ?? "",
        relative_path: line.relative_path ?? "",
        browser_path: line.browser_path ?? "",
        duration_seconds: line.duration_seconds ?? null,
        avg_bitrate_kbps: line.avg_bitrate_kbps ?? null,
      }))
    : [];
  const ttsSummary = packet?.tts_summary
    ? {
        total: Number(packet.tts_summary.total ?? 0),
        exists: Number(packet.tts_summary.exists ?? 0),
        pass: Number(packet.tts_summary.pass ?? 0),
        fail: Number(packet.tts_summary.fail ?? 0),
        missing: Number(packet.tts_summary.missing ?? 0),
        human_listening_required: Number(packet.tts_summary.human_listening_required ?? 0),
        total_duration_seconds: Number(packet.tts_summary.total_duration_seconds ?? 0),
      }
    : null;
  return {
    tts_text_lock_sha256: source.tts_text_lock_sha256 ?? null,
    tts_summary: ttsSummary,
    tts_line_hash: sha256Text(stableJson(ttsLines)),
    public_test_ready: packet?.public_test_ready === true,
    goal_achieved: packet?.goal_achieved === true,
  };
}

export function buildChallengeSourceFingerprint({ packet, comparison, scorecard }) {
  const ttsLines = Array.isArray(comparison?.lines)
    ? comparison.lines.map((line) => ({
        runtime_event_id: line.runtime_event_id ?? line.event_id ?? "",
        runtime_sha256: line.runtime?.sha256 ?? "",
        chatterbox_sha256: line.chatterbox?.sha256 ?? "",
      }))
    : [];
  const scoreItems = Array.isArray(scorecard?.items)
    ? scorecard.items.map((item) => ({
        id: item.id,
        floor_proven: item.floor_proven === true,
        score: item.score ?? item.points ?? null,
      }))
    : [];
  return {
    manual_packet_schema: packet?.schema ?? null,
    manual_packet_source_fingerprint: stableManualPacketFingerprint(packet),
    tts_runtime_audio_set_fingerprint:
      comparison?.runtime_audio_set_fingerprint ?? comparison?.source_artifacts?.runtime_audio_set_fingerprint ?? null,
    tts_line_hash: sha256Text(stableJson(ttsLines)),
    scorecard_total: Number(scorecard?.conservative_total ?? 0),
    scorecard_item_count: Number(scorecard?.item_count ?? scoreItems.length),
    scorecard_floor_proven: Number(scorecard?.items_floor_proven ?? 0),
    scorecard_pending_ids: scoreItems.filter((item) => item.floor_proven !== true).map((item) => item.id),
  };
}

export function buildManualSessionChallenge({ packet, comparison, scorecard, generatedAt = new Date().toISOString() }) {
  const sourceFingerprint = buildChallengeSourceFingerprint({ packet, comparison, scorecard });
  const challengeSourceHash = sha256Text(stableJson(sourceFingerprint));
  const challengeNonce = challengeSourceHash.slice(0, 16).toUpperCase();
  const challengePhrase = `DGB-P1-${challengeNonce}`;
  return {
    schema: CHALLENGE_SCHEMA,
    generated_at: generatedAt,
    challenge_scope: "part1-950-manual-evidence-session",
    challenge_packet: CHALLENGE_JSON,
    challenge_nonce: challengeNonce,
    challenge_phrase: challengePhrase,
    challenge_source_hash: challengeSourceHash,
    challenge_source_fingerprint: sourceFingerprint,
    required_visible_capture_text: challengePhrase,
    required_evidence_fields: [
      "manual_session_challenge.challenge_packet",
      "manual_session_challenge.challenge_nonce",
      "manual_session_challenge.challenge_phrase",
      "manual_session_challenge.challenge_source_hash",
      "manual_session_challenge.operator_ack",
      "manual_session_challenge.visible_in_screenshot_or_video",
      "manual_session_challenge.mobile_capture_note",
    ],
    instructions: [
      "Write or display the challenge phrase on the physical mobile capture surface before the first-three-minute run.",
      "Keep the same phrase visible in at least one screenshot or video proof asset.",
      "Copy the same nonce, phrase, and source hash into PART1_MANUAL_EVIDENCE_FILLED.json.",
      "Do not treat this challenge as proof by itself; it only binds JSON, notes, and capture assets to the same manual session.",
    ],
    public_go_allowed: false,
    manual_score_autofill_allowed: false,
  };
}

export async function readCurrentChallengeInputs(root) {
  const [packet, comparison, scorecard] = await Promise.all([
    readJsonOrNull(root, "docs/ops/PART1_MANUAL_EVIDENCE_PACKET.json"),
    readJsonOrNull(root, "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.json"),
    readJsonOrNull(root, "docs/ops/PART1_950_SCORECARD_AUDIT.json"),
  ]);
  return { packet, comparison, scorecard };
}

export async function buildCurrentManualSessionChallenge(root, options = {}) {
  const inputs = await readCurrentChallengeInputs(root);
  return buildManualSessionChallenge({ ...inputs, generatedAt: options.generatedAt ?? new Date().toISOString() });
}

export function validateManualSessionChallenge(challenge, expectedChallenge) {
  const blockers = [];
  const warnings = [];
  if (challenge?.schema !== CHALLENGE_SCHEMA) blockers.push("challenge schema mismatch");
  if (challenge?.challenge_packet !== CHALLENGE_JSON) blockers.push("challenge packet path mismatch");
  if (!/^[A-F0-9]{16}$/u.test(String(challenge?.challenge_nonce ?? ""))) blockers.push("challenge nonce must be 16 uppercase hex characters");
  if (challenge?.challenge_phrase !== `DGB-P1-${challenge?.challenge_nonce ?? ""}`) blockers.push("challenge phrase must match nonce");
  if (!/^[a-f0-9]{64}$/u.test(String(challenge?.challenge_source_hash ?? ""))) blockers.push("challenge source hash must be SHA-256 hex");
  if (challenge?.public_go_allowed !== false) blockers.push("challenge must keep public_go_allowed=false");
  if (challenge?.manual_score_autofill_allowed !== false) blockers.push("challenge must keep manual_score_autofill_allowed=false");
  if (expectedChallenge) {
    if (challenge?.challenge_nonce !== expectedChallenge.challenge_nonce) blockers.push("challenge nonce is stale for current source artifacts");
    if (challenge?.challenge_phrase !== expectedChallenge.challenge_phrase) blockers.push("challenge phrase is stale for current source artifacts");
    if (challenge?.challenge_source_hash !== expectedChallenge.challenge_source_hash) blockers.push("challenge source hash is stale for current source artifacts");
  }
  if (!Array.isArray(challenge?.instructions) || challenge.instructions.length < 3) {
    warnings.push("challenge instructions are thin");
  }
  return {
    schema: "donggrol.part1.manual_session_challenge_audit_result.v1",
    pass: blockers.length === 0,
    status: blockers.length === 0 ? "current" : "stale_or_invalid",
    blockers,
    warnings,
  };
}

export function evaluateManualSessionChallengeEvidence(evidence, challenge, options = {}) {
  const session = evidence?.manual_session_challenge ?? {};
  const requireChallenge = options.requireChallenge === true || evidence?.public_test_ready === true;
  const blockers = [];
  const warnings = [];
  const noteText = [session.mobile_capture_note, evidence?.mobile?.notes].map((value) => String(value ?? "")).join("\n");
  const phrase = String(challenge?.challenge_phrase ?? "");
  const nonce = String(challenge?.challenge_nonce ?? "");

  if (!challenge || challenge.schema !== CHALLENGE_SCHEMA) {
    blockers.push("current manual session challenge packet is missing or invalid");
  }
  if (session.challenge_packet !== CHALLENGE_JSON) blockers.push("manual_session_challenge.challenge_packet must point to the current challenge JSON");
  if (session.challenge_nonce !== nonce) blockers.push("manual_session_challenge.challenge_nonce does not match current challenge");
  if (session.challenge_phrase !== phrase) blockers.push("manual_session_challenge.challenge_phrase does not match current challenge");
  if (session.challenge_source_hash !== challenge?.challenge_source_hash) {
    blockers.push("manual_session_challenge.challenge_source_hash does not match current challenge");
  }
  if (session.operator_ack !== true) blockers.push("manual_session_challenge.operator_ack must be true after the operator starts the real session");
  if (session.visible_in_screenshot_or_video !== true) {
    blockers.push("manual_session_challenge.visible_in_screenshot_or_video must be true for Public GO evidence");
  }
  if (phrase && !noteText.includes(phrase)) blockers.push("challenge phrase must appear in mobile_capture_note or mobile notes");
  if (nonce && !noteText.includes(nonce)) warnings.push("challenge nonce is not separately visible in notes");

  const pass = blockers.length === 0;
  return {
    schema: CHALLENGE_EVIDENCE_SCHEMA,
    pass: requireChallenge ? pass : pass || !evidence,
    status: pass ? "challenge_bound" : "challenge_missing_or_unbound",
    required: requireChallenge,
    challenge_nonce: nonce,
    challenge_phrase: phrase,
    blockers,
    warnings,
    evidence: {
      challenge_packet: session.challenge_packet ?? "",
      challenge_nonce: session.challenge_nonce ?? "",
      challenge_phrase: session.challenge_phrase ?? "",
      challenge_source_hash: session.challenge_source_hash ?? "",
      operator_ack: session.operator_ack === true,
      visible_in_screenshot_or_video: session.visible_in_screenshot_or_video === true,
      note_mentions_phrase: phrase ? noteText.includes(phrase) : false,
      note_mentions_nonce: nonce ? noteText.includes(nonce) : false,
    },
  };
}

function normalizedSha256(value) {
  const text = String(value ?? "").trim().toLowerCase();
  return /^[a-f0-9]{64}$/u.test(text) ? text : "";
}

function mobileEvidenceHashes(evidence) {
  const mobile = evidence?.mobile ?? {};
  return [
    { field: "mobile.screenshot_sha256", hash: normalizedSha256(mobile.screenshot_sha256) },
    { field: "mobile.video_sha256", hash: normalizedSha256(mobile.video_sha256) },
  ].filter((item) => item.hash);
}

function assetTranscriptText(file) {
  return [
    file?.visible_text_transcript,
    file?.challenge_phrase_transcript,
    file?.manual_visible_text_transcript,
    file?.operator_visible_text,
    file?.ocr_text,
    file?.proof?.visible_text_transcript,
    file?.proof?.challenge_phrase_transcript,
  ]
    .map((value) => String(value ?? "").trim())
    .filter(Boolean)
    .join("\n");
}

export function evaluateManualSessionChallengeAssetBinding(evidence, assetManifest, challenge, options = {}) {
  const requireAssetBinding = options.requireAssetBinding === true || evidence?.public_test_ready === true;
  const phrase = String(challenge?.challenge_phrase ?? "");
  const nonce = String(challenge?.challenge_nonce ?? "");
  const allowedKinds = new Set(["screenshot", "video"]);
  const evidenceHashes = mobileEvidenceHashes(evidence);
  const files = Array.isArray(assetManifest?.files) ? assetManifest.files : [];
  const hashIndex = new Map();
  for (const file of files) {
    const hash = normalizedSha256(file?.sha256);
    if (!hash || !allowedKinds.has(file?.kind)) continue;
    const current = hashIndex.get(hash) ?? [];
    current.push(file);
    hashIndex.set(hash, current);
  }

  const matched = evidenceHashes.flatMap((item) =>
    (hashIndex.get(item.hash) ?? []).map((file) => ({
      field: item.field,
      hash: item.hash,
      file: file.file ?? "",
      kind: file.kind ?? "",
      proof_sidecar: file.proof_sidecar ?? file.proof?.sidecar ?? "",
      challenge_phrase_visible:
        file.challenge_phrase_visible === true ||
        file.proof?.challenge_phrase_visible === true ||
        file.visible_challenge_phrase === phrase,
      operator_visual_ack: file.operator_visual_ack === true || file.proof?.operator_visual_ack === true,
      transcript_mentions_phrase: phrase ? assetTranscriptText(file).includes(phrase) : false,
      transcript_mentions_nonce: nonce ? assetTranscriptText(file).includes(nonce) : false,
    })),
  );
  const phraseBound = matched.filter(
    (item) => item.challenge_phrase_visible && item.operator_visual_ack && item.transcript_mentions_phrase,
  );

  const blockers = [];
  const warnings = [];
  if (!assetManifest || assetManifest.schema !== "donggrol.part1.manual_evidence_asset_manifest.v1") {
    blockers.push("manual evidence asset manifest is missing or invalid");
  }
  if (evidenceHashes.length === 0) blockers.push("mobile screenshot/video SHA-256 is required for challenge asset binding");
  if (evidenceHashes.length > 0 && matched.length === 0) {
    blockers.push("mobile screenshot/video SHA-256 does not match any screenshot/video file in the asset manifest");
  }
  if (matched.length > 0 && phraseBound.length === 0) {
    blockers.push("matched screenshot/video asset must include operator-acknowledged visible text transcript with the current challenge phrase");
  }
  if (phraseBound.length > 0 && phraseBound.every((item) => !item.transcript_mentions_nonce)) {
    warnings.push("matched asset transcript mentions the phrase but not the nonce separately");
  }

  const pass = blockers.length === 0;
  return {
    schema: "donggrol.part1.manual_session_challenge_asset_binding.v1",
    pass: requireAssetBinding ? pass : pass || !evidence,
    status: pass ? "asset_bound" : "asset_unbound",
    required: requireAssetBinding,
    challenge_nonce: nonce,
    challenge_phrase: phrase,
    evidence_hash_count: evidenceHashes.length,
    manifest_file_count: files.length,
    matched_file_count: matched.length,
    phrase_bound_file_count: phraseBound.length,
    matched_files: matched,
    blockers,
    warnings,
  };
}

export function selfTestChallenge() {
  return buildManualSessionChallenge({
    packet: {
      schema: "donggrol.part1.manual_evidence_packet.v1",
      source_fingerprint: {
        tts_text_lock_sha256: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
        tts_20line_generated_at: "2099-01-01T00:00:00.000Z",
      },
    },
    comparison: {
      runtime_audio_set_fingerprint: "dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd",
      lines: Array.from({ length: 20 }, (_, index) => ({
        runtime_event_id: `EV_SELFTEST_${String(index + 1).padStart(2, "0")}`,
        runtime: { sha256: `${String(index + 1).padStart(2, "0")}`.repeat(32) },
        chatterbox: { sha256: `${String(index + 21).padStart(2, "0")}`.repeat(32) },
      })),
    },
    scorecard: {
      conservative_total: 954,
      item_count: 20,
      items_floor_proven: 16,
      items: ["950-05", "950-14", "950-17", "950-20"].map((id) => ({ id, floor_proven: false })),
    },
    generatedAt: "2099-01-01T00:00:00.000Z",
  });
}
