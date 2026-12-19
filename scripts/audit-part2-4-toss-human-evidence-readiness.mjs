import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const opsDir = path.join(root, "docs", "ops");
const templatePath = path.join(opsDir, "PART2_4_TOSS_HUMAN_EVIDENCE_TEMPLATE.json");
const reportJsonPath = path.join(opsDir, "PART2_4_TOSS_HUMAN_EVIDENCE_READINESS.json");
const reportMdPath = path.join(opsDir, "PART2_4_TOSS_HUMAN_EVIDENCE_READINESS.md");
const sealPath = path.join(opsDir, "PART1_4_COMPLETION_SEALS.json");
const humanKitPath = path.join(opsDir, "PART2_4_HUMAN_EVIDENCE_KIT.json");
const noWrite = process.argv.includes("--no-write");
const selfTest = process.argv.find((argument) => argument.startsWith("--self-test-")) ?? null;

const TEMPLATE_SCHEMA = "donggrol.part2_4.toss_human_evidence_template.v1";
const READINESS_SCHEMA = "donggrol.part2_4.toss_human_evidence_readiness.v1";
const PART_IDS = ["P2", "P3", "P4"];
const LANE_CODES = ["BLIND", "WEB", "TOSS", "ADRAIL", "BLACKOUT", "SAVE"];
const STABLE_AD_SCREENS = ["catalog", "world_map", "safehouse", "result", "gallery"];
const CRITICAL_AD_SCREENS = [
  "event_dialogue",
  "meaningful_choice",
  "cutscene",
  "combat",
  "irreversible_confirmation",
  "blocking_modal",
  "recall",
  "ending_playback"
];
const PART_CONTRACTS = {
  P2: {
    chapter_ids: ["CH06", "CH07", "CH08", "CH09", "CH10"],
    blind_minimum_seconds: 600
  },
  P3: {
    chapter_ids: ["CH11", "CH12", "CH13", "CH14", "CH15"],
    blind_minimum_seconds: 600
  },
  P4: {
    chapter_ids: ["CH16", "CH17", "CH18", "CH19", "CH20"],
    blind_minimum_seconds: 900
  }
};

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/u, ""));
}

function sha256Bytes(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function sha256File(filePath) {
  return sha256Bytes(fs.readFileSync(filePath));
}

function sha256Text(value) {
  return sha256Bytes(Buffer.from(value, "utf8"));
}

function serialized(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

function clone(value) {
  return structuredClone(value);
}

function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isSha256(value) {
  return typeof value === "string" && /^[a-f0-9]{64}$/u.test(value);
}

function validTimestamp(value) {
  return typeof value === "string" && value.length > 0 && Number.isFinite(Date.parse(value));
}

function elapsedSeconds(startedAt, endedAt) {
  if (!validTimestamp(startedAt) || !validTimestamp(endedAt)) return null;
  return (Date.parse(endedAt) - Date.parse(startedAt)) / 1000;
}

function substantiveIdentity(value) {
  if (typeof value !== "string" || value.trim().length < 3) return false;
  return !/(?:emulator|simulator|desktop|fake|dummy|sample|unknown|test[-_ ]?device|placeholder)/iu.test(value);
}

function exactJson(left, right) {
  return JSON.stringify(left) === JSON.stringify(right);
}

function buildSourceBinding() {
  const registry = readJson(sealPath);
  const kit = readJson(humanKitPath);
  if (registry.schema !== "donggrol.part_completion_seal_registry.v1") {
    throw new Error("toss_human_readiness_completion_seal_schema_invalid");
  }
  if (kit.schema !== "donggrol.part2_4.human_evidence_kit.v1"
    || !isSha256(kit.source_packet?.packet_fingerprint)) {
    throw new Error("toss_human_readiness_source_packet_invalid");
  }
  const partSourceFingerprints = {};
  for (const partId of PART_IDS) {
    const seal = registry.seals?.find((entry) => entry.part_id === partId);
    if (!seal
      || seal.source_fingerprint?.algorithm !== "sha256-stable-path-content-v1"
      || !isSha256(seal.source_fingerprint?.sha256)) {
      throw new Error(`toss_human_readiness_source_fingerprint_invalid:${partId}`);
    }
    partSourceFingerprints[partId] = {
      algorithm: seal.source_fingerprint.algorithm,
      sha256: seal.source_fingerprint.sha256
    };
  }
  return {
    completion_seal_registry_schema: registry.schema,
    human_evidence_packet_schema: kit.source_packet.schema,
    human_evidence_packet_fingerprint: kit.source_packet.packet_fingerprint,
    part_source_fingerprints: partSourceFingerprints
  };
}

function blankBlindSession(partId, index) {
  return {
    session_id: `${partId}-BLIND-${String(index + 1).padStart(2, "0")}`,
    participant_key_sha256: null,
    no_coaching_confirmed: false,
    facilitator_interventions: null,
    started_at: null,
    ended_at: null,
    duration_seconds: null,
    route_ids: [],
    reached_ending_id: null,
    scores: {
      immersion: null,
      interest: null,
      fairness: null
    },
    observation_note: null,
    evidence_refs: [],
    participant_signature_sha256: null,
    observer_signature_sha256: null,
    accepted: false
  };
}

function blankDeviceSession(partId, platformMode) {
  return {
    session_id: `${partId}-DEVICE-${platformMode === "web_pwa" ? "WEB" : "TOSS"}-01`,
    platform_mode: platformMode,
    physical_device_confirmed: false,
    emulator_or_simulator: null,
    device_model: null,
    os_version: null,
    browser_or_container: null,
    viewport_width_px: null,
    viewport_height_px: null,
    started_at: null,
    ended_at: null,
    duration_seconds: null,
    observation_note: null,
    evidence_refs: [],
    observer_signature_sha256: null,
    accepted: false
  };
}

function blankPart(partId, sourceBinding) {
  const contract = PART_CONTRACTS[partId];
  return {
    part_id: partId,
    source_fingerprint: clone(sourceBinding.part_source_fingerprints[partId]),
    requirements: {
      chapter_ids: [...contract.chapter_ids],
      blind_sessions_required: 3,
      blind_minimum_seconds_per_session: contract.blind_minimum_seconds,
      distinct_routes_required: 2,
      device_modes_required: ["web_pwa", "toss_webview"],
      device_minimum_seconds_per_mode: 300,
      viewport_width_min_px: 360,
      viewport_width_max_px: 430,
      actual_bottom_rail_observation_required: true,
      actual_critical_blackout_observation_required: true,
      save_restore_observation_required: true
    },
    observations: {
      blind_playtest: {
        completed: false,
        observed_route_ids: [],
        sessions: Array.from({ length: 3 }, (_, index) => blankBlindSession(partId, index))
      },
      devices: {
        completed: false,
        sessions: [blankDeviceSession(partId, "web_pwa"), blankDeviceSession(partId, "toss_webview")]
      },
      advertising: {
        completed: false,
        bottom_rail: {
          observed: false,
          sdk_callbacks: [],
          observation_note: null,
          observer_signature_sha256: null,
          accepted: false
        },
        critical_blackout: {
          observed: false,
          surface_events: [],
          observation_note: null,
          observer_signature_sha256: null,
          accepted: false
        }
      },
      save_restore: {
        completed: false,
        save_observed: false,
        restore_observed: false,
        same_checkpoint_confirmed: false,
        checkpoint_before: null,
        checkpoint_after: null,
        savev2_sha256_before: null,
        savev2_sha256_after: null,
        evidence_refs: [],
        observation_note: null,
        observer_signature_sha256: null,
        accepted: false
      }
    },
    human_evidence_proven: false,
    score_950_proven: false,
    part_readiness_accepted: false,
    public_go_allowed: false,
    app_go_allowed: false,
    release_go_allowed: false
  };
}

function buildBlankTemplate(sourceBinding) {
  return {
    schema: TEMPLATE_SCHEMA,
    template_only: true,
    use_as_proof: false,
    autofill_allowed: false,
    autofill_used: false,
    source_binding: clone(sourceBinding),
    evidence_rules: {
      evidence_id_pattern: "^DGB-(P2|P3|P4)-(BLIND|WEB|TOSS|ADRAIL|BLACKOUT|SAVE)-[0-9]{2}-[A-F0-9]{12}$",
      evidence_id_hash_rule: "The final 12 uppercase characters must equal artifact_sha256[0:12].toUpperCase().",
      artifact_hash_rule: "SHA-256 of the original evidence file bytes; screenshots, recordings, and callback captures are never synthesized by this audit.",
      participant_hash_rule: "SHA-256 of UTF-8 'donggrol.participant.v1\\n' plus an operator-supplied pseudonymous participant key; raw identity is not stored.",
      signature_hash_rule: "SHA-256 of the real person's offline signed session export bytes; this audit never creates signatures.",
      duplicate_participant_scope: "within_each_part",
      autofill_allowed: false
    },
    human_observation_completed: false,
    human_evidence_proven: false,
    score_950_proven: false,
    public_go_allowed: false,
    app_go_allowed: false,
    release_go_allowed: false,
    parts: Object.fromEntries(PART_IDS.map((partId) => [partId, blankPart(partId, sourceBinding)]))
  };
}

function evidenceRef(partId, laneCode, sequence, seed) {
  const artifactSha256 = sha256Text(`synthetic-validator-only:${seed}`);
  return {
    evidence_id: `DGB-${partId}-${laneCode}-${String(sequence).padStart(2, "0")}-${artifactSha256.slice(0, 12).toUpperCase()}`,
    artifact_sha256: artifactSha256,
    captured_at: "2026-08-02T01:00:00.000Z"
  };
}

function validateEvidenceRefs(refs, partId, laneCode, context, errors) {
  if (!Array.isArray(refs) || refs.length === 0) {
    errors.push({ code: "evidence_ref_missing", detail: context });
    return;
  }
  const pattern = new RegExp(`^DGB-${partId}-${laneCode}-[0-9]{2}-([A-F0-9]{12})$`, "u");
  const ids = new Set();
  for (const ref of refs) {
    const match = typeof ref?.evidence_id === "string" ? ref.evidence_id.match(pattern) : null;
    if (!match || !isSha256(ref?.artifact_sha256)
      || match[1] !== ref.artifact_sha256.slice(0, 12).toUpperCase()
      || !validTimestamp(ref?.captured_at)) {
      errors.push({ code: "evidence_id_hash_rule_mismatch", detail: context });
      continue;
    }
    if (ids.has(ref.evidence_id)) errors.push({ code: "duplicate_evidence_id", detail: context });
    ids.add(ref.evidence_id);
  }
}

function validateBlind(part, errors) {
  const partId = part.part_id;
  const lane = part.observations?.blind_playtest;
  const sessions = Array.isArray(lane?.sessions) ? lane.sessions : [];
  if (lane?.completed !== true || sessions.length !== 3) {
    errors.push({ code: "blind_session_count_invalid", detail: partId });
    return;
  }
  const participants = sessions.map((session) => session.participant_key_sha256);
  if (participants.some((value) => !isSha256(value)) || new Set(participants).size !== sessions.length) {
    errors.push({ code: "duplicate_or_invalid_participant", detail: partId });
  }
  const observedRoutes = new Set();
  for (const [index, session] of sessions.entries()) {
    if (session.session_id !== `${partId}-BLIND-${String(index + 1).padStart(2, "0")}`) {
      errors.push({ code: "blind_session_id_invalid", detail: `${partId}:${index}` });
    }
    if (session.no_coaching_confirmed !== true || session.facilitator_interventions !== 0) {
      errors.push({ code: "blind_session_coached", detail: session.session_id });
    }
    const elapsed = elapsedSeconds(session.started_at, session.ended_at);
    const minimum = PART_CONTRACTS[partId].blind_minimum_seconds;
    if (elapsed === null || elapsed < minimum || session.duration_seconds < minimum
      || Math.abs(elapsed - session.duration_seconds) > 30) {
      errors.push({ code: "blind_session_too_short", detail: session.session_id });
    }
    if (!Array.isArray(session.route_ids) || session.route_ids.length === 0) {
      errors.push({ code: "blind_route_missing", detail: session.session_id });
    } else {
      for (const routeId of session.route_ids) {
        if (typeof routeId === "string" && routeId.length >= 3) observedRoutes.add(routeId);
      }
    }
    if (typeof session.reached_ending_id !== "string" || session.reached_ending_id.length < 3) {
      errors.push({ code: "blind_ending_missing", detail: session.session_id });
    }
    if (!isRecord(session.scores)
      || Object.values(session.scores).some((score) => !Number.isInteger(score) || score < 1 || score > 50)) {
      errors.push({ code: "blind_score_invalid", detail: session.session_id });
    }
    if (typeof session.observation_note !== "string" || session.observation_note.trim().length < 24) {
      errors.push({ code: "blind_observation_thin", detail: session.session_id });
    }
    validateEvidenceRefs(session.evidence_refs, partId, "BLIND", session.session_id, errors);
    if (!isSha256(session.participant_signature_sha256) || !isSha256(session.observer_signature_sha256)
      || session.accepted !== true) {
      errors.push({ code: "blind_signature_or_acceptance_missing", detail: session.session_id });
    }
  }
  if (observedRoutes.size < 2) errors.push({ code: "single_route_only", detail: partId });
  if (!Array.isArray(lane.observed_route_ids)
    || new Set(lane.observed_route_ids).size < 2
    || [...observedRoutes].some((routeId) => !lane.observed_route_ids.includes(routeId))) {
    errors.push({ code: "blind_route_summary_mismatch", detail: partId });
  }
}

function validateDevices(part, errors) {
  const partId = part.part_id;
  const lane = part.observations?.devices;
  const sessions = Array.isArray(lane?.sessions) ? lane.sessions : [];
  if (lane?.completed !== true || sessions.length !== 2) {
    errors.push({ code: "device_modes_missing", detail: partId });
    return;
  }
  for (const mode of ["web_pwa", "toss_webview"]) {
    const session = sessions.find((entry) => entry.platform_mode === mode);
    if (!session) {
      errors.push({ code: "device_mode_missing", detail: `${partId}:${mode}` });
      continue;
    }
    const expectedLane = mode === "web_pwa" ? "WEB" : "TOSS";
    const elapsed = elapsedSeconds(session.started_at, session.ended_at);
    if (session.physical_device_confirmed !== true || session.emulator_or_simulator !== false
      || !substantiveIdentity(session.device_model)
      || !substantiveIdentity(session.os_version)
      || !substantiveIdentity(session.browser_or_container)) {
      errors.push({ code: "fake_or_unidentified_device", detail: session.session_id });
    }
    if (!Number.isInteger(session.viewport_width_px)
      || session.viewport_width_px < 360
      || session.viewport_width_px > 430
      || !Number.isInteger(session.viewport_height_px)
      || session.viewport_height_px < 640) {
      errors.push({ code: "device_viewport_invalid", detail: session.session_id });
    }
    if (elapsed === null || elapsed < 300 || session.duration_seconds < 300
      || Math.abs(elapsed - session.duration_seconds) > 30) {
      errors.push({ code: "device_session_too_short", detail: session.session_id });
    }
    if (typeof session.observation_note !== "string" || session.observation_note.trim().length < 24) {
      errors.push({ code: "device_observation_thin", detail: session.session_id });
    }
    validateEvidenceRefs(session.evidence_refs, partId, expectedLane, session.session_id, errors);
    if (!isSha256(session.observer_signature_sha256) || session.accepted !== true) {
      errors.push({ code: "device_signature_or_acceptance_missing", detail: session.session_id });
    }
  }
}

function validateAdvertising(part, errors) {
  const partId = part.part_id;
  const lane = part.observations?.advertising;
  const bottom = lane?.bottom_rail;
  const blackout = lane?.critical_blackout;
  if (lane?.completed !== true) errors.push({ code: "advertising_observation_incomplete", detail: partId });
  const callbacks = Array.isArray(bottom?.sdk_callbacks) ? bottom.sdk_callbacks : [];
  if (bottom?.observed !== true || bottom?.accepted !== true
    || !callbacks.some((callback) => callback.callback_type === "rendered")) {
    errors.push({ code: "bottom_rail_not_observed", detail: partId });
  }
  for (const callback of callbacks) {
    if (callback.source !== "apps_in_toss_sdk"
      || !["rendered", "no_fill", "failed"].includes(callback.callback_type)
      || !STABLE_AD_SCREENS.includes(callback.screen)
      || !validTimestamp(callback.observed_at)) {
      errors.push({ code: "false_ad_callback", detail: partId });
    }
    validateEvidenceRefs([callback.evidence_ref], partId, "ADRAIL", `${partId}:bottom_rail`, errors);
  }
  if (typeof bottom?.observation_note !== "string" || bottom.observation_note.trim().length < 24
    || !isSha256(bottom?.observer_signature_sha256)) {
    errors.push({ code: "bottom_rail_signature_or_note_missing", detail: partId });
  }

  const surfaceEvents = Array.isArray(blackout?.surface_events) ? blackout.surface_events : [];
  if (blackout?.observed !== true || blackout?.accepted !== true || surfaceEvents.length === 0) {
    errors.push({ code: "critical_blackout_not_observed", detail: partId });
  }
  for (const event of surfaceEvents) {
    if (event.schema !== "donggrol.toss_surface_state.v1"
      || !CRITICAL_AD_SCREENS.includes(event.screen)
      || event.ad_eligible !== false
      || event.banner_rail_visible !== false
      || !validTimestamp(event.observed_at)) {
      errors.push({ code: "critical_blackout_state_invalid", detail: partId });
    }
    validateEvidenceRefs([event.evidence_ref], partId, "BLACKOUT", `${partId}:blackout`, errors);
  }
  if (typeof blackout?.observation_note !== "string" || blackout.observation_note.trim().length < 24
    || !isSha256(blackout?.observer_signature_sha256)) {
    errors.push({ code: "critical_blackout_signature_or_note_missing", detail: partId });
  }
}

function validateSaveRestore(part, errors) {
  const partId = part.part_id;
  const lane = part.observations?.save_restore;
  if (lane?.completed !== true
    || lane.save_observed !== true
    || lane.restore_observed !== true
    || lane.same_checkpoint_confirmed !== true
    || typeof lane.checkpoint_before !== "string"
    || lane.checkpoint_before.length < 3
    || lane.checkpoint_before !== lane.checkpoint_after
    || !isSha256(lane.savev2_sha256_before)
    || !isSha256(lane.savev2_sha256_after)
    || lane.accepted !== true) {
    errors.push({ code: "save_restore_not_proven", detail: partId });
  }
  validateEvidenceRefs(lane?.evidence_refs, partId, "SAVE", `${partId}:save_restore`, errors);
  if (typeof lane?.observation_note !== "string" || lane.observation_note.trim().length < 24
    || !isSha256(lane?.observer_signature_sha256)) {
    errors.push({ code: "save_restore_signature_or_note_missing", detail: partId });
  }
}

function validateCompletedCandidate(candidate, sourceBinding) {
  const errors = [];
  if (!isRecord(candidate)
    || candidate.schema !== TEMPLATE_SCHEMA
    || candidate.template_only !== false
    || candidate.use_as_proof !== true
    || candidate.autofill_allowed !== false
    || candidate.autofill_used !== false) {
    errors.push({ code: "candidate_root_contract_invalid", detail: "root" });
  }
  if (!exactJson(candidate?.source_binding, sourceBinding)) {
    errors.push({ code: "source_fingerprint_mismatch", detail: "source_binding" });
  }
  if (candidate?.human_evidence_proven !== false
    || candidate?.score_950_proven !== false
    || candidate?.public_go_allowed !== false
    || candidate?.app_go_allowed !== false
    || candidate?.release_go_allowed !== false) {
    errors.push({ code: "false_go_or_proof", detail: "root" });
  }
  for (const partId of PART_IDS) {
    const part = candidate?.parts?.[partId];
    if (!part || part.part_id !== partId
      || !exactJson(part.source_fingerprint, sourceBinding.part_source_fingerprints[partId])) {
      errors.push({ code: "source_fingerprint_mismatch", detail: partId });
      continue;
    }
    if (part.human_evidence_proven !== false
      || part.score_950_proven !== false
      || part.part_readiness_accepted !== false
      || part.public_go_allowed !== false
      || part.app_go_allowed !== false
      || part.release_go_allowed !== false) {
      errors.push({ code: "false_go_or_proof", detail: partId });
    }
    validateBlind(part, errors);
    validateDevices(part, errors);
    validateAdvertising(part, errors);
    validateSaveRestore(part, errors);
  }
  return { pass: errors.length === 0, errors };
}

function makeSyntheticValidCandidate(blankTemplate) {
  const candidate = clone(blankTemplate);
  candidate.template_only = false;
  candidate.use_as_proof = true;
  for (const [partIndex, partId] of PART_IDS.entries()) {
    const part = candidate.parts[partId];
    const minimum = PART_CONTRACTS[partId].blind_minimum_seconds;
    part.observations.blind_playtest.completed = true;
    part.observations.blind_playtest.observed_route_ids = ["route_audit", "route_evidence"];
    for (const [index, session] of part.observations.blind_playtest.sessions.entries()) {
      session.participant_key_sha256 = sha256Text(`donggrol.participant.v1\nsynthetic-${partId}-${index}`);
      session.no_coaching_confirmed = true;
      session.facilitator_interventions = 0;
      session.started_at = `2026-08-02T0${partIndex + 1}:00:00.000Z`;
      session.ended_at = new Date(Date.parse(session.started_at) + minimum * 1000).toISOString();
      session.duration_seconds = minimum;
      session.route_ids = [index === 1 ? "route_evidence" : "route_audit"];
      session.reached_ending_id = `${partId}_SYNTHETIC_END_${index + 1}`;
      session.scores = { immersion: 42 + index, interest: 43 + index, fairness: 41 + index };
      session.observation_note = `Synthetic validator-only blind observation for ${partId} session ${index + 1}; never persisted as evidence.`;
      session.evidence_refs = [evidenceRef(partId, "BLIND", index + 1, `${partId}:blind:${index}`)];
      session.participant_signature_sha256 = sha256Text(`${partId}:participant-signature:${index}`);
      session.observer_signature_sha256 = sha256Text(`${partId}:observer-signature:${index}`);
      session.accepted = true;
    }

    part.observations.devices.completed = true;
    for (const [index, session] of part.observations.devices.sessions.entries()) {
      const laneCode = session.platform_mode === "web_pwa" ? "WEB" : "TOSS";
      session.physical_device_confirmed = true;
      session.emulator_or_simulator = false;
      session.device_model = "Samsung Galaxy S24";
      session.os_version = "Android 16 physical handset";
      session.browser_or_container = session.platform_mode === "web_pwa" ? "Chrome PWA" : "Toss WebView";
      session.viewport_width_px = 390;
      session.viewport_height_px = 844;
      session.started_at = `2026-08-02T0${partIndex + 4}:00:00.000Z`;
      session.ended_at = new Date(Date.parse(session.started_at) + 300 * 1000).toISOString();
      session.duration_seconds = 300;
      session.observation_note = `Synthetic validator-only ${session.platform_mode} physical device observation; never persisted.`;
      session.evidence_refs = [evidenceRef(partId, laneCode, 1, `${partId}:device:${index}`)];
      session.observer_signature_sha256 = sha256Text(`${partId}:device-signature:${index}`);
      session.accepted = true;
    }

    const advertising = part.observations.advertising;
    advertising.completed = true;
    advertising.bottom_rail.observed = true;
    advertising.bottom_rail.sdk_callbacks = [{
      source: "apps_in_toss_sdk",
      callback_type: "rendered",
      screen: "world_map",
      observed_at: "2026-08-02T08:00:00.000Z",
      evidence_ref: evidenceRef(partId, "ADRAIL", 1, `${partId}:adrail`)
    }];
    advertising.bottom_rail.observation_note = "Synthetic validator-only bottom rail callback observation; never persisted as real evidence.";
    advertising.bottom_rail.observer_signature_sha256 = sha256Text(`${partId}:adrail-signature`);
    advertising.bottom_rail.accepted = true;
    advertising.critical_blackout.observed = true;
    advertising.critical_blackout.surface_events = [{
      schema: "donggrol.toss_surface_state.v1",
      screen: "combat",
      ad_eligible: false,
      banner_rail_visible: false,
      observed_at: "2026-08-02T08:01:00.000Z",
      evidence_ref: evidenceRef(partId, "BLACKOUT", 1, `${partId}:blackout`)
    }];
    advertising.critical_blackout.observation_note = "Synthetic validator-only critical blackout observation; never persisted as real evidence.";
    advertising.critical_blackout.observer_signature_sha256 = sha256Text(`${partId}:blackout-signature`);
    advertising.critical_blackout.accepted = true;

    const save = part.observations.save_restore;
    save.completed = true;
    save.save_observed = true;
    save.restore_observed = true;
    save.same_checkpoint_confirmed = true;
    save.checkpoint_before = `${partId}:synthetic-checkpoint`;
    save.checkpoint_after = save.checkpoint_before;
    save.savev2_sha256_before = sha256Text(`${partId}:save-before`);
    save.savev2_sha256_after = sha256Text(`${partId}:save-after`);
    save.evidence_refs = [evidenceRef(partId, "SAVE", 1, `${partId}:save-restore`)];
    save.observation_note = "Synthetic validator-only SaveV2 restore observation; never persisted as real evidence.";
    save.observer_signature_sha256 = sha256Text(`${partId}:save-signature`);
    save.accepted = true;
  }
  return candidate;
}

const sourceBinding = buildSourceBinding();
const expectedBlankTemplate = buildBlankTemplate(sourceBinding);

const negativeDefinitions = [
  {
    id: "duplicate_participant",
    expected_code: "duplicate_or_invalid_participant",
    kind: "candidate",
    mutate(value) {
      value.parts.P2.observations.blind_playtest.sessions[1].participant_key_sha256 =
        value.parts.P2.observations.blind_playtest.sessions[0].participant_key_sha256;
    }
  },
  {
    id: "short_session",
    expected_code: "blind_session_too_short",
    kind: "candidate",
    mutate(value) {
      value.parts.P4.observations.blind_playtest.sessions[0].duration_seconds = 899;
    }
  },
  {
    id: "single_route",
    expected_code: "single_route_only",
    kind: "candidate",
    mutate(value) {
      const lane = value.parts.P3.observations.blind_playtest;
      lane.observed_route_ids = ["route_audit"];
      lane.sessions.forEach((session) => { session.route_ids = ["route_audit"]; });
    }
  },
  {
    id: "fake_device",
    expected_code: "fake_or_unidentified_device",
    kind: "candidate",
    mutate(value) {
      const session = value.parts.P2.observations.devices.sessions[1];
      session.emulator_or_simulator = true;
      session.device_model = "Android emulator";
    }
  },
  {
    id: "false_ad_callback",
    expected_code: "false_ad_callback",
    kind: "candidate",
    mutate(value) {
      value.parts.P4.observations.advertising.bottom_rail.sdk_callbacks[0].source = "synthetic_callback";
    }
  },
  {
    id: "false_go",
    expected_code: "false_go_or_proof",
    kind: "candidate",
    mutate(value) {
      value.parts.P2.release_go_allowed = true;
    }
  },
  {
    id: "stale_source_fingerprint",
    expected_code: "source_fingerprint_mismatch",
    kind: "candidate",
    mutate(value) {
      value.parts.P3.source_fingerprint.sha256 = "f".repeat(64);
    }
  },
  {
    id: "evidence_id_hash_mismatch",
    expected_code: "evidence_id_hash_rule_mismatch",
    kind: "candidate",
    mutate(value) {
      value.parts.P2.observations.save_restore.evidence_refs[0].artifact_sha256 = "a".repeat(64);
    }
  },
  {
    id: "missing_save_restore",
    expected_code: "save_restore_not_proven",
    kind: "candidate",
    mutate(value) {
      value.parts.P4.observations.save_restore.restore_observed = false;
    }
  },
  {
    id: "autofill_template",
    expected_code: "blank_template_drift",
    kind: "blank",
    mutate(value) {
      value.parts.P2.observations.blind_playtest.sessions[0].participant_key_sha256 = "a".repeat(64);
    }
  }
];

function runNegative(definition) {
  if (definition.kind === "blank") {
    const mutated = clone(expectedBlankTemplate);
    definition.mutate(mutated);
    const caught = !exactJson(mutated, expectedBlankTemplate);
    return {
      id: definition.id,
      expected_code: definition.expected_code,
      caught,
      observed_codes: caught ? ["blank_template_drift"] : []
    };
  }
  const mutated = makeSyntheticValidCandidate(expectedBlankTemplate);
  definition.mutate(mutated);
  const result = validateCompletedCandidate(mutated, sourceBinding);
  return {
    id: definition.id,
    expected_code: definition.expected_code,
    caught: result.pass === false && result.errors.some((error) => error.code === definition.expected_code),
    observed_codes: [...new Set(result.errors.map((error) => error.code))]
  };
}

const positiveCandidateResult = validateCompletedCandidate(
  makeSyntheticValidCandidate(expectedBlankTemplate),
  sourceBinding
);
const negativeMutations = negativeDefinitions.map(runNegative);

if (selfTest) {
  const id = selfTest.slice("--self-test-".length).replaceAll("-", "_");
  if (id === "valid") {
    if (!positiveCandidateResult.pass) {
      console.error(JSON.stringify(positiveCandidateResult.errors, null, 2));
      process.exit(1);
    }
    console.log("[part2-4-toss-human-readiness] synthetic validator fixture accepted; persisted=false");
    process.exit(0);
  }
  const mutation = negativeMutations.find((entry) => entry.id === id);
  if (!mutation) throw new Error(`Unknown self-test: ${selfTest}`);
  if (!mutation.caught) {
    console.error(`[part2-4-toss-human-readiness] negative mutation escaped: ${mutation.id}`);
    process.exit(1);
  }
  console.log(`[part2-4-toss-human-readiness] negative mutation detected: ${mutation.id}`);
  process.exit(0);
}

let templateUnderAudit = expectedBlankTemplate;
if (noWrite) {
  if (!fs.existsSync(templatePath)) throw new Error("toss_human_readiness_template_missing");
  templateUnderAudit = readJson(templatePath);
}
const templateExact = exactJson(templateUnderAudit, expectedBlankTemplate);
const partContractsPass = PART_IDS.every((partId) => {
  const part = templateUnderAudit.parts?.[partId];
  const contract = PART_CONTRACTS[partId];
  return part?.requirements?.blind_sessions_required === 3
    && part.requirements.blind_minimum_seconds_per_session === contract.blind_minimum_seconds
    && part.requirements.distinct_routes_required === 2
    && exactJson(part.requirements.chapter_ids, contract.chapter_ids)
    && exactJson(part.requirements.device_modes_required, ["web_pwa", "toss_webview"])
    && part.requirements.device_minimum_seconds_per_mode === 300
    && part.requirements.viewport_width_min_px === 360
    && part.requirements.viewport_width_max_px === 430;
});
const blankBoundaryPass = templateUnderAudit.template_only === true
  && templateUnderAudit.use_as_proof === false
  && templateUnderAudit.autofill_allowed === false
  && templateUnderAudit.autofill_used === false
  && templateUnderAudit.human_observation_completed === false
  && templateUnderAudit.human_evidence_proven === false
  && templateUnderAudit.score_950_proven === false
  && templateUnderAudit.public_go_allowed === false
  && templateUnderAudit.app_go_allowed === false
  && templateUnderAudit.release_go_allowed === false
  && PART_IDS.every((partId) => {
    const part = templateUnderAudit.parts?.[partId];
    return part?.human_evidence_proven === false
      && part.score_950_proven === false
      && part.part_readiness_accepted === false
      && part.public_go_allowed === false
      && part.app_go_allowed === false
      && part.release_go_allowed === false;
  });
const sourceBindingPass = exactJson(templateUnderAudit.source_binding, sourceBinding);
const negativePass = negativeMutations.every((entry) => entry.caught);
const checks = [
  { id: "TOSS-HUMAN-READY-001", pass: sourceBindingPass, detail: "template binds the exact P2/P3/P4 completion-seal fingerprints and current human-evidence packet fingerprint" },
  { id: "TOSS-HUMAN-READY-002", pass: templateExact, detail: "persisted blank template exactly matches the deterministic no-autofill contract" },
  { id: "TOSS-HUMAN-READY-003", pass: partContractsPass, detail: "P2/P3 require three 10-minute blind sessions; P4 requires three 15-minute sessions; every Part requires two routes" },
  { id: "TOSS-HUMAN-READY-004", pass: PART_IDS.every((partId) => templateUnderAudit.parts?.[partId]?.observations?.blind_playtest?.sessions?.length === 3), detail: "nine independent blind-session slots are present and empty" },
  { id: "TOSS-HUMAN-READY-005", pass: PART_IDS.every((partId) => exactJson(templateUnderAudit.parts?.[partId]?.observations?.devices?.sessions?.map((entry) => entry.platform_mode), ["web_pwa", "toss_webview"])), detail: "each Part has empty Web/PWA and Toss WebView physical-device slots at 360-430px and five minutes minimum" },
  { id: "TOSS-HUMAN-READY-006", pass: PART_IDS.every((partId) => templateUnderAudit.parts?.[partId]?.observations?.advertising?.bottom_rail?.observed === false && templateUnderAudit.parts?.[partId]?.observations?.advertising?.critical_blackout?.observed === false), detail: "bottom-rail SDK callbacks and critical-screen blackout require actual observation; both remain empty" },
  { id: "TOSS-HUMAN-READY-007", pass: PART_IDS.every((partId) => templateUnderAudit.parts?.[partId]?.observations?.save_restore?.save_observed === false && templateUnderAudit.parts?.[partId]?.observations?.save_restore?.restore_observed === false), detail: "SaveV2 save/restore slots exist and remain unobserved" },
  { id: "TOSS-HUMAN-READY-008", pass: templateUnderAudit.evidence_rules?.autofill_allowed === false
    && templateUnderAudit.evidence_rules?.evidence_id_pattern === "^DGB-(P2|P3|P4)-(BLIND|WEB|TOSS|ADRAIL|BLACKOUT|SAVE)-[0-9]{2}-[A-F0-9]{12}$"
    && templateUnderAudit.evidence_rules?.evidence_id_hash_rule?.includes("artifact_sha256[0:12]")
    && templateUnderAudit.evidence_rules?.signature_hash_rule?.includes("never creates signatures"), detail: "evidence IDs are hash-bound, signatures are external-only, and autofill is forbidden" },
  { id: "TOSS-HUMAN-READY-009", pass: positiveCandidateResult.pass, detail: "an in-memory validator-only fixture proves the completed-candidate contract without persisting synthetic evidence" },
  { id: "TOSS-HUMAN-READY-010", pass: negativePass, detail: `negative mutations ${negativeMutations.filter((entry) => entry.caught).length}/${negativeMutations.length}` },
  { id: "TOSS-HUMAN-READY-011", pass: blankBoundaryPass, detail: "all observations, signatures, scores, proof, and GO remain false/null/empty" }
];
const pass = checks.every((check) => check.pass);
const templateText = serialized(expectedBlankTemplate);
const report = {
  schema: READINESS_SCHEMA,
  generated_at: new Date().toISOString(),
  approval_ref: "APR-026",
  task_scope: "P2-P4 Toss human evidence readiness only",
  pass,
  status: pass ? "template_ready_real_human_observation_pending" : "toss_human_evidence_readiness_failed",
  source_binding: sourceBinding,
  template: {
    path: "docs/ops/PART2_4_TOSS_HUMAN_EVIDENCE_TEMPLATE.json",
    bytes: Buffer.byteLength(templateText),
    sha256: sha256Text(templateText),
    exact: templateExact,
    autofill_performed: false
  },
  checks,
  parts: PART_IDS.map((partId) => ({
    part_id: partId,
    source_fingerprint_sha256: sourceBinding.part_source_fingerprints[partId].sha256,
    blind_sessions_required: 3,
    blind_minimum_seconds: PART_CONTRACTS[partId].blind_minimum_seconds,
    distinct_routes_required: 2,
    device_modes: ["web_pwa", "toss_webview"],
    device_minimum_seconds_per_mode: 300,
    viewport_width_range_px: [360, 430],
    observations_completed: false,
    participant_signatures_present: false,
    observer_signatures_present: false,
    scores_present: false,
    human_evidence_proven: false,
    score_950_proven: false,
    release_go_allowed: false
  })),
  negative_mutations: negativeMutations,
  evidence_boundary: {
    synthetic_validator_fixture_persisted: false,
    human_observation_completed: false,
    human_evidence_proven: false,
    physical_device_proven: false,
    actual_ad_callback_proven: false,
    save_restore_proven: false,
    score_950_proven: false,
    public_go_allowed: false,
    app_go_allowed: false,
    release_go_allowed: false
  },
  source_hashes: {
    "docs/ops/PART1_4_COMPLETION_SEALS.json": sha256File(sealPath),
    "docs/ops/PART2_4_HUMAN_EVIDENCE_KIT.json": sha256File(humanKitPath)
  }
};

if (!noWrite) {
  fs.writeFileSync(templatePath, templateText, "utf8");
  fs.writeFileSync(reportJsonPath, serialized(report), "utf8");
  fs.writeFileSync(reportMdPath, `${[
    "# P2-P4 Toss Human Evidence Readiness",
    "",
    `- pass: ${pass}`,
    `- status: \`${report.status}\``,
    "- template only / autofill: `true / false`",
    "- human observation / physical device / actual ad callback / save-restore: `false / false / false / false`",
    "- score 950 / public GO / app GO / release GO: `false / false / false / false`",
    `- human-evidence packet fingerprint: \`${sourceBinding.human_evidence_packet_fingerprint}\``,
    `- negative mutations: ${negativeMutations.filter((entry) => entry.caught).length}/${negativeMutations.length}`,
    "",
    "## Part requirements",
    "",
    "| Part | Source fingerprint | Blind sessions | Minimum/session | Routes | Device modes | Viewport | Device duration |",
    "| --- | --- | ---: | ---: | ---: | --- | --- | ---: |",
    ...report.parts.map((part) => `| ${part.part_id} | \`${part.source_fingerprint_sha256}\` | ${part.blind_sessions_required} | ${part.blind_minimum_seconds}s | ${part.distinct_routes_required} | ${part.device_modes.join(", ")} | ${part.viewport_width_range_px.join("-")}px | ${part.device_minimum_seconds_per_mode}s |`),
    "",
    "## Readiness checks",
    "",
    "| Check | Pass | Detail |",
    "| --- | --- | --- |",
    ...checks.map((check) => `| ${check.id} | ${check.pass} | ${check.detail} |`),
    "",
    "## Negative mutations",
    "",
    "| Mutation | Expected code | Caught |",
    "| --- | --- | --- |",
    ...negativeMutations.map((entry) => `| ${entry.id} | ${entry.expected_code} | ${entry.caught} |`),
    "",
    "This packet is a blank preparation contract. It is not human evidence and cannot change a score, seal, bundle, or GO state.",
    ""
  ].join("\n")}\n`, "utf8");
}

console.log(`[part2-4-toss-human-readiness] pass=${pass} checks=${checks.filter((check) => check.pass).length}/${checks.length} negatives=${negativeMutations.filter((entry) => entry.caught).length}/${negativeMutations.length} human=false go=false`);
if (!pass) {
  console.error(JSON.stringify({
    failed_checks: checks.filter((check) => !check.pass),
    escaped_mutations: negativeMutations.filter((entry) => !entry.caught),
    positive_candidate_errors: positiveCandidateResult.errors
  }, null, 2));
  process.exit(1);
}
