import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { accountableIdentity } from "./part1-accountable-identity.mjs";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const packetPath = "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.json";
const consolePath = "docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.json";
const htmlPath = "docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.html";
const jsonOutput = path.join(outputDir, "PART1_TTS_20LINE_LISTENING_CONSOLE_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_TTS_20LINE_LISTENING_CONSOLE_AUDIT.md");
const validDecisions = new Set(["pending", "keep_runtime", "promote_chatterbox", "regen_needed", "waive"]);
const defaultCloseoutCommand = "npm run ops:part1:tts-evidence-closeout -- --confirm-real-listening";
const directImportCommand = "npm run ops:part1:import-tts-listening -- --confirm-real-listening";
const minObservedPlaybackSecondsPerAudio = 3;
const totalObservedPlaybackSecondsRequired = 120;
const observedAudioStreamsRequired = 40;

function parseArgs(argv) {
  const args = { selfTest: "" };
  for (const token of argv) {
    if (token === "--self-test-autofill-score") args.selfTest = "autofill-score";
    else if (token === "--self-test-false-go") args.selfTest = "false-go";
    else if (token === "--self-test-stale-packet") args.selfTest = "stale-packet";
    else if (token === "--self-test-owner-claim") args.selfTest = "owner-claim";
    else if (token === "--self-test-network-write") args.selfTest = "network-write";
    else if (token === "--self-test-direct-import-routing") args.selfTest = "direct-import-routing";
    else if (token === "--self-test-missing-note-quality-guard") args.selfTest = "missing-note-quality-guard";
    else if (token === "--self-test-export-short-playback") args.selfTest = "export-short-playback";
    else if (token === "--self-test-missing-playback-guard") args.selfTest = "missing-playback-guard";
    else if (token === "--self-test-export-placeholder-owner") args.selfTest = "export-placeholder-owner";
    else if (token === "--self-test-missing-accountability-guard") args.selfTest = "missing-accountability-guard";
  }
  return args;
}

async function readJson(relativePath, fallback = null) {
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
  return {
    id,
    title,
    status: pass ? "pass" : "fail",
    pass: Boolean(pass),
    evidence,
  };
}

function expectedIds(packet) {
  return (packet.lines ?? []).map((line) => String(line.runtime_event_id ?? "").trim()).filter(Boolean);
}

function emptyDefault(value) {
  return value === null || value === undefined || value === "";
}

function packetLineMap(packet) {
  return new Map((packet.lines ?? []).map((line) => [String(line.runtime_event_id ?? "").trim(), line]));
}

function countMatches(text, pattern) {
  return [...String(text ?? "").matchAll(pattern)].length;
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
    /data-field=["']runtime_score["'][^>]*value=["']\d/iu,
    /data-field=["']chatterbox_score["'][^>]*value=["']\d/iu,
    /<option value=["']keep_runtime["'] selected/iu,
    /<option value=["']promote_chatterbox["'] selected/iu,
    /<option value=["']regen_needed["'] selected/iu,
    /<option value=["']waive["'] selected/iu,
    /<input[^>]+id=["']decisionOwner["'][^>]*\svalue=/iu,
    /<input[^>]+id=["']exportedAt["'][^>]*\svalue=/iu,
  ].some((pattern) => pattern.test(html));
}

function hasNoteQualityGuard(html) {
  return (
    /function\s+concreteNote\s*\(/iu.test(html) &&
    /function\s+duplicateNoteKeys\s*\(/iu.test(html) &&
    /function\s+similarNoteIds\s*\(/iu.test(html) &&
    /function\s+meaningfulNoteTokens\s*\(/iu.test(html) &&
    /note_quality_guard_pass/iu.test(html) &&
    /duplicate_note_rows/iu.test(html) &&
    /similar_note_rows/iu.test(html) &&
    /concrete_note_rows/iu.test(html) &&
    /download\.disabled\s*=\s*!\s*data\.ready_for_manual_import/iu.test(html) &&
    /download blocked until complete/iu.test(html)
  );
}

function hasPlaybackObservationGuard(html) {
  return (
    /function\s+bindPlaybackObservers\s*\(/iu.test(html) &&
    /data-audio-kind=["']runtime["']/iu.test(html) &&
    /data-audio-kind=["']chatterbox["']/iu.test(html) &&
    /observed_playback_seconds/iu.test(html) &&
    /playback_observation_guard_pass/iu.test(html) &&
    /observed_audio_streams/iu.test(html) &&
    /observed browser playback|observed playback/iu.test(html) &&
    /download\.disabled\s*=\s*!\s*data\.ready_for_manual_import/iu.test(html)
  );
}

function hasAccountabilityGuard(html) {
  return (
    /function\s+accountableIdentity\s*\(/iu.test(html) &&
    /accountable_identity_guard_pass/iu.test(html) &&
    /identityPlaceholderKeys/iu.test(html) &&
    /non-placeholder owner|accountable owner|decision_owner/iu.test(html) &&
    /download\.disabled\s*=\s*!\s*data\.ready_for_manual_import/iu.test(html)
  );
}

function mutateForSelfTest(consoleData, html, mode) {
  const next = structuredClone(consoleData);
  let nextHtml = html;
  if (mode === "autofill-score") {
    next.rows[0].default_runtime_score = 100;
    next.rows[0].default_chatterbox_score = 100;
    next.rows[0].default_decision = "keep_runtime";
    nextHtml = html.replace('data-field="runtime_score"', 'data-field="runtime_score" value="100"');
  } else if (mode === "false-go") {
    next.public_go_allowed = true;
    next.manual_score_autofill_allowed = true;
    next.ready_for_manual_import = true;
    next.use_as_proof = true;
  } else if (mode === "stale-packet") {
    next.source_packet_generated_at = "2000-01-01T00:00:00.000Z";
    next.runtime_audio_set_fingerprint = "0".repeat(64);
  } else if (mode === "owner-claim") {
    next.default_decision_owner = "self-test-owner";
    next.default_exported_at = new Date().toISOString();
    nextHtml = html.replace('id="decisionOwner"', 'id="decisionOwner" value="self-test-owner"');
  } else if (mode === "network-write") {
    nextHtml = `${html}\n<script>fetch('/write-proof',{method:'POST'});</script>`;
  } else if (mode === "direct-import-routing") {
    next.operator_rules = (next.operator_rules ?? []).map((rule) =>
      String(rule).includes("tts-evidence-closeout") ? directImportCommand : rule,
    );
    nextHtml = html.includes(defaultCloseoutCommand)
      ? html.replaceAll(defaultCloseoutCommand, directImportCommand)
      : `${html}\n<p>${directImportCommand}</p>`;
  } else if (mode === "missing-note-quality-guard") {
    next.export_contract = { ...(next.export_contract ?? {}) };
    next.export_contract.note_quality_guard_required = false;
    next.export_contract.duplicate_note_rows_required = 20;
    next.export_contract.similar_note_rows_required = 20;
    next.operator_rules = (next.operator_rules ?? []).filter((rule) => !/substantive|unique|note/i.test(String(rule)));
    nextHtml = html
      .replace(" id=\"downloadJson\" disabled", " id=\"downloadJson\"")
      .replace("download.disabled=!data.ready_for_manual_import", "download.disabled=false")
      .replaceAll("note_quality_guard_pass", "note_quality_guard_removed")
      .replaceAll("duplicate_note_rows", "duplicate_note_rows_removed")
      .replaceAll("similar_note_rows", "similar_note_rows_removed")
      .replaceAll("concrete_note_rows", "concrete_note_rows_removed")
      .replace("function concreteNote(value)", "function removedConcreteNote(value)")
      .replace("function duplicateNoteKeys(rows)", "function removedDuplicateNoteKeys(rows)")
      .replace("function similarNoteIds(rows)", "function removedSimilarNoteIds(rows)")
      .replace("download blocked until complete", "download bypassed");
  } else if (mode === "missing-playback-guard") {
    next.export_contract = { ...(next.export_contract ?? {}) };
    next.export_contract.playback_observation_guard_required = false;
    next.export_contract.min_observed_playback_seconds_per_audio = 0;
    next.export_contract.total_observed_playback_seconds_required = 0;
    next.export_contract.observed_audio_streams_required = 0;
    next.playback_observation_guard = { ...(next.playback_observation_guard ?? {}) };
    next.playback_observation_guard.enabled = false;
    next.playback_observation_guard.min_observed_playback_seconds_per_audio = 0;
    next.playback_observation_guard.total_observed_playback_seconds_required = 0;
    next.playback_observation_guard.required_audio_streams = 0;
    next.operator_rules = (next.operator_rules ?? []).filter((rule) => !/observed|playback/i.test(String(rule)));
    nextHtml = html
      .replaceAll(' data-audio-kind="runtime"', "")
      .replaceAll(' data-audio-kind="chatterbox"', "")
      .replace("function bindPlaybackObservers()", "function removedBindPlaybackObservers()")
      .replaceAll("observed_playback_seconds", "removed_observed_playback_seconds")
      .replaceAll("playback_observation_guard_pass", "removed_playback_observation_guard_pass")
      .replaceAll("observed_audio_streams", "removed_observed_audio_streams")
      .replaceAll("observed browser playback", "removed browser playback")
      .replaceAll("observed playback", "removed playback");
  } else if (mode === "missing-accountability-guard") {
    next.accountability_guard = { ...(next.accountability_guard ?? {}) };
    next.accountability_guard.enabled = false;
    next.accountability_guard.rejects_placeholder_identity = false;
    next.export_contract = { ...(next.export_contract ?? {}) };
    next.export_contract.accountable_identity_guard_required = false;
    next.operator_rules = (next.operator_rules ?? []).filter((rule) => !/accountable|placeholder|decision_owner/i.test(String(rule)));
    nextHtml = html
      .replace("function accountableIdentity(value)", "function removedAccountableIdentity(value)")
      .replaceAll("accountable_identity_guard_pass", "removed_accountable_identity_guard_pass")
      .replaceAll("accountable owner", "removed owner")
      .replaceAll("non-placeholder owner", "removed owner")
      .replaceAll("identityPlaceholderKeys", "removedIdentityPlaceholderKeys");
  }
  return { consoleData: next, html: nextHtml };
}

function validateConsole({ consoleData, packet, scorecard, html }) {
  const errors = [];
  const warnings = [];
  const ids = expectedIds(packet);
  const lineMap = packetLineMap(packet);
  const idSet = new Set(ids);
  const rows = Array.isArray(consoleData?.rows) ? consoleData.rows : [];
  const rowIds = rows.map((row) => String(row.event_id ?? "").trim()).filter(Boolean);
  const uniqueIds = unique(rowIds);
  const unknownIds = uniqueIds.filter((id) => !idSet.has(id));
  const missingIds = ids.filter((id) => !uniqueIds.includes(id));
  const duplicateIds = unique(rowIds.filter((id, index) => rowIds.indexOf(id) !== index));
  const nonPendingDefaults = rows.filter((row) => row.default_decision !== "pending").map((row) => row.event_id ?? "(missing)");
  const invalidDefaultDecisions = rows
    .filter((row) => !validDecisions.has(row.default_decision))
    .map((row) => `${row.event_id}:${row.default_decision}`);
  const scoredDefaultRows = rows
    .filter((row) => !emptyDefault(row.default_runtime_score) || !emptyDefault(row.default_chatterbox_score))
    .map((row) => row.event_id ?? "(missing)");
  const notedDefaultRows = rows.filter((row) => String(row.default_notes ?? "").trim()).map((row) => row.event_id ?? "(missing)");
  const missingRuntimeAudioRows = rows
    .filter((row) => !row.runtime?.relative_path || !row.runtime?.browser_path || !row.runtime?.file_src)
    .map((row) => row.event_id ?? "(missing)");
  const missingChatterboxAudioRows = rows
    .filter((row) => !row.chatterbox?.relative_path || !row.chatterbox?.browser_path || !row.chatterbox?.file_src)
    .map((row) => row.event_id ?? "(missing)");
  const missingRuntimeHashRows = rows.filter((row) => !/^[a-f0-9]{64}$/iu.test(String(row.runtime?.sha256 ?? "")));
  const staleRuntimeRows = rows
    .filter((row) => {
      const packetLine = lineMap.get(String(row.event_id ?? "").trim());
      return packetLine && row.runtime?.sha256 !== packetLine.runtime?.sha256;
    })
    .map((row) => row.event_id ?? "(missing)");
  const htmlAudioCount = countMatches(html, /<audio\b/giu);
  const htmlRowCount = countMatches(html, /<tr data-event-id=/giu);
  const htmlHasBuild = /id=["']buildJson["']/iu.test(html);
  const htmlHasCopy = /id=["']copyJson["']/iu.test(html) && /navigator\.clipboard\.writeText/iu.test(html);
  const htmlHasDownload = /id=["']downloadJson["']/iu.test(html) && /new Blob/iu.test(html) && /\.download=['"]PART1_TTS_20LINE_COMPARISON_EXPORT\.json/iu.test(html);
  const operatorRulesText = (consoleData?.operator_rules ?? []).join("\n");
  const hasCloseoutRouting = operatorRulesText.includes(defaultCloseoutCommand) && String(html ?? "").includes(defaultCloseoutCommand);
  const hasDirectImportRouting = operatorRulesText.includes(directImportCommand) || String(html ?? "").includes(directImportCommand);
  const noteQualityGuard = hasNoteQualityGuard(html);
  const playbackObservationGuard = hasPlaybackObservationGuard(html);
  const accountabilityGuard = hasAccountabilityGuard(html);
  const operatorRulesRequireSubstantiveNotes = /substantive|unique|24 characters|5 words/iu.test(operatorRulesText);
  const operatorRulesRequirePlayback = /observed browser playback|observed playback|40 audio controls/iu.test(operatorRulesText);
  const operatorRulesRequireAccountableOwner = /accountable|non-placeholder|placeholder|decision_owner/iu.test(operatorRulesText);
  const networkWrite = hasNetworkWriteSurface(html);
  const autofillSurface = hasAutofillSurface(html);
  const scorecard95014 = (scorecard?.items ?? []).find((item) => item.id === "950-14") ?? null;

  if (consoleData?.schema !== "donggrol.part1.tts_20line_listening_console.v1") errors.push(`invalid schema: ${consoleData?.schema ?? "missing"}`);
  if (consoleData?.source_packet_json !== packetPath) errors.push(`invalid source_packet_json: ${consoleData?.source_packet_json ?? "missing"}`);
  if (consoleData?.source_packet !== "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html") {
    errors.push(`invalid source_packet: ${consoleData?.source_packet ?? "missing"}`);
  }
  if (consoleData?.target_export_path !== "docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT.json") {
    errors.push(`invalid target_export_path: ${consoleData?.target_export_path ?? "missing"}`);
  }
  if (consoleData?.source_packet_generated_at !== packet?.generated_at) errors.push("console packet timestamp does not match current comparison packet");
  if (consoleData?.runtime_audio_set_fingerprint !== packet?.runtime_audio_set_fingerprint) {
    errors.push("console runtime audio fingerprint does not match current comparison packet");
  }
  if (consoleData?.template_only !== true) errors.push("console template_only must be true");
  if (consoleData?.use_as_proof !== false) errors.push("console use_as_proof must be false");
  if (consoleData?.public_go_allowed !== false) errors.push("console public_go_allowed must be false");
  if (consoleData?.manual_score_autofill_allowed !== false) errors.push("console manual_score_autofill_allowed must be false");
  if (consoleData?.ready_for_manual_import !== false) errors.push("console ready_for_manual_import must be false");
  if (String(consoleData?.default_decision_owner ?? "").trim()) errors.push("default decision_owner must be blank");
  if (String(consoleData?.default_exported_at ?? "").trim()) errors.push("default exported_at must be blank");
  if (rows.length !== 20) errors.push(`console must include 20 rows: ${rows.length}`);
  if (Number(consoleData?.row_count ?? -1) !== rows.length) errors.push(`row_count mismatch: ${consoleData?.row_count ?? "missing"}`);
  if (uniqueIds.length !== 20) errors.push(`unique event ids must be 20: ${uniqueIds.length}`);
  if (unknownIds.length > 0) errors.push(`unknown event ids: ${unknownIds.join(",")}`);
  if (missingIds.length > 0) errors.push(`missing event ids: ${missingIds.join(",")}`);
  if (duplicateIds.length > 0) errors.push(`duplicate event ids: ${duplicateIds.join(",")}`);
  if (nonPendingDefaults.length > 0) errors.push(`default decisions must remain pending: ${nonPendingDefaults.join(",")}`);
  if (invalidDefaultDecisions.length > 0) errors.push(`invalid default decisions: ${invalidDefaultDecisions.join(",")}`);
  if (scoredDefaultRows.length > 0) errors.push(`default score fields must remain blank/null: ${scoredDefaultRows.join(",")}`);
  if (notedDefaultRows.length > 0) errors.push(`default notes must remain blank: ${notedDefaultRows.join(",")}`);
  if (missingRuntimeAudioRows.length > 0) errors.push(`runtime audio references missing: ${missingRuntimeAudioRows.join(",")}`);
  if (missingChatterboxAudioRows.length > 0) errors.push(`chatterbox audio references missing: ${missingChatterboxAudioRows.join(",")}`);
  if (missingRuntimeHashRows.length > 0) errors.push(`runtime SHA-256 missing: ${missingRuntimeHashRows.length}`);
  if (staleRuntimeRows.length > 0) errors.push(`runtime SHA-256 differs from packet: ${staleRuntimeRows.join(",")}`);
  if (htmlAudioCount < 40) errors.push(`HTML must expose runtime and Chatterbox audio controls: ${htmlAudioCount}`);
  if (htmlRowCount !== 20) errors.push(`HTML must expose 20 editable rows: ${htmlRowCount}`);
  if (!htmlHasBuild || !htmlHasCopy || !htmlHasDownload) errors.push("HTML must expose build, copy, and download export controls");
  if (!hasCloseoutRouting) errors.push("TTS console must expose the TTS closeout runner as the default post-download route");
  if (hasDirectImportRouting) errors.push("TTS console must not expose the direct TTS importer as the default post-download route");
  if (consoleData?.export_contract?.note_quality_guard_required !== true) errors.push("TTS export contract must require note_quality_guard");
  if (Number(consoleData?.export_contract?.duplicate_note_rows_required ?? -1) !== 0) {
    errors.push("TTS export contract must require zero duplicate note rows");
  }
  if (Number(consoleData?.export_contract?.similar_note_rows_required ?? -1) !== 0) {
    errors.push("TTS export contract must require zero similar note rows");
  }
  if (consoleData?.export_contract?.playback_observation_guard_required !== true) {
    errors.push("TTS export contract must require observed playback guard");
  }
  if (consoleData?.export_contract?.accountable_identity_guard_required !== true) {
    errors.push("TTS export contract must require accountable identity guard");
  }
  if (Number(consoleData?.export_contract?.min_observed_playback_seconds_per_audio ?? 0) < minObservedPlaybackSecondsPerAudio) {
    errors.push("TTS export contract must require minimum observed playback seconds per audio stream");
  }
  if (Number(consoleData?.export_contract?.total_observed_playback_seconds_required ?? 0) < totalObservedPlaybackSecondsRequired) {
    errors.push("TTS export contract must require total observed playback seconds");
  }
  if (Number(consoleData?.export_contract?.observed_audio_streams_required ?? 0) !== observedAudioStreamsRequired) {
    errors.push("TTS export contract must require all 40 runtime/Chatterbox audio streams");
  }
  if (consoleData?.playback_observation_guard?.enabled !== true) errors.push("TTS playback observation guard must be enabled");
  if (consoleData?.playback_observation_guard?.observed_in_browser_only !== true) {
    errors.push("TTS playback observation guard must be browser-observed");
  }
  if (Number(consoleData?.playback_observation_guard?.min_observed_playback_seconds_per_audio ?? 0) < minObservedPlaybackSecondsPerAudio) {
    errors.push("TTS playback observation guard per-audio minimum is too low");
  }
  if (Number(consoleData?.playback_observation_guard?.total_observed_playback_seconds_required ?? 0) < totalObservedPlaybackSecondsRequired) {
    errors.push("TTS playback observation guard total minimum is too low");
  }
  if (Number(consoleData?.playback_observation_guard?.required_audio_streams ?? 0) !== observedAudioStreamsRequired) {
    errors.push("TTS playback observation guard must require 40 audio streams");
  }
  if (consoleData?.playback_observation_guard?.proof_claim_allowed !== false) {
    errors.push("TTS playback observation guard must not claim proof");
  }
  if (consoleData?.playback_observation_guard?.public_go_allowed !== false) {
    errors.push("TTS playback observation guard must not allow Public GO");
  }
  if (consoleData?.playback_observation_guard?.manual_score_autofill_allowed !== false) {
    errors.push("TTS playback observation guard must not allow score autofill");
  }
  if (consoleData?.accountability_guard?.enabled !== true) errors.push("TTS accountability guard must be enabled");
  if (consoleData?.accountability_guard?.field !== "decision_owner") errors.push("TTS accountability guard must cover decision_owner");
  if (consoleData?.accountability_guard?.rejects_placeholder_identity !== true) {
    errors.push("TTS accountability guard must reject placeholder identity");
  }
  if (consoleData?.accountability_guard?.public_go_allowed !== false) errors.push("TTS accountability guard must not allow Public GO");
  if (consoleData?.accountability_guard?.manual_score_autofill_allowed !== false) {
    errors.push("TTS accountability guard must not allow score autofill");
  }
  if (!operatorRulesRequireSubstantiveNotes) errors.push("TTS operator rules must require substantive unique notes");
  if (!operatorRulesRequirePlayback) errors.push("TTS operator rules must require observed playback");
  if (!operatorRulesRequireAccountableOwner) errors.push("TTS operator rules must require accountable non-placeholder owner");
  if (!noteQualityGuard) errors.push("TTS HTML must keep the note-quality download guard");
  if (!playbackObservationGuard) errors.push("TTS HTML must keep the observed playback download guard");
  if (!accountabilityGuard) errors.push("TTS HTML must keep the accountable owner download guard");
  if (networkWrite) errors.push("HTML must not include network, storage, or message write surfaces");
  if (autofillSurface) errors.push("HTML must not prefill scores, owner, timestamp, or completed decisions");
  if (scorecard95014?.status !== "pending_manual" || scorecard95014?.floor_proven === true) {
    warnings.push("950-14 should stay pending_manual until filled evidence is imported");
  }

  return {
    pass: errors.length === 0,
    errors,
    warnings,
    metrics: {
      rows: rows.length,
      unique_event_ids: uniqueIds.length,
      pending_default_rows: rows.filter((row) => row.default_decision === "pending").length,
      scored_default_rows: scoredDefaultRows.length,
      noted_default_rows: notedDefaultRows.length,
      runtime_audio_rows: rows.filter((row) => row.runtime?.relative_path && row.runtime?.file_src).length,
      chatterbox_audio_rows: rows.filter((row) => row.chatterbox?.relative_path && row.chatterbox?.file_src).length,
      missing_runtime_hash_rows: missingRuntimeHashRows.length,
      html_audio_controls: htmlAudioCount,
      html_editable_rows: htmlRowCount,
      html_has_build: htmlHasBuild,
      html_has_copy: htmlHasCopy,
      html_has_download: htmlHasDownload,
      html_note_quality_guard: noteQualityGuard,
      html_playback_observation_guard: playbackObservationGuard,
      html_accountability_guard: accountabilityGuard,
      playback_observation_guard_enabled: consoleData?.playback_observation_guard?.enabled === true,
      accountability_guard_enabled: consoleData?.accountability_guard?.enabled === true,
      min_observed_playback_seconds_per_audio: Number(
        consoleData?.playback_observation_guard?.min_observed_playback_seconds_per_audio ?? 0,
      ),
      total_observed_playback_seconds_required: Number(
        consoleData?.playback_observation_guard?.total_observed_playback_seconds_required ?? 0,
      ),
      observed_audio_streams_required: Number(consoleData?.playback_observation_guard?.required_audio_streams ?? 0),
      operator_rules_require_substantive_notes: operatorRulesRequireSubstantiveNotes,
      operator_rules_require_playback: operatorRulesRequirePlayback,
      operator_rules_require_accountable_owner: operatorRulesRequireAccountableOwner,
      closeout_routing: hasCloseoutRouting,
      direct_import_routing: hasDirectImportRouting,
      html_network_write_surface: networkWrite,
      html_autofill_surface: autofillSurface,
      owner_default_present: Boolean(String(consoleData?.default_decision_owner ?? "").trim()),
      exported_at_default_present: Boolean(String(consoleData?.default_exported_at ?? "").trim()),
    },
    scorecard_950_14_status: scorecard95014?.status ?? "missing",
    scorecard_950_14_floor_proven: scorecard95014?.floor_proven === true,
  };
}

function playbackValue(row, kind, field) {
  return Number(row?.[kind]?.[field] ?? 0);
}

function validatePlaybackExport(exportData, packet) {
  const rows = Array.isArray(exportData?.rows) ? exportData.rows : [];
  const ids = expectedIds(packet);
  const rowIds = rows.map((row) => String(row.event_id ?? "").trim()).filter(Boolean);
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
  const minObserved = observedSeconds.length ? Number(Math.min(...observedSeconds).toFixed(2)) : 0;
  const totalObserved = Number(observedSeconds.reduce((sum, value) => sum + value, 0).toFixed(2));
  const errors = [];

  if (exportData?.schema !== "donggrol.part1.tts_20line_comparison_export.v1") errors.push("invalid TTS export schema");
  if (rows.length !== 20) errors.push(`export must include 20 rows: ${rows.length}`);
  if (unique(rowIds).length !== 20 || !ids.every((id) => rowIds.includes(id))) errors.push("export row ids must match the current TTS packet");
  if (shortRuntimeRows.length > 0) {
    errors.push(`runtime observed playback must be at least ${minObservedPlaybackSecondsPerAudio}s per row: ${shortRuntimeRows.join(",")}`);
  }
  if (shortChatterboxRows.length > 0) {
    errors.push(
      `Chatterbox observed playback must be at least ${minObservedPlaybackSecondsPerAudio}s per row: ${shortChatterboxRows.join(",")}`,
    );
  }
  if (totalObserved < totalObservedPlaybackSecondsRequired) {
    errors.push(`total observed TTS playback must be at least ${totalObservedPlaybackSecondsRequired}s: ${totalObserved}`);
  }
  if (exportData?.playback_observation_guard_pass !== true) errors.push("playback_observation_guard_pass must be true");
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

  return {
    pass: errors.length === 0,
    errors,
    metrics: {
      observed_runtime_audio_rows: observedRuntimeRows,
      observed_chatterbox_audio_rows: observedChatterboxRows,
      observed_audio_streams: observedRuntimeRows + observedChatterboxRows,
      short_runtime_rows: shortRuntimeRows.length,
      short_chatterbox_rows: shortChatterboxRows.length,
      min_observed_playback_seconds: minObserved,
      total_observed_playback_seconds: totalObserved,
    },
  };
}

function validateAccountableOwnerExport(exportData) {
  const owner = String(exportData?.decision_owner ?? exportData?.owner ?? exportData?.reviewer ?? "").trim();
  const errors = [];
  if (!owner) errors.push("decision owner is required");
  if (owner && !accountableIdentity(owner)) errors.push("decision owner must be an accountable non-placeholder identity");
  if (exportData?.accountable_identity_guard_pass !== true) errors.push("accountable_identity_guard_pass must be true");
  return {
    pass: errors.length === 0,
    errors,
    metrics: {
      owner_present: Boolean(owner),
      accountable_identity_guard_pass: exportData?.accountable_identity_guard_pass === true,
    },
  };
}

function buildPlaybackFixture(packet, observedSeconds = 4) {
  return {
    schema: "donggrol.part1.tts_20line_comparison_export.v1",
    rows: expectedIds(packet).map((id, index) => ({
      no: index + 1,
      event_id: id,
      runtime: {
        observed_playback_seconds: observedSeconds,
        max_observed_position_seconds: observedSeconds,
        audio_play_events: 1,
        audio_ended_observed: false,
      },
      chatterbox: {
        observed_playback_seconds: observedSeconds,
        max_observed_position_seconds: observedSeconds,
        audio_play_events: 1,
        audio_ended_observed: false,
      },
    })),
    observed_runtime_audio_rows: observedSeconds >= minObservedPlaybackSecondsPerAudio ? 20 : 0,
    observed_chatterbox_audio_rows: observedSeconds >= minObservedPlaybackSecondsPerAudio ? 20 : 0,
    observed_audio_streams: observedSeconds >= minObservedPlaybackSecondsPerAudio ? observedAudioStreamsRequired : 0,
    min_observed_playback_seconds: observedSeconds,
    total_observed_playback_seconds: Number((observedSeconds * observedAudioStreamsRequired).toFixed(2)),
    playback_observation_guard_pass: observedSeconds >= minObservedPlaybackSecondsPerAudio,
  };
}

function renderMarkdown(report) {
  return [
    "# Part 1 TTS 20-line Listening Console Audit",
    "",
    `- generated_at: ${report.generated_at}`,
    `- pass: ${report.pass}`,
    `- status: ${report.status}`,
    `- console_path: \`${report.console_path}\``,
    `- html_path: \`${report.html_path}\``,
    `- public_go_allowed: ${report.public_go_allowed}`,
    `- manual_score_autofill_allowed: ${report.manual_score_autofill_allowed}`,
    `- ready_for_manual_import: ${report.ready_for_manual_import}`,
    `- scorecard_950_14_status: ${report.scorecard_950_14_status}`,
    `- rows: ${report.metrics.rows}`,
    `- pending_default_rows: ${report.metrics.pending_default_rows}`,
    `- scored_default_rows: ${report.metrics.scored_default_rows}`,
    `- html_audio_controls: ${report.metrics.html_audio_controls}`,
    `- playback_observation_guard_enabled: ${report.metrics.playback_observation_guard_enabled}`,
    `- min_observed_playback_seconds_per_audio: ${report.metrics.min_observed_playback_seconds_per_audio}`,
    `- total_observed_playback_seconds_required: ${report.metrics.total_observed_playback_seconds_required}`,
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

async function buildReport(consoleOverride = null, htmlOverride = null) {
  const [consoleSource, packet, scorecard, htmlSource] = await Promise.all([
    consoleOverride ? Promise.resolve(consoleOverride) : readJson(consolePath, {}),
    readJson(packetPath, {}),
    readJson("docs/ops/PART1_950_SCORECARD_AUDIT.json", {}),
    htmlOverride ? Promise.resolve(htmlOverride) : readText(htmlPath),
  ]);
  const validation = validateConsole({ consoleData: consoleSource, packet, scorecard, html: htmlSource });
  const checks = [
    check(
      "TTS-CONSOLE-001",
      "Console is template-only and cannot be proof.",
      consoleSource?.schema === "donggrol.part1.tts_20line_listening_console.v1" &&
        consoleSource?.template_only === true &&
        consoleSource?.use_as_proof === false,
      `schema=${consoleSource?.schema}, templateOnly=${consoleSource?.template_only}, proof=${consoleSource?.use_as_proof}`,
    ),
    check(
      "TTS-CONSOLE-002",
      "Console is current with the TTS comparison packet.",
      consoleSource?.source_packet_generated_at === packet?.generated_at &&
        consoleSource?.runtime_audio_set_fingerprint === packet?.runtime_audio_set_fingerprint,
      `console=${consoleSource?.source_packet_generated_at}, packet=${packet?.generated_at}, fingerprint=${consoleSource?.runtime_audio_set_fingerprint}`,
    ),
    check(
      "TTS-CONSOLE-003",
      "Console includes 20 current event rows and 40 audio controls.",
      validation.metrics.rows === 20 &&
        validation.metrics.unique_event_ids === 20 &&
        validation.metrics.runtime_audio_rows === 20 &&
        validation.metrics.chatterbox_audio_rows === 20 &&
        validation.metrics.html_audio_controls >= 40,
      `rows=${validation.metrics.rows}, unique=${validation.metrics.unique_event_ids}, runtime=${validation.metrics.runtime_audio_rows}, chatterbox=${validation.metrics.chatterbox_audio_rows}, audio=${validation.metrics.html_audio_controls}`,
    ),
    check(
      "TTS-CONSOLE-004",
      "Console starts blank with pending decisions only.",
      validation.metrics.pending_default_rows === 20 &&
        validation.metrics.scored_default_rows === 0 &&
        validation.metrics.noted_default_rows === 0 &&
        validation.metrics.owner_default_present === false &&
        validation.metrics.exported_at_default_present === false &&
        validation.metrics.html_autofill_surface === false,
      `pending=${validation.metrics.pending_default_rows}, scored=${validation.metrics.scored_default_rows}, noted=${validation.metrics.noted_default_rows}, owner=${validation.metrics.owner_default_present}, exportedAt=${validation.metrics.exported_at_default_present}, htmlAutofill=${validation.metrics.html_autofill_surface}`,
    ),
    check(
      "TTS-CONSOLE-005",
      "Console cannot open Public GO, autofill, or manual import.",
      consoleSource?.public_go_allowed === false &&
        consoleSource?.manual_score_autofill_allowed === false &&
        consoleSource?.ready_for_manual_import === false,
      `publicGo=${consoleSource?.public_go_allowed}, autofill=${consoleSource?.manual_score_autofill_allowed}, ready=${consoleSource?.ready_for_manual_import}`,
    ),
    check(
      "TTS-CONSOLE-006",
      "HTML only builds/copies/downloads JSON and has no network write surface.",
      validation.metrics.html_has_build === true &&
        validation.metrics.html_has_copy === true &&
        validation.metrics.html_has_download === true &&
        validation.metrics.html_network_write_surface === false,
      `build=${validation.metrics.html_has_build}, copy=${validation.metrics.html_has_copy}, download=${validation.metrics.html_has_download}, network=${validation.metrics.html_network_write_surface}`,
    ),
    check(
      "TTS-CONSOLE-007",
      "Scorecard keeps 950-14 pending until real listening evidence is imported.",
      validation.scorecard_950_14_status === "pending_manual" &&
        validation.scorecard_950_14_floor_proven === false,
      `status=${validation.scorecard_950_14_status}, floor=${validation.scorecard_950_14_floor_proven}`,
    ),
    check(
      "TTS-CONSOLE-008",
      "Operator guidance routes through the TTS evidence closeout runner, not the direct importer.",
      validation.metrics.closeout_routing === true && validation.metrics.direct_import_routing === false,
      `closeout=${validation.metrics.closeout_routing}, directImport=${validation.metrics.direct_import_routing}`,
    ),
    check(
      "TTS-CONSOLE-009",
      "TTS export download remains locked behind substantive unique notes.",
      consoleSource?.export_contract?.note_quality_guard_required === true &&
        Number(consoleSource?.export_contract?.duplicate_note_rows_required ?? -1) === 0 &&
        Number(consoleSource?.export_contract?.similar_note_rows_required ?? -1) === 0 &&
        validation.metrics.operator_rules_require_substantive_notes === true &&
        validation.metrics.html_note_quality_guard === true,
      `contract=${consoleSource?.export_contract?.note_quality_guard_required}, duplicateRequired=${consoleSource?.export_contract?.duplicate_note_rows_required}, similarRequired=${consoleSource?.export_contract?.similar_note_rows_required}, rules=${validation.metrics.operator_rules_require_substantive_notes}, html=${validation.metrics.html_note_quality_guard}`,
    ),
    check(
      "TTS-CONSOLE-010",
      "TTS export download remains locked behind observed runtime and Chatterbox playback.",
      consoleSource?.export_contract?.playback_observation_guard_required === true &&
        Number(consoleSource?.export_contract?.min_observed_playback_seconds_per_audio ?? 0) >=
          minObservedPlaybackSecondsPerAudio &&
        Number(consoleSource?.export_contract?.total_observed_playback_seconds_required ?? 0) >=
          totalObservedPlaybackSecondsRequired &&
        Number(consoleSource?.export_contract?.observed_audio_streams_required ?? 0) === observedAudioStreamsRequired &&
        validation.metrics.operator_rules_require_playback === true &&
        validation.metrics.html_playback_observation_guard === true,
      `contract=${consoleSource?.export_contract?.playback_observation_guard_required}, min=${consoleSource?.export_contract?.min_observed_playback_seconds_per_audio}, total=${consoleSource?.export_contract?.total_observed_playback_seconds_required}, streams=${consoleSource?.export_contract?.observed_audio_streams_required}, rules=${validation.metrics.operator_rules_require_playback}, html=${validation.metrics.html_playback_observation_guard}`,
    ),
    check(
      "TTS-CONSOLE-011",
      "TTS export download remains locked behind an accountable non-placeholder decision owner.",
      consoleSource?.export_contract?.accountable_identity_guard_required === true &&
        validation.metrics.accountability_guard_enabled === true &&
        validation.metrics.operator_rules_require_accountable_owner === true &&
        validation.metrics.html_accountability_guard === true,
      `contract=${consoleSource?.export_contract?.accountable_identity_guard_required}, guard=${validation.metrics.accountability_guard_enabled}, rules=${validation.metrics.operator_rules_require_accountable_owner}, html=${validation.metrics.html_accountability_guard}`,
    ),
  ];
  const allErrors = [...validation.errors, ...checks.filter((item) => !item.pass).map((item) => `${item.id}: ${item.evidence}`)];
  const failed = checks.filter((item) => !item.pass);
  return {
    schema: "donggrol.part1.tts_20line_listening_console_audit.v1",
    generated_at: new Date().toISOString(),
    pass: allErrors.length === 0,
    status: allErrors.length === 0 ? "console_ready_for_operator_listening" : "console_invalid",
    console_path: consolePath,
    html_path: htmlPath,
    target_export_path: "docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT.json",
    public_go_allowed: false,
    manual_score_autofill_allowed: false,
    ready_for_manual_import: false,
    scorecard_950_14_status: validation.scorecard_950_14_status,
    scorecard_950_14_floor_proven: validation.scorecard_950_14_floor_proven,
    metrics: validation.metrics,
    errors: allErrors,
    warnings: validation.warnings,
    checks,
    failed: failed.map((item) => ({ id: item.id, evidence: item.evidence })),
    artifacts: {
      json: "docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE_AUDIT.json",
      markdown: "docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE_AUDIT.md",
    },
  };
}

async function runSelfTest(mode) {
  if (mode === "export-short-playback") {
    const packet = await readJson(packetPath, {});
    const validation = validatePlaybackExport(buildPlaybackFixture(packet, 1), packet);
    const ok = validation.pass === false && validation.errors.length > 0;
    console.log(
      JSON.stringify(
        {
          self_test: mode,
          pass: ok,
          expected_rejected: ok,
          validation_pass: validation.pass,
          errors: validation.errors,
          metrics: validation.metrics,
        },
        null,
        2,
      ),
    );
    if (!ok) process.exitCode = 1;
    return;
  }
  if (mode === "export-placeholder-owner") {
    const validation = validateAccountableOwnerExport({
      schema: "donggrol.part1.tts_20line_comparison_export.v1",
      decision_owner: "self-test",
      accountable_identity_guard_pass: false,
    });
    const ok = validation.pass === false && validation.errors.length > 0;
    console.log(
      JSON.stringify(
        {
          self_test: mode,
          pass: ok,
          expected_rejected: ok,
          validation_pass: validation.pass,
          errors: validation.errors,
          metrics: validation.metrics,
        },
        null,
        2,
      ),
    );
    if (!ok) process.exitCode = 1;
    return;
  }
  const [consoleData, html] = await Promise.all([readJson(consolePath, {}), readText(htmlPath)]);
  const mutated = mutateForSelfTest(consoleData, html, mode);
  const report = await buildReport(mutated.consoleData, mutated.html);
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
        metrics: report.metrics,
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
        rows: report.metrics.rows,
        pending_default_rows: report.metrics.pending_default_rows,
        scored_default_rows: report.metrics.scored_default_rows,
        html_audio_controls: report.metrics.html_audio_controls,
        public_go_allowed: report.public_go_allowed,
        manual_score_autofill_allowed: report.manual_score_autofill_allowed,
        ready_for_manual_import: report.ready_for_manual_import,
        scorecard_950_14_status: report.scorecard_950_14_status,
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
