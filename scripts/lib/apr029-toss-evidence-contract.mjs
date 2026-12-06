export const FINAL_AIT_MAX_BYTES = 90 * 1024 * 1024;
export const EVIDENCE_ONLY_MAX_BYTES = 512 * 1024 * 1024;

export const TECHNICAL_AUDIO_STATES = new Set([
  "present",
  "present_unreviewed"
]);

export function isTechnicalAudioPresent(row) {
  return row?.generated === true
    && TECHNICAL_AUDIO_STATES.has(row?.technical_file?.state)
    && Number.isSafeInteger(row?.technical_file?.bytes)
    && row.technical_file.bytes > 44
    && /^[a-f0-9]{64}$/u.test(String(row?.technical_file?.sha256 ?? ""));
}

export function evidenceBuildState(parts) {
  return parts.some((part) => part.build_allowed === true)
    ? "evidence_build_available"
    : "failed_closed_prerequisites_pending";
}

export function expectedEvidenceSizePolicy(maxBytes = EVIDENCE_ONLY_MAX_BYTES) {
  return {
    policy: "nondeployed_part_web_qa_evidence_v1",
    max_bytes: maxBytes,
    final_ait_max_bytes: FINAL_AIT_MAX_BYTES,
    final_ait_90_mib_gate_applied: false,
    score_contribution: 0,
    bundle_eligible: false,
    release_go_allowed: false
  };
}

export function validateEvidenceSizePolicy(policy, expectedMaxBytes = EVIDENCE_ONLY_MAX_BYTES) {
  return policy?.policy === "nondeployed_part_web_qa_evidence_v1"
    && policy?.max_bytes === expectedMaxBytes
    && policy?.final_ait_max_bytes === FINAL_AIT_MAX_BYTES
    && policy?.final_ait_90_mib_gate_applied === false
    && policy?.score_contribution === 0
    && policy?.bundle_eligible === false
    && policy?.release_go_allowed === false;
}
