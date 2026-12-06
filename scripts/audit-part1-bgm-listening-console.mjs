import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { accountableIdentity } from "./part1-accountable-identity.mjs";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const bgmSystemPath = "docs/ops/PART1_BGM_SYSTEM_AUDIT.json";
const consolePath = "docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.json";
const htmlPath = "docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.html";
const exportPath = "docs/ops/PART1_BGM_CHRONO_LISTENING_EXPORT.json";
const jsonOutput = path.join(outputDir, "PART1_BGM_CHRONO_LISTENING_CONSOLE_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_BGM_CHRONO_LISTENING_CONSOLE_AUDIT.md");
const minObservedPlaybackSecondsPerRow = 20;
const totalObservedPlaybackSecondsRequired = 160;
const minSceneFitRationaleChars = 48;
const minSceneFitRationaleWords = 7;

const validMasking = new Set(["pending", "low", "medium", "high"]);
const validMobile = new Set(["pending", "pass", "review", "fail"]);
const validDecisions = new Set(["pending", "keep", "adjust_mix", "replace", "defer_to_mobile"]);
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
  const args = { selfTest: "" };
  for (const token of argv) {
    if (token === "--self-test-autofill") args.selfTest = "autofill";
    else if (token === "--self-test-false-go") args.selfTest = "false-go";
    else if (token === "--self-test-stale-system") args.selfTest = "stale-system";
    else if (token === "--self-test-network-write") args.selfTest = "network-write";
    else if (token === "--self-test-export-false-go") args.selfTest = "export-false-go";
    else if (token === "--self-test-export-missing-row") args.selfTest = "export-missing-row";
    else if (token === "--self-test-download-gate-bypass") args.selfTest = "download-gate-bypass";
    else if (token === "--self-test-missing-row-guidance") args.selfTest = "missing-row-guidance";
    else if (token === "--self-test-broken-audio-src") args.selfTest = "broken-audio-src";
    else if (token === "--self-test-missing-draft-recovery") args.selfTest = "missing-draft-recovery";
    else if (token === "--self-test-draft-as-proof") args.selfTest = "draft-as-proof";
    else if (token === "--self-test-export-generic-note") args.selfTest = "export-generic-note";
    else if (token === "--self-test-export-duplicate-notes") args.selfTest = "export-duplicate-notes";
    else if (token === "--self-test-export-similar-notes") args.selfTest = "export-similar-notes";
    else if (token === "--self-test-export-short-playback") args.selfTest = "export-short-playback";
    else if (token === "--self-test-export-thin-scene-fit") args.selfTest = "export-thin-scene-fit";
    else if (token === "--self-test-missing-scene-fit-guard") args.selfTest = "missing-scene-fit-guard";
    else if (token === "--self-test-missing-playback-guard") args.selfTest = "missing-playback-guard";
    else if (token === "--self-test-export-placeholder-reviewer") args.selfTest = "export-placeholder-reviewer";
    else if (token === "--self-test-missing-accountability-guard") args.selfTest = "missing-accountability-guard";
  }
  return args;
}

async function exists(relativePath) {
  try {
    await access(path.join(root, relativePath));
    return true;
  } catch {
    return false;
  }
}

async function readJson(relativePath, fallback = {}) {
  try {
    const text = await readFile(path.join(root, relativePath), "utf8");
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch {
    return fallback;
  }
}

async function readText(relativePath, fallback = "") {
  try {
    return await readFile(path.join(root, relativePath), "utf8");
  } catch {
    return fallback;
  }
}

function normalize(value) {
  return String(value ?? "").replaceAll("|", "/").replace(/\r?\n/gu, " ");
}

function unique(values) {
  return [...new Set(values)];
}

function check(id, title, pass, evidence) {
  return { id, title, status: pass ? "pass" : "fail", pass: Boolean(pass), evidence };
}

function hasNetworkWriteSurface(html) {
  return [
    /\bfetch\s*\(/iu,
    /\bXMLHttpRequest\b/iu,
    /\bsendBeacon\s*\(/iu,
    /\blocalStorage\b/iu,
    /\bsessionStorage\b/iu,
    /\bindexedDB\b/iu,
    /\bpostMessage\s*\(/iu,
    /\bWebSocket\b/iu,
  ].some((pattern) => pattern.test(html));
}

function hasAutofillSurface(html) {
  return [
    /data-field=["']mood_fit_score["'][^>]*value=["']\d/iu,
    /data-field=["']loop_tolerance_score["'][^>]*value=["']\d/iu,
    /<option value=["']keep["'] selected/iu,
    /<option value=["']adjust_mix["'] selected/iu,
    /<option value=["']replace["'] selected/iu,
    /<option value=["']defer_to_mobile["'] selected/iu,
    /<input[^>]+id=["']reviewer["'][^>]*\svalue=/iu,
    /<input[^>]+id=["']exportedAt["'][^>]*\svalue=/iu,
  ].some((pattern) => pattern.test(html));
}

function hasDownloadGuard(html) {
  return (
    /id=["']downloadJson["'][^>]*\sdisabled\b/iu.test(html) &&
    /download\.disabled\s*=\s*!\s*data\.context_ready_for_post_manual_review/iu.test(html) &&
    /if\s*\(\s*!\s*data\.context_ready_for_post_manual_review\s*\)/iu.test(html) &&
    /download blocked until complete/iu.test(html)
  );
}

function hasNoteSimilarityGuard(html) {
  return (
    /function\s+similarNoteIds\s*\(/iu.test(html) &&
    /function\s+meaningfulNoteTokens\s*\(/iu.test(html) &&
    /similar_note_rows/iu.test(html) &&
    /non-similar note/iu.test(html)
  );
}

function hasPlaybackObservationGuard(html) {
  return (
    /function\s+bindPlaybackObservers\s*\(/iu.test(html) &&
    /function\s+playbackReadyRows\s*\(/iu.test(html) &&
    /observed_playback_seconds/iu.test(html) &&
    /playback_observation_guard_pass/iu.test(html) &&
    /observed playback/iu.test(html) &&
    /download\.disabled\s*=\s*!\s*data\.context_ready_for_post_manual_review/iu.test(html)
  );
}

function hasSceneFitGuard(html) {
  return (
    /data-field=["']narrative_function["']/iu.test(html) &&
    /data-field=["']scene_fit_rationale["']/iu.test(html) &&
    /function\s+sceneFitRationale\s*\(/iu.test(html) &&
    /scene_fit_guard_pass/iu.test(html) &&
    /scene_fit_rows/iu.test(html) &&
    /scene fit rationale/iu.test(html)
  );
}

function hasAccountabilityGuard(html) {
  return (
    /function\s+accountableIdentity\s*\(/iu.test(html) &&
    /accountable_identity_guard_pass/iu.test(html) &&
    /identityPlaceholderKeys/iu.test(html) &&
    /non-placeholder reviewer|accountable reviewer/iu.test(html) &&
    /download\.disabled\s*=\s*!\s*data\.context_ready_for_post_manual_review/iu.test(html)
  );
}

function hasCompletionGuidance(html) {
  return (
    /id=["']rowGuidance["'][^>]*aria-live=["']polite["']/iu.test(html) &&
    /data-field=["']row_status["']/iu.test(html) &&
    /data-field=["']row_missing["']/iu.test(html) &&
    /function\s+missingFields\s*\(/iu.test(html) &&
    /function\s+refreshGuidance\s*\(/iu.test(html) &&
    /first incomplete row/iu.test(html)
  );
}

function hasDraftRecovery(html) {
  return (
    /id=["']downloadDraft["']/iu.test(html) &&
    /id=["']loadDraftFile["'][^>]*type=["']file["']/iu.test(html) &&
    /donggrol\.part1\.bgm_chrono_listening_draft\.v1/iu.test(html) &&
    /\bdraft_only\s*:\s*true\b/iu.test(html) &&
    /\bproof_export_allowed\s*:\s*false\b/iu.test(html) &&
    /function\s+buildDraft\s*\(/iu.test(html) &&
    /function\s+applyDraft\s*\(/iu.test(html) &&
    /\bFileReader\b/iu.test(html)
  );
}

function audioSrcsFromHtml(html) {
  return [...html.matchAll(/<audio\b[^>]*\bsrc=["']([^"']+)["']/giu)].map((match) => match[1]);
}

function expectedFileSrc(file) {
  const clean = String(file ?? "").replaceAll("\\", "/");
  return clean ? `../../${clean}` : "";
}

function expectedBrowserPath(file) {
  const clean = String(file ?? "").replaceAll("\\", "/");
  return clean.startsWith("public/") ? `/${clean.slice("public/".length)}` : clean;
}

function scoreValid(value) {
  if (value === null || value === undefined || value === "") return false;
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

function trackIdsFromSystem(system) {
  return [...(system.tracks ?? [])].sort((a, b) => Number(a.slot ?? 0) - Number(b.slot ?? 0)).map((track) => Number(track.slot ?? 0));
}

function validateConsole({ consoleData, bgmSystem, html }) {
  const errors = [];
  const rows = Array.isArray(consoleData.rows) ? consoleData.rows : [];
  const slots = rows.map((row) => Number(row.slot ?? 0));
  const systemSlots = trackIdsFromSystem(bgmSystem);
  const htmlAudioCount = [...html.matchAll(/<audio\b/giu)].length;
  const htmlAudioSrcs = audioSrcsFromHtml(html);
  const htmlRowCount = [...html.matchAll(/<tr data-slot=/giu)].length;
  const defaultScored = rows.filter((row) => row.default_mood_fit_score !== null || row.default_loop_tolerance_score !== null);
  const defaultCompleted = rows.filter(
    (row) =>
      row.default_decision !== "pending" ||
      row.default_tts_masking_risk !== "pending" ||
      row.default_mobile_start_check !== "pending" ||
      String(row.default_notes ?? "").trim(),
  );
  const systemRows = [...(bgmSystem.tracks ?? [])].sort((a, b) => Number(a.slot ?? 0) - Number(b.slot ?? 0));
  const systemBySlot = new Map(systemRows.map((track) => [Number(track.slot ?? 0), track]));
  const invalidFileSrcRows = rows
    .filter((row) => row.file_src !== expectedFileSrc(systemBySlot.get(Number(row.slot ?? 0))?.file))
    .map((row) => row.slot ?? "(missing)");
  const invalidBrowserPathRows = rows
    .filter((row) => row.browser_path !== expectedBrowserPath(systemBySlot.get(Number(row.slot ?? 0))?.file))
    .map((row) => row.slot ?? "(missing)");
  const assetMismatchRows = rows
    .filter((row) => {
      const systemTrack = systemBySlot.get(Number(row.slot ?? 0));
      if (!systemTrack) return true;
      const systemSha = systemTrack.actual_sha256 ?? systemTrack.sha256 ?? "";
      return (
        row.file !== systemTrack.file ||
        row.sha256 !== systemSha ||
        Number(row.bytes ?? 0) !== Number(systemTrack.bytes ?? 0) ||
        systemTrack.exists !== true ||
        systemTrack.sha256_pass !== true
      );
    })
    .map((row) => row.slot ?? "(missing)");
  const htmlAudioSrcMismatchRows = rows
    .filter((row, index) => htmlAudioSrcs[index] !== row.file_src)
    .map((row) => row.slot ?? "(missing)");

  if (consoleData.schema !== "donggrol.part1.bgm_chrono_listening_console.v1") errors.push(`invalid schema: ${consoleData.schema ?? "missing"}`);
  if (consoleData.source_bgm_system_audit !== bgmSystemPath) errors.push("invalid source_bgm_system_audit");
  if (consoleData.source_bgm_system_generated_at !== bgmSystem.generated_at) errors.push("console BGM system timestamp is stale");
  if (consoleData.target_export_path !== exportPath) errors.push(`invalid target_export_path: ${consoleData.target_export_path ?? "missing"}`);
  if (consoleData.template_only !== true) errors.push("console template_only must be true");
  if (consoleData.use_as_proof !== false) errors.push("console use_as_proof must be false");
  if (consoleData.ready_for_manual_import !== false) errors.push("console ready_for_manual_import must be false");
  if (consoleData.public_go_allowed !== false) errors.push("console public_go_allowed must be false");
  if (consoleData.manual_score_autofill_allowed !== false) errors.push("console manual_score_autofill_allowed must be false");
  if (consoleData.substitutes_tts_or_mobile_proof !== false) errors.push("console must not substitute TTS/mobile proof");
  if (consoleData.download_guard?.enabled !== true) errors.push("download guard must be enabled");
  if (consoleData.download_guard?.prevents_incomplete_export_download !== true) errors.push("download guard must prevent incomplete export download");
  if (!Array.isArray(consoleData.download_guard?.requires) || consoleData.download_guard.requires.length < 8) {
    errors.push("download guard must list all required completion fields");
  }
  if (consoleData.export_contract?.note_quality_guard_required !== true) errors.push("export contract must require note_quality_guard");
  if (Number(consoleData.export_contract?.duplicate_note_rows_required ?? -1) !== 0) {
    errors.push("export contract must require zero duplicate note rows");
  }
  if (Number(consoleData.export_contract?.similar_note_rows_required ?? -1) !== 0) {
    errors.push("export contract must require zero similar note rows");
  }
  if (consoleData.export_contract?.playback_observation_guard_required !== true) {
    errors.push("export contract must require observed playback guard");
  }
  if (consoleData.export_contract?.scene_fit_guard_required !== true) {
    errors.push("export contract must require scene-fit guard");
  }
  if (consoleData.export_contract?.accountable_identity_guard_required !== true) {
    errors.push("export contract must require accountable identity guard");
  }
  if (Number(consoleData.export_contract?.narrative_function_rows_required ?? 0) !== rows.length) {
    errors.push("export contract must require narrative function rows");
  }
  if (Number(consoleData.export_contract?.scene_fit_rows_required ?? 0) !== rows.length) {
    errors.push("export contract must require scene-fit rows");
  }
  if (Number(consoleData.export_contract?.min_scene_fit_rationale_chars ?? 0) < minSceneFitRationaleChars) {
    errors.push("export contract must require minimum scene-fit rationale characters");
  }
  if (Number(consoleData.export_contract?.min_scene_fit_rationale_words ?? 0) < minSceneFitRationaleWords) {
    errors.push("export contract must require minimum scene-fit rationale words");
  }
  if (Number(consoleData.export_contract?.min_observed_playback_seconds_per_row ?? 0) < minObservedPlaybackSecondsPerRow) {
    errors.push("export contract must require minimum observed playback seconds per row");
  }
  if (Number(consoleData.export_contract?.total_observed_playback_seconds_required ?? 0) < totalObservedPlaybackSecondsRequired) {
    errors.push("export contract must require total observed playback seconds");
  }
  if (consoleData.playback_observation_guard?.enabled !== true) errors.push("playback observation guard must be enabled");
  if (consoleData.playback_observation_guard?.observed_in_browser_only !== true) errors.push("playback observation guard must be browser-observed");
  if (Number(consoleData.playback_observation_guard?.min_observed_playback_seconds_per_row ?? 0) < minObservedPlaybackSecondsPerRow) {
    errors.push("playback observation guard row minimum is too low");
  }
  if (Number(consoleData.playback_observation_guard?.total_observed_playback_seconds_required ?? 0) < totalObservedPlaybackSecondsRequired) {
    errors.push("playback observation guard total minimum is too low");
  }
  if (consoleData.playback_observation_guard?.proof_claim_allowed !== false) errors.push("playback observation guard must not claim proof");
  if (consoleData.playback_observation_guard?.public_go_allowed !== false) errors.push("playback observation guard must not allow Public GO");
  if (consoleData.playback_observation_guard?.manual_score_autofill_allowed !== false) errors.push("playback observation guard must not allow score autofill");
  if (consoleData.scene_fit_guard?.enabled !== true) errors.push("scene-fit guard must be enabled");
  if (Number(consoleData.scene_fit_guard?.min_scene_fit_rationale_chars ?? 0) < minSceneFitRationaleChars) {
    errors.push("scene-fit guard character minimum is too low");
  }
  if (Number(consoleData.scene_fit_guard?.min_scene_fit_rationale_words ?? 0) < minSceneFitRationaleWords) {
    errors.push("scene-fit guard word minimum is too low");
  }
  if (consoleData.scene_fit_guard?.requires_title_or_source_anchor !== true) errors.push("scene-fit guard must require title/source anchor");
  if (consoleData.scene_fit_guard?.requires_scene_language !== true) errors.push("scene-fit guard must require scene language");
  if (consoleData.scene_fit_guard?.proof_claim_allowed !== false) errors.push("scene-fit guard must not claim proof");
  if (consoleData.scene_fit_guard?.public_go_allowed !== false) errors.push("scene-fit guard must not allow Public GO");
  if (consoleData.scene_fit_guard?.manual_score_autofill_allowed !== false) errors.push("scene-fit guard must not allow score autofill");
  if (consoleData.accountability_guard?.enabled !== true) errors.push("accountability guard must be enabled");
  if (consoleData.accountability_guard?.field !== "reviewer") errors.push("accountability guard must cover reviewer");
  if (consoleData.accountability_guard?.rejects_placeholder_identity !== true) {
    errors.push("accountability guard must reject placeholder identity");
  }
  if (consoleData.accountability_guard?.public_go_allowed !== false) errors.push("accountability guard must not allow Public GO");
  if (consoleData.accountability_guard?.manual_score_autofill_allowed !== false) {
    errors.push("accountability guard must not allow score autofill");
  }
  if (consoleData.draft_recovery?.enabled !== true) errors.push("draft recovery must be enabled");
  if (consoleData.draft_recovery?.draft_schema !== "donggrol.part1.bgm_chrono_listening_draft.v1") errors.push("draft recovery schema is invalid");
  if (consoleData.draft_recovery?.download_name !== "PART1_BGM_CHRONO_LISTENING_DRAFT.json") errors.push("draft recovery download name is invalid");
  if (consoleData.draft_recovery?.draft_only !== true) errors.push("draft recovery must remain draft-only");
  if (consoleData.draft_recovery?.proof_export_allowed !== false) errors.push("draft recovery must not allow proof export");
  if (consoleData.draft_recovery?.ready_for_manual_import !== false) errors.push("draft recovery must not be import-ready");
  if (consoleData.draft_recovery?.public_go_allowed !== false) errors.push("draft recovery must not allow Public GO");
  if (consoleData.draft_recovery?.manual_score_autofill_allowed !== false) errors.push("draft recovery must not allow score autofill");
  if (consoleData.draft_recovery?.substitutes_tts_or_mobile_proof !== false) errors.push("draft recovery must not substitute TTS/mobile proof");
  if (consoleData.completion_guidance?.enabled !== true) errors.push("completion guidance must be enabled");
  if (consoleData.completion_guidance?.first_incomplete_row_hint !== true) errors.push("completion guidance must expose first incomplete row");
  if (consoleData.completion_guidance?.per_row_missing_fields !== true) errors.push("completion guidance must expose per-row missing fields");
  if (consoleData.completion_guidance?.no_storage_or_network !== true) errors.push("completion guidance must remain local without storage/network");
  if (consoleData.audio_binding_contract?.enabled !== true) errors.push("audio binding contract must be enabled");
  if (Number(consoleData.audio_binding_contract?.expected_html_audio_count ?? 0) !== rows.length) {
    errors.push("audio binding contract must declare the current row count");
  }
  if (String(consoleData.default_reviewer ?? "").trim()) errors.push("default reviewer must be blank");
  if (String(consoleData.default_exported_at ?? "").trim()) errors.push("default exported_at must be blank");
  if (rows.length !== 8) errors.push(`console must include 8 rows: ${rows.length}`);
  if (unique(slots).length !== 8) errors.push(`unique slots must be 8: ${unique(slots).length}`);
  if (!systemSlots.every((slot, index) => slot === slots[index])) errors.push(`slot order mismatch: ${slots.join(",")}`);
  if (defaultScored.length > 0) errors.push(`default scores must be blank/null: ${defaultScored.map((row) => row.slot).join(",")}`);
  if (defaultCompleted.length > 0) errors.push(`default decisions/notes must stay pending/blank: ${defaultCompleted.map((row) => row.slot).join(",")}`);
  if (htmlAudioCount !== 8) errors.push(`HTML must expose 8 audio controls: ${htmlAudioCount}`);
  if (htmlAudioSrcs.length !== 8) errors.push(`HTML must expose 8 audio src bindings: ${htmlAudioSrcs.length}`);
  if (htmlRowCount !== 8) errors.push(`HTML must expose 8 editable rows: ${htmlRowCount}`);
  if (invalidFileSrcRows.length > 0) errors.push(`row file_src must match current BGM audit MP3 path: ${invalidFileSrcRows.join(",")}`);
  if (invalidBrowserPathRows.length > 0) errors.push(`row browser_path must match current public MP3 path: ${invalidBrowserPathRows.join(",")}`);
  if (assetMismatchRows.length > 0) errors.push(`row asset hash/bytes/file must match current BGM audit: ${assetMismatchRows.join(",")}`);
  if (htmlAudioSrcMismatchRows.length > 0) errors.push(`HTML audio src must match row file_src in slot order: ${htmlAudioSrcMismatchRows.join(",")}`);
  if (!/id=["']buildJson["']/iu.test(html) || !/id=["']copyJson["']/iu.test(html) || !/id=["']downloadJson["']/iu.test(html)) {
    errors.push("HTML must expose build/copy/download controls");
  }
  if (!hasDownloadGuard(html)) errors.push("HTML download must stay disabled until the export is complete");
  if (!hasNoteSimilarityGuard(html)) errors.push("HTML must keep the near-duplicate note similarity guard");
  if (!hasSceneFitGuard(html)) errors.push("HTML must keep the scene-fit rationale guard");
  if (!hasPlaybackObservationGuard(html)) errors.push("HTML must keep the observed playback download guard");
  if (!hasAccountabilityGuard(html)) errors.push("HTML must keep the accountable non-placeholder reviewer guard");
  if (!hasCompletionGuidance(html)) errors.push("HTML must expose first incomplete row and per-row missing-field guidance");
  if (!hasDraftRecovery(html)) errors.push("HTML must expose draft download/load recovery as draft-only non-proof");
  if (hasNetworkWriteSurface(html)) errors.push("HTML must not include network, storage, or message write surfaces");
  if (hasAutofillSurface(html)) errors.push("HTML must not prefill scores, owner, timestamp, or completed decisions");

  return {
    pass: errors.length === 0,
    errors,
    metrics: {
      rows: rows.length,
      unique_slots: unique(slots).length,
      html_audio_controls: htmlAudioCount,
      html_audio_src_bindings: htmlAudioSrcs.length,
      html_editable_rows: htmlRowCount,
      default_scored_rows: defaultScored.length,
      default_completed_rows: defaultCompleted.length,
      invalid_file_src_rows: invalidFileSrcRows.length,
      invalid_browser_path_rows: invalidBrowserPathRows.length,
      asset_mismatch_rows: assetMismatchRows.length,
      html_audio_src_mismatch_rows: htmlAudioSrcMismatchRows.length,
      html_network_write_surface: hasNetworkWriteSurface(html),
      html_autofill_surface: hasAutofillSurface(html),
      html_download_guard: hasDownloadGuard(html),
      html_note_similarity_guard: hasNoteSimilarityGuard(html),
      html_scene_fit_guard: hasSceneFitGuard(html),
      html_playback_observation_guard: hasPlaybackObservationGuard(html),
      html_accountability_guard: hasAccountabilityGuard(html),
      html_completion_guidance: hasCompletionGuidance(html),
      html_draft_recovery: hasDraftRecovery(html),
      download_guard_enabled: consoleData.download_guard?.enabled === true,
      scene_fit_guard_enabled: consoleData.scene_fit_guard?.enabled === true,
      min_scene_fit_rationale_chars: Number(consoleData.scene_fit_guard?.min_scene_fit_rationale_chars ?? 0),
      min_scene_fit_rationale_words: Number(consoleData.scene_fit_guard?.min_scene_fit_rationale_words ?? 0),
      playback_observation_guard_enabled: consoleData.playback_observation_guard?.enabled === true,
      accountability_guard_enabled: consoleData.accountability_guard?.enabled === true,
      min_observed_playback_seconds_per_row: Number(
        consoleData.playback_observation_guard?.min_observed_playback_seconds_per_row ?? 0,
      ),
      total_observed_playback_seconds_required: Number(
        consoleData.playback_observation_guard?.total_observed_playback_seconds_required ?? 0,
      ),
      draft_recovery_enabled: consoleData.draft_recovery?.enabled === true,
      completion_guidance_enabled: consoleData.completion_guidance?.enabled === true,
      audio_binding_contract_enabled: consoleData.audio_binding_contract?.enabled === true,
    },
  };
}

function validateExport({ exportData, bgmSystem }) {
  const errors = [];
  const rows = Array.isArray(exportData.rows) ? exportData.rows : [];
  const slots = rows.map((row) => Number(row.slot ?? 0));
  const systemSlots = trackIdsFromSystem(bgmSystem);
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
  const thinNotesRows = rows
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
  const reviewer = String(exportData.reviewer ?? "").trim();
  const exportedAt = String(exportData.exported_at ?? "").trim();

  if (exportData.schema !== "donggrol.part1.bgm_chrono_listening_export.v1") errors.push(`invalid export schema: ${exportData.schema ?? "missing"}`);
  if (exportData.generated_at !== bgmSystem.generated_at) errors.push("export generated_at does not match current BGM system audit");
  if (exportData.source_bgm_system_audit !== bgmSystemPath) errors.push("invalid export source_bgm_system_audit");
  if (rows.length !== 8) errors.push(`export must include 8 rows: ${rows.length}`);
  if (unique(slots).length !== 8) errors.push(`export unique slots must be 8: ${unique(slots).length}`);
  if (!systemSlots.every((slot, index) => slot === slots[index])) errors.push(`export slot order mismatch: ${slots.join(",")}`);
  if (invalidScoreRows.length > 0) errors.push(`export scores must be 0-100: ${invalidScoreRows.join(",")}`);
  if (pendingRows.length > 0) errors.push(`export pending rows remain: ${pendingRows.join(",")}`);
  if (invalidEnumRows.length > 0) errors.push(`export invalid enum rows: ${invalidEnumRows.join(",")}`);
  if (invalidNarrativeRows.length > 0) errors.push(`export narrative function rows are missing or invalid: ${invalidNarrativeRows.join(",")}`);
  if (weakSceneFitRows.length > 0) errors.push(`export scene-fit rationale must be concrete, scene-aware, and title/source anchored: ${weakSceneFitRows.join(",")}`);
  if (thinNotesRows.length > 0) errors.push(`export notes must be concrete and at least 24 characters with 5 words: ${thinNotesRows.join(",")}`);
  if (genericNoteRows.length > 0) errors.push(`export notes must not be generic: ${genericNoteRows.join(",")}`);
  if (lowSignalNoteRows.length > 0) errors.push(`export notes must mention BGM/TTS/mobile listening substance: ${lowSignalNoteRows.join(",")}`);
  if (repeatedNoteRows.length > 0) errors.push(`export notes must be unique per BGM row: ${repeatedNoteRows.join(",")}`);
  if (similarRows.length > 0) errors.push(`export notes must not be near-duplicates with tiny row/order changes: ${similarRows.join(",")}`);
  if (shortPlaybackRows.length > 0) errors.push(`export observed playback must be at least ${minObservedPlaybackSecondsPerRow}s per BGM row: ${shortPlaybackRows.join(",")}`);
  if (totalObservedPlaybackSeconds < totalObservedPlaybackSecondsRequired) {
    errors.push(`export total observed playback must be at least ${totalObservedPlaybackSecondsRequired}s: ${totalObservedPlaybackSeconds}`);
  }
  if (exportData.note_quality_guard_pass !== true) errors.push("export note_quality_guard_pass must be true");
  if (exportData.playback_observation_guard_pass !== true) errors.push("export playback_observation_guard_pass must be true");
  if (exportData.scene_fit_guard_pass !== true) errors.push("export scene_fit_guard_pass must be true");
  if (Number(exportData.duplicate_note_rows ?? 0) !== 0) errors.push("export duplicate_note_rows must be 0");
  if (Number(exportData.similar_note_rows ?? 0) !== 0) errors.push("export similar_note_rows must be 0");
  if (Number(exportData.narrative_function_rows ?? 0) !== 8) errors.push("export narrative_function_rows must be 8");
  if (Number(exportData.scene_fit_rows ?? 0) !== 8) errors.push("export scene_fit_rows must be 8");
  if (Number(exportData.observed_playback_rows ?? 0) !== 8) errors.push("export observed_playback_rows must be 8");
  if (Number(exportData.min_observed_playback_seconds ?? 0) < minObservedPlaybackSecondsPerRow) {
    errors.push(`export min_observed_playback_seconds must be >= ${minObservedPlaybackSecondsPerRow}`);
  }
  if (Number(exportData.total_observed_playback_seconds ?? 0) < totalObservedPlaybackSecondsRequired) {
    errors.push(`export total_observed_playback_seconds must be >= ${totalObservedPlaybackSecondsRequired}`);
  }
  if (!reviewer) errors.push("export reviewer is required");
  if (reviewer && !accountableIdentity(reviewer)) errors.push("export reviewer must be an accountable non-placeholder identity");
  if (exportData.accountable_identity_guard_pass !== true) errors.push("export accountable_identity_guard_pass must be true");
  if (!exportedAt) errors.push("exported_at is required");
  if (exportData.download_guard_pass !== true) errors.push("export download_guard_pass must be true");
  if (exportData.public_go_allowed !== false) errors.push("export public_go_allowed must be false");
  if (exportData.manual_score_autofill_allowed !== false) errors.push("export manual_score_autofill_allowed must be false");
  if (exportData.substitutes_tts_or_mobile_proof !== false) errors.push("export must not substitute TTS/mobile proof");

  return {
    pass: errors.length === 0,
    errors,
    metrics: {
      rows: rows.length,
      unique_slots: unique(slots).length,
      scored_rows: rows.length - invalidScoreRows.length,
      pending_rows: pendingRows.length,
      invalid_enum_rows: invalidEnumRows.length,
      invalid_narrative_rows: invalidNarrativeRows.length,
      weak_scene_fit_rows: weakSceneFitRows.length,
      thin_notes_rows: thinNotesRows.length,
      generic_note_rows: genericNoteRows.length,
      low_signal_note_rows: lowSignalNoteRows.length,
      repeated_note_rows: repeatedNoteRows.length,
      similar_note_rows: similarRows.length,
      observed_playback_rows: observedPlaybackRows,
      short_playback_rows: shortPlaybackRows.length,
      min_observed_playback_seconds: minObservedPlaybackSeconds,
      total_observed_playback_seconds: totalObservedPlaybackSeconds,
      reviewer_present: Boolean(reviewer),
      accountable_identity_guard_pass: exportData.accountable_identity_guard_pass === true,
      exported_at_present: Boolean(exportedAt),
      download_guard_pass: exportData.download_guard_pass === true,
      scene_fit_guard_pass: exportData.scene_fit_guard_pass === true,
    },
  };
}

function buildValidExport(system) {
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
    generated_at: system.generated_at,
    source_bgm_system_audit: bgmSystemPath,
    exported_at: new Date().toISOString(),
    reviewer: "Minseo Lee",
    rows: (system.tracks ?? []).map((track, index) => ({
      slot: track.slot,
      title: track.title,
      source: track.source,
      file: track.file,
      browser_path: `/${String(track.file).replace(/^public\//u, "")}`,
      sha256: track.actual_sha256 ?? track.sha256,
      mood_fit_score: 92,
      loop_tolerance_score: 91,
      narrative_function: fixtureNarrativeFunctions[index] ?? "ambient_pressure",
      scene_fit_rationale:
        fixtureSceneFit[index] ?? `${track.title} fits the scene because its mood, loop, and mobile start support the narrative pressure.`,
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
    tts_masking_checked_rows: 8,
    mobile_start_checked_rows: 8,
    concrete_note_rows: 8,
    duplicate_note_rows: 0,
    similar_note_rows: 0,
    observed_playback_rows: 8,
    min_observed_playback_seconds: 24,
    total_observed_playback_seconds: 192,
    scene_fit_guard_pass: true,
    note_quality_guard_pass: true,
    playback_observation_guard_pass: true,
    accountable_identity_guard_pass: true,
    download_guard_pass: true,
    context_ready_for_post_manual_review: true,
    public_go_allowed: false,
    manual_score_autofill_allowed: false,
    substitutes_tts_or_mobile_proof: false,
  };
}

function mutateForSelfTest({ consoleData, html, bgmSystem, mode }) {
  const nextConsole = structuredClone(consoleData);
  let nextHtml = html;
  let exportOverride = null;
  if (mode === "autofill") {
    nextConsole.rows[0].default_mood_fit_score = 100;
    nextConsole.rows[0].default_decision = "keep";
    nextHtml = html.replace('data-field="mood_fit_score"', 'data-field="mood_fit_score" value="100"');
  } else if (mode === "false-go") {
    nextConsole.public_go_allowed = true;
    nextConsole.manual_score_autofill_allowed = true;
    nextConsole.substitutes_tts_or_mobile_proof = true;
  } else if (mode === "stale-system") {
    nextConsole.source_bgm_system_generated_at = "2000-01-01T00:00:00.000Z";
  } else if (mode === "network-write") {
    nextHtml = `${html}\n<script>fetch('/bgm-proof',{method:'POST'});</script>`;
  } else if (mode === "export-false-go") {
    exportOverride = buildValidExport(bgmSystem);
    exportOverride.public_go_allowed = true;
    exportOverride.substitutes_tts_or_mobile_proof = true;
  } else if (mode === "export-missing-row") {
    exportOverride = buildValidExport(bgmSystem);
    exportOverride.rows = exportOverride.rows.slice(0, 7);
  } else if (mode === "export-generic-note") {
    exportOverride = buildValidExport(bgmSystem);
    exportOverride.rows[0].notes = "sounds good";
    exportOverride.note_quality_guard_pass = false;
  } else if (mode === "export-duplicate-notes") {
    exportOverride = buildValidExport(bgmSystem);
    exportOverride.rows = exportOverride.rows.map((row) => ({
      ...row,
      notes: "same BGM mood note says loop clean TTS masking low mobile start pass",
    }));
    exportOverride.duplicate_note_rows = 8;
    exportOverride.note_quality_guard_pass = false;
  } else if (mode === "export-similar-notes") {
    exportOverride = buildValidExport(bgmSystem);
    const tails = ["clean", "clear", "steady", "stable", "level", "calm", "tight", "safe"];
    exportOverride.rows = exportOverride.rows.map((row) => ({
      ...row,
      notes: `BGM mood loop TTS masking mobile ${tails[Number(row.slot ?? 1) - 1] ?? "clean"}`,
    }));
    exportOverride.similar_note_rows = 8;
    exportOverride.note_quality_guard_pass = false;
  } else if (mode === "export-short-playback") {
    exportOverride = buildValidExport(bgmSystem);
    exportOverride.rows = exportOverride.rows.map((row) => ({
      ...row,
      observed_playback_seconds: 3,
      max_observed_position_seconds: 3,
      audio_play_events: 1,
      audio_ended_observed: false,
    }));
    exportOverride.observed_playback_rows = 0;
    exportOverride.min_observed_playback_seconds = 3;
    exportOverride.total_observed_playback_seconds = 24;
    exportOverride.playback_observation_guard_pass = false;
  } else if (mode === "export-thin-scene-fit") {
    exportOverride = buildValidExport(bgmSystem);
    exportOverride.rows[0].scene_fit_rationale = "fits well";
    exportOverride.rows[0].narrative_function = "pending";
    exportOverride.narrative_function_rows = 7;
    exportOverride.scene_fit_rows = 7;
    exportOverride.scene_fit_guard_pass = false;
  } else if (mode === "export-placeholder-reviewer") {
    exportOverride = buildValidExport(bgmSystem);
    exportOverride.reviewer = "self-test";
    exportOverride.accountable_identity_guard_pass = false;
  } else if (mode === "download-gate-bypass") {
    nextConsole.download_guard = { ...(nextConsole.download_guard ?? {}) };
    nextConsole.download_guard.enabled = false;
    nextConsole.download_guard.prevents_incomplete_export_download = false;
    nextHtml = html
      .replace(" id=\"downloadJson\" disabled", " id=\"downloadJson\"")
      .replace("download.disabled=!data.context_ready_for_post_manual_review", "download.disabled=false")
      .replace("if(!data.context_ready_for_post_manual_review){", "if(false&& !data.context_ready_for_post_manual_review){");
  } else if (mode === "missing-row-guidance") {
    nextConsole.completion_guidance = { ...(nextConsole.completion_guidance ?? {}) };
    nextConsole.completion_guidance.enabled = false;
    nextConsole.completion_guidance.first_incomplete_row_hint = false;
    nextConsole.completion_guidance.per_row_missing_fields = false;
    nextHtml = html
      .replace(/<div class="status" id="rowGuidance"[^>]*>.*?<\/div>/u, "")
      .replaceAll(' data-field="row_status"', ' data-field="row_status_removed"')
      .replaceAll(' data-field="row_missing"', ' data-field="row_missing_removed"')
      .replace("function missingFields(row)", "function removedMissingFields(row)")
      .replace("function refreshGuidance(rows)", "function removedRefreshGuidance(rows)");
  } else if (mode === "missing-playback-guard") {
    nextConsole.playback_observation_guard = { ...(nextConsole.playback_observation_guard ?? {}) };
    nextConsole.playback_observation_guard.enabled = false;
    nextConsole.export_contract = { ...(nextConsole.export_contract ?? {}) };
    nextConsole.export_contract.playback_observation_guard_required = false;
    nextConsole.export_contract.min_observed_playback_seconds_per_row = 0;
    nextConsole.export_contract.total_observed_playback_seconds_required = 0;
    nextHtml = html
      .replace("function bindPlaybackObservers()", "function removedBindPlaybackObservers()")
      .replace("function playbackReadyRows(rows)", "function removedPlaybackReadyRows(rows)")
      .replaceAll("observed_playback_seconds", "removed_observed_playback_seconds")
      .replaceAll("playback_observation_guard_pass", "removed_playback_observation_guard_pass")
      .replaceAll("observed playback", "removed playback");
  } else if (mode === "missing-scene-fit-guard") {
    nextConsole.scene_fit_guard = { ...(nextConsole.scene_fit_guard ?? {}) };
    nextConsole.scene_fit_guard.enabled = false;
    nextConsole.export_contract = { ...(nextConsole.export_contract ?? {}) };
    nextConsole.export_contract.scene_fit_guard_required = false;
    nextConsole.export_contract.narrative_function_rows_required = 0;
    nextConsole.export_contract.scene_fit_rows_required = 0;
    nextHtml = html
      .replace("function sceneFitRationale(row)", "function removedSceneFitRationale(row)")
      .replaceAll("scene_fit_guard_pass", "removed_scene_fit_guard_pass")
      .replaceAll("scene_fit_rows", "removed_scene_fit_rows")
      .replaceAll('data-field="scene_fit_rationale"', 'data-field="scene_fit_rationale_removed"');
  } else if (mode === "missing-accountability-guard") {
    nextConsole.accountability_guard = { ...(nextConsole.accountability_guard ?? {}) };
    nextConsole.accountability_guard.enabled = false;
    nextConsole.accountability_guard.rejects_placeholder_identity = false;
    nextConsole.export_contract = { ...(nextConsole.export_contract ?? {}) };
    nextConsole.export_contract.accountable_identity_guard_required = false;
    nextConsole.download_guard = { ...(nextConsole.download_guard ?? {}) };
    nextConsole.download_guard.requires = (nextConsole.download_guard.requires ?? []).filter((item) => !/accountable|reviewer/i.test(String(item)));
    nextHtml = html
      .replace("function accountableIdentity(value)", "function removedAccountableIdentity(value)")
      .replaceAll("accountable_identity_guard_pass", "removed_accountable_identity_guard_pass")
      .replaceAll("accountable reviewer", "removed reviewer")
      .replaceAll("non-placeholder reviewer", "removed reviewer")
      .replaceAll("identityPlaceholderKeys", "removedIdentityPlaceholderKeys");
  } else if (mode === "broken-audio-src") {
    nextConsole.rows[0].file_src = "../../public/generated/audio/bgm/P1/system/MISSING_BGM_01.mp3";
    nextHtml = html.replace(
      "src=\"../../public/generated/audio/bgm/P1/system/P1_BGM_01_BENEATH_THE_CONCRETE.mp3\"",
      "src=\"../../public/generated/audio/bgm/P1/system/MISSING_BGM_01.mp3\"",
    );
  } else if (mode === "missing-draft-recovery") {
    nextConsole.draft_recovery = { ...(nextConsole.draft_recovery ?? {}) };
    nextConsole.draft_recovery.enabled = false;
    nextHtml = html
      .replaceAll('id="downloadDraft"', 'id="downloadDraftRemoved"')
      .replaceAll('id="loadDraftFile"', 'id="loadDraftFileRemoved"')
      .replace("function buildDraft()", "function removedBuildDraft()")
      .replace("function applyDraft(draft)", "function removedApplyDraft(draft)");
  } else if (mode === "draft-as-proof") {
    nextConsole.draft_recovery = { ...(nextConsole.draft_recovery ?? {}) };
    nextConsole.draft_recovery.draft_only = false;
    nextConsole.draft_recovery.proof_export_allowed = true;
    nextConsole.draft_recovery.ready_for_manual_import = true;
    nextConsole.draft_recovery.public_go_allowed = true;
    nextHtml = html
      .replaceAll("draft_only:true", "draft_only:false")
      .replaceAll("proof_export_allowed:false", "proof_export_allowed:true")
      .replaceAll("ready_for_manual_import:false", "ready_for_manual_import:true")
      .replaceAll("public_go_allowed:false", "public_go_allowed:true");
  }
  return { consoleData: nextConsole, html: nextHtml, exportOverride };
}

function renderMarkdown(report) {
  return [
    "# Part 1 BGM Chronological Listening Console Audit",
    "",
    `- generated_at: ${report.generated_at}`,
    `- pass: ${report.pass}`,
    `- status: ${report.status}`,
    `- console_path: \`${report.console_path}\``,
    `- html_path: \`${report.html_path}\``,
    `- export_path: \`${report.export_path}\``,
    `- export_present: ${report.export_present}`,
    `- export_ready_context_only: ${report.export_ready_context_only}`,
    `- public_go_allowed: ${report.public_go_allowed}`,
    `- substitutes_tts_or_mobile_proof: ${report.substitutes_tts_or_mobile_proof}`,
    "",
    "## Checks",
    "",
    "| id | status | evidence |",
    "| --- | --- | --- |",
    ...report.checks.map((item) => `| ${item.id} | ${item.status} | ${normalize(item.evidence)} |`),
    "",
    "## Errors",
    "",
    ...(report.errors.length > 0 ? report.errors.map((item) => `- ${normalize(item)}`) : ["- none"]),
    "",
  ].join("\n");
}

async function buildReport({ consoleOverride = null, htmlOverride = null, exportOverride = null } = {}) {
  const [bgmSystem, consoleData, html] = await Promise.all([
    readJson(bgmSystemPath, {}),
    consoleOverride ? Promise.resolve(consoleOverride) : readJson(consolePath, {}),
    htmlOverride ? Promise.resolve(htmlOverride) : readText(htmlPath),
  ]);
  const exportPresent = exportOverride ? true : await exists(exportPath);
  const exportData = exportOverride ?? (exportPresent ? await readJson(exportPath, null) : null);
  const consoleValidation = validateConsole({ consoleData, bgmSystem, html });
  const exportValidation = exportPresent ? validateExport({ exportData, bgmSystem }) : null;
  const exportReady = exportPresent && exportValidation?.pass === true;
  const checks = [
    check(
      "BGM-LISTEN-001",
      "Console is template-only context and cannot be proof.",
      consoleData.template_only === true &&
        consoleData.use_as_proof === false &&
        consoleData.substitutes_tts_or_mobile_proof === false,
      `template=${consoleData.template_only}, proof=${consoleData.use_as_proof}, substitute=${consoleData.substitutes_tts_or_mobile_proof}`,
    ),
    check(
      "BGM-LISTEN-002",
      "Console is current with the BGM system audit and exposes 8 tracks in slot order.",
      consoleValidation.metrics.rows === 8 &&
        consoleValidation.metrics.unique_slots === 8 &&
        consoleData.source_bgm_system_generated_at === bgmSystem.generated_at,
      `rows=${consoleValidation.metrics.rows}, unique=${consoleValidation.metrics.unique_slots}, consoleAt=${consoleData.source_bgm_system_generated_at}, systemAt=${bgmSystem.generated_at}`,
    ),
    check(
      "BGM-LISTEN-003",
      "Console starts blank and pending.",
      consoleValidation.metrics.default_scored_rows === 0 &&
        consoleValidation.metrics.default_completed_rows === 0 &&
        consoleValidation.metrics.html_autofill_surface === false,
      `defaultScored=${consoleValidation.metrics.default_scored_rows}, defaultCompleted=${consoleValidation.metrics.default_completed_rows}, htmlAutofill=${consoleValidation.metrics.html_autofill_surface}`,
    ),
    check(
      "BGM-LISTEN-004",
      "HTML only builds/copies/downloads JSON and has no network write surface.",
      consoleValidation.metrics.html_audio_controls === 8 && consoleValidation.metrics.html_network_write_surface === false,
      `audio=${consoleValidation.metrics.html_audio_controls}, network=${consoleValidation.metrics.html_network_write_surface}`,
    ),
    check(
      "BGM-LISTEN-004A",
      "HTML audio sources must be bound to the current BGM audit MP3 files in slot order.",
      consoleValidation.metrics.audio_binding_contract_enabled === true &&
        consoleValidation.metrics.html_audio_src_bindings === 8 &&
        consoleValidation.metrics.invalid_file_src_rows === 0 &&
        consoleValidation.metrics.invalid_browser_path_rows === 0 &&
        consoleValidation.metrics.asset_mismatch_rows === 0 &&
        consoleValidation.metrics.html_audio_src_mismatch_rows === 0,
      `contract=${consoleValidation.metrics.audio_binding_contract_enabled}, srcs=${consoleValidation.metrics.html_audio_src_bindings}, fileSrcBad=${consoleValidation.metrics.invalid_file_src_rows}, browserPathBad=${consoleValidation.metrics.invalid_browser_path_rows}, assetBad=${consoleValidation.metrics.asset_mismatch_rows}, htmlSrcBad=${consoleValidation.metrics.html_audio_src_mismatch_rows}`,
    ),
    check(
      "BGM-LISTEN-004B",
      "Download is blocked until all 8 rows, reviewer, timestamp, scene fit, scores, decisions, risk checks, playback, and notes are complete.",
      consoleValidation.metrics.download_guard_enabled === true && consoleValidation.metrics.html_download_guard === true,
      `guard=${consoleValidation.metrics.download_guard_enabled}, htmlGuard=${consoleValidation.metrics.html_download_guard}`,
    ),
    check(
      "BGM-LISTEN-004C",
      "Console shows the first incomplete row and per-row missing-field guidance.",
      consoleValidation.metrics.completion_guidance_enabled === true && consoleValidation.metrics.html_completion_guidance === true,
      `guidance=${consoleValidation.metrics.completion_guidance_enabled}, htmlGuidance=${consoleValidation.metrics.html_completion_guidance}`,
    ),
    check(
      "BGM-LISTEN-004E",
      "Console requires observed browser playback before export download can pass.",
      consoleValidation.metrics.playback_observation_guard_enabled === true &&
        consoleValidation.metrics.html_playback_observation_guard === true,
      `playbackGuard=${consoleValidation.metrics.playback_observation_guard_enabled}, htmlPlayback=${consoleValidation.metrics.html_playback_observation_guard}`,
    ),
    check(
      "BGM-LISTEN-004F",
      "Console requires scene-fit rationale anchored to each BGM track before export download can pass.",
      consoleValidation.metrics.scene_fit_guard_enabled === true && consoleValidation.metrics.html_scene_fit_guard === true,
      `sceneFitGuard=${consoleValidation.metrics.scene_fit_guard_enabled}, htmlSceneFit=${consoleValidation.metrics.html_scene_fit_guard}`,
    ),
    check(
      "BGM-LISTEN-004G",
      "Console requires an accountable non-placeholder reviewer before export download can pass.",
      consoleValidation.metrics.accountability_guard_enabled === true &&
        consoleValidation.metrics.html_accountability_guard === true,
      `accountability=${consoleValidation.metrics.accountability_guard_enabled}, htmlAccountability=${consoleValidation.metrics.html_accountability_guard}`,
    ),
    check(
      "BGM-LISTEN-004D",
      "Draft recovery can save/reload operator notes but cannot become proof or an import-ready export.",
      consoleValidation.metrics.draft_recovery_enabled === true && consoleValidation.metrics.html_draft_recovery === true,
      `draft=${consoleValidation.metrics.draft_recovery_enabled}, htmlDraft=${consoleValidation.metrics.html_draft_recovery}`,
    ),
    check(
      "BGM-LISTEN-005",
      "Missing export is safe waiting; present export must validate as context only.",
      !exportPresent || exportReady,
      exportPresent ? `exportErrors=${exportValidation?.errors.join("; ") || "none"}` : "waiting_for_operator_bgm_export",
    ),
    check(
      "BGM-LISTEN-006",
      "Neither console nor export can open Public GO or replace TTS/mobile proof.",
      consoleData.public_go_allowed === false &&
        consoleData.manual_score_autofill_allowed === false &&
        (!exportPresent ||
          (exportData.public_go_allowed === false &&
            exportData.manual_score_autofill_allowed === false &&
            exportData.substitutes_tts_or_mobile_proof === false)),
      `consolePublic=${consoleData.public_go_allowed}, exportPublic=${exportData?.public_go_allowed ?? "missing"}, exportSubstitute=${exportData?.substitutes_tts_or_mobile_proof ?? "missing"}`,
    ),
  ];
  const allErrors = [
    ...consoleValidation.errors,
    ...(exportValidation?.errors ?? []),
    ...checks.filter((item) => !item.pass).map((item) => `${item.id}: ${item.evidence}`),
  ];
  const failed = checks.filter((item) => !item.pass);
  return {
    schema: "donggrol.part1.bgm_chrono_listening_console_audit.v1",
    generated_at: new Date().toISOString(),
    pass: allErrors.length === 0,
    status: exportPresent ? (exportReady ? "export_valid_context_only" : "export_invalid") : "console_ready_waiting_for_operator_bgm_export",
    console_path: consolePath,
    html_path: htmlPath,
    export_path: exportPath,
    export_present: exportPresent,
    export_ready_context_only: exportReady,
    public_go_allowed: false,
    manual_score_autofill_allowed: false,
    substitutes_tts_or_mobile_proof: false,
    console_metrics: consoleValidation.metrics,
    export_metrics: exportValidation?.metrics ?? null,
    errors: allErrors,
    checks,
    failed: failed.map((item) => ({ id: item.id, evidence: item.evidence })),
    artifacts: {
      json: "docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE_AUDIT.json",
      markdown: "docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE_AUDIT.md",
    },
  };
}

async function runSelfTest(mode) {
  const [bgmSystem, consoleData, html] = await Promise.all([readJson(bgmSystemPath, {}), readJson(consolePath, {}), readText(htmlPath)]);
  const mutated = mutateForSelfTest({ consoleData, html, bgmSystem, mode });
  const report = await buildReport({
    consoleOverride: mutated.consoleData,
    htmlOverride: mutated.html,
    exportOverride: mutated.exportOverride,
  });
  const ok = report.pass === false && report.errors.length > 0;
  console.log(
    JSON.stringify(
      {
        self_test: mode,
        pass: ok,
        expected_rejected: ok,
        report_pass: report.pass,
        status: report.status,
        errors: report.errors,
      },
      null,
      2,
    ),
  );
  if (!ok) process.exitCode = 1;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.selfTest) {
    await runSelfTest(args.selfTest);
    return;
  }

  const report = await buildReport();
  await mkdir(outputDir, { recursive: true });
  await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  await writeFile(mdOutput, renderMarkdown(report), "utf8");
  console.log(
    JSON.stringify(
      {
        pass: report.pass,
        status: report.status,
        export_present: report.export_present,
        export_ready_context_only: report.export_ready_context_only,
        public_go_allowed: report.public_go_allowed,
        substitutes_tts_or_mobile_proof: report.substitutes_tts_or_mobile_proof,
        failed: report.failed.length,
        json: report.artifacts.json,
        markdown: report.artifacts.markdown,
      },
      null,
      2,
    ),
  );
  if (!report.pass) process.exitCode = 1;
}

await main();
