import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  currentAcceptedEvidenceAudit,
  evaluateAccountableEvidence
} from "../part2-4-accountable-evidence-v2.mjs";
import {
  DEVICE_CHECK_IDS,
  PART_IDS,
  SCORECARD_GAMEPLAY_IDS,
  TOSS_DEVICE_CHECK_IDS
} from "../part2-4-human-evidence.mjs";

export const RELEASE_SCORE_PROMOTION_SCHEMA = "donggrol.part_release_score_promotion.v1";
export const RELEASE_SCORE_PROMOTION_FILE = "release-score-promotion.json";

export const RELEASE_ITEM_TITLES = [
  "First 30-second hook", "First 3-minute retention", "Choice clarity", "Felt agency",
  "Fairness and trust parity", "Chapter variety", "Boss and climax freshness", "Horror atmosphere",
  "NPC voice and text cadence", "Replay motivation", "BGM fit", "BGM variety and distribution",
  "SFX weight and responsiveness", "TTS human listening readiness", "Audio controls", "Mobile layout",
  "Toss/WebView back behavior", "Background lifecycle", "Saved-session resume",
  "Release evidence and no-false-GO boundary"
];

export const RELEASE_STATE_PATHS = {
  audio: path.join("public", "runtime-content", "part2-4-audio-manifest.json"),
  voice: path.join("public", "runtime-content", "voice-profiles.json"),
  music: path.join("public", "runtime-content", "music-making.json"),
  visual: path.join("docs", "ops", "PART1_4_VISUAL_QUALITY_WORKBENCH.json"),
  media: path.join("public", "runtime-content", "media-pack.json")
};

const PART_RANGES = { P2: [6, 10], P3: [11, 15], P4: [16, 20] };
const REQUIRED_LANES = [
  "audio", "visual", "blind_playtest", "physical_device", "web_pwa", "toss_webview",
  "toss_ad_blackout", "save_restore", "hardware_back"
];
const REVALIDATED_INSPECTOR_AUTHORITY = Symbol("revalidated_accountable_evidence_only");

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/u, ""));
}

function stable(value) {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, stable(value[key])]));
  }
  return value;
}

function same(left, right) {
  return JSON.stringify(stable(left)) === JSON.stringify(stable(right));
}

export function releaseHash(value) {
  const bytes = Buffer.isBuffer(value) || typeof value === "string"
    ? value
    : JSON.stringify(stable(value));
  return crypto.createHash("sha256").update(bytes).digest("hex");
}

function normalizeIdentity(value) {
  return String(value ?? "").normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function chapterIds(partId) {
  const range = PART_RANGES[partId] ?? [];
  if (range.length !== 2) return [];
  return Array.from({ length: range[1] - range[0] + 1 }, (_, index) => `CH${String(range[0] + index).padStart(2, "0")}`);
}

function belongs(row, partId, ids) {
  return row?.part_id === partId
    || (row?.parts ?? []).includes(partId)
    || ids.includes(row?.chapter_id)
    || (row?.chapters ?? []).some((chapterId) => ids.includes(chapterId));
}

function sortedRows(rows, key) {
  return [...rows].sort((left, right) => String(left?.[key] ?? "").localeCompare(String(right?.[key] ?? "")));
}

function pick(row, keys) {
  return Object.fromEntries(keys.map((key) => [key, row?.[key] ?? null]));
}

export function loadReleaseStateManifests(root = process.cwd()) {
  return Object.fromEntries(Object.entries(RELEASE_STATE_PATHS).map(([key, relativePath]) => [key, readJson(path.join(root, relativePath))]));
}

export function buildPartReleaseStateProjection(partId, manifests) {
  if (!PART_IDS.includes(partId)) throw new Error(`Unsupported Part: ${partId}`);
  const ids = chapterIds(partId);
  const audioRows = ["bgm", "sfx", "voice", "scene_voice"].flatMap((channel) =>
    (manifests.audio?.[channel] ?? []).filter((row) => belongs(row, partId, ids)).map((row) => ({
      channel,
      ...pick(row, [
        "asset_id", "cue_id", "anchor_id", "part_id", "chapter_id", "runtime_path", "generated",
        "production_state", "technical_file", "human_listening_approved", "casting_approved", "release_approved"
      ])
    })));
  const voiceRows = (manifests.voice?.anchors ?? []).filter((row) => belongs(row, partId, ids)).map((row) => pick(row, [
    "asset_id", "anchor_id", "part_id", "chapter_id", "runtime_path", "generated", "production_state", "sha256",
    "human_listening_approved", "casting_approved", "release_approved"
  ]));
  const musicRows = (manifests.music?.cues ?? manifests.music?.tracks ?? []).filter((row) => belongs(row, partId, ids)).map((row) => pick(row, [
    "asset_id", "cue_id", "part_id", "chapter_id", "runtime_path", "output_path", "production_state", "sha256",
    "human_listening_approved", "release_approved"
  ]));
  const visualRows = (manifests.visual?.items ?? []).filter((row) => belongs(row, partId, ids)).map((row) => pick(row, [
    "review_id", "resolved_file", "sha256", "human_visual_quality_proven", "review_state", "release_go_allowed"
  ]));
  const mediaRows = (manifests.media?.assets ?? []).filter((row) => belongs(row, partId, ids)).map((row) => pick(row, [
    "logical_id", "source_path", "sha256", "human_visual_approval", "review_state"
  ]));
  return {
    part_id: partId,
    release_go_allowed: {
      audio: manifests.audio?.release_go_allowed === true,
      music: manifests.music?.release_go_allowed === true,
      visual: manifests.visual?.release_go_allowed === true,
      media: manifests.media?.release_go_allowed === true
    },
    audio: sortedRows(audioRows, "asset_id"),
    voice: sortedRows(voiceRows, "anchor_id"),
    music: sortedRows(musicRows, "asset_id"),
    visual: sortedRows(visualRows, "review_id"),
    media: sortedRows(mediaRows, "source_path")
  };
}

export function releaseStateBlockers(projection) {
  const blockers = [];
  if (Object.values(projection.release_go_allowed ?? {}).some(Boolean)) blockers.push("direct_go_state_detected");
  if (projection.audio.length === 0) blockers.push("audio_release_rows_missing");
  for (const row of projection.audio) {
    if (row.human_listening_approved !== true) blockers.push(`audio_listening_pending:${row.asset_id}`);
    if (["voice", "scene_voice"].includes(row.channel) && row.casting_approved !== true) blockers.push(`audio_casting_pending:${row.asset_id}`);
    if (row.release_approved !== true) blockers.push(`audio_release_pending:${row.asset_id}`);
  }
  if (projection.voice.length === 0) blockers.push("voice_release_rows_missing");
  for (const row of projection.voice) {
    if (row.human_listening_approved !== true) blockers.push(`voice_listening_pending:${row.anchor_id}`);
    if (row.casting_approved !== true) blockers.push(`voice_casting_pending:${row.anchor_id}`);
    if (row.release_approved !== true) blockers.push(`voice_release_pending:${row.anchor_id}`);
  }
  if (projection.music.length === 0) blockers.push("music_release_rows_missing");
  for (const row of projection.music) {
    if (row.human_listening_approved !== true) blockers.push(`music_listening_pending:${row.asset_id}`);
    if (row.release_approved !== true) blockers.push(`music_release_pending:${row.asset_id}`);
  }
  if (projection.visual.length === 0 || projection.media.length === 0) blockers.push("visual_release_rows_missing");
  for (const row of projection.visual) {
    if (row.human_visual_quality_proven !== true || row.review_state !== "human_accepted") blockers.push(`visual_acceptance_pending:${row.review_id}`);
  }
  for (const row of projection.media) {
    if (row.human_visual_approval !== true || row.review_state !== "human_accepted") blockers.push(`media_visual_acceptance_pending:${row.source_path}`);
  }
  return [...new Set(blockers)];
}

function scoreEntry(value, reference) {
  return { value, reference };
}

function addScoreBlockers(entries, blockers) {
  if (entries.length === 0) {
    blockers.push("score_evidence_missing");
    return null;
  }
  for (const entry of entries) {
    if (!Number.isInteger(entry.value) || entry.value < 48 || entry.value > 50) blockers.push(`score_below_48:${entry.reference}`);
  }
  return entries.every((entry) => Number.isInteger(entry.value) && entry.value >= 48 && entry.value <= 50)
    ? Math.min(...entries.map((entry) => entry.value))
    : null;
}

function audioScoreEntries(rows, keys) {
  return rows.flatMap((row) => keys.map((key) => scoreEntry(row.scores?.[key], `audio:${row.asset_id}:${key}`)));
}

function visualScoreEntries(rows, keys) {
  return rows.flatMap((row) => {
    if (row.decision === "inherited_approve" && row.inherited_exact_hash_approval?.sha256 === row.expected_sha256) {
      return [scoreEntry(48, `visual:${row.review_id}:inherited-exact-hash-floor`)];
    }
    return keys.map((key) => scoreEntry(row.scores?.[key], `visual:${row.review_id}:${key}`));
  });
}

function deviceCheckEntries(sessions, checkIds) {
  const entries = [];
  for (const session of sessions) {
    for (const checkId of checkIds) {
      const check = (session.checks ?? []).find((row) => row.check_id === checkId);
      entries.push(scoreEntry(check?.pass === true ? 48 : null, `device:${session.session_id}:${checkId}`));
    }
  }
  return entries;
}

function laneRefs(audit, laneIds) {
  return [...new Set(laneIds.flatMap((laneId) => audit?.human_evidence_lanes?.[laneId]?.evidence_ids ?? []))].sort();
}

export function computeReleaseScorecard(data, options = {}) {
  const expectedPartId = options.partId ?? data?.part_id;
  const expectedBinding = options.expectedSourceBinding;
  const audit = options.evidenceAudit ?? {};
  const authorityVerified = options.revalidatedAuthority === REVALIDATED_INSPECTOR_AUTHORITY;
  const blockers = [];
  if (!authorityVerified) blockers.push("revalidated_inspector_authority_required");
  if (!PART_IDS.includes(data?.part_id) || data.part_id !== expectedPartId) blockers.push("part_id_mismatch");
  if (!same(data?.source_binding, expectedBinding)) blockers.push("stale_source_fingerprint");
  if (data?.release_go_allowed !== false
    || audit?.release_go_allowed !== false
    || audit?.public_go_allowed !== false
    || audit?.app_go_allowed !== false) {
    blockers.push("direct_go_forgery");
  }
  if (data?.attempt_complete !== true || data?.record_outcome?.declared_status !== "pass" || (data?.record_outcome?.critical_defects ?? []).length !== 0) {
    blockers.push("attempt_not_clean_pass");
  }
  if (audit?.record_valid !== true || audit?.quality_pass !== true || audit?.accepted_for_downstream_review !== true || audit?.scorecard_recompute_allowed !== true) {
    blockers.push("accountable_audit_not_accepted");
  }
  for (const laneId of REQUIRED_LANES) {
    const lane = audit?.human_evidence_lanes?.[laneId];
    if (lane?.proven !== true) blockers.push(`lane_not_proven:${laneId}`);
    if (!Array.isArray(lane?.evidence_ids) || lane.evidence_ids.length === 0
      || lane.evidence_ids.some((evidenceId) => typeof evidenceId !== "string" || evidenceId.trim().length < 8)) {
      blockers.push(`lane_evidence_ids_invalid:${laneId}`);
    }
  }

  const blindSessions = data?.lanes?.blind_playtest?.sessions ?? [];
  const participantIds = blindSessions.map((session) => normalizeIdentity(session.participant_id));
  const sessionIds = blindSessions.map((session) => normalizeIdentity(session.session_id));
  if (blindSessions.length !== 3 || participantIds.some((value) => value.length < 3) || new Set(participantIds).size !== 3) blockers.push("exact_three_unique_participants_required");
  if (sessionIds.some((value) => value.length < 3) || new Set(sessionIds).size !== 3) blockers.push("exact_three_unique_blind_sessions_required");

  const metricEntries = new Map(SCORECARD_GAMEPLAY_IDS.map((itemId) => [itemId, []]));
  const questionEntries = [];
  for (const session of blindSessions) {
    const metrics = session.metrics ?? [];
    const ids = metrics.map((metric) => metric.scorecard_id);
    if (metrics.length !== 10 || new Set(ids).size !== 10 || SCORECARD_GAMEPLAY_IDS.some((itemId) => !ids.includes(itemId))) {
      blockers.push(`blind_metric_coverage_mismatch:${session.session_id}`);
    }
    for (const itemId of SCORECARD_GAMEPLAY_IDS) {
      const metric = metrics.find((row) => row.scorecard_id === itemId);
      metricEntries.get(itemId).push(scoreEntry(metric?.score, `blind:${session.session_id}:${itemId}`));
    }
    for (const question of session.part_questions ?? []) questionEntries.push(scoreEntry(question.score, `blind:${session.session_id}:${question.question_id}`));
  }

  const audioRows = data?.lanes?.audio_listening?.rows ?? [];
  const audioIds = audioRows.map((row) => row.asset_id);
  if (audioRows.length === 0 || new Set(audioIds).size !== audioRows.length) blockers.push("audio_row_coverage_invalid");
  for (const row of audioRows) {
    if (row.decision !== "accept" || row.critical_defect !== false) blockers.push(`audio_not_accepted:${row.asset_id}`);
    if (["voice", "scene_voice"].includes(row.channel) && row.casting_decision !== "accept") blockers.push(`casting_not_accepted:${row.asset_id}`);
  }
  const bgmRows = audioRows.filter((row) => row.channel === "bgm");
  const sfxRows = audioRows.filter((row) => row.channel === "sfx");
  const voiceRows = audioRows.filter((row) => ["voice", "scene_voice"].includes(row.channel));
  if (bgmRows.length === 0) blockers.push("bgm_rows_missing");
  if (sfxRows.length === 0) blockers.push("sfx_rows_missing");
  if (voiceRows.length === 0) blockers.push("voice_rows_missing");

  const visualRows = data?.lanes?.visual_review?.rows ?? [];
  const visualIds = visualRows.map((row) => row.review_id);
  if (visualRows.length === 0 || new Set(visualIds).size !== visualRows.length) blockers.push("visual_row_coverage_invalid");
  for (const row of visualRows) {
    if (!["approve", "inherited_approve"].includes(row.decision)) blockers.push(`visual_not_approved:${row.review_id}`);
  }

  const deviceSessions = data?.lanes?.physical_device?.sessions ?? [];
  const modes = deviceSessions.map((session) => session.platform_mode);
  if (deviceSessions.length !== 2 || new Set(modes).size !== 2 || !modes.includes("web_pwa") || !modes.includes("toss_webview")) blockers.push("exact_device_modes_required");
  for (const session of deviceSessions) {
    const expectedChecks = session.platform_mode === "toss_webview" ? TOSS_DEVICE_CHECK_IDS : DEVICE_CHECK_IDS;
    const actualChecks = (session.checks ?? []).map((check) => check.check_id);
    if (actualChecks.length !== expectedChecks.length || new Set(actualChecks).size !== expectedChecks.length || expectedChecks.some((id) => !actualChecks.includes(id))) {
      blockers.push(`device_check_coverage_mismatch:${session.session_id}`);
    }
    if ((session.checks ?? []).some((check) => check.pass !== true)) blockers.push(`device_check_failed:${session.session_id}`);
  }

  const visualAll = (keys) => visualScoreEntries(visualRows, keys);
  const audioSummary = data?.lanes?.audio_listening?.part_summary ?? {};
  const itemInputs = new Map([
    ["950-01", [...(metricEntries.get("950-01") ?? [])]],
    ["950-02", [...(metricEntries.get("950-02") ?? [])]],
    ["950-03", [...(metricEntries.get("950-03") ?? [])]],
    ["950-04", [...(metricEntries.get("950-04") ?? [])]],
    ["950-05", [...(metricEntries.get("950-05") ?? [])]],
    ["950-06", [...(metricEntries.get("950-06") ?? []), ...visualAll(["originality"])]],
    ["950-07", [...(metricEntries.get("950-07") ?? []), ...visualAll(["composition", "originality"])]],
    ["950-08", [...(metricEntries.get("950-08") ?? []), ...visualAll(["composition", "originality"]), ...audioScoreEntries([...bgmRows, ...sfxRows], ["scene_fit"])]],
    ["950-09", [...(metricEntries.get("950-09") ?? []), ...visualAll(["readability", "mobile_legibility"]), ...audioScoreEntries(voiceRows, ["clarity", "distinctiveness"]), scoreEntry(audioSummary.voice_casting_consistency, "audio:summary:voice_casting_consistency")]],
    ["950-10", [...(metricEntries.get("950-10") ?? [])]],
    ["950-11", [...audioScoreEntries(bgmRows, ["scene_fit", "clarity"])]],
    ["950-12", [...audioScoreEntries(bgmRows, ["distinctiveness", "fatigue_control"]), scoreEntry(audioSummary.bgm_variety, "audio:summary:bgm_variety")]],
    ["950-13", [...audioScoreEntries(sfxRows, ["scene_fit", "clarity", "mobile_speaker_translation"])]],
    ["950-14", [...audioScoreEntries(voiceRows, ["clarity", "distinctiveness", "fatigue_control", "mobile_speaker_translation"]), scoreEntry(audioSummary.voice_casting_consistency, "audio:summary:voice_casting_consistency")]],
    ["950-15", [...audioScoreEntries(audioRows, ["mobile_speaker_translation"]), scoreEntry(audioSummary.mix_readability, "audio:summary:mix_readability"), ...deviceCheckEntries(deviceSessions, ["audio_unlock", "resume_requires_gesture"])]],
    ["950-16", [...visualAll(["readability", "mobile_legibility"]), ...deviceCheckEntries(deviceSessions, ["mobile_layout", "no_horizontal_overflow"])]],
    ["950-17", [...deviceCheckEntries(deviceSessions, ["hardware_back", "container_exit"])]],
    ["950-18", [...deviceCheckEntries(deviceSessions, ["background_audio_pause", "resume_requires_gesture"])]],
    ["950-19", [...deviceCheckEntries(deviceSessions, ["save_restore"])]],
    ["950-20", [scoreEntry(48, "accountable:no-false-go-and-all-lanes-floor"), ...questionEntries]]
  ]);

  const items = RELEASE_ITEM_TITLES.map((title, index) => {
    const id = `950-${String(index + 1).padStart(2, "0")}`;
    const entries = itemInputs.get(id) ?? [];
    const score = addScoreBlockers(entries, blockers);
    const lanes = id <= "950-10" ? ["blind_playtest"]
      : id <= "950-14" ? ["audio"]
        : id === "950-15" ? ["audio", "physical_device"]
          : id === "950-16" ? ["visual", "physical_device"]
            : id <= "950-19" ? ["physical_device"]
              : REQUIRED_LANES;
    return {
      id,
      title,
      max_score: 50,
      floor: 48,
      score: authorityVerified ? score ?? 0 : 0,
      non_authoritative_candidate_score: score ?? 0,
      floor_proven: authorityVerified && score !== null && score >= 48,
      human_evidence_proven: authorityVerified && score !== null && score >= 48,
      physical_device_proven: authorityVerified && ["950-15", "950-16", "950-17", "950-18", "950-19"].includes(id) && score !== null && score >= 48,
      release_score_contribution: authorityVerified ? score ?? 0 : 0,
      evidence_lanes: lanes,
      evidence_ids: [...new Set([...entries.map((entry) => entry.reference), ...laneRefs(audit, lanes)])].sort()
    };
  });
  const total = items.reduce((sum, item) => sum + item.release_score_contribution, 0);
  const candidateTotal = items.reduce((sum, item) => sum + item.non_authoritative_candidate_score, 0);
  const floorCount = items.filter((item) => item.floor_proven).length;
  const candidateFloorCount = items.filter((item) => item.non_authoritative_candidate_score >= 48).length;
  if (items.length !== 20) blockers.push("exact_twenty_score_rows_required");
  if (candidateFloorCount !== 20) blockers.push(`item_floor_not_proven:${candidateFloorCount}/20`);
  if (candidateTotal < 950) blockers.push(`release_score_below_950:${candidateTotal}`);
  const uniqueBlockers = [...new Set(blockers)];
  return {
    pass: uniqueBlockers.length === 0,
    status: uniqueBlockers.length === 0 ? "eligible_for_release_score_transition" : "NO_GO",
    part_id: data?.part_id ?? null,
    participant_count: new Set(participantIds).size,
    participant_identity_sha256: releaseHash(participantIds),
    score_recomputed: authorityVerified && uniqueBlockers.length === 0,
    score_authority: authorityVerified ? "revalidated_accountable_evidence" : "projection_only_no_release_authority",
    item_count: items.length,
    items_floor_proven: floorCount,
    non_authoritative_candidate_score: candidateTotal,
    candidate_items_48_plus: candidateFloorCount,
    release_evidence_score: authorityVerified && uniqueBlockers.length === 0 ? total : 0,
    release_gap_to_950: authorityVerified && uniqueBlockers.length === 0 ? Math.max(0, 950 - total) : 950,
    all_items_48_plus_proven: authorityVerified && uniqueBlockers.length === 0 && floorCount === 20,
    items,
    blockers: uniqueBlockers,
    public_go_allowed: false,
    app_go_allowed: false,
    release_go_allowed: false
  };
}

function comparableItems(items) {
  return (items ?? []).map((item) => pick(item, [
    "id", "title", "max_score", "floor", "score", "floor_proven", "human_evidence_proven",
    "physical_device_proven", "release_score_contribution", "evidence_lanes", "evidence_ids"
  ]));
}

export function inspectCurrentReleaseScorePromotion(root, partId) {
  const accepted = currentAcceptedEvidenceAudit(root, partId);
  if (!accepted) return { present: false, valid: false, status: "accepted_evidence_missing", blockers: ["accepted_accountable_evidence_missing"] };
  const promotionPath = path.join(path.dirname(accepted.auditPath), RELEASE_SCORE_PROMOTION_FILE);
  if (!fs.existsSync(promotionPath)) return { present: false, valid: false, status: "release_score_promotion_missing", blockers: ["release_score_promotion_missing"], auditPath: accepted.auditPath };
  const blockers = [];
  try {
    const promotion = readJson(promotionPath);
    const auditBytes = fs.readFileSync(accepted.auditPath);
    const exportPath = path.join(path.dirname(accepted.auditPath), "operator-export.json");
    const exportBytes = fs.readFileSync(exportPath);
    const data = JSON.parse(exportBytes.toString("utf8").replace(/^\uFEFF/u, ""));
    if (promotion.schema !== RELEASE_SCORE_PROMOTION_SCHEMA || promotion.part_id !== partId) blockers.push("promotion_schema_or_part_mismatch");
    if (promotion.source_attempt !== path.relative(root, accepted.auditPath).replaceAll(path.sep, "/")) blockers.push("promotion_attempt_mismatch");
    if (promotion.source_audit_sha256 !== releaseHash(auditBytes)) blockers.push("promotion_audit_hash_mismatch");
    if (promotion.input_sha256 !== releaseHash(exportBytes) || accepted.audit.input_sha256 !== promotion.input_sha256) blockers.push("promotion_input_hash_mismatch");
    if (!same(promotion.source_binding, accepted.audit.source_binding)) blockers.push("promotion_source_binding_mismatch");
    if (promotion.release_approval_applied !== true || promotion.score_recomputed !== true || promotion.bundle_allowed !== false
      || promotion.public_go_allowed !== false || promotion.app_go_allowed !== false || promotion.release_go_allowed !== false) blockers.push("promotion_state_contract_mismatch");
    const reevaluated = evaluateAccountableEvidence(data, { root, confirmRealEvidence: true });
    const score = computeReleaseScorecard(data, {
      partId,
      expectedSourceBinding: accepted.audit.source_binding,
      evidenceAudit: reevaluated,
      revalidatedAuthority: REVALIDATED_INSPECTOR_AUTHORITY
    });
    if (!score.pass) blockers.push(...score.blockers.map((entry) => `score_recheck:${entry}`));
    if (!same(comparableItems(promotion.items), comparableItems(score.items))
      || promotion.release_evidence_score !== score.release_evidence_score
      || promotion.items_floor_proven !== 20
      || promotion.participant_count !== score.participant_count
      || promotion.participant_identity_sha256 !== score.participant_identity_sha256) blockers.push("promotion_score_projection_mismatch");
    const manifests = loadReleaseStateManifests(root);
    const projection = buildPartReleaseStateProjection(partId, manifests);
    const projectionHash = releaseHash(projection);
    if (promotion.part_state_after_sha256 !== projectionHash) blockers.push("promotion_part_state_drift");
    blockers.push(...releaseStateBlockers(projection));
    const uniqueBlockers = [...new Set(blockers)];
    return {
      present: true,
      valid: uniqueBlockers.length === 0,
      status: uniqueBlockers.length === 0 ? "current_release_score_authority" : "invalid_release_score_authority",
      blockers: uniqueBlockers,
      promotion,
      promotionPath,
      auditPath: accepted.auditPath,
      score
    };
  } catch (error) {
    return { present: true, valid: false, status: "invalid_release_score_authority", blockers: [`promotion_read_or_recheck_failed:${error.message}`], promotionPath, auditPath: accepted.auditPath };
  }
}

function selfTestFixture() {
  const sourceBinding = {
    mode: "part_projection_no_volatile_timestamps_v1",
    part_id: "P2",
    part_projection_sha256: "a".repeat(64),
    shared_contract_sha256: "b".repeat(64)
  };
  const scores = { scene_fit: 49, clarity: 49, distinctiveness: 49, fatigue_control: 49, mobile_speaker_translation: 49 };
  const audioRows = [
    ["bgm", "bgm-selftest"], ["sfx", "sfx-selftest"], ["voice", "voice-selftest"], ["scene_voice", "scene-selftest"]
  ].map(([channel, assetId]) => ({ asset_id: assetId, channel, scores: { ...scores }, decision: "accept", critical_defect: false, casting_decision: ["voice", "scene_voice"].includes(channel) ? "accept" : "not_applicable" }));
  const sessions = Array.from({ length: 3 }, (_, index) => ({
    session_id: `P2-BLIND-${index + 1}`,
    participant_id: `human-participant-${index + 1}`,
    metrics: SCORECARD_GAMEPLAY_IDS.map((scorecardId) => ({ scorecard_id: scorecardId, score: 49 })),
    part_questions: Array.from({ length: 3 }, (__, questionIndex) => ({ question_id: `P2-Q-${questionIndex + 1}`, score: 49 }))
  }));
  const deviceSessions = ["web_pwa", "toss_webview"].map((platformMode) => ({
    session_id: `P2-DEVICE-${platformMode}`,
    platform_mode: platformMode,
    checks: (platformMode === "toss_webview" ? TOSS_DEVICE_CHECK_IDS : DEVICE_CHECK_IDS).map((checkId) => ({ check_id: checkId, pass: true }))
  }));
  const data = {
    part_id: "P2",
    source_binding: sourceBinding,
    attempt_complete: true,
    release_go_allowed: false,
    record_outcome: { declared_status: "pass", critical_defects: [] },
    lanes: {
      audio_listening: { rows: audioRows, part_summary: { bgm_variety: 49, mix_readability: 49, voice_casting_consistency: 49 } },
      blind_playtest: { sessions },
      visual_review: { rows: [{ review_id: "visual-selftest", expected_sha256: "c".repeat(64), decision: "approve", scores: { composition: 49, readability: 49, originality: 49, mobile_legibility: 49 } }] },
      physical_device: { sessions: deviceSessions }
    }
  };
  const evidenceAudit = {
    record_valid: true,
    quality_pass: true,
    accepted_for_downstream_review: true,
    scorecard_recompute_allowed: true,
    public_go_allowed: false,
    app_go_allowed: false,
    release_go_allowed: false,
    human_evidence_lanes: Object.fromEntries(REQUIRED_LANES.map((laneId) => [laneId, { proven: true, evidence_ids: [`asset:${laneId}:${"d".repeat(64)}`] }]))
  };
  return { data, sourceBinding: structuredClone(sourceBinding), evidenceAudit };
}

export function runReleaseScorePromotionSelfTests() {
  const base = selfTestFixture();
  const valid = computeReleaseScorecard(base.data, {
    partId: "P2",
    expectedSourceBinding: base.sourceBinding,
    evidenceAudit: base.evidenceAudit,
    revalidatedAuthority: REVALIDATED_INSPECTOR_AUTHORITY
  });
  if (!valid.pass || valid.items_floor_proven !== 20 || valid.release_evidence_score < 950 || valid.release_go_allowed !== false) throw new Error("valid release-score fixture failed");
  const cases = [
    ["missing-row", (fixture) => fixture.data.lanes.blind_playtest.sessions[0].metrics.pop(), "blind_metric_coverage_mismatch"],
    ["below-48", (fixture) => { fixture.data.lanes.blind_playtest.sessions[0].metrics[0].score = 47; }, "score_below_48"],
    ["duplicate-participant", (fixture) => { fixture.data.lanes.blind_playtest.sessions[1].participant_id = fixture.data.lanes.blind_playtest.sessions[0].participant_id; }, "exact_three_unique_participants_required"],
    ["stale-source", (fixture) => { fixture.data.source_binding = { ...fixture.data.source_binding, part_projection_sha256: "e".repeat(64) }; }, "stale_source_fingerprint"],
    ["direct-go", (fixture) => { fixture.data.release_go_allowed = true; }, "direct_go_forgery"],
    ["missing-public-go", (fixture) => { delete fixture.evidenceAudit.public_go_allowed; }, "direct_go_forgery"],
    ["missing-app-go", (fixture) => { delete fixture.evidenceAudit.app_go_allowed; }, "direct_go_forgery"],
    ["empty-lane-evidence", (fixture) => { fixture.evidenceAudit.human_evidence_lanes.audio.evidence_ids = []; }, "lane_evidence_ids_invalid:audio"]
  ];
  for (const [name, mutate, expected] of cases) {
    const fixture = structuredClone(base);
    mutate(fixture);
    const result = computeReleaseScorecard(fixture.data, {
      partId: "P2",
      expectedSourceBinding: fixture.sourceBinding,
      evidenceAudit: fixture.evidenceAudit,
      revalidatedAuthority: REVALIDATED_INSPECTOR_AUTHORITY
    });
    if (result.pass || !result.blockers.some((blocker) => blocker.startsWith(expected))) throw new Error(`${name} self-test escaped: ${result.blockers.join(",")}`);
  }
  const injected = computeReleaseScorecard(base.data, {
    partId: "P2",
    expectedSourceBinding: base.sourceBinding,
    evidenceAudit: base.evidenceAudit
  });
  if (injected.pass
    || injected.release_evidence_score !== 0
    || injected.items.some((item) => item.human_evidence_proven || item.release_score_contribution !== 0)
    || !injected.blockers.includes("revalidated_inspector_authority_required")) {
    throw new Error("injected-audit authority self-test escaped");
  }
  return { pass: true, tests: ["valid", ...cases.map(([name]) => name), "injected-audit-no-authority"], release_go_allowed: false };
}
