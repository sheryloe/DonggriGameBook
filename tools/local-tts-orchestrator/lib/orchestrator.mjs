import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/u, ""));
}

export function sha256(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function assert(condition, code) {
  if (!condition) throw new Error(code);
}

function resolveRepoPath(root, value) {
  return path.resolve(root, ...String(value).split(/[\\/]/u));
}

export function loadAuthority(root, configPath = "tools/local-tts-orchestrator/config.json") {
  const configFile = resolveRepoPath(root, configPath);
  const config = readJson(configFile);
  const lineLockFile = resolveRepoPath(root, config.line_lock);
  const profilesFile = resolveRepoPath(root, config.speaker_profiles);
  const overridesFile = resolveRepoPath(root, config.spoken_text_overrides);
  return {
    root,
    configFile,
    lineLockFile,
    profilesFile,
    overridesFile,
    config,
    lineLock: readJson(lineLockFile),
    profiles: readJson(profilesFile),
    overrides: readJson(overridesFile),
  };
}

export function validateAuthority(authority) {
  const { config, lineLock, profiles, overrides } = authority;
  assert(config.schema === "donggrol.local_tts_orchestrator.v1", "config_schema_mismatch");
  assert(config.mode === "local_only", "cloud_engine_forbidden");
  assert(config.generation_authorized === false, "generation_must_start_blocked");
  assert(config.production_routing_authorized === false, "production_routing_must_start_blocked");
  assert(config.runtime_promotion_authorized === false, "runtime_promotion_must_start_blocked");
  assert(config.hardware?.max_concurrent_gpu_engines === 1, "single_gpu_engine_required");
  assert(config.hardware?.batch_size === 1, "batch_size_one_required");
  assert(Array.isArray(config.engines) && config.engines.length === 3, "exactly_three_engines_required");

  const engineIds = config.engines.map((engine) => engine.id);
  assert(new Set(engineIds).size === 3, "duplicate_engine_id");
  assert(engineIds.join("|") === "qwen3-tts-0.6b-base|cosyvoice3-0.5b|gpt-sovits-v2", "engine_order_drift");
  assert(config.engines.every((engine) => engine.local_only === true), "non_local_engine_forbidden");
  assert(config.candidate_policy?.allow_waveform_blending === false, "waveform_blending_forbidden");

  assert(lineLock.schema === "donggrol.part1.tts_dialogue_line_lock.v1", "line_lock_schema_mismatch");
  assert(lineLock.line_count === 144 && lineLock.speaker_count === 10, "line_lock_count_drift");
  assert(lineLock.audio_generation_authorized === false, "line_lock_generation_boundary_drift");
  assert(Array.isArray(lineLock.entries) && lineLock.entries.length === 144, "line_lock_entries_drift");
  assert(new Set(lineLock.entries.map((row) => row.pointer)).size === 144, "duplicate_line_pointer");
  assert(Array.isArray(lineLock.canary) && lineLock.canary.length === 3, "three_canaries_required");

  assert(profiles.schema === "donggrol.local_tts_speaker_profiles.v1", "speaker_profile_schema_mismatch");
  assert(profiles.provisional === true && profiles.human_approved === false, "speaker_routes_must_start_provisional");
  assert(Array.isArray(profiles.speakers) && profiles.speakers.length === 10, "ten_speakers_required");
  assert(new Set(profiles.speakers.map((speaker) => speaker.id)).size === 10, "duplicate_speaker_profile");
  const lockedSpeakerIds = new Set(lineLock.entries.map((entry) => entry.speaker_id));
  const configuredSpeakerIds = new Set(profiles.speakers.map((speaker) => speaker.id));
  assert(lockedSpeakerIds.size === 10, "line_lock_speaker_identity_drift");
  assert([...lockedSpeakerIds].every((id) => configuredSpeakerIds.has(id)), "line_lock_speaker_profile_coverage_gap");
  for (const speaker of profiles.speakers) {
    assert(engineIds.includes(speaker.primary), `unknown_primary_engine:${speaker.id}`);
    assert(engineIds.includes(speaker.long_line), `unknown_long_line_engine:${speaker.id}`);
    assert(engineIds.includes(speaker.emotional_climax), `unknown_emotional_engine:${speaker.id}`);
    assert(Array.isArray(speaker.fallback) && speaker.fallback.every((id) => engineIds.includes(id)), `unknown_fallback_engine:${speaker.id}`);
  }

  assert(overrides.schema === "donggrol.local_tts_spoken_text_overrides.v1", "spoken_override_schema_mismatch");
  assert(overrides.source_text_mutation_allowed === false, "source_text_mutation_forbidden");
  const entryByOrdinal = new Map(lineLock.entries.map((entry) => [entry.ordinal, entry]));
  for (const override of overrides.overrides) {
    const entry = entryByOrdinal.get(override.ordinal);
    assert(entry, `spoken_override_unknown_ordinal:${override.ordinal}`);
    assert(entry.transcript_sha256 === override.source_sha256, `spoken_override_source_drift:${override.ordinal}`);
    assert(entry.transcript !== override.spoken_text, `spoken_override_noop:${override.ordinal}`);
  }
  return true;
}

function spokenText(entry, overrides) {
  const override = overrides.overrides.find((row) => row.ordinal === entry.ordinal);
  return override?.spoken_text ?? entry.transcript;
}

function candidateRelativePath(entry, engineId, jobId) {
  const chapter = entry.chapter_id.toLowerCase();
  const speaker = entry.speaker_id.replace(/^npc_/u, "");
  return `${chapter}/${speaker}/${String(entry.ordinal).padStart(3, "0")}/${engineId}/${jobId}.wav`;
}

export function buildCanaryPlan(authority) {
  validateAuthority(authority);
  const { config, lineLock, profiles, overrides } = authority;
  const entryByPointer = new Map(lineLock.entries.map((entry) => [entry.pointer, entry]));
  const profileById = new Map(profiles.speakers.map((speaker) => [speaker.id, speaker]));
  const jobs = [];
  for (const canary of lineLock.canary) {
    const entry = entryByPointer.get(canary.pointer);
    assert(entry, `canary_pointer_missing:${canary.pointer}`);
    assert(entry.transcript_sha256 === canary.transcript_sha256, `canary_source_hash_drift:${canary.pointer}`);
    const profile = profileById.get(entry.speaker_id);
    assert(profile, `canary_speaker_profile_missing:${entry.speaker_id}`);
    for (const engine of config.engines) {
      const seed = 51000 + entry.ordinal * 10 + engine.rank;
      const identity = `${engine.id}|${entry.pointer}|${entry.transcript_sha256}|${seed}`;
      const jobId = sha256(identity).slice(0, 20);
      jobs.push({
        job_id: jobId,
        state: "planned_not_generated",
        engine_id: engine.id,
        engine_rank: engine.rank,
        ordinal: entry.ordinal,
        pointer: entry.pointer,
        chapter_id: entry.chapter_id,
        event_id: entry.event_id,
        speaker_id: entry.speaker_id,
        speaker_label: entry.speaker_label,
        reference_relative: `${profiles.reference_root}/${profile.reference}`,
        source_text: entry.transcript,
        spoken_text: spokenText(entry, overrides),
        source_text_sha256: entry.transcript_sha256,
        seed,
        candidate_relative: candidateRelativePath(entry, engine.id, jobId),
        runtime_promotion_allowed: false,
        human_listening_required: true
      });
    }
  }
  assert(jobs.length === 9 && new Set(jobs.map((job) => job.job_id)).size === 9, "canary_plan_must_have_nine_unique_jobs");
  return {
    schema: "donggrol.local_tts_canary_plan.v1",
    orchestrator: config.name,
    mode: "three_engines_x_three_lines",
    candidate_root: config.candidate_root,
    generation_authorized: false,
    runtime_promotion_authorized: false,
    job_count: jobs.length,
    jobs
  };
}

export function selectProvisionalEngine(authority, entry, trait = "default") {
  validateAuthority(authority);
  const profile = authority.profiles.speakers.find((speaker) => speaker.id === entry.speaker_id);
  assert(profile, `speaker_profile_missing:${entry.speaker_id}`);
  if (trait === "long_line") return profile.long_line;
  if (trait === "emotional_climax") return profile.emotional_climax;
  return profile.primary;
}

export function buildProductionPlan(authority, { allowProvisional = false } = {}) {
  validateAuthority(authority);
  assert(allowProvisional === true, "provisional_route_confirmation_required");
  const { config, lineLock, profiles, overrides } = authority;
  const profileById = new Map(profiles.speakers.map((speaker) => [speaker.id, speaker]));
  const jobs = lineLock.entries.map((entry) => {
    const profile = profileById.get(entry.speaker_id);
    assert(profile, `speaker_profile_missing:${entry.speaker_id}`);
    const text = spokenText(entry, overrides);
    const trait = text.length >= 55 ? "long_line" : "default";
    const engineId = selectProvisionalEngine(authority, entry, trait);
    const orderedEngines = [engineId, ...profile.fallback.filter((id) => id !== engineId)];
    const seed = 61000 + entry.ordinal;
    const jobId = sha256(`${engineId}|${entry.pointer}|${entry.transcript_sha256}|${seed}`).slice(0, 20);
    return {
      job_id: jobId,
      state: "provisional_route_not_generated",
      ordinal: entry.ordinal,
      pointer: entry.pointer,
      speaker_id: entry.speaker_id,
      trait,
      engine_id: engineId,
      ordered_fallback: orderedEngines,
      source_text_sha256: entry.transcript_sha256,
      spoken_text: text,
      seed,
      candidate_relative: candidateRelativePath(entry, engineId, jobId),
      runtime_promotion_allowed: false
    };
  });
  return {
    schema: "donggrol.local_tts_provisional_production_plan.v1",
    orchestrator: config.name,
    provisional: true,
    human_approved: false,
    generation_authorized: false,
    runtime_promotion_authorized: false,
    job_count: jobs.length,
    jobs
  };
}

export function doctor(authority) {
  validateAuthority(authority);
  const engineResults = authority.config.engines.map((engine) => {
    const checks = {
      python: Boolean(engine.python) && fs.existsSync(engine.python),
      model_root: Boolean(engine.model_root) && fs.existsSync(engine.model_root),
      source_root: !engine.source_root || fs.existsSync(engine.source_root)
    };
    const ready = Object.values(checks).every(Boolean);
    return { id: engine.id, ready, checks };
  });
  const referenceRoot = resolveRepoPath(authority.root, authority.profiles.reference_root);
  const references = authority.profiles.speakers.map((speaker) => {
    const file = path.join(referenceRoot, speaker.reference);
    return { speaker_id: speaker.id, exists: fs.existsSync(file), relative: `${authority.profiles.reference_root}/${speaker.reference}` };
  });
  const readyEngineCount = engineResults.filter((engine) => engine.ready).length;
  const readyReferenceCount = references.filter((reference) => reference.exists).length;
  return {
    schema: "donggrol.local_tts_doctor.v1",
    orchestrator: authority.config.name,
    ready: readyEngineCount === 3 && readyReferenceCount === 10,
    ready_engine_count: readyEngineCount,
    ready_reference_count: readyReferenceCount,
    generation_authorized: false,
    runtime_promotion_authorized: false,
    engines: engineResults,
    references
  };
}
