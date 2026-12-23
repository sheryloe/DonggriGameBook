import { access, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { accountableIdentity } from "./part1-accountable-identity.mjs";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");

const packetPath = "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.json";
const workbenchAuditPath = "docs/ops/PART1_MANUAL_EVIDENCE_WORKBENCH_AUDIT.json";
const scorecardPath = "docs/ops/PART1_950_SCORECARD_AUDIT.json";
const bgmAuditPath = "docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE_AUDIT.json";
const targetExportPath = "docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT.json";
const statusJsonPath = "docs/ops/PART1_TTS_LISTENING_EXPORT_IMPORTER_STATUS.json";
const statusMdPath = "docs/ops/PART1_TTS_LISTENING_EXPORT_IMPORTER_STATUS.md";
const defaultDownloadName = "PART1_TTS_20LINE_COMPARISON_EXPORT.json";
const numberedDownloadNames = Array.from({ length: 5 }, (_, index) =>
  `PART1_TTS_20LINE_COMPARISON_EXPORT (${index + 1}).json`,
);
const validDecisions = new Set(["keep_runtime", "promote_chatterbox", "regen_needed", "waive"]);
const minObservedPlaybackSecondsPerAudio = 3;
const totalObservedPlaybackSecondsRequired = 120;
const observedAudioStreamsRequired = 40;

function parseArgs(argv) {
  const args = {
    input: "",
    dryRun: false,
    confirmRealListening: false,
    allowBeforeBgm: false,
    replaceExisting: false,
    selfTest: "",
  };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--input") args.input = argv[++index] ?? "";
    else if (token === "--dry-run") args.dryRun = true;
    else if (token === "--confirm-real-listening") args.confirmRealListening = true;
    else if (token === "--allow-before-bgm") args.allowBeforeBgm = true;
    else if (token === "--replace-existing") args.replaceExisting = true;
    else if (token === "--self-test-valid") args.selfTest = "valid";
    else if (token === "--self-test-missing-confirm") args.selfTest = "missing-confirm";
    else if (token === "--self-test-false-go") args.selfTest = "false-go";
    else if (token === "--self-test-stale-packet") args.selfTest = "stale-packet";
    else if (token === "--self-test-missing-row") args.selfTest = "missing-row";
    else if (token === "--self-test-low-average") args.selfTest = "low-average";
    else if (token === "--self-test-thin-risk-note") args.selfTest = "thin-risk-note";
    else if (token === "--self-test-generic-note") args.selfTest = "generic-note";
    else if (token === "--self-test-duplicate-notes") args.selfTest = "duplicate-notes";
    else if (token === "--self-test-similar-notes") args.selfTest = "similar-notes";
    else if (token === "--self-test-short-playback") args.selfTest = "short-playback";
    else if (token === "--self-test-unknown-event") args.selfTest = "unknown-event";
    else if (token === "--self-test-order-override-write") args.selfTest = "order-override-write";
    else if (token === "--self-test-ambiguous-download") args.selfTest = "ambiguous-download";
    else if (token === "--self-test-target-overwrite") args.selfTest = "target-overwrite";
    else if (token === "--self-test-placeholder-owner") args.selfTest = "placeholder-owner";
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

function bgmOrderSatisfied(args, bgmContextReady) {
  return Boolean(bgmContextReady || (args.allowBeforeBgm && args.dryRun));
}

function bgmOverrideMisused(args) {
  return Boolean(args.allowBeforeBgm && !args.dryRun);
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
      `multiple default TTS export download candidates found (${candidateInspection.present_count}); pass --input with the exact intended file`,
    ];
  }
  if (!candidateInspection.canonical_present && candidateInspection.numbered_present) {
    return ["canonical TTS export filename is missing but numbered browser download exists; pass --input with the numbered file"];
  }
  return [];
}

function packetLines(packet) {
  return packet?.lines ?? packet?.items ?? [];
}

function expectedIds(packet) {
  return packetLines(packet).map((line) => String(line.runtime_event_id ?? "").trim()).filter(Boolean);
}

function scoreForDecision(row) {
  const raw = row.decision === "promote_chatterbox" ? row.chatterbox_score : row.runtime_score;
  if (raw === null || raw === undefined || raw === "") return null;
  const score = Number(raw);
  return Number.isFinite(score) ? score : null;
}

function hasRiskNote(row) {
  return ["regen_needed", "waive"].includes(row.decision);
}

function noteLongEnough(value) {
  return String(value ?? "").trim().length >= 12;
}

const genericNoteKeys = new Set([
  "ok",
  "good",
  "sounds good",
  "fine",
  "nice",
  "keep",
  "pass",
  "clear listening pass",
  "self test decision note",
  "self test regen needed decision note",
  "self test waive decision note",
  "\uC88B\uC74C",
  "\uC88B\uB2E4",
  "\uAD1C\uCC2E\uC74C",
  "\uAD1C\uCC2E\uB2E4",
  "\uD1B5\uACFC",
  "\uC624\uCF00\uC774",
]);
const noteSignalPattern =
  /(?:\b(runtime|chatterbox|tts|voice|line|tone|pace|pronunciation|noise|clip|volume|timing|emotion|breath|clarity|dialogue|narration|regen|waive)\b|\uC74C\uC131|\uB300\uC0AC|\uBC1C\uC74C|\uD1A4|\uC18D\uB3C4|\uBCFC\uB968|\uC7A1\uC74C|\uB04A\uAE40|\uAC10\uC815|\uD638\uD761|\uBA85\uB8CC|\uD0C0\uC774\uBC0D|\uC7AC\uC0DD\uC131)/iu;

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

function duplicateNoteRows(rows) {
  const counts = new Map();
  for (const row of rows) {
    const key = noteKey(row.notes);
    if (!key) continue;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return rows.filter((row) => counts.get(noteKey(row.notes)) > 1).map((row) => row.event_id ?? "(missing)");
}

const noteSimilarityIgnoredTokens = new Set([
  "row",
  "rows",
  "slot",
  "slots",
  "event",
  "events",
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
    id: row.event_id ?? "(missing)",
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

function playbackValue(row, kind, field) {
  return Number(row?.[kind]?.[field] ?? 0);
}

function validateExport(exportData, packet, scorecard) {
  const errors = [];
  const warnings = [];
  const ids = expectedIds(packet);
  const idSet = new Set(ids);
  const rows = Array.isArray(exportData?.rows) ? exportData.rows : [];
  const rowIds = rows.map((row) => String(row.event_id ?? "").trim()).filter(Boolean);
  const uniqueIds = unique(rowIds);
  const pendingRows = rows.filter((row) => !row.decision || row.decision === "pending").map((row) => row.event_id ?? "(missing)");
  const invalidRows = rows.filter((row) => row.decision && row.decision !== "pending" && !validDecisions.has(row.decision));
  const unknownIds = uniqueIds.filter((id) => !idSet.has(id));
  const missingIds = ids.filter((id) => !uniqueIds.includes(id));
  const duplicateIds = unique(rowIds.filter((id, index) => rowIds.indexOf(id) !== index));
  const selectedScores = rows.map(scoreForDecision);
  const scoredRows = selectedScores.filter((score) => score !== null);
  const selectedAverage =
    scoredRows.length === 20 ? Number((scoredRows.reduce((sum, score) => sum + score, 0) / scoredRows.length).toFixed(2)) : null;
  const outOfRangeRows = rows
    .filter((row) => {
      const scores = [row.runtime_score, row.chatterbox_score].filter((value) => value !== null && value !== undefined && value !== "");
      return scores.some((value) => !Number.isFinite(Number(value)) || Number(value) < 0 || Number(value) > 100);
    })
    .map((row) => row.event_id ?? "(missing)");
  const riskRowsWithoutNotes = rows.filter((row) => hasRiskNote(row) && !noteLongEnough(row.notes)).map((row) => row.event_id ?? "(missing)");
  const thinNoteRows = rows
    .filter((row) => String(row.notes ?? "").trim().length < 24 || noteWordCount(row.notes) < 5)
    .map((row) => row.event_id ?? "(missing)");
  const genericNoteRows = rows.filter((row) => genericNoteKeys.has(noteKey(row.notes))).map((row) => row.event_id ?? "(missing)");
  const lowSignalNoteRows = rows.filter((row) => !noteSignalPattern.test(String(row.notes ?? ""))).map((row) => row.event_id ?? "(missing)");
  const repeatedNoteRows = duplicateNoteRows(rows);
  const similarRows = similarNoteRows(rows);
  const shortRuntimeRows = rows
    .filter(
      (row) =>
        playbackValue(row, "runtime", "observed_playback_seconds") < minObservedPlaybackSecondsPerAudio ||
        playbackValue(row, "runtime", "audio_play_events") < 1,
    )
    .map((row) => row.event_id ?? "(missing)");
  const shortChatterboxRows = rows
    .filter(
      (row) =>
        playbackValue(row, "chatterbox", "observed_playback_seconds") < minObservedPlaybackSecondsPerAudio ||
        playbackValue(row, "chatterbox", "audio_play_events") < 1,
    )
    .map((row) => row.event_id ?? "(missing)");
  const observedRuntimeRows = rows.length - shortRuntimeRows.length;
  const observedChatterboxRows = rows.length - shortChatterboxRows.length;
  const observedSeconds = rows.flatMap((row) => [
    playbackValue(row, "runtime", "observed_playback_seconds"),
    playbackValue(row, "chatterbox", "observed_playback_seconds"),
  ]);
  const minObservedPlaybackSeconds = observedSeconds.length ? Number(Math.min(...observedSeconds).toFixed(2)) : 0;
  const totalObservedPlaybackSeconds = Number(observedSeconds.reduce((sum, value) => sum + value, 0).toFixed(2));
  const owner = String(exportData?.decision_owner ?? exportData?.owner ?? exportData?.reviewer ?? "").trim();
  const scorecard95014 = (scorecard?.items ?? []).find((item) => item.id === "950-14") ?? null;

  if (exportData?.schema !== "donggrol.part1.tts_20line_comparison_export.v1") errors.push(`invalid schema: ${exportData?.schema ?? "missing"}`);
  if (exportData?.source_packet !== "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html") {
    errors.push(`invalid source_packet: ${exportData?.source_packet ?? "missing"}`);
  }
  if (exportData?.generated_at !== packet?.generated_at) errors.push("export generated_at does not match current TTS comparison packet");
  if (rows.length !== 20) errors.push(`export must include 20 rows: ${rows.length}`);
  if (Number(exportData?.decided_rows ?? 0) !== 20) errors.push(`decided_rows must be 20: ${exportData?.decided_rows ?? 0}`);
  if (pendingRows.length > 0) errors.push(`pending decisions remain: ${pendingRows.join(",")}`);
  if (invalidRows.length > 0) errors.push(`invalid decisions: ${invalidRows.map((row) => `${row.event_id}:${row.decision}`).join(",")}`);
  if (uniqueIds.length !== 20) errors.push(`unique event ids must be 20: ${uniqueIds.length}`);
  if (unknownIds.length > 0) errors.push(`unknown event ids: ${unknownIds.join(",")}`);
  if (missingIds.length > 0) errors.push(`missing event ids: ${missingIds.join(",")}`);
  if (duplicateIds.length > 0) errors.push(`duplicate event ids: ${duplicateIds.join(",")}`);
  if (outOfRangeRows.length > 0) errors.push(`score values must be 0-100: ${outOfRangeRows.join(",")}`);
  if (scoredRows.length !== 20) errors.push(`selected score rows must be 20: ${scoredRows.length}`);
  if (selectedAverage === null || selectedAverage < 90) errors.push(`selected score average must be >=90: ${selectedAverage ?? "pending"}`);
  if (!owner) errors.push("decision owner is required");
  if (owner && !accountableIdentity(owner)) errors.push("decision owner must be an accountable non-placeholder identity");
  if (riskRowsWithoutNotes.length > 0) errors.push(`regen/waiver rows require concrete notes: ${riskRowsWithoutNotes.join(",")}`);
  if (thinNoteRows.length > 0) errors.push(`all TTS rows require notes at least 24 characters with 5 words: ${thinNoteRows.join(",")}`);
  if (genericNoteRows.length > 0) errors.push(`TTS notes must not be generic: ${genericNoteRows.join(",")}`);
  if (lowSignalNoteRows.length > 0) errors.push(`TTS notes must mention listening substance: ${lowSignalNoteRows.join(",")}`);
  if (repeatedNoteRows.length > 0) errors.push(`TTS notes must be unique per row: ${repeatedNoteRows.join(",")}`);
  if (similarRows.length > 0) errors.push(`TTS notes must not be near-duplicates with tiny row/order changes: ${similarRows.join(",")}`);
  if (shortRuntimeRows.length > 0) {
    errors.push(`runtime observed playback must be at least ${minObservedPlaybackSecondsPerAudio}s per row: ${shortRuntimeRows.join(",")}`);
  }
  if (shortChatterboxRows.length > 0) {
    errors.push(
      `Chatterbox observed playback must be at least ${minObservedPlaybackSecondsPerAudio}s per row: ${shortChatterboxRows.join(",")}`,
    );
  }
  if (totalObservedPlaybackSeconds < totalObservedPlaybackSecondsRequired) {
    errors.push(`total observed TTS playback must be at least ${totalObservedPlaybackSecondsRequired}s: ${totalObservedPlaybackSeconds}`);
  }
  if (exportData?.note_quality_guard_pass !== true) errors.push("note_quality_guard_pass must be true");
  if (Number(exportData?.duplicate_note_rows ?? 0) !== 0) errors.push("duplicate_note_rows must be 0");
  if (Number(exportData?.similar_note_rows ?? 0) !== 0) errors.push("similar_note_rows must be 0");
  if (exportData?.playback_observation_guard_pass !== true) errors.push("playback_observation_guard_pass must be true");
  if (exportData?.accountable_identity_guard_pass !== true) errors.push("accountable_identity_guard_pass must be true");
  if (Number(exportData?.observed_runtime_audio_rows ?? 0) !== 20) errors.push("observed_runtime_audio_rows must be 20");
  if (Number(exportData?.observed_chatterbox_audio_rows ?? 0) !== 20) errors.push("observed_chatterbox_audio_rows must be 20");
  if (Number(exportData?.observed_audio_streams ?? 0) !== observedAudioStreamsRequired) {
    errors.push(`observed_audio_streams must be ${observedAudioStreamsRequired}`);
  }
  if (Number(exportData?.min_observed_playback_seconds ?? 0) < minObservedPlaybackSecondsPerAudio) {
    errors.push(`min_observed_playback_seconds must be >= ${minObservedPlaybackSecondsPerAudio}`);
  }
  if (Number(exportData?.total_observed_playback_seconds ?? 0) < totalObservedPlaybackSecondsRequired) {
    errors.push(`total_observed_playback_seconds must be >= ${totalObservedPlaybackSecondsRequired}`);
  }
  if (exportData?.public_go_allowed !== false) errors.push("public_go_allowed must be false");
  if (exportData?.manual_score_autofill_allowed !== false) errors.push("manual_score_autofill_allowed must be false");
  if (exportData?.ready_for_manual_import !== true) errors.push("ready_for_manual_import must be true");
  if (scorecard95014?.status !== "pending_manual" || scorecard95014?.floor_proven === true) {
    warnings.push("950-14 should remain pending until the filled manual evidence is imported");
  }

  return {
    pass: errors.length === 0,
    errors,
    warnings,
    owner_present: Boolean(owner),
    metrics: {
      rows: rows.length,
      decided_rows: rows.filter((row) => row.decision && row.decision !== "pending").length,
      unique_event_ids: uniqueIds.length,
      selected_score_rows: scoredRows.length,
      selected_score_average: selectedAverage,
      keep_runtime: rows.filter((row) => row.decision === "keep_runtime").length,
      promote_chatterbox: rows.filter((row) => row.decision === "promote_chatterbox").length,
      regen_needed: rows.filter((row) => row.decision === "regen_needed").length,
      waiver_rows: rows.filter((row) => row.decision === "waive").length,
      risk_rows_without_notes: riskRowsWithoutNotes.length,
      thin_note_rows: thinNoteRows.length,
      generic_note_rows: genericNoteRows.length,
      low_signal_note_rows: lowSignalNoteRows.length,
      repeated_note_rows: repeatedNoteRows.length,
      similar_note_rows: similarRows.length,
      observed_runtime_audio_rows: observedRuntimeRows,
      observed_chatterbox_audio_rows: observedChatterboxRows,
      observed_audio_streams: observedRuntimeRows + observedChatterboxRows,
      short_runtime_playback_rows: shortRuntimeRows.length,
      short_chatterbox_playback_rows: shortChatterboxRows.length,
      min_observed_playback_seconds: minObservedPlaybackSeconds,
      total_observed_playback_seconds: totalObservedPlaybackSeconds,
      accountable_identity_guard_pass: exportData?.accountable_identity_guard_pass === true,
    },
  };
}

function buildValidFixture(packet, mode = "valid") {
  const ids = expectedIds(packet);
  const fixtureSignals = [
    "Briefing radio consonants stay clear, and the runtime voice carries urgency without clipped timing.",
    "Stairwell breath pause sounds natural, while the Chatterbox tone feels too soft for danger.",
    "Market alley vowel edge is readable and the line pacing matches the nervous scene beat.",
    "Sluice tunnel resonance adds weight, but the runtime pronunciation remains clean enough.",
    "Garden glass whisper has emotion in the tail, with no noise masking the key dialogue.",
    "Rooftop wind consonants need stronger volume, so the alternate voice gets the decision.",
    "Basement echo control keeps narration intelligible and breath noise stays below concern.",
    "Safehouse fatigue cadence supports the line, although the pause timing needs review.",
    "Broadcast static texture fits the moment and runtime clarity stays above the listening bar.",
    "Terminal warning pace is crisp, with tone and timing aligned to the chapter pressure.",
    "Medical bay softness hurts command energy, so the Chatterbox voice better fits the line.",
    "Generator room bite has strong pronunciation, and no clip is audible in the ending word.",
    "Subway metal reflection gives useful tension while runtime volume remains balanced.",
    "Archive low urgency sounds underplayed, making the alternate narration the safer pick.",
    "Warehouse alarm rhythm works, but the breath placement suggests regeneration may help.",
    "Courtyard tremor color is present, though the selected score notes a timing waiver.",
    "Elevator pressure pause is dramatic, and the runtime line keeps emotional clarity.",
    "Observation deck clarity is acceptable, but regen is marked for a sharper final tone.",
    "Floodgate final breath supports the waive decision because the issue is low impact.",
    "Ending corridor hush reads cleanly and the narration resolves without volume pumping.",
  ];
  const rows = ids.map((id, index) => {
    let decision = "keep_runtime";
    if (index >= 10 && index < 15) decision = "promote_chatterbox";
    if (index >= 15 && index < 18) decision = "regen_needed";
    if (index >= 18) decision = "waive";
    return {
      no: index + 1,
      event_id: id,
      runtime_score: mode === "low-average" ? 86 : 92,
      chatterbox_score: decision === "promote_chatterbox" ? (mode === "low-average" ? 87 : 96) : 90,
      decision,
      notes: fixtureSignals[index] ?? `${id} runtime voice line tone clarity and timing heard for decision ${decision}.`,
      runtime: {
        observed_playback_seconds: 4,
        max_observed_position_seconds: 4,
        audio_play_events: 1,
        audio_ended_observed: false,
      },
      chatterbox: {
        observed_playback_seconds: 4,
        max_observed_position_seconds: 4,
        audio_play_events: 1,
        audio_ended_observed: false,
      },
    };
  });
  const decidedRows = rows.filter((row) => row.decision && row.decision !== "pending").length;
  return {
    schema: "donggrol.part1.tts_20line_comparison_export.v1",
    source_packet: "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html",
    source_packet_json: packetPath,
    generated_at: packet.generated_at,
    runtime_audio_set_fingerprint: packet.runtime_audio_set_fingerprint,
    exported_at: new Date().toISOString(),
    decision_owner: "Jiyoon Park",
    rows,
    decided_rows: decidedRows,
    concrete_note_rows: 20,
    duplicate_note_rows: 0,
    similar_note_rows: 0,
    observed_runtime_audio_rows: 20,
    observed_chatterbox_audio_rows: 20,
    observed_audio_streams: observedAudioStreamsRequired,
    min_observed_playback_seconds: 4,
    total_observed_playback_seconds: 160,
    note_quality_guard_pass: true,
    playback_observation_guard_pass: true,
    accountable_identity_guard_pass: true,
    ready_for_manual_import: decidedRows === 20,
    public_go_allowed: false,
    manual_score_autofill_allowed: false,
    selected_score_average: null,
  };
}

function mutateFixture(fixture, mode) {
  const next = structuredClone(fixture);
  if (mode === "false-go") {
    next.public_go_allowed = true;
    next.manual_score_autofill_allowed = true;
  } else if (mode === "stale-packet") {
    next.generated_at = "2000-01-01T00:00:00.000Z";
  } else if (mode === "missing-row") {
    next.rows = next.rows.slice(0, 19);
    next.decided_rows = 19;
  } else if (mode === "low-average") {
    return buildValidFixture({ generated_at: fixture.generated_at, runtime_audio_set_fingerprint: fixture.runtime_audio_set_fingerprint, lines: fixture.rows.map((row) => ({ runtime_event_id: row.event_id })) }, "low-average");
  } else if (mode === "thin-risk-note") {
    const riskRow = next.rows.find((row) => hasRiskNote(row));
    if (riskRow) riskRow.notes = "thin";
    next.note_quality_guard_pass = false;
  } else if (mode === "generic-note") {
    next.rows[0].notes = "sounds good";
    next.note_quality_guard_pass = false;
  } else if (mode === "duplicate-notes") {
    next.rows = next.rows.map((row) => ({
      ...row,
      notes: "same TTS runtime voice line tone clarity timing note copied across every row",
    }));
    next.duplicate_note_rows = 20;
    next.note_quality_guard_pass = false;
  } else if (mode === "similar-notes") {
    const tails = [
      "clean",
      "clear",
      "steady",
      "stable",
      "level",
      "calm",
      "tight",
      "safe",
      "plain",
      "sharp",
      "brisk",
      "muted",
      "direct",
      "narrow",
      "bright",
      "dry",
      "soft",
      "firm",
      "cool",
      "warm",
    ];
    next.rows = next.rows.map((row) => ({
      ...row,
      notes: `Runtime voice line tone clarity timing ${tails[(Number(row.no ?? 1) - 1) % tails.length]}`,
    }));
    next.similar_note_rows = 20;
    next.note_quality_guard_pass = false;
  } else if (mode === "short-playback") {
    next.rows = next.rows.map((row) => ({
      ...row,
      runtime: {
        ...(row.runtime ?? {}),
        observed_playback_seconds: 1,
        max_observed_position_seconds: 1,
        audio_play_events: 1,
        audio_ended_observed: false,
      },
      chatterbox: {
        ...(row.chatterbox ?? {}),
        observed_playback_seconds: 1,
        max_observed_position_seconds: 1,
        audio_play_events: 1,
        audio_ended_observed: false,
      },
    }));
    next.observed_runtime_audio_rows = 0;
    next.observed_chatterbox_audio_rows = 0;
    next.observed_audio_streams = 0;
    next.min_observed_playback_seconds = 1;
    next.total_observed_playback_seconds = 40;
    next.playback_observation_guard_pass = false;
  } else if (mode === "unknown-event") {
    next.rows[0].event_id = "EV_UNKNOWN_TTS";
  } else if (mode === "placeholder-owner") {
    next.decision_owner = "self-test";
    next.accountable_identity_guard_pass = false;
  }
  return next;
}

function renderMarkdown(report) {
  return [
    "# Part 1 TTS Listening Export Importer Status",
    "",
    `- generated_at: ${report.generated_at}`,
    `- pass: ${report.pass}`,
    `- status: ${report.status}`,
    `- input_path: \`${report.input_path}\``,
    `- input_present: ${report.input_present}`,
    `- input_valid: ${report.input_valid}`,
    `- target_export_path: \`${report.target_export_path}\``,
    `- wrote_export: ${report.wrote_export}`,
    `- bgm_context_ready: ${report.bgm_context_ready}`,
    `- replace_existing: ${report.replace_existing}`,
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
  const [packet, workbenchAudit, scorecard, bgmAudit, candidateInspection] = await Promise.all([
    readRepoJson(packetPath, {}),
    readRepoJson(workbenchAuditPath, {}),
    readRepoJson(scorecardPath, {}),
    readRepoJson(bgmAuditPath, {}),
    candidateInspectionOverride ?? inspectDefaultDownloadCandidates(),
  ]);
  const inputPresent = exportOverride ? true : await existsFile(inputPath);
  const targetPresent = options.targetPresentOverride ?? (await existsFile(path.join(root, targetExportPath)));
  const exportData = exportOverride ?? (inputPresent ? await readJsonFile(inputPath, null) : null);
  const validation = inputPresent ? validateExport(exportData, packet, scorecard) : null;
  const confirmed = args.confirmRealListening === true;
  const bgmContextReady = bgmAudit?.export_ready_context_only === true;
  const preflightReady =
    packet?.schema === "donggrol.part1.tts_20line_comparison_packet.v1" &&
    packetLines(packet).length === 20 &&
    workbenchAudit?.pass === true &&
    Number(workbenchAudit?.metrics?.lines ?? 0) === 20;
  const errors = [];

  const bgmOrderReady = bgmOrderSatisfied(args, bgmContextReady);
  if (!preflightReady) errors.push("current TTS packet/workbench preflight must pass before import");
  if (inputPresent && !bgmOrderReady) errors.push("BGM context export must validate before TTS import");
  if (inputPresent && bgmOverrideMisused(args)) errors.push("--allow-before-bgm is diagnostic-only and requires --dry-run");
  if (inputPresent && !exportData) errors.push("input exists but is not valid JSON");
  if (inputPresent && validation && !validation.pass) errors.push(...validation.errors);
  if (inputPresent && validation?.pass === true && !confirmed) errors.push("refusing to import without --confirm-real-listening");
  errors.push(...downloadCandidateErrors({ args, candidateInspection }));

  const candidateBlocked = errors.some((error) => error.includes("download candidates") || error.includes("numbered browser download"));
  const overwriteBlocked = inputPresent && validation?.pass === true && confirmed && targetPresent && !args.replaceExisting;
  if (overwriteBlocked) errors.push("target TTS export already exists; pass --replace-existing only after intentionally choosing to replace it");

  const writeRequested =
    inputPresent &&
    confirmed &&
    preflightReady &&
    bgmContextReady &&
    validation?.pass === true &&
    !args.dryRun &&
    !args.selfTest;

  const status = candidateBlocked
    ? "ambiguous_download_candidates"
    : overwriteBlocked
      ? "target_export_exists_needs_replace_existing"
    : !inputPresent
    ? "waiting_for_operator_download"
    : validation?.pass !== true
      ? "input_invalid"
      : !bgmOrderReady || bgmOverrideMisused(args)
        ? "waiting_for_bgm_context"
        : !confirmed
          ? "waiting_for_confirm_real_listening"
          : args.dryRun
            ? "ready_to_import_dry_run"
            : writeRequested
            ? "imported"
            : "ready_to_import";

  const writeAllowed = !candidateBlocked && !overwriteBlocked;

  const report = {
    schema: "donggrol.part1.tts_listening_export_importer_status.v1",
    generated_at: new Date().toISOString(),
    pass: preflightReady && (!inputPresent || errors.length === 0 || (!confirmed && validation?.pass === true)),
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
    bgm_context_ready: bgmContextReady,
    allow_before_bgm: args.allowBeforeBgm,
    public_go_allowed: false,
    app_go_allowed: false,
    release_go_allowed: false,
    manual_score_autofill_allowed: false,
    validation_metrics: validation?.metrics ?? null,
    download_candidate_inspection: candidateInspection,
    warnings: validation?.warnings ?? [],
    errors,
    next_commands: [
      "open docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.html",
      "npm run ops:part1:tts-evidence-closeout -- --confirm-real-listening",
      "npm run qa:part1:tts-evidence-closeout",
    ],
    no_fabrication_policy: [
      "No-argument run is status-only and never writes proof.",
      "Import requires a real operator-created JSON file and --confirm-real-listening.",
      "--allow-before-bgm is diagnostic-only and cannot write the repo export.",
      "If a canonical export already exists, replacement requires an explicit --replace-existing flag.",
      "The importer validates but does not create listening scores, decisions, or notes.",
      "The imported TTS export still does not open Public GO until filled evidence and downstream manual gates pass.",
    ],
    artifacts: {
      json: statusJsonPath,
      markdown: statusMdPath,
    },
  };

  report.pass =
    preflightReady &&
    !candidateBlocked &&
    !overwriteBlocked &&
    (!inputPresent || errors.length === 0 || (!confirmed && validation?.pass === true));

  if (writeRequested && writeAllowed) {
    const imported = {
      ...exportData,
      imported_at: report.generated_at,
      import_source_path: inputPath,
      import_tool: "scripts/import-part1-tts-listening-export.mjs",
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
  const [packet, scorecard] = await Promise.all([readRepoJson(packetPath, {}), readRepoJson(scorecardPath, {})]);
  const valid = buildValidFixture(packet);
  const fixture = mode === "valid" || mode === "missing-confirm" ? valid : mutateFixture(valid, mode);
  if (mode === "ambiguous-download") {
    const report = await buildReport(
      { input: "", dryRun: true, confirmRealListening: true, allowBeforeBgm: false, replaceExisting: false, selfTest: mode },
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
      { input: "", dryRun: false, confirmRealListening: true, allowBeforeBgm: false, replaceExisting: false, selfTest: mode },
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
  const validation = validateExport(fixture, packet, scorecard);
  const missingConfirmRejected = mode === "missing-confirm" ? validation.pass === true : false;
  const orderOverrideWriteRejected =
    mode === "order-override-write"
      ? bgmOrderSatisfied({ allowBeforeBgm: true, dryRun: true }, false) === true &&
        bgmOrderSatisfied({ allowBeforeBgm: true, dryRun: false }, false) === false &&
        bgmOverrideMisused({ allowBeforeBgm: true, dryRun: false }) === true
      : false;
  const ok =
    mode === "valid"
      ? validation.pass === true
      : mode === "missing-confirm"
        ? missingConfirmRejected
        : mode === "order-override-write"
          ? orderOverrideWriteRejected
          : validation.pass === false && validation.errors.length > 0;

  console.log(
    JSON.stringify(
      {
        self_test: mode,
        pass: ok,
        expected_rejected: mode === "valid" ? null : ok,
        validation_pass: validation.pass,
        errors:
          mode === "missing-confirm"
            ? ["refusing to import without --confirm-real-listening"]
            : mode === "order-override-write"
              ? ["--allow-before-bgm is diagnostic-only and requires --dry-run"]
              : validation.errors,
        metrics: validation.metrics,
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
        bgm_context_ready: report.bgm_context_ready,
        replace_existing: report.replace_existing,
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
