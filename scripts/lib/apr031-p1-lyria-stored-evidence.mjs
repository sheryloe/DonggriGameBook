import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const REVIEW_SCHEMA = "donggrol.apr031.part1_lyria_bgm_human_review.v2";
const SESSION_SCHEMA = "donggrol.apr031.part1_lyria_bgm_review_session.v1";
const RIGHTS_URLS = new Set([
  "https://support.google.com/gemini/answer/16901237",
  "https://ai.google.dev/gemini-api/docs/music-generation",
]);

function sha256(bytes) {
  return crypto.createHash("sha256").update(bytes).digest("hex");
}

function inside(parent, candidate) {
  const relative = path.relative(path.resolve(parent), path.resolve(candidate));
  return relative !== "" && relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

function artifactKind(bytes) {
  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpeg";
  if (bytes.length >= 12 && bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP") return "webp";
  if (bytes.length >= 5 && bytes.subarray(0, 5).toString("ascii") === "%PDF-") return "pdf";
  try { const value = JSON.parse(bytes.toString("utf8").replace(/^\uFEFF/u, "")); if (value && typeof value === "object") return "json"; } catch { /* not JSON */ }
  return null;
}

function fact(file, allowedRoot, expectedBytes, expectedSha256, allowedKinds = null) {
  const absolute = path.resolve(String(file ?? ""));
  if (!inside(allowedRoot, absolute) || !fs.existsSync(absolute) || !fs.statSync(absolute).isFile()) throw new Error(`evidence_path_missing_or_outside:${absolute}`);
  const bytes = fs.readFileSync(absolute);
  const observed = { path: absolute.replaceAll("\\", "/"), bytes: bytes.length, sha256: sha256(bytes) };
  if (expectedBytes !== undefined && expectedBytes !== null && observed.bytes !== expectedBytes) throw new Error(`evidence_bytes_drift:${absolute}`);
  if (expectedSha256 && observed.sha256 !== expectedSha256) throw new Error(`evidence_hash_drift:${absolute}`);
  if (allowedKinds && !allowedKinds.includes(artifactKind(bytes))) throw new Error(`evidence_type_rejected:${absolute}`);
  return { ...observed, bytesBuffer: bytes };
}

function candidateEvidence(manifest, variant, descriptors) {
  const stagingRoot = path.resolve(manifest.storage.staging_root);
  if (!RIGHTS_URLS.has(variant.provenance?.rights_basis_url)) throw new Error("candidate_rights_url_rejected");
  const receipt = fact(variant.provenance?.download_receipt_evidence_path, stagingRoot, variant.provenance?.download_receipt_bytes, variant.provenance?.download_receipt_sha256, ["json", "png", "jpeg", "webp", "pdf"]);
  const screenshot = fact(variant.provenance?.generation_screenshot_evidence_path, stagingRoot, variant.provenance?.screenshot_bytes, variant.provenance?.screenshot_sha256, ["png", "jpeg", "webp"]);
  const synthid = fact(variant.synthid_evidence_path, stagingRoot, variant.synthid_evidence_bytes, variant.synthid_evidence_sha256, ["png", "jpeg", "webp", "pdf"]);
  descriptors.push(receipt, screenshot, synthid);
}

export function validateStoredP1LyriaEvidence(root, manifest, slot) {
  try {
    const selected = slot?.selected_master;
    if (!selected) throw new Error("selected_master_missing");
    const stagingRoot = path.resolve(manifest.storage.staging_root);
    const reviewFact = fact(selected.review_evidence_path, stagingRoot, null, selected.review_export_sha256);
    const rightsFact = fact(selected.rights_evidence_path, stagingRoot, null, selected.rights_evidence_sha256, ["png", "jpeg", "webp", "pdf"]);
    const sessionFact = fact(selected.playback_session_evidence_path, stagingRoot, null, selected.playback_session_authority_sha256);
    const review = JSON.parse(reviewFact.bytesBuffer.toString("utf8").replace(/^\uFEFF/u, ""));
    const session = JSON.parse(sessionFact.bytesBuffer.toString("utf8").replace(/^\uFEFF/u, ""));
    if (review.schema !== REVIEW_SCHEMA || session.schema !== SESSION_SCHEMA) throw new Error("review_or_session_schema_drift");
    if (review.slot_id !== slot.runtime_id || review.evidence_id !== selected.evidence_id || review.reviewer_id !== selected.reviewer_id) throw new Error("review_selected_identity_drift");
    if (review.source_manifest_sha256 !== selected.source_manifest_before_sha256 || session.source_manifest_sha256 !== selected.source_manifest_before_sha256) throw new Error("preimport_manifest_authority_drift");
    if (review.capture_session_id !== session.capture_session_id || review.challenge_nonce !== session.challenge_nonce || review.playback_session_authority_sha256 !== sessionFact.sha256) throw new Error("review_session_challenge_drift");
    if (review.tts_authority_sha256 !== selected.tts_authority_sha256 || session.tts_authority_sha256 !== selected.tts_authority_sha256) throw new Error("review_tts_authority_drift");
    const currentTtsAuthority = fs.readFileSync(path.join(root, "docs", "ops", "PART1_TTS_20LINE_AUDIO_READINESS.json"));
    if (sha256(currentTtsAuthority) !== selected.tts_authority_sha256) throw new Error("current_tts_authority_drift");
    if (review.playback_event_log_sha256 !== selected.playback_event_log_sha256) throw new Error("review_event_log_binding_drift");
    if (!RIGHTS_URLS.has(review.rights_review?.authority_url) || review.rights_review?.decision !== "approved" || review.rights_review?.terms_snapshot_sha256 !== rightsFact.sha256 || review.rights_review?.terms_snapshot_bytes !== rightsFact.bytes) throw new Error("review_rights_evidence_drift");
    const events = (review.track_proofs ?? []).flatMap((proof) => [...(proof.playback_events ?? []), ...(proof.tts_playback_events ?? [])]);
    if (review.track_proofs?.map((row) => row.role).join(",") !== "baseline,A,B"
      || events.length < 39
      || sha256(Buffer.from(JSON.stringify(events), "utf8")) !== review.playback_event_log_sha256) throw new Error("review_raw_event_log_drift");
    const expectedSource = slot.decision === "keep_baseline" ? "baseline" : slot.decision === "promote_a" ? "A" : slot.decision === "promote_b" ? "B" : null;
    if (review.selected_source !== expectedSource || selected.source !== expectedSource || review.selected_file === null || review.selected_sha256 !== selected.sha256 || review.selected_bytes !== selected.bytes) throw new Error("selected_decision_or_file_drift");
    for (const proof of review.track_proofs) {
      if (proof.full_length_completed !== true || proof.ended_observed !== true || proof.loop_cycles_observed < 3 || proof.tts_anchor_ids?.length < 1) throw new Error(`review_protected_state_invalid:${proof.role}`);
      if (proof.role === expectedSource && (proof.tts_masking_pass !== true || proof.scene_fit_pass !== true || proof.scene_fit_score < 4 || proof.critical_defect_count !== 0)) throw new Error(`selected_review_acceptance_invalid:${proof.role}`);
      if ((proof.playback_events ?? []).some((event, index) => event.sequence !== index + 1 || event.role !== proof.role || event.playback_rate !== 1)) throw new Error(`review_bgm_event_identity_drift:${proof.role}`);
      if ((proof.tts_playback_events ?? []).some((event, index) => event.sequence !== index + 1 || event.role !== proof.role || event.playback_rate !== 1 || event.bgm_playing !== true)) throw new Error(`review_tts_event_identity_drift:${proof.role}`);
    }
    const descriptors = [reviewFact, rightsFact, sessionFact];
    if (expectedSource === "A" || expectedSource === "B") {
      const variant = slot.variants?.find((row) => row.variant_id === expectedSource);
      if (variant?.generated !== true || variant?.technical?.status !== "passed" || variant?.technical?.sha256 !== selected.sha256 || variant?.synthid_observed !== true) throw new Error("selected_candidate_technical_drift");
      candidateEvidence(manifest, variant, descriptors);
    }
    return {
      pass: true,
      reason: null,
      descriptors: descriptors.map(({ bytesBuffer, ...row }) => row).sort((left, right) => left.path.localeCompare(right.path)),
      review,
      session,
    };
  } catch (error) {
    return { pass: false, reason: error.message, descriptors: [], review: null, session: null };
  }
}
