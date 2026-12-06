import { access, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { accountableIdentity } from "./part1-accountable-identity.mjs";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");

const bgmSystemPath = "docs/ops/PART1_BGM_SYSTEM_AUDIT.json";
const consoleAuditPath = "docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE_AUDIT.json";
const targetExportPath = "docs/ops/PART1_BGM_CHRONO_LISTENING_EXPORT.json";
const statusJsonPath = "docs/ops/PART1_BGM_CONTEXT_EXPORT_IMPORTER_STATUS.json";
const statusMdPath = "docs/ops/PART1_BGM_CONTEXT_EXPORT_IMPORTER_STATUS.md";
const defaultDownloadName = "PART1_BGM_CHRONO_LISTENING_EXPORT.json";
const draftDownloadName = "PART1_BGM_CHRONO_LISTENING_DRAFT.json";
const numberedDownloadNames = Array.from({ length: 5 }, (_, index) =>
  `PART1_BGM_CHRONO_LISTENING_EXPORT (${index + 1}).json`,
);
const draftSchema = "donggrol.part1.bgm_chrono_listening_draft.v1";
const minObservedPlaybackSecondsPerRow = 20;
const totalObservedPlaybackSecondsRequired = 160;
const minSceneFitRationaleChars = 48;
const minSceneFitRationaleWords = 7;

const validMasking = new Set(["low", "medium", "high"]);
const validMobile = new Set(["pass", "review", "fail"]);
const validDecisions = new Set(["keep", "adjust_mix", "replace", "defer_to_mobile"]);
const validNarrativeFunctions = new Set([
  "ambient_pressure",
  "tension_rise",
  "stealth_pressure",
  "space_isolation",
  "broadcast_signal",
  "quiet_room",
  "surface_dread",
  "transition_support",
  "other_review",
]);

function parseArgs(argv) {
  const args = {
    input: "",
    dryRun: false,
    confirmRealListening: false,
    replaceExisting: false,
    selfTest: "",
  };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--input") args.input = argv[++index] ?? "";
    else if (token === "--dry-run") args.dryRun = true;
    else if (token === "--confirm-real-listening") args.confirmRealListening = true;
    else if (token === "--replace-existing") args.replaceExisting = true;
    else if (token === "--self-test-valid") args.selfTest = "valid";
    else if (token === "--self-test-missing-confirm") args.selfTest = "missing-confirm";
    else if (token === "--self-test-false-go") args.selfTest = "false-go";
    else if (token === "--self-test-stale-system") args.selfTest = "stale-system";
    else if (token === "--self-test-missing-row") args.selfTest = "missing-row";
    else if (token === "--self-test-thin-note") args.selfTest = "thin-note";
    else if (token === "--self-test-generic-note") args.selfTest = "generic-note";
    else if (token === "--self-test-duplicate-notes") args.selfTest = "duplicate-notes";
    else if (token === "--self-test-similar-notes") args.selfTest = "similar-notes";
    else if (token === "--self-test-short-playback") args.selfTest = "short-playback";
    else if (token === "--self-test-thin-scene-fit") args.selfTest = "thin-scene-fit";
    else if (token === "--self-test-ambiguous-download") args.selfTest = "ambiguous-download";
    else if (token === "--self-test-target-overwrite") args.selfTest = "target-overwrite";
    else if (token === "--self-test-draft-input") args.selfTest = "draft-input";
    else if (token === "--self-test-placeholder-reviewer") args.selfTest = "placeholder-reviewer";
  }
  return args;
}

async function existsFile(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function readJsonFile(filePath, fallback = null) {
  try {
    const text = await readFile(filePath, "utf8");
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch {
    return fallback;
  }
}

async function readRepoJson(relativePath, fallback = null) {
  return readJsonFile(path.join(root, relativePath), fallback);
}

function resolveInput(value) {
  if (value) return path.isAbsolute(value) ? value : path.resolve(root, value);
  return path.join(process.env.USERPROFILE || os.homedir(), "Downloads", defaultDownloadName);
}

function defaultDownloadDir() {
  return path.join(process.env.USERPROFILE || os.homedir(), "Downloads");
}

function normalize(value) {
  return String(value ?? "").replaceAll("|", "/").replace(/\r?\n/gu, " ");
}

function unique(values) {
  return [...new Set(values)];
}

async function inspectDefaultDownloadCandidates() {
  const downloadDir = defaultDownloadDir();
  const names = [defaultDownloadName, ...numberedDownloadNames];
  const candidates = [];
  for (const name of names) {
    const filePath = path.join(downloadDir, name);
    try {
      const info = await stat(filePath);
      candidates.push({
        name,
        path: filePath,
        canonical_name: name === defaultDownloadName,
        bytes: info.size,
        modified_at: info.mtime.toISOString(),
      });
    } catch {
      // Missing numbered browser downloads are normal.
    }
  }
  return {
    download_dir: downloadDir,
    expected_name: defaultDownloadName,
    checked_names: names,
    present_count: candidates.length,
    canonical_present: candidates.some((candidate) => candidate.canonical_name),
    numbered_present: candidates.some((candidate) => !candidate.canonical_name),
    ambiguous: candidates.length > 1,
    candidates,
  };
}

function downloadCandidateErrors({ args, candidateInspection }) {
  if (args.input) return [];
  if (!args.confirmRealListening) return [];
  if (candidateInspection.ambiguous) {
    return [
      `multiple default BGM export download candidates found (${candidateInspection.present_count}); pass --input with the exact intended file`,
    ];
  }
  if (!candidateInspection.canonical_present && candidateInspection.numbered_present) {
    return ["canonical BGM export filename is missing but numbered browser download exists; pass --input with the numbered file"];
  }
  return [];
}

function trackSlotsFromSystem(system) {
  return [...(system.tracks ?? [])].sort((a, b) => Number(a.slot ?? 0) - Number(b.slot ?? 0)).map((track) => Number(track.slot ?? 0));
}

function scoreValid(value) {
  const score = Number(value);
  return Number.isFinite(score) && score >= 0 && score <= 100;
}

const genericNoteKeys = new Set([
  "ok",
  "good",
  "sounds good",
  "fine",
  "nice",
  "keep",
  "pass",
  "self test concrete listening note",
  "self test concrete bgm context note",
  "\uC88B\uC74C",
  "\uC88B\uB2E4",
  "\uAD1C\uCC2E\uC74C",
  "\uAD1C\uCC2E\uB2E4",
  "\uD1B5\uACFC",
  "\uC624\uCF00\uC774",
]);
const noteSignalPattern =
  /(?:\b(mood|loop|tts|mask|masking|mobile|start|mix|voice|narration|volume|fade|tension|rhythm|ambience|ambient|drone|pulse|beat|silence|pressure|texture|risk)\b|\uBD84\uC704\uAE30|\uB8E8\uD504|\uBAA8\uBC14\uC77C|\uC2DC\uC791|\uBBF9\uC2A4|\uBAA9\uC18C\uB9AC|\uB098\uB808\uC774\uC158|\uBCFC\uB968|\uD398\uC774\uB4DC|\uAE34\uC7A5|\uB9AC\uB4EC|\uC568\uBE44\uC5B8\uC2A4|\uB9C8\uC2A4\uD0B9|\uC704\uD5D8)/iu;
const sceneFitSignalPattern =
  /(?:\b(scene|narrative|emotion|choice|transition|chapter|room|basement|concrete|terminal|observation|hydraulic|tower|surface|broadcast|quiet|dread|pressure|isolation|signal|threat|risk|dialogue|voice|mobile|loop|mood|tension|start|stalking)\b|\uC7A5\uBA74|\uC11C\uC0AC|\uAC10\uC815|\uC120\uD0DD|\uC804\uD658|\uCC55\uD130|\uBC29|\uC9C0\uD558|\uCF58\uD06C\uB9AC\uD2B8|\uD130\uBBF8\uB110|\uAD00\uCC30|\uC218\uC555|\uD0D1|\uD45C\uBA74|\uBC29\uC1A1|\uC870\uC6A9|\uACF5\uD3EC|\uC555\uBC15|\uACE0\uB9BD|\uC2E0\uD638|\uC704\uD611|\uB300\uC0AC|\uBAA9\uC18C\uB9AC|\uBAA8\uBC14\uC77C|\uB8E8\uD504|\uBD84\uC704\uAE30|\uAE34\uC7A5)/iu;
const sceneAnchorStopTokens = new Set(["the", "and", "one", "with", "room", "stories", "at", "under", "beneath"]);

function noteKey(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/gu, " ");
}

function noteWordCount(value) {
  const key = noteKey(value);
  return key ? key.split(" ").filter(Boolean).length : 0;
}

function sceneAnchorTokens(row) {
  return noteKey(`${row.title ?? ""} ${row.source ?? ""}`)
    .split(" ")
    .filter((token) => token.length >= 4 && !sceneAnchorStopTokens.has(token));
}

function sceneFitAnchored(row) {
  const key = noteKey(row.scene_fit_rationale);
  const anchors = sceneAnchorTokens(row);
  return anchors.length === 0 || anchors.some((token) => key.includes(token));
}

function sceneFitReady(row) {
  const text = String(row.scene_fit_rationale ?? "").trim();
  return (
    validNarrativeFunctions.has(row.narrative_function) &&
    text.length >= minSceneFitRationaleChars &&
    noteWordCount(text) >= minSceneFitRationaleWords &&
    sceneFitSignalPattern.test(text) &&
    sceneFitAnchored(row)
  );
}

function duplicateNoteRows(rows) {
  const counts = new Map();
  for (const row of rows) {
    const key = noteKey(row.notes);
    if (!key) continue;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return rows.filter((row) => counts.get(noteKey(row.notes)) > 1).map((row) => row.slot ?? "(missing)");
}

const noteSimilarityIgnoredTokens = new Set([
  "row",
  "rows",
  "slot",
  "slots",
  "note",
  "notes",
  "same",
  "copy",
  "copied",
  "across",
  "every",
  "each",
  "self",
  "test",
  "variant",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "first",
  "second",
  "third",
  "fourth",
  "fifth",
]);

function meaningfulNoteTokens(value) {
  return [
    ...new Set(
      noteKey(value)
        .split(" ")
        .filter(
          (token) =>
            token.length >= 3 &&
            !/\d/u.test(token) &&
            !noteSimilarityIgnoredTokens.has(token),
        ),
    ),
  ];
}

function nearDuplicateMatch(leftTokens, rightTokens) {
  const left = new Set(leftTokens);
  const right = new Set(rightTokens);
  const smaller = Math.min(left.size, right.size);
  if (smaller < 4) return false;
  const union = new Set([...left, ...right]);
  if (union.size === 0) return 0;
  let overlap = 0;
  for (const token of left) {
    if (right.has(token)) overlap += 1;
  }
  const jaccard = overlap / union.size;
  const coverage = overlap / smaller;
  return jaccard >= 0.82 || (coverage >= 0.8 && union.size <= Math.max(left.size, right.size) + 2);
}

function similarNoteRows(rows) {
  const items = rows.map((row) => ({
    id: row.slot ?? "(missing)",
    tokens: meaningfulNoteTokens(row.notes),
  }));
  const similar = new Set();
  for (let index = 0; index < items.length; index += 1) {
    for (let other = index + 1; other < items.length; other += 1) {
      if (nearDuplicateMatch(items[index].tokens, items[other].tokens)) {
        similar.add(items[index].id);
        similar.add(items[other].id);
      }
    }
  }
  return [...similar];
}

function validateExport(exportData, bgmSystem) {
  const errors = [];
  const rows = Array.isArray(exportData?.rows) ? exportData.rows : [];
  const slots = rows.map((row) => Number(row.slot ?? 0));
  const systemSlots = trackSlotsFromSystem(bgmSystem);
  const invalidScoreRows = rows
    .filter((row) => !scoreValid(row.mood_fit_score) || !scoreValid(row.loop_tolerance_score))
    .map((row) => row.slot ?? "(missing)");
  const pendingRows = rows
    .filter((row) => row.decision === "pending" || row.tts_masking_risk === "pending" || row.mobile_start_check === "pending")
    .map((row) => row.slot ?? "(missing)");
  const invalidEnumRows = rows
    .filter((row) => !validDecisions.has(row.decision) || !validMasking.has(row.tts_masking_risk) || !validMobile.has(row.mobile_start_check))
    .map((row) => row.slot ?? "(missing)");
  const invalidNarrativeRows = rows.filter((row) => !validNarrativeFunctions.has(row.narrative_function)).map((row) => row.slot ?? "(missing)");
  const weakSceneFitRows = rows.filter((row) => !sceneFitReady(row)).map((row) => row.slot ?? "(missing)");
  const thinNoteRows = rows
    .filter((row) => String(row.notes ?? "").trim().length < 24 || noteWordCount(row.notes) < 5)
    .map((row) => row.slot ?? "(missing)");
  const genericNoteRows = rows.filter((row) => genericNoteKeys.has(noteKey(row.notes))).map((row) => row.slot ?? "(missing)");
  const lowSignalNoteRows = rows.filter((row) => !noteSignalPattern.test(String(row.notes ?? ""))).map((row) => row.slot ?? "(missing)");
  const repeatedNoteRows = duplicateNoteRows(rows);
  const similarRows = similarNoteRows(rows);
  const shortPlaybackRows = rows
    .filter((row) => Number(row.observed_playback_seconds ?? 0) < minObservedPlaybackSecondsPerRow || Number(row.audio_play_events ?? 0) < 1)
    .map((row) => row.slot ?? "(missing)");
  const observedPlaybackRows = rows.length - shortPlaybackRows.length;
  const totalObservedPlaybackSeconds = Number(rows.reduce((sum, row) => sum + Number(row.observed_playback_seconds ?? 0), 0).toFixed(2));
  const minObservedPlaybackSeconds = rows.length
    ? Number(Math.min(...rows.map((row) => Number(row.observed_playback_seconds ?? 0))).toFixed(2))
    : 0;
  const reviewer = String(exportData?.reviewer ?? "").trim();

  if (exportData?.schema === draftSchema || exportData?.draft_only === true) {
    errors.push(`draft input is not a real BGM export; load ${draftDownloadName} in the BGM console and download ${defaultDownloadName}`);
  }
  if (exportData?.schema !== "donggrol.part1.bgm_chrono_listening_export.v1") errors.push(`invalid schema: ${exportData?.schema ?? "missing"}`);
  if (exportData?.generated_at !== bgmSystem?.generated_at) errors.push("export generated_at does not match current BGM system audit");
  if (exportData?.source_bgm_system_audit !== bgmSystemPath) errors.push("invalid source_bgm_system_audit");
  if (rows.length !== 8) errors.push(`export must include 8 rows: ${rows.length}`);
  if (unique(slots).length !== 8) errors.push(`export unique slots must be 8: ${unique(slots).length}`);
  if (!systemSlots.every((slot, index) => slot === slots[index])) errors.push(`export slot order mismatch: ${slots.join(",")}`);
  if (invalidScoreRows.length > 0) errors.push(`scores must be 0-100: ${invalidScoreRows.join(",")}`);
  if (pendingRows.length > 0) errors.push(`pending rows remain: ${pendingRows.join(",")}`);
  if (invalidEnumRows.length > 0) errors.push(`invalid enum rows: ${invalidEnumRows.join(",")}`);
  if (invalidNarrativeRows.length > 0) errors.push(`narrative function rows are missing or invalid: ${invalidNarrativeRows.join(",")}`);
  if (weakSceneFitRows.length > 0) errors.push(`scene-fit rationale must be concrete, scene-aware, and title/source anchored: ${weakSceneFitRows.join(",")}`);
  if (thinNoteRows.length > 0) errors.push(`notes must be concrete and at least 24 characters with 5 words: ${thinNoteRows.join(",")}`);
  if (genericNoteRows.length > 0) errors.push(`notes must not be generic: ${genericNoteRows.join(",")}`);
  if (lowSignalNoteRows.length > 0) errors.push(`notes must mention BGM/TTS/mobile listening substance: ${lowSignalNoteRows.join(",")}`);
  if (repeatedNoteRows.length > 0) errors.push(`notes must be unique per BGM row: ${repeatedNoteRows.join(",")}`);
  if (similarRows.length > 0) errors.push(`notes must not be near-duplicates with tiny row/order changes: ${similarRows.join(",")}`);
  if (shortPlaybackRows.length > 0) errors.push(`observed playback must be at least ${minObservedPlaybackSecondsPerRow}s per BGM row: ${shortPlaybackRows.join(",")}`);
  if (totalObservedPlaybackSeconds < totalObservedPlaybackSecondsRequired) {
    errors.push(`total observed playback must be at least ${totalObservedPlaybackSecondsRequired}s: ${totalObservedPlaybackSeconds}`);
  }
  if (exportData?.note_quality_guard_pass !== true) errors.push("note_quality_guard_pass must be true");
  if (exportData?.playback_observation_guard_pass !== true) errors.push("playback_observation_guard_pass must be true");
  if (exportData?.scene_fit_guard_pass !== true) errors.push("scene_fit_guard_pass must be true");
  if (Number(exportData?.duplicate_note_rows ?? 0) !== 0) errors.push("duplicate_note_rows must be 0");
  if (Number(exportData?.similar_note_rows ?? 0) !== 0) errors.push("similar_note_rows must be 0");
  if (Number(exportData?.narrative_function_rows ?? 0) !== 8) errors.push("narrative_function_rows must be 8");
  if (Number(exportData?.scene_fit_rows ?? 0) !== 8) errors.push("scene_fit_rows must be 8");
  if (Number(exportData?.observed_playback_rows ?? 0) !== 8) errors.push("observed_playback_rows must be 8");
  if (Number(exportData?.min_observed_playback_seconds ?? 0) < minObservedPlaybackSecondsPerRow) {
    errors.push(`min_observed_playback_seconds must be >= ${minObservedPlaybackSecondsPerRow}`);
  }
  if (Number(exportData?.total_observed_playback_seconds ?? 0) < totalObservedPlaybackSecondsRequired) {
    errors.push(`total_observed_playback_seconds must be >= ${totalObservedPlaybackSecondsRequired}`);
  }
  if (!reviewer) errors.push("reviewer is required");
  if (reviewer && !accountableIdentity(reviewer)) errors.push("reviewer must be an accountable non-placeholder identity");
  if (exportData?.accountable_identity_guard_pass !== true) errors.push("accountable_identity_guard_pass must be true");
  if (!String(exportData?.exported_at ?? "").trim()) errors.push("exported_at is required");
  if (exportData?.context_ready_for_post_manual_review !== true) errors.push("context_ready_for_post_manual_review must be true");
  if (exportData?.public_go_allowed !== false) errors.push("public_go_allowed must be false");
  if (exportData?.manual_score_autofill_allowed !== false) errors.push("manual_score_autofill_allowed must be false");
  if (exportData?.substitutes_tts_or_mobile_proof !== false) errors.push("substitutes_tts_or_mobile_proof must be false");

  return {
    pass: errors.length === 0,
    errors,
    metrics: {
      rows: rows.length,
      unique_slots: unique(slots).length,
      invalid_score_rows: invalidScoreRows.length,
      pending_rows: pendingRows.length,
      invalid_enum_rows: invalidEnumRows.length,
      invalid_narrative_rows: invalidNarrativeRows.length,
      weak_scene_fit_rows: weakSceneFitRows.length,
      thin_note_rows: thinNoteRows.length,
      generic_note_rows: genericNoteRows.length,
      low_signal_note_rows: lowSignalNoteRows.length,
      repeated_note_rows: repeatedNoteRows.length,
      similar_note_rows: similarRows.length,
      observed_playback_rows: observedPlaybackRows,
      short_playback_rows: shortPlaybackRows.length,
      min_observed_playback_seconds: minObservedPlaybackSeconds,
      total_observed_playback_seconds: totalObservedPlaybackSeconds,
      reviewer_present: Boolean(reviewer),
      accountable_identity_guard_pass: exportData?.accountable_identity_guard_pass === true,
      exported_at_present: Boolean(String(exportData?.exported_at ?? "").trim()),
      context_ready: exportData?.context_ready_for_post_manual_review === true,
      scene_fit_guard_pass: exportData?.scene_fit_guard_pass === true,
    },
  };
}

function buildValidFixture(bgmSystem) {
  const fixtureSignals = [
    "Basement concrete reverb keeps the mood tense while the loop leaves room for TTS masking.",
    "Terminal pulse has a dry rhythm, voice space stays open, and mobile start attack is clean.",
    "Observation glass pressure adds ambience without covering narration or soft warning lines.",
    "Hydraulic stalking beat gives risk texture, with a fade that avoids loop fatigue.",
    "Tower height silence keeps volume restrained and the first mobile start feels stable.",
    "Surface low drone supports danger mood, but the mix remains clear under dialogue.",
    "Quiet room breath has sparse ambient motion and no harsh pulse against voice playback.",
    "Midnight broadcast texture raises tension while the loop rhythm stays readable on mobile.",
  ];
  const fixtureNarrativeFunctions = [
    "ambient_pressure",
    "broadcast_signal",
    "stealth_pressure",
    "stealth_pressure",
    "space_isolation",
    "surface_dread",
    "quiet_room",
    "broadcast_signal",
  ];
  const fixtureSceneFit = [
    "Beneath The Concrete fits the basement scene because concrete reverb and pressure make the first danger choice feel grounded.",
    "Terminal Room supports the terminal scene with a dry signal pulse that frames system tension without crowding dialogue.",
    "Under Observation matches the surveillance scene because glassy pressure and quiet risk make the player feel watched.",
    "Hydraulic Stalking fits the stalking sequence by giving mechanical threat, pursuit rhythm, and readable mobile tension.",
    "Quiet at Thirty Stories fits the tower scene because restrained height isolation keeps the emotional transition suspended.",
    "Beneath the Surface supports the surface dread scene with low pressure, hidden danger, and enough loop space for voice.",
    "One Quiet Room fits the quiet room scene by leaving breath, silence, and isolation around the player's next choice.",
    "The Midnight Broadcast fits the broadcast scene because signal texture and midnight tension make the warning feel diegetic.",
  ];
  return {
    schema: "donggrol.part1.bgm_chrono_listening_export.v1",
    generated_at: bgmSystem.generated_at,
    source_bgm_system_audit: bgmSystemPath,
    exported_at: new Date().toISOString(),
    reviewer: "Minseo Lee",
    rows: [...(bgmSystem.tracks ?? [])].sort((a, b) => Number(a.slot ?? 0) - Number(b.slot ?? 0)).map((track, index) => ({
      slot: Number(track.slot ?? 0),
      title: track.title,
      source: track.source,
      file: track.file,
      browser_path: `/${String(track.file ?? "").replace(/^public\//u, "")}`,
      sha256: track.actual_sha256 ?? track.sha256,
      narrative_function: fixtureNarrativeFunctions[index] ?? "ambient_pressure",
      scene_fit_rationale:
        fixtureSceneFit[index] ?? `${track.title} fits the scene because its mood, loop, and mobile start support the narrative pressure.`,
      mood_fit_score: 92,
      loop_tolerance_score: 91,
      tts_masking_risk: "low",
      mobile_start_check: "pass",
      decision: "keep",
      notes: fixtureSignals[index] ?? `${track.title} mood and loop were checked with TTS masking and mobile start.`,
      observed_playback_seconds: 24,
      max_observed_position_seconds: 24,
      audio_play_events: 1,
      audio_ended_observed: false,
    })),
    decided_rows: 8,
    scored_rows: 8,
    narrative_function_rows: 8,
    scene_fit_rows: 8,
    duplicate_note_rows: 0,
    similar_note_rows: 0,
    observed_playback_rows: 8,
    min_observed_playback_seconds: 24,
    total_observed_playback_seconds: 192,
    scene_fit_guard_pass: true,
    note_quality_guard_pass: true,
    playback_observation_guard_pass: true,
    accountable_identity_guard_pass: true,
    context_ready_for_post_manual_review: true,
    public_go_allowed: false,
    manual_score_autofill_allowed: false,
    substitutes_tts_or_mobile_proof: false,
  };
}

function buildDraftFixture(exportFixture) {
  return {
    schema: draftSchema,
    generated_at: new Date().toISOString(),
    source_bgm_system_audit: bgmSystemPath,
    source_bgm_system_sha_hint: exportFixture.rows.map((row) => row.sha256).join(":"),
    exported_at: exportFixture.exported_at,
    reviewer: exportFixture.reviewer,
    rows: exportFixture.rows,
    draft_only: true,
    proof_export_allowed: false,
    ready_for_manual_import: false,
    public_go_allowed: false,
    manual_score_autofill_allowed: false,
    substitutes_tts_or_mobile_proof: false,
    context_ready_snapshot: false,
  };
}

function mutateFixture(fixture, mode) {
  const next = structuredClone(fixture);
  if (mode === "false-go") {
    next.public_go_allowed = true;
    next.substitutes_tts_or_mobile_proof = true;
  } else if (mode === "stale-system") {
    next.generated_at = "2000-01-01T00:00:00.000Z";
  } else if (mode === "missing-row") {
    next.rows = next.rows.slice(0, 7);
  } else if (mode === "thin-note") {
    next.rows[0].notes = "thin";
    next.note_quality_guard_pass = false;
  } else if (mode === "generic-note") {
    next.rows[0].notes = "sounds good";
    next.note_quality_guard_pass = false;
  } else if (mode === "duplicate-notes") {
    next.rows = next.rows.map((row) => ({
      ...row,
      notes: "same BGM mood note says loop clean TTS masking low mobile start pass",
    }));
    next.duplicate_note_rows = 8;
    next.note_quality_guard_pass = false;
  } else if (mode === "similar-notes") {
    const tails = ["clean", "clear", "steady", "stable", "level", "calm", "tight", "safe"];
    next.rows = next.rows.map((row) => ({
      ...row,
      notes: `BGM mood loop TTS masking mobile ${tails[Number(row.slot ?? 1) - 1] ?? "clean"}`,
    }));
    next.similar_note_rows = 8;
    next.note_quality_guard_pass = false;
  } else if (mode === "short-playback") {
    next.rows = next.rows.map((row) => ({
      ...row,
      observed_playback_seconds: 3,
      max_observed_position_seconds: 3,
      audio_play_events: 1,
      audio_ended_observed: false,
    }));
    next.observed_playback_rows = 0;
    next.min_observed_playback_seconds = 3;
    next.total_observed_playback_seconds = 24;
    next.playback_observation_guard_pass = false;
  } else if (mode === "thin-scene-fit") {
    next.rows[0].scene_fit_rationale = "fits well";
    next.rows[0].narrative_function = "pending";
    next.narrative_function_rows = 7;
    next.scene_fit_rows = 7;
    next.scene_fit_guard_pass = false;
  } else if (mode === "placeholder-reviewer") {
    next.reviewer = "self-test";
    next.accountable_identity_guard_pass = false;
  }
  return next;
}

function renderMarkdown(report) {
  return [
    "# Part 1 BGM Context Export Importer Status",
    "",
    `- generated_at: ${report.generated_at}`,
    `- pass: ${report.pass}`,
    `- status: ${report.status}`,
    `- input_path: \`${report.input_path}\``,
    `- input_present: ${report.input_present}`,
    `- input_valid: ${report.input_valid}`,
    `- target_export_path: \`${report.target_export_path}\``,
    `- wrote_export: ${report.wrote_export}`,
    `- public_go_allowed: ${report.public_go_allowed}`,
    `- manual_score_autofill_allowed: ${report.manual_score_autofill_allowed}`,
    "",
    "## Next Commands",
    "",
    ...report.next_commands.map((command) => `- \`${command}\``),
    "",
    "## Download Candidates",
    "",
    `- download_dir: \`${report.download_candidate_inspection.download_dir}\``,
    `- present_count: ${report.download_candidate_inspection.present_count}`,
    `- ambiguous: ${report.download_candidate_inspection.ambiguous}`,
    ...(report.download_candidate_inspection.candidates.length > 0
      ? report.download_candidate_inspection.candidates.map(
          (candidate) => `- ${candidate.name}: ${candidate.bytes} bytes, modified ${candidate.modified_at}`,
        )
      : ["- none"]),
    "",
    "## Errors",
    "",
    ...(report.errors.length > 0 ? report.errors.map((item) => `- ${normalize(item)}`) : ["- none"]),
    "",
  ].join("\n");
}

async function buildReport(args, exportOverride = null, candidateInspectionOverride = null, options = {}) {
  const inputPath = resolveInput(args.input);
  const [bgmSystem, consoleAudit, candidateInspection] = await Promise.all([
    readRepoJson(bgmSystemPath, {}),
    readRepoJson(consoleAuditPath, {}),
    candidateInspectionOverride ?? inspectDefaultDownloadCandidates(),
  ]);
  const inputPresent = exportOverride ? true : await existsFile(inputPath);
  const targetPresent = options.targetPresentOverride ?? (await existsFile(path.join(root, targetExportPath)));
  const exportData = exportOverride ?? (inputPresent ? await readJsonFile(inputPath, null) : null);
  const validation = inputPresent ? validateExport(exportData, bgmSystem) : null;
  const confirmed = args.confirmRealListening === true;
  const consoleReady = consoleAudit?.pass === true;
  const writeRequested = inputPresent && confirmed && validation?.pass === true && !args.dryRun && !args.selfTest;
  const errors = [];

  if (inputPresent && !exportData) errors.push("input exists but is not valid JSON");
  if (inputPresent && validation && !validation.pass) errors.push(...validation.errors);
  if (inputPresent && validation?.pass === true && !confirmed) errors.push("refusing to import without --confirm-real-listening");
  if (!consoleReady) errors.push("current BGM listening console audit must pass before import");
  errors.push(...downloadCandidateErrors({ args, candidateInspection }));

  const candidateBlocked = errors.some((error) => error.includes("download candidate") || error.includes("numbered browser download"));
  const overwriteBlocked = inputPresent && validation?.pass === true && confirmed && targetPresent && !args.replaceExisting;
  if (overwriteBlocked) errors.push("target BGM export already exists; pass --replace-existing only after intentionally choosing to replace it");

  const status = candidateBlocked
    ? "ambiguous_download_candidates"
    : overwriteBlocked
      ? "target_export_exists_needs_replace_existing"
    : !inputPresent
    ? "waiting_for_operator_download"
    : validation?.pass !== true
      ? "input_invalid"
      : !confirmed
        ? "waiting_for_confirm_real_listening"
        : args.dryRun
          ? "ready_to_import_dry_run"
          : writeRequested
            ? "imported"
            : "ready_to_import";

  const writeAllowed = !candidateBlocked && !overwriteBlocked;

  const report = {
    schema: "donggrol.part1.bgm_context_export_importer_status.v1",
    generated_at: new Date().toISOString(),
    pass: consoleReady && (!inputPresent || errors.length === 0 || (!confirmed && validation?.pass === true)),
    status,
    input_path: inputPath,
    input_present: inputPresent,
    input_valid: validation?.pass ?? false,
    target_export_path: targetExportPath,
    target_present_before: targetPresent,
    wrote_export: false,
    dry_run: args.dryRun,
    confirm_real_listening: confirmed,
    replace_existing: args.replaceExisting,
    public_go_allowed: false,
    app_go_allowed: false,
    release_go_allowed: false,
    manual_score_autofill_allowed: false,
    substitutes_tts_or_mobile_proof: false,
    validation_metrics: validation?.metrics ?? null,
    download_candidate_inspection: candidateInspection,
    errors,
    next_commands: [
      `open docs/ops/PART1_BGM_CONTEXT_RUN_SHEET.html`,
      "npm run ops:part1:bgm-evidence-closeout -- --confirm-real-listening",
      "npm run qa:part1:bgm-evidence-closeout",
    ],
    no_fabrication_policy: [
      "No-argument run is status-only and never writes proof.",
      "Import requires a real operator-created JSON file and --confirm-real-listening.",
      "If a canonical export already exists, replacement requires an explicit --replace-existing flag.",
      "The importer validates but does not create listening scores or notes.",
      "The imported BGM context remains non-scoring and cannot substitute TTS/mobile proof.",
    ],
    artifacts: {
      json: statusJsonPath,
      markdown: statusMdPath,
    },
  };

  if (writeRequested && writeAllowed) {
    const imported = {
      ...exportData,
      imported_at: report.generated_at,
      import_source_path: inputPath,
      import_tool: "scripts/import-part1-bgm-context-export.mjs",
    };
    await writeFile(path.join(root, targetExportPath), `${JSON.stringify(imported, null, 2)}\n`, "utf8");
    report.wrote_export = true;
  }

  return report;
}

async function writeStatus(report) {
  await mkdir(outputDir, { recursive: true });
  await writeFile(path.join(root, statusJsonPath), `${JSON.stringify(report, null, 2)}\n`, "utf8");
  await writeFile(path.join(root, statusMdPath), renderMarkdown(report), "utf8");
}

async function runSelfTest(mode) {
  const bgmSystem = await readRepoJson(bgmSystemPath, {});
  const valid = buildValidFixture(bgmSystem);
  const fixture = mode === "draft-input" ? buildDraftFixture(valid) : mutateFixture(valid, mode);
  if (mode === "ambiguous-download") {
    const report = await buildReport(
      { input: "", dryRun: true, confirmRealListening: true, selfTest: mode },
      valid,
      {
        download_dir: defaultDownloadDir(),
        expected_name: defaultDownloadName,
        checked_names: [defaultDownloadName, numberedDownloadNames[0]],
        present_count: 2,
        canonical_present: true,
        numbered_present: true,
        ambiguous: true,
        candidates: [
          {
            name: defaultDownloadName,
            path: path.join(defaultDownloadDir(), defaultDownloadName),
            canonical_name: true,
            bytes: 1024,
            modified_at: "2026-07-14T00:00:00.000Z",
          },
          {
            name: numberedDownloadNames[0],
            path: path.join(defaultDownloadDir(), numberedDownloadNames[0]),
            canonical_name: false,
            bytes: 2048,
            modified_at: "2026-07-14T00:01:00.000Z",
          },
        ],
      },
    );
    const ok = report.pass === false && report.status === "ambiguous_download_candidates";
    console.log(
      JSON.stringify(
        {
          self_test: mode,
          pass: ok,
          expected_rejected: ok,
          status: report.status,
          errors: report.errors,
        },
        null,
        2,
      ),
    );
    if (!ok) process.exitCode = 1;
    return;
  }
  if (mode === "target-overwrite") {
    const report = await buildReport(
      { input: "", dryRun: false, confirmRealListening: true, replaceExisting: false, selfTest: mode },
      valid,
      {
        download_dir: defaultDownloadDir(),
        expected_name: defaultDownloadName,
        checked_names: [defaultDownloadName, ...numberedDownloadNames],
        present_count: 1,
        canonical_present: true,
        numbered_present: false,
        ambiguous: false,
        candidates: [
          {
            name: defaultDownloadName,
            path: path.join(defaultDownloadDir(), defaultDownloadName),
            canonical_name: true,
            bytes: 1024,
            modified_at: "2026-07-14T00:00:00.000Z",
          },
        ],
      },
      { targetPresentOverride: true },
    );
    const ok = report.pass === false && report.status === "target_export_exists_needs_replace_existing";
    console.log(
      JSON.stringify(
        {
          self_test: mode,
          pass: ok,
          expected_rejected: ok,
          status: report.status,
          errors: report.errors,
        },
        null,
        2,
      ),
    );
    if (!ok) process.exitCode = 1;
    return;
  }
  const validation = validateExport(fixture, bgmSystem);
  const missingConfirmRejected = mode === "missing-confirm" ? validation.pass === true : false;
  const ok =
    mode === "valid"
      ? validation.pass === true
      : mode === "missing-confirm"
        ? missingConfirmRejected
        : validation.pass === false && validation.errors.length > 0;

  console.log(
    JSON.stringify(
      {
        self_test: mode,
        pass: ok,
        expected_rejected: mode === "valid" ? null : ok,
        validation_pass: validation.pass,
        errors: mode === "missing-confirm" ? ["refusing to import without --confirm-real-listening"] : validation.errors,
      },
      null,
      2,
    ),
  );
  if (!ok) process.exitCode = 1;
}

const args = parseArgs(process.argv.slice(2));

if (args.selfTest) {
  await runSelfTest(args.selfTest);
} else {
  const report = await buildReport(args);
  await writeStatus(report);
  console.log(
    JSON.stringify(
      {
        pass: report.pass,
        status: report.status,
        input_present: report.input_present,
        input_valid: report.input_valid,
        wrote_export: report.wrote_export,
        public_go_allowed: report.public_go_allowed,
        manual_score_autofill_allowed: report.manual_score_autofill_allowed,
        json: report.artifacts.json,
        markdown: report.artifacts.markdown,
      },
      null,
      2,
    ),
  );
  if (!report.pass || report.status === "input_invalid") process.exitCode = 1;
}
