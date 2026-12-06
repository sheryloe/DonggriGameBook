#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { p2p4Fingerprint } from "./part1-combat-reward-authority-lib.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const SPEC = "G:\\Donggri_DevDrive\\storage\\codex-control\\specs\\20260824-donggrolgamebook-p1-9500-quality-remediation-v1";
const EVIDENCE_ROOT = path.join(SPEC, "evidence", "DonggrolGameBook", "2026-08-24", "step-00-authority-freeze");
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-24\\p1-9500-quality-remediation";
const CONFIRM = "--confirm-p1-9500-step00-freeze";
const EXPECTED_HEAD = "20fc51fd680a0346a6c5cc40b71bf12a83f2ce3b";
const APPROVAL = "APR-P1-9500-QUALITY-EXECUTION-001";
const EXPECT_STATUS_PREFIX = "--expect-status-sha256=";
const EXPECT_AUTHORITY_PREFIX = "--expect-authority-sha256=";
const FINAL_PRESEAL_SELF_TEST = "--self-test-final-preseal-failure";
const PRETERMINAL_STATUS = "terminal-candidate";
const TERMINAL_STATUS = "terminal-verified";
const HASH_RE = /^[a-f0-9]{64}$/u;
const PART1_SOURCE_ENDINGS = [
  "P1_END_MIRROR_WITNESS",
  "P1_END_SIGNAL_KEEPERS",
  "P1_END_SMUGGLER_TIDE",
  "P1_END_CONTROLLED_PASSAGE",
  "P1_END_ASHEN_ESCAPE",
];
const MIN_FREE_BUFFER_BYTES = 512 * 1024 * 1024;

const rawArgs = process.argv.slice(2);
const flags = new Set(rawArgs.filter((arg) => !arg.startsWith(EXPECT_STATUS_PREFIX) && !arg.startsWith(EXPECT_AUTHORITY_PREFIX)));
for (const flag of flags) {
  if (!["--apply", CONFIRM, "--self-test", FINAL_PRESEAL_SELF_TEST].includes(flag)) throw new Error(`unknown_argument:${flag}`);
}
const valueArg = (prefix) => {
  const matches = rawArgs.filter((arg) => arg.startsWith(prefix));
  if (matches.length > 1) throw new Error(`duplicate_argument:${prefix}`);
  return matches.length === 1 ? matches[0].slice(prefix.length) : null;
};
const apply = flags.has("--apply");
const confirmed = flags.has(CONFIRM);
const selfTest = flags.has("--self-test");
const finalPresealSelfTest = flags.has(FINAL_PRESEAL_SELF_TEST);
const expectedStatusSha256 = valueArg(EXPECT_STATUS_PREFIX);
const expectedAuthoritySha256 = valueArg(EXPECT_AUTHORITY_PREFIX);
let activeApplyAttempt = null;
if (confirmed && !apply) throw new Error("confirmation_without_apply");
if (selfTest && finalPresealSelfTest) throw new Error("self_test_modes_are_mutually_exclusive");
if ((selfTest || finalPresealSelfTest) && (apply || confirmed || expectedStatusSha256 || expectedAuthoritySha256)) {
  throw new Error("self_test_must_be_read_only");
}
if (apply && !confirmed) throw new Error(`missing_confirmation:${CONFIRM}`);
if (apply && !HASH_RE.test(expectedStatusSha256 ?? "")) throw new Error("missing_or_invalid_expected_status_sha256");
if (apply && !HASH_RE.test(expectedAuthoritySha256 ?? "")) throw new Error("missing_or_invalid_expected_authority_sha256");

const sha = (value) => crypto.createHash("sha256").update(value).digest("hex");
const jsonBuffer = (value) => Buffer.from(`${JSON.stringify(value, null, 2)}\n`);
const shaJson = (value) => sha(jsonBuffer(value));
const normalizeRel = (value) => value.replaceAll("\\", "/");
const rel = (absolute) => normalizeRel(path.relative(ROOT, absolute));
const rootBoundary = `${path.resolve(ROOT).toLowerCase()}${path.sep}`;
const resolveRepoPath = (relative) => {
  const absolute = path.resolve(ROOT, relative);
  if (absolute.toLowerCase() !== path.resolve(ROOT).toLowerCase() && !absolute.toLowerCase().startsWith(rootBoundary)) {
    throw new Error(`repo_path_escape:${relative}`);
  }
  return absolute;
};
const read = (relative) => fs.readFileSync(resolveRepoPath(relative));
const readText = (relative) => read(relative).toString("utf8");
const fileRow = (relative) => {
  const absolute = resolveRepoPath(relative);
  const stat = fs.lstatSync(absolute);
  if (!stat.isFile() || stat.isSymbolicLink()) throw new Error(`non_regular_file:${relative}`);
  const bytes = fs.readFileSync(absolute);
  return { path: normalizeRel(relative), bytes: bytes.length, sha256: sha(bytes) };
};

function git(argv, encoding = "utf8") {
  const result = spawnSync("git", argv, { cwd: ROOT, encoding, maxBuffer: 256 * 1024 * 1024 });
  if (result.status !== 0) throw new Error(`git_failed:${argv.join(" ")}:${String(result.stderr)}`);
  return result.stdout;
}

function parsePorcelainZ(buffer) {
  const parts = buffer.toString("utf8").split("\0");
  const rows = [];
  for (let index = 0; index < parts.length; index += 1) {
    const entry = parts[index];
    if (!entry) continue;
    const status = entry.slice(0, 2);
    const currentPath = normalizeRel(entry.slice(3));
    let originalPath = null;
    if (status.includes("R") || status.includes("C")) {
      index += 1;
      originalPath = normalizeRel(parts[index] ?? "");
      if (!originalPath) throw new Error(`rename_source_missing:${currentPath}`);
    }
    rows.push({ status, path: currentPath, original_path: originalPath });
  }
  return rows;
}

function collectGitState() {
  const expandedRaw = git(["status", "--porcelain=v1", "-z", "--untracked-files=all"], "buffer");
  const collapsedRaw = git(["status", "--porcelain=v1", "-z"], "buffer");
  const expandedRows = parsePorcelainZ(expandedRaw);
  const collapsedRows = parsePorcelainZ(collapsedRaw);
  const summarize = (rows, raw) => ({
    entries: rows.length,
    tracked: rows.filter((row) => row.status !== "??").length,
    untracked: rows.filter((row) => row.status === "??").length,
    raw_bytes: raw.length,
    raw_sha256: sha(raw),
    rows,
  });
  return {
    expanded: summarize(expandedRows, expandedRaw),
    collapsed: summarize(collapsedRows, collapsedRaw),
    enumeration_difference: expandedRows.length - collapsedRows.length,
  };
}

function walkFiles(relativeRoot) {
  const absoluteRoot = resolveRepoPath(relativeRoot);
  if (!fs.existsSync(absoluteRoot)) return [];
  const rootStat = fs.lstatSync(absoluteRoot);
  if (!rootStat.isDirectory() || rootStat.isSymbolicLink()) throw new Error(`unsafe_inventory_root:${relativeRoot}`);
  const rows = [];
  const visit = (directory) => {
    const entries = fs.readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const absolute = path.join(directory, entry.name);
      const stat = fs.lstatSync(absolute);
      if (stat.isSymbolicLink()) throw new Error(`reparse_or_symlink_rejected:${rel(absolute)}`);
      if (stat.isDirectory()) visit(absolute);
      else if (stat.isFile()) rows.push(fileRow(rel(absolute)));
      else throw new Error(`unsupported_inventory_entry:${rel(absolute)}`);
    }
  };
  visit(absoluteRoot);
  rows.sort((a, b) => a.path.localeCompare(b.path));
  return rows;
}

function inventorySummary(rows) {
  return {
    files: rows.length,
    bytes: rows.reduce((sum, row) => sum + row.bytes, 0),
    projection_sha256: shaJson(rows),
    rows,
  };
}

function collectDirtyFileRows(gitState) {
  const rows = [];
  const absent = [];
  for (const statusRow of gitState.expanded.rows) {
    const absolute = resolveRepoPath(statusRow.path);
    if (!fs.existsSync(absolute)) {
      absent.push(statusRow);
      continue;
    }
    const stat = fs.lstatSync(absolute);
    if (stat.isSymbolicLink() || !stat.isFile()) throw new Error(`dirty_non_regular_file:${statusRow.path}`);
    rows.push({ ...statusRow, ...fileRow(statusRow.path) });
  }
  rows.sort((a, b) => a.path.localeCompare(b.path));
  absent.sort((a, b) => a.path.localeCompare(b.path));
  return { files: rows.length, bytes: rows.reduce((sum, row) => sum + row.bytes, 0), projection_sha256: shaJson(rows), rows, absent };
}

function collectPartAuthority(chapters) {
  const chapterProjection = chapters.map(({ relative, data }) => ({
    chapter_id: data.chapter_id,
    source_path: relative,
    node_ids: (data.nodes ?? []).map((node) => node.node_id),
    event_order: (data.events ?? []).map((event) => event.event_id),
    choices_by_event: (data.events ?? []).map((event) => ({
      event_id: event.event_id,
      event_type: event.event_type,
      choice_ids: (event.choices ?? []).map((choice) => choice.choice_id),
    })),
    quest_track_ids: (data.quest_tracks ?? []).map((quest) => quest.quest_id ?? quest.quest_track_id ?? quest.id),
    ending_ids: (data.ending_matrix ?? []).map((ending) => ending.ending_id),
  }));
  const events = chapters.flatMap(({ data }) => data.events ?? []);
  const choices = events.flatMap((event) => (event.choices ?? []).map((choice) => ({ event, choice })));
  const outcomeChoices = choices.filter(({ event }) => event.event_type === "outcome");
  const actionableChoices = choices.filter(({ event }) => event.event_type !== "outcome");
  const eventIds = events.map((event) => event.event_id);
  const choiceIds = choices.map(({ choice }) => choice.choice_id);
  const choiceCompositeIds = choices.map(({ event, choice }) => `${event.event_id}/${choice.choice_id}`);
  if (events.length !== 370 || new Set(eventIds).size !== 370) throw new Error(`p1_event_count_or_uniqueness_drift:${events.length}:${new Set(eventIds).size}`);
  if (choices.length !== 540 || new Set(choiceCompositeIds).size !== 540) {
    throw new Error(`p1_choice_count_or_event_scope_uniqueness_drift:${choices.length}:${new Set(choiceCompositeIds).size}`);
  }
  if (actionableChoices.length !== 329) throw new Error(`p1_actionable_choice_count_drift:${actionableChoices.length}`);
  if (outcomeChoices.length !== 211) throw new Error(`p1_outcome_choice_count_drift:${outcomeChoices.length}`);
  const emptyOutcomePreviews = outcomeChoices.filter(({ choice }) => String(choice.preview ?? "").trim() === "");
  const effectlessOutcomes = outcomeChoices.filter(({ choice }) => (choice.effects ?? []).length === 0);
  if (emptyOutcomePreviews.length !== 211 || effectlessOutcomes.length !== 211) {
    throw new Error(`p1_outcome_contract_drift:${emptyOutcomePreviews.length}:${effectlessOutcomes.length}`);
  }
  const endings = chapters.at(-1)?.data?.ending_matrix?.map((ending) => ending.ending_id) ?? [];
  if (endings.length !== 5 || endings.some((endingId, index) => endingId !== PART1_SOURCE_ENDINGS[index])) {
    throw new Error(`p1_ending_order_drift:${endings.join(",")}`);
  }
  const choiceOccurrences = new Map();
  for (const { event, choice } of choices) {
    const locations = choiceOccurrences.get(choice.choice_id) ?? [];
    locations.push(event.event_id);
    choiceOccurrences.set(choice.choice_id, locations);
  }
  const duplicateChoiceIds = [...choiceOccurrences.entries()]
    .filter(([, locations]) => locations.length > 1)
    .map(([choiceId, eventIdsForChoice]) => ({ choice_id: choiceId, event_ids: eventIdsForChoice }))
    .sort((a, b) => a.choice_id.localeCompare(b.choice_id));
  return {
    chapters: chapterProjection,
    chapter_count: chapterProjection.length,
    events: events.length,
    unique_event_ids: new Set(eventIds).size,
    choices: choices.length,
    unique_choice_ids: new Set(choiceIds).size,
    unique_event_choice_ids: new Set(choiceCompositeIds).size,
    duplicate_choice_ids: duplicateChoiceIds,
    duplicate_choice_projection_sha256: shaJson(duplicateChoiceIds),
    actionable_choices: actionableChoices.length,
    outcome_choices: outcomeChoices.length,
    empty_outcome_previews: emptyOutcomePreviews.length,
    effectless_outcomes: effectlessOutcomes.length,
    ending_ids: endings,
    id_order_projection_sha256: shaJson(chapterProjection),
  };
}

function verifyProtectedPreviews(preview, chapters) {
  const chaptersById = new Map(chapters.map(({ data }) => [data.chapter_id, data]));
  const seen = new Set();
  const rows = preview.choices.map((authorityRow) => {
    const key = `${authorityRow.chapter_id}/${authorityRow.event_id}/${authorityRow.choice_id}`;
    if (seen.has(key)) throw new Error(`protected_preview_duplicate_authority:${key}`);
    seen.add(key);
    const chapter = chaptersById.get(authorityRow.chapter_id);
    if (!chapter) throw new Error(`protected_preview_chapter_missing:${key}`);
    const matchingEvents = (chapter.events ?? []).filter((event) => event.event_id === authorityRow.event_id);
    if (matchingEvents.length !== 1) throw new Error(`protected_preview_event_resolution:${key}:${matchingEvents.length}`);
    const matchingChoices = (matchingEvents[0].choices ?? []).filter((choice) => choice.choice_id === authorityRow.choice_id);
    if (matchingChoices.length !== 1) throw new Error(`protected_preview_choice_resolution:${key}:${matchingChoices.length}`);
    const livePreview = String(matchingChoices[0].preview ?? "");
    const livePreviewSha256 = sha(livePreview);
    if (livePreviewSha256 !== authorityRow.accepted_preview_sha256) {
      throw new Error(`protected_preview_hash_drift:${key}:${authorityRow.accepted_preview_sha256}:${livePreviewSha256}`);
    }
    return {
      chapter_id: authorityRow.chapter_id,
      event_id: authorityRow.event_id,
      choice_id: authorityRow.choice_id,
      accepted_preview_sha256: authorityRow.accepted_preview_sha256,
      live_preview_sha256: livePreviewSha256,
      match: true,
    };
  });
  if (rows.length !== 48) throw new Error(`protected_preview_live_match_count_drift:${rows.length}`);
  return {
    expected: 48,
    resolved: rows.length,
    matched: rows.filter((row) => row.match).length,
    all_match: rows.every((row) => row.match),
    live_projection_sha256: shaJson(rows),
    rows,
  };
}

function extractPrologueBeat(prologueSource, beatId) {
  const marker = `id: ${JSON.stringify(beatId)},`;
  const markerMatches = prologueSource.split(marker).length - 1;
  if (markerMatches !== 1) throw new Error(`approved_voice_prologue_beat_resolution:${beatId}:${markerMatches}`);
  const markerIndex = prologueSource.indexOf(marker);
  const blockStart = prologueSource.lastIndexOf("  {", markerIndex);
  const blockEndMarker = prologueSource.indexOf("\n  },", markerIndex);
  if (blockStart < 0 || blockEndMarker < 0) throw new Error(`approved_voice_prologue_beat_block_missing:${beatId}`);
  const block = prologueSource.slice(blockStart, blockEndMarker + 5);
  const field = (name) => {
    const match = block.match(new RegExp(`\\b${name}:\\s*(\"(?:\\\\.|[^\"\\\\])*\")`, "u"));
    if (!match) throw new Error(`approved_voice_prologue_field_missing:${beatId}:${name}`);
    return JSON.parse(match[1]);
  };
  const title = field("title");
  const body = field("body");
  return { beat_id: beatId, title_sha256: sha(title), body_sha256: sha(body), field_projection_sha256: shaJson({ title, body }) };
}

function verifyApprovedVoice(approvedVoice, immutableMedia, runtimeClosure, mediaRights) {
  if (approvedVoice.schema !== "donggrol.part1.approved_voice_manifest.v1" || approvedVoice.cues?.length !== 1) {
    throw new Error(`approved_voice_manifest_contract:${approvedVoice.schema}:${approvedVoice.cues?.length}`);
  }
  const cue = approvedVoice.cues[0];
  if (cue.speakerId !== "npc_yoon_haein" || cue.function !== "prologue" || cue.prologueBeatId !== "city") {
    throw new Error(`approved_voice_semantic_identity_drift:${cue.speakerId}:${cue.function}:${cue.prologueBeatId}`);
  }
  if (cue.runtimeApproved !== true
    || cue.approval?.transcriptVerifiedBy !== "user-human-listening"
    || cue.approval?.automaticAsrExact !== false
    || cue.approval?.referenceCommercialRuntimeRightsConfirmed !== true) {
    throw new Error("approved_voice_human_rights_contract_drift");
  }
  if (!HASH_RE.test(cue.sourceTextSha256 ?? "") || sha(String(cue.transcript ?? "")) !== cue.sourceTextSha256) {
    throw new Error("approved_voice_transcript_hash_drift");
  }
  if (typeof cue.prologueBeatId !== "string" || cue.eventId != null) throw new Error("approved_voice_consumer_kind_drift");
  const runtimePath = normalizeRel(String(cue.runtimePath ?? ""));
  if (!runtimePath.startsWith("/") || runtimePath.includes("..")) throw new Error(`approved_voice_runtime_path_invalid:${runtimePath}`);
  const relativeAudioPath = `public${runtimePath}`;
  const audio = fileRow(relativeAudioPath);
  if (audio.bytes !== cue.bytes || audio.sha256 !== cue.sha256) throw new Error("approved_voice_runtime_asset_drift");
  const immutableRows = (immutableMedia.rows ?? []).filter((row) => row.runtime_path === cue.runtimePath);
  if (immutableRows.length !== 1) throw new Error(`approved_voice_immutable_index_resolution:${immutableRows.length}`);
  const immutableRow = immutableRows[0];
  if (immutableRow.bytes !== cue.bytes || immutableRow.sha256 !== cue.sha256 || immutableRow.mime !== "audio/mpeg") {
    throw new Error("approved_voice_immutable_index_drift");
  }
  if (runtimeClosure.media?.closure_sha256 !== immutableMedia.closure_sha256
    || runtimeClosure.media?.files !== immutableMedia.files
    || runtimeClosure.media?.bytes !== immutableMedia.bytes) {
    throw new Error("approved_voice_runtime_closure_drift");
  }
  if (mediaRights.schema !== "donggrol.p1_public_media_rights.v1"
    || mediaRights.closure_sha256 !== immutableMedia.closure_sha256
    || mediaRights.counts?.approved_tts !== 1
    || typeof mediaRights.declarations?.tts !== "string"
    || mediaRights.declarations.tts.trim() === "") {
    throw new Error("approved_voice_media_rights_drift");
  }
  const prologueBeat = extractPrologueBeat(readText("apps/part1/src/content/prologueSequence.ts"), cue.prologueBeatId);
  const voiceConsumer = readText("apps/part1/src/utils/prologueVoice.ts");
  if (!voiceConsumer.includes(`CH01_PROLOGUE_VOICE_BEAT_ID = ${JSON.stringify(cue.prologueBeatId)}`)
    || !voiceConsumer.includes("approvedVoiceCueForPrologueBeat(CH01_PROLOGUE_VOICE_BEAT_ID)")
    || !voiceConsumer.includes("playVoiceLine(cue.runtimePath")) {
    throw new Error("approved_voice_runtime_consumer_drift");
  }
  const prologueScreen = readText("apps/part1/src/screens/PrologueScreen.tsx");
  const requiredScreenTokens = [
    'const OPERATOR_NAME = "윤해인";',
    "approvedVoiceCueForPrologueBeat(activeBeat.id)",
    "{activeVoiceCue.transcript}",
  ];
  for (const token of requiredScreenTokens) {
    const occurrences = prologueScreen.split(token).length - 1;
    if (occurrences !== 1) throw new Error(`approved_voice_screen_render_token_drift:${sha(token)}:${occurrences}`);
  }
  const consumerFiles = [
    "apps/part1/src/content/approvedVoiceManifest.ts",
    "apps/part1/src/content/prologueSequence.ts",
    "apps/part1/src/utils/prologueVoice.ts",
    "apps/part1/src/screens/PrologueScreen.tsx",
  ].map(fileRow);
  return {
    cue: {
      voice_id: cue.voiceId,
      consumer_kind: "prologue_beat",
      prologue_beat_id: cue.prologueBeatId,
      speaker_id: cue.speakerId,
      function: cue.function,
      transcript_sha256: cue.sourceTextSha256,
      runtime_path: cue.runtimePath,
      bytes: cue.bytes,
      sha256: cue.sha256,
      immutable_object_key: immutableRow.object_key,
      immutable_mime: immutableRow.mime,
      rights_confirmed: true,
    },
    prologue_screen_fields: prologueBeat,
    prologue_screen_transcript_render: {
      speaker_label: "윤해인",
      transcript_render_token_sha256: sha("{activeVoiceCue.transcript}"),
      required_token_count: requiredScreenTokens.length,
      all_tokens_exact_once: true,
    },
    consumer_files: consumerFiles,
    consumer_projection_sha256: shaJson(consumerFiles),
    runtime_closure_sha256: runtimeClosure.media.closure_sha256,
    media_rights_sha256: fileRow("public/media-rights.json").sha256,
    all_match: true,
  };
}

function p2p4ProtectedRows(inventoryRows) {
  const rows = [
    ...(inventoryRows["private"] ?? []),
    ...(inventoryRows["public/runtime-content"] ?? []),
    ...(inventoryRows["apps/part2"] ?? []),
    ...(inventoryRows["apps/part3"] ?? []),
    ...(inventoryRows["apps/part4"] ?? []),
  ];
  const patterns = [
    /^private\/content\/data\/chapters\/ch(?:0[6-9]|1\d|20)\.json$/u,
    /^private\/content\/ui\/ch(?:0[6-9]|1\d|20)\.ui_flow\.json$/u,
    /^private\/story\/world\/story-bible\/chapters\/CHAPTER_BLUEPRINT_CH(?:0[6-9]|1\d|20)\.md$/u,
    /^private\/story\/world\/story-bible\/(?:FULL_NOVEL|NOVEL)_PART[234]_/u,
    /^private\/story\/world\/story-bible\/PART_BIBLE_P[234]\.md$/u,
    /^private\/story\/world\/(?:chapter-synopsis-ch06-ch20|part-0[234]-world-expansion|part2-4-[^/]+)\.md$/u,
    /^private\/story\/world\/presentation\/PARTS_2_4_/u,
    /^public\/runtime-content\/(?:music-making|part2-4-audio-manifest|part2-stage-voice-cues)\.json$/u,
    /^apps\/part[234]\//u,
  ];
  const protectedRows = rows.filter((row) => patterns.some((pattern) => pattern.test(row.path))).sort((a, b) => a.path.localeCompare(b.path));
  if (protectedRows.length < 50) throw new Error(`p2_p4_protected_scope_too_small:${protectedRows.length}`);
  return {
    files: protectedRows.length,
    bytes: protectedRows.reduce((sum, row) => sum + row.bytes, 0),
    projection_sha256: shaJson(protectedRows),
    rows: protectedRows,
  };
}

const CRITICAL_FILES = [
  "package.json",
  "package-lock.json",
  "public/_headers",
  "public/runtime-content/game-content-pack.json",
  "public/runtime-content/part1/content-index.json",
  "public/runtime-content/runtime-asset-manifest.json",
  "docs/ops/PART1_AUTHORED_PREVIEW_INVARIANCE.json",
  "docs/ops/PART1_TTS_TEXT_LOCK.json",
  "docs/ops/PART1_TTS_20LINE_AUDIO_READINESS.json",
  "docs/ops/PART1_TTS_HUMAN_LISTENING_EXPORT_AUDIT.json",
  "apps/part1/src/content/approvedVoiceManifest.json",
  "apps/part1/src/content/approvedVoiceManifest.ts",
  "apps/part1/src/content/prologueSequence.ts",
  "apps/part1/src/utils/prologueVoice.ts",
  "apps/part1/src/screens/PrologueScreen.tsx",
  "public/generated/audio/tts/P1/CH01/FIRST_SCREEN_CH01.mp3",
  "apps/part1/src/content/runtimeClosure.json",
  "packages/app-runtime/src/assets/part1ImmutableMediaIndex.json",
  "packages/app-runtime/src/assets/part1RuntimeArtOverrides.json",
  "packages/app-runtime/src/assets/runtimeArtOverrides.json",
  "packages/app-runtime/src/assets/part1ResponsiveImageManifest.json",
  "packages/app-runtime/src/content/part1Endings.ts",
  "public/media-rights.json",
  "scripts/ops-part1-9500-step00-freeze.mjs",
  "scripts/ops-part1-9500-step00-freeze.bat",
];

const INVENTORY_ROOTS = [
  "private",
  "public/generated",
  "apps/part1/public/generated",
  "public/audio",
  "public/runtime-content",
  "apps/part1/src",
  "apps/part2",
  "apps/part3",
  "apps/part4",
  "packages/app-runtime/src",
];

function collectAuthority() {
  const head = git(["rev-parse", "HEAD"]).trim();
  if (head !== EXPECTED_HEAD) throw new Error(`head_drift:${head}`);
  const branch = git(["branch", "--show-current"]).trim();
  if (branch !== "main") throw new Error(`branch_drift:${branch}`);
  const gitState = collectGitState();
  const dirtyFiles = collectDirtyFileRows(gitState);
  const criticalFiles = CRITICAL_FILES.map(fileRow);
  const inventoryRows = Object.fromEntries(INVENTORY_ROOTS.map((relativeRoot) => [relativeRoot, walkFiles(relativeRoot)]));
  const inventories = Object.fromEntries(Object.entries(inventoryRows).map(([relativeRoot, rows]) => [relativeRoot, inventorySummary(rows)]));

  const p1Chapters = [1, 2, 3, 4, 5].map((number) => {
    const relative = `private/content/data/chapters/ch${String(number).padStart(2, "0")}.json`;
    return { relative, data: JSON.parse(read(relative)) };
  });
  const p1 = collectPartAuthority(p1Chapters);
  const preview = JSON.parse(read("docs/ops/PART1_AUTHORED_PREVIEW_INVARIANCE.json"));
  if (preview.choices?.length !== 48 || preview.unchanged_count !== 39 || preview.accepted_truth_repair_exception_count !== 9) {
    throw new Error("protected_preview_authority_drift");
  }
  const protectedPreviewLive = verifyProtectedPreviews(preview, p1Chapters);
  const ttsLock = JSON.parse(read("docs/ops/PART1_TTS_TEXT_LOCK.json"));
  if (ttsLock.entries?.length !== 355 || ttsLock.event_count !== 355 || !HASH_RE.test(ttsLock.content_sha256 ?? "")) {
    throw new Error(`tts_lock_authority_drift:${ttsLock.entries?.length}:${ttsLock.event_count}`);
  }
  const approvedVoice = JSON.parse(read("apps/part1/src/content/approvedVoiceManifest.json"));
  const ttsReadiness = JSON.parse(read("docs/ops/PART1_TTS_20LINE_AUDIO_READINESS.json"));
  const immutableMedia = JSON.parse(read("packages/app-runtime/src/assets/part1ImmutableMediaIndex.json"));
  const artOverrides = JSON.parse(read("packages/app-runtime/src/assets/part1RuntimeArtOverrides.json"));
  const responsiveImages = JSON.parse(read("packages/app-runtime/src/assets/part1ResponsiveImageManifest.json"));
  const runtimeArtManifest = JSON.parse(read("public/runtime-content/runtime-asset-manifest.json"));
  const runtimePack = JSON.parse(read("public/runtime-content/game-content-pack.json"));
  const runtimeClosure = JSON.parse(read("apps/part1/src/content/runtimeClosure.json"));
  const mediaRights = JSON.parse(read("public/media-rights.json"));
  const p2p4Sources = Array.from({ length: 15 }, (_, index) => fileRow(`private/content/data/chapters/ch${String(index + 6).padStart(2, "0")}.json`));
  const p2p4Protected = p2p4ProtectedRows(inventoryRows);
  const approvedVoiceVerification = verifyApprovedVoice(approvedVoice, immutableMedia, runtimeClosure, mediaRights);

  const authorityCore = {
    repo: { root: ROOT, branch, head, git_state: gitState, dirty_files: dirtyFiles },
    p1,
    protected_previews: {
      choices: preview.choices.length,
      unchanged: preview.unchanged_count,
      accepted_truth_repair_exceptions: preview.accepted_truth_repair_exception_count,
      authority_sha256: fileRow("docs/ops/PART1_AUTHORED_PREVIEW_INVARIANCE.json").sha256,
      choice_projection_sha256: shaJson(preview.choices),
      live_verification: protectedPreviewLive,
    },
    endings: {
      source_order: p1.ending_ids,
      source_order_sha256: shaJson(p1.ending_ids),
      display_authority_path: "packages/app-runtime/src/content/part1Endings.ts",
      display_authority_sha256: fileRow("packages/app-runtime/src/content/part1Endings.ts").sha256,
    },
    p2_p4: {
      source_files: p2p4Sources,
      source_projection_sha256: shaJson(p2p4Sources),
      runtime_fingerprint_sha256: p2p4Fingerprint(runtimePack),
      protected_scope: p2p4Protected,
    },
    tts: {
      text_lock_entries: ttsLock.entries.length,
      text_lock_event_count: ttsLock.event_count,
      text_lock_content_sha256: ttsLock.content_sha256,
      approved_voice_cues: approvedVoice.cues?.length ?? 0,
      approved_voice_projection_sha256: shaJson(approvedVoice.cues ?? []),
      comparison_items: ttsReadiness.items?.length ?? 0,
      comparison_pass: ttsReadiness.pass ?? false,
      audio_set_fingerprint: ttsReadiness.audio_set_fingerprint ?? null,
      approved_runtime_verification: approvedVoiceVerification,
    },
    art: {
      immutable_rows: immutableMedia.rows?.length ?? 0,
      immutable_files: immutableMedia.files ?? null,
      immutable_bytes: immutableMedia.bytes ?? null,
      immutable_closure_sha256: immutableMedia.closure_sha256 ?? null,
      runtime_override_mappings: artOverrides.mappings?.length ?? 0,
      responsive_rows: responsiveImages.rows?.length ?? 0,
      runtime_known_art_keys: runtimeArtManifest.known_art_keys?.length ?? 0,
      runtime_mappings: runtimeArtManifest.mappings?.length ?? 0,
    },
    critical_files: criticalFiles,
    inventories,
  };
  return { authority: authorityCore, authority_sha256: shaJson(authorityCore) };
}

function selectedBackupRows(authority) {
  const byPath = new Map();
  const add = (row) => {
    const current = byPath.get(row.path);
    if (current && (current.bytes !== row.bytes || current.sha256 !== row.sha256)) throw new Error(`duplicate_inventory_mismatch:${row.path}`);
    byPath.set(row.path, { path: row.path, bytes: row.bytes, sha256: row.sha256 });
  };
  for (const row of authority.repo.dirty_files.rows) add(row);
  for (const row of authority.critical_files) add(row);
  for (const inventory of Object.values(authority.inventories)) for (const row of inventory.rows) add(row);
  const rows = [...byPath.values()].sort((a, b) => a.path.localeCompare(b.path));
  return { rows, files: rows.length, bytes: rows.reduce((sum, row) => sum + row.bytes, 0), projection_sha256: shaJson(rows) };
}

function driveCapacity(target) {
  const stats = fs.statfsSync(target);
  return { block_size: stats.bsize, total_bytes: stats.blocks * stats.bsize, free_bytes: stats.bavail * stats.bsize };
}

function assertCanonicalDirectory(target) {
  const resolved = path.resolve(target);
  const real = fs.realpathSync.native(target);
  if (resolved.toLowerCase() !== real.toLowerCase()) throw new Error(`reparse_or_alias_directory_rejected:${target}:${real}`);
}

function ensureDirectChild(parent, child) {
  const parentResolved = path.resolve(parent);
  const childResolved = path.resolve(child);
  if (path.dirname(childResolved).toLowerCase() !== parentResolved.toLowerCase()) throw new Error(`not_direct_child:${childResolved}`);
}

function resolveBackupFile(backupDir, relative) {
  const filesRoot = path.resolve(backupDir, "files");
  const target = path.resolve(filesRoot, ...relative.split("/"));
  const boundary = `${filesRoot.toLowerCase()}${path.sep}`;
  if (!target.toLowerCase().startsWith(boundary)) throw new Error(`backup_path_escape:${relative}`);
  return target;
}

function writeVerified(target, bytes) {
  fs.mkdirSync(path.dirname(target), { recursive: true });
  try {
    fs.writeFileSync(target, bytes, { flag: "wx" });
  } catch (error) {
    if (error && typeof error === "object" && error.code === "EEXIST") throw new Error(`refuse_overwrite:${target}`);
    throw error;
  }
  const readback = fs.readFileSync(target);
  if (!readback.equals(bytes)) throw new Error(`write_readback_mismatch:${target}`);
}

function containsTerminalStatus(value) {
  if (Array.isArray(value)) return value.some(containsTerminalStatus);
  if (value === null || typeof value !== "object") return false;
  if (value.status === TERMINAL_STATUS) return true;
  return Object.values(value).some(containsTerminalStatus);
}

function parseNonterminalArtifact(bytes, label) {
  let value;
  try {
    value = JSON.parse(bytes.toString("utf8"));
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`preseal_artifact_invalid_json:${label}:${detail}`);
  }
  if (containsTerminalStatus(value)) throw new Error(`preseal_terminal_status_forbidden:${label}`);
  return value;
}

function assertCanonicalTerminalSeal(terminalSeal, terminalPath, presealArtifacts) {
  if (terminalSeal?.status !== TERMINAL_STATUS || !containsTerminalStatus(terminalSeal)) {
    throw new Error("canonical_terminal_seal_status_missing");
  }
  const metadata = terminalSeal.terminal_seal;
  if (metadata?.canonical !== true || metadata.written_last !== true) throw new Error("canonical_terminal_seal_metadata_missing");
  if (path.resolve(metadata.path).toLowerCase() !== path.resolve(terminalPath).toLowerCase()) {
    throw new Error(`canonical_terminal_seal_path_mismatch:${metadata.path}`);
  }
  if (metadata.write_order !== presealArtifacts.length + 1 || metadata.preseal_artifacts?.length !== presealArtifacts.length) {
    throw new Error("canonical_terminal_seal_write_order_mismatch");
  }
  for (let index = 0; index < presealArtifacts.length; index += 1) {
    const expected = presealArtifacts[index];
    const declared = metadata.preseal_artifacts[index];
    if (declared?.order !== index + 1
      || declared.label !== expected.label
      || path.resolve(declared.path).toLowerCase() !== path.resolve(expected.path).toLowerCase()
      || declared.sha256 !== sha(expected.bytes)) {
      throw new Error(`canonical_terminal_seal_preseal_mismatch:${index + 1}`);
    }
  }
  const attemptIds = new Set(presealArtifacts.map((artifact) => artifact.value?.attempt_id).filter(Boolean));
  if (typeof terminalSeal.attempt_id !== "string"
    || terminalSeal.attempt_id !== terminalSeal.recovery?.attempt_id
    || attemptIds.size !== 1
    || !attemptIds.has(terminalSeal.attempt_id)) {
    throw new Error("canonical_terminal_seal_attempt_mismatch");
  }
  const manifestShas = presealArtifacts.filter((artifact) => artifact.label.startsWith("backup-manifest")).map((artifact) => sha(artifact.bytes));
  const preterminalShas = presealArtifacts.filter((artifact) => artifact.label.startsWith("preterminal-report")).map((artifact) => sha(artifact.bytes));
  if (manifestShas.length !== 2 || new Set(manifestShas).size !== 1 || metadata.manifest_sha256 !== manifestShas[0]) {
    throw new Error("canonical_terminal_seal_manifest_sha_mismatch");
  }
  if (preterminalShas.length !== 2 || new Set(preterminalShas).size !== 1 || metadata.preterminal_report_sha256 !== preterminalShas[0]) {
    throw new Error("canonical_terminal_seal_preterminal_sha_mismatch");
  }
}

function writeCanonicalTerminalSealLast({ presealArtifacts, terminalPath, buildTerminalSeal, lifecycle, writeArtifact = writeVerified }) {
  if (!Array.isArray(presealArtifacts) || presealArtifacts.length === 0) throw new Error("preseal_artifacts_missing");
  if (lifecycle === null || typeof lifecycle !== "object") throw new Error("terminal_lifecycle_missing");
  const normalizedTerminalPath = path.resolve(terminalPath).toLowerCase();
  const seenPaths = new Set();
  const validatedPresealArtifacts = [];
  for (const artifact of presealArtifacts) {
    const normalizedPath = path.resolve(artifact.path).toLowerCase();
    if (normalizedPath === normalizedTerminalPath) throw new Error(`terminal_path_used_before_seal:${artifact.path}`);
    if (seenPaths.has(normalizedPath)) throw new Error(`duplicate_preseal_path:${artifact.path}`);
    seenPaths.add(normalizedPath);
    validatedPresealArtifacts.push({ ...artifact, value: parseNonterminalArtifact(artifact.bytes, artifact.label) });
  }
  for (const artifact of validatedPresealArtifacts) {
    writeArtifact(artifact.path, artifact.bytes);
  }
  const terminalSeal = buildTerminalSeal();
  assertCanonicalTerminalSeal(terminalSeal, terminalPath, validatedPresealArtifacts);
  const terminalBytes = jsonBuffer(terminalSeal);
  lifecycle.terminal_seal_write_started = true;
  writeArtifact(terminalPath, terminalBytes);
  lifecycle.terminal_seal_readback_verified = true;
  lifecycle.status = TERMINAL_STATUS;
  lifecycle.terminal_state_transitions += 1;
  return { terminal_seal: terminalSeal, terminal_bytes: terminalBytes };
}

function runFinalPresealFailureSelfTest() {
  const virtualRoot = path.resolve("Z:\\read-only-terminal-seal-self-test");
  const virtualAttemptId = "self-test-attempt";
  const terminalPath = path.join(virtualRoot, "authority-freeze.json");
  const finalPresealPath = path.join(virtualRoot, "authority-freeze.candidate.json");
  const presealArtifacts = [
    { label: "backup-manifest-primary", path: path.join(virtualRoot, "prechange-manifest.json"), bytes: jsonBuffer({ schema: "self-test.manifest.v1", attempt_id: virtualAttemptId }) },
    { label: "backup-manifest-mirror", path: path.join(virtualRoot, "backup-manifest.json"), bytes: jsonBuffer({ schema: "self-test.manifest.v1", attempt_id: virtualAttemptId }) },
    { label: "preterminal-report-backup", path: path.join(virtualRoot, "result.candidate.json"), bytes: jsonBuffer({ schema: "self-test.report.v1", attempt_id: virtualAttemptId, status: PRETERMINAL_STATUS }) },
    { label: "preterminal-report-evidence", path: finalPresealPath, bytes: jsonBuffer({ schema: "self-test.report.v1", attempt_id: virtualAttemptId, status: PRETERMINAL_STATUS }) },
  ];
  const virtualArtifacts = new Map();
  let terminalBuilderCalls = 0;
  const lifecycle = {
    status: PRETERMINAL_STATUS,
    terminal_seal_write_started: false,
    terminal_seal_readback_verified: false,
    terminal_state_transitions: 0,
  };
  let injectedError = null;
  try {
    writeCanonicalTerminalSealLast({
      presealArtifacts,
      terminalPath,
      lifecycle,
      buildTerminalSeal: () => {
        terminalBuilderCalls += 1;
        return { schema: "self-test.terminal-seal.v1", status: TERMINAL_STATUS };
      },
      writeArtifact: (target, bytes) => {
        if (path.resolve(target).toLowerCase() === path.resolve(finalPresealPath).toLowerCase()) {
          throw new Error("injected_final_preseal_write_failure");
        }
        const copy = Buffer.from(bytes);
        virtualArtifacts.set(target, copy);
        if (!virtualArtifacts.get(target).equals(bytes)) throw new Error(`virtual_readback_mismatch:${target}`);
      },
    });
  } catch (error) {
    injectedError = error instanceof Error ? error.message : String(error);
  }
  const terminalBearingArtifacts = [...virtualArtifacts.entries()].filter(([, bytes]) => {
    try {
      return containsTerminalStatus(JSON.parse(bytes.toString("utf8")));
    } catch {
      return true;
    }
  });
  if (injectedError !== "injected_final_preseal_write_failure") throw new Error(`negative_self_test_wrong_error:${injectedError}`);
  if (virtualArtifacts.size !== presealArtifacts.length - 1) {
    throw new Error(`negative_self_test_wrong_preseal_write_count:${virtualArtifacts.size}`);
  }
  if (terminalBuilderCalls !== 0) throw new Error(`negative_self_test_terminal_built_early:${terminalBuilderCalls}`);
  if (lifecycle.status === TERMINAL_STATUS) throw new Error("negative_self_test_terminal_state_leaked");
  if (lifecycle.terminal_seal_write_started) throw new Error("negative_self_test_terminal_write_started");
  if (lifecycle.terminal_seal_readback_verified) throw new Error("negative_self_test_terminal_readback_leaked");
  if (lifecycle.terminal_state_transitions !== 0) {
    throw new Error(`negative_self_test_terminal_transition_leaked:${lifecycle.terminal_state_transitions}`);
  }
  if (virtualArtifacts.has(terminalPath)) throw new Error("negative_self_test_terminal_seal_written");
  if (terminalBearingArtifacts.length !== 0) throw new Error(`negative_self_test_terminal_artifact_leaked:${terminalBearingArtifacts.length}`);
  return {
    schema: "donggrol.p1_9500_step00_terminal_seal_negative_self_test.v1",
    mode: "self-test",
    status: "self-test-passed",
    scenario: "injected-final-preseal-write-failure",
    injected_error: injectedError,
    preseal_artifacts_planned: presealArtifacts.length,
    preseal_artifacts_written: virtualArtifacts.size,
    terminal_builder_calls: terminalBuilderCalls,
    terminal_bearing_artifacts: terminalBearingArtifacts.length,
    terminal_state_transitions: lifecycle.terminal_state_transitions,
    canonical_terminal_seal_written: false,
    filesystem_writes_performed: false,
  };
}

function emit(report) {
  process.stdout.write(`${JSON.stringify(report)}\n`);
}

function preservePrewriteApplyFailure(error) {
  const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${crypto.randomUUID().slice(0, 8)}`;
  const errorMessage = error instanceof Error ? error.message : String(error);
  const backupRootExistedAtFailure = fs.existsSync(BACKUP_ROOT);
  const evidenceRootExistedBefore = fs.existsSync(EVIDENCE_ROOT);
  fs.mkdirSync(EVIDENCE_ROOT, { recursive: true });
  const evidenceRootCreatedDuringFailure = !evidenceRootExistedBefore && fs.existsSync(EVIDENCE_ROOT);
  assertCanonicalDirectory(EVIDENCE_ROOT);
  const failure = {
    schema: "donggrol.p1_9500_step00_prewrite_failure.v1",
    approval: APPROVAL,
    mode: "apply",
    status: "failed-closed-prewrite",
    attempt_id: attemptId,
    completed_at_utc: new Date().toISOString(),
    expected_status_sha256: expectedStatusSha256,
    expected_authority_sha256: expectedAuthoritySha256,
    product_writes_performed: false,
    e_backup_writes_performed: false,
    evidence_writes_performed: true,
    root_state: {
      backup_root_existed_at_failure: backupRootExistedAtFailure,
      backup_root_created_during_failure: false,
      evidence_root_existed_before: evidenceRootExistedBefore,
      evidence_root_created_during_failure: evidenceRootCreatedDuringFailure,
    },
    recovery: null,
    error: errorMessage,
  };
  const evidenceDir = path.join(EVIDENCE_ROOT, attemptId);
  ensureDirectChild(EVIDENCE_ROOT, evidenceDir);
  fs.mkdirSync(evidenceDir, { recursive: false });
  writeVerified(path.join(evidenceDir, "failure.json"), jsonBuffer(failure));
  process.exitCode = 1;
  return failure;
}

function reportAttemptHandlerFailure(error, context) {
  const errorMessage = error instanceof Error ? error.message : String(error);
  process.exitCode = 1;
  return {
    ...context.base_report,
    status: "failed-closed-committed",
    completed_at_utc: new Date().toISOString(),
    writes_performed: true,
    recovery: {
      attempt_id: context.attempt_id,
      backup_dir: context.backup_dir,
      evidence_dir: context.evidence_dir,
      copied_files: context.copied.length,
      copied_bytes: context.copied.reduce((sum, row) => sum + row.bytes, 0),
      terminal_seal_write_started: context.terminal_lifecycle.terminal_seal_write_started,
      terminal_seal_readback_verified: context.terminal_lifecycle.terminal_seal_readback_verified,
      terminal_state_transitions: context.terminal_lifecycle.terminal_state_transitions,
      failure_evidence_persisted: false,
    },
    error: `attempt_failure_handler_failed:${errorMessage}`,
  };
}

function run() {
  if (finalPresealSelfTest) {
    return runFinalPresealFailureSelfTest();
  }
  const startedAt = new Date().toISOString();
  const collected = collectAuthority();
  const selected = selectedBackupRows(collected.authority);
  if (!fs.existsSync("E:\\")) throw new Error("e_drive_unavailable");
  const capacityPlan = driveCapacity("E:\\");
  const requiredFreeBytes = selected.bytes + MIN_FREE_BUFFER_BYTES;
  const baseReport = {
    schema: "donggrol.p1_9500_step00_authority_freeze.v1",
    approval: APPROVAL,
    mode: selfTest ? "self-test" : apply ? "apply" : "plan",
    status: selfTest ? "self-test-passed" : apply ? "applying" : "planned",
    started_at_utc: startedAt,
    completed_at_utc: null,
    writes_performed: false,
    authority_sha256: collected.authority_sha256,
    status_sha256: collected.authority.repo.git_state.expanded.raw_sha256,
    required_apply_flags: ["--apply", CONFIRM, `${EXPECT_STATUS_PREFIX}<plan status_sha256>`, `${EXPECT_AUTHORITY_PREFIX}<plan authority_sha256>`],
    backup_selection: { files: selected.files, bytes: selected.bytes, projection_sha256: selected.projection_sha256 },
    backup_capacity: {
      e_drive_free_bytes: capacityPlan.free_bytes,
      minimum_buffer_bytes: MIN_FREE_BUFFER_BYTES,
      required_free_bytes: requiredFreeBytes,
      sufficient: capacityPlan.free_bytes >= requiredFreeBytes,
    },
    authority: collected.authority,
    recovery: null,
    error: null,
  };
  if (!apply) {
    baseReport.completed_at_utc = new Date().toISOString();
    return baseReport;
  }
  if (expectedStatusSha256 !== baseReport.status_sha256) throw new Error(`status_plan_drift:${expectedStatusSha256}:${baseReport.status_sha256}`);
  if (expectedAuthoritySha256 !== baseReport.authority_sha256) throw new Error(`authority_plan_drift:${expectedAuthoritySha256}:${baseReport.authority_sha256}`);
  if (capacityPlan.free_bytes < requiredFreeBytes) throw new Error(`insufficient_e_drive_capacity:${capacityPlan.free_bytes}:${requiredFreeBytes}`);
  const backupRootExistedBefore = fs.existsSync(BACKUP_ROOT);
  const evidenceRootExistedBefore = fs.existsSync(EVIDENCE_ROOT);
  const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${crypto.randomUUID().slice(0, 8)}`;
  const backupDir = path.join(BACKUP_ROOT, attemptId);
  const evidenceDir = path.join(EVIDENCE_ROOT, attemptId);
  const manifestPath = path.join(backupDir, "prechange-manifest.json");
  const evidenceManifestPath = path.join(evidenceDir, "backup-manifest.json");
  const backupPreterminalPath = path.join(backupDir, "result.candidate.json");
  const evidencePreterminalPath = path.join(evidenceDir, "authority-freeze.candidate.json");
  const terminalSealPath = path.join(evidenceDir, "authority-freeze.json");
  ensureDirectChild(BACKUP_ROOT, backupDir);
  ensureDirectChild(EVIDENCE_ROOT, evidenceDir);
  if (fs.existsSync(backupDir) || fs.existsSync(evidenceDir)) throw new Error(`attempt_collision:${attemptId}`);
  const capacityBefore = driveCapacity("E:\\");
  const copied = [];
  let backupRootCreatedDuringAttempt = false;
  let evidenceRootCreatedDuringAttempt = false;
  const terminalLifecycle = {
    status: PRETERMINAL_STATUS,
    terminal_seal_write_started: false,
    terminal_seal_readback_verified: false,
    terminal_state_transitions: 0,
  };
  activeApplyAttempt = {
    base_report: baseReport,
    attempt_id: attemptId,
    backup_dir: backupDir,
    evidence_dir: evidenceDir,
    copied,
    terminal_lifecycle: terminalLifecycle,
  };
  try {
    fs.mkdirSync(BACKUP_ROOT, { recursive: true });
    backupRootCreatedDuringAttempt = !backupRootExistedBefore && fs.existsSync(BACKUP_ROOT);
    fs.mkdirSync(EVIDENCE_ROOT, { recursive: true });
    evidenceRootCreatedDuringAttempt = !evidenceRootExistedBefore && fs.existsSync(EVIDENCE_ROOT);
    assertCanonicalDirectory(BACKUP_ROOT);
    assertCanonicalDirectory(EVIDENCE_ROOT);
    fs.mkdirSync(backupDir, { recursive: false });
    fs.mkdirSync(evidenceDir, { recursive: false });
    process.stderr.write(`[p1-9500-step00] attempt=${attemptId} files=${selected.files} bytes=${selected.bytes}\n`);
    for (let index = 0; index < selected.rows.length; index += 1) {
      const row = selected.rows[index];
      const source = resolveRepoPath(row.path);
      const current = fileRow(row.path);
      if (current.bytes !== row.bytes || current.sha256 !== row.sha256) throw new Error(`source_drift_before_copy:${row.path}`);
      const backup = resolveBackupFile(backupDir, row.path);
      fs.mkdirSync(path.dirname(backup), { recursive: true });
      if (fs.existsSync(backup)) throw new Error(`backup_target_collision:${backup}`);
      fs.copyFileSync(source, backup, fs.constants.COPYFILE_EXCL);
      const backupBytes = fs.readFileSync(backup);
      const backupHash = sha(backupBytes);
      if (backupBytes.length !== row.bytes || backupHash !== row.sha256) throw new Error(`backup_readback_mismatch:${row.path}`);
      copied.push({ ...row, backup });
      if ((index + 1) % 100 === 0 || index + 1 === selected.rows.length) {
        process.stderr.write(`[p1-9500-step00] copied=${index + 1}/${selected.rows.length}\n`);
      }
    }
    const post = collectAuthority();
    if (post.authority.repo.git_state.expanded.raw_sha256 !== baseReport.status_sha256) {
      throw new Error(`postcopy_status_drift:${baseReport.status_sha256}:${post.authority.repo.git_state.expanded.raw_sha256}`);
    }
    if (post.authority_sha256 !== baseReport.authority_sha256) {
      throw new Error(`postcopy_authority_drift:${baseReport.authority_sha256}:${post.authority_sha256}`);
    }
    const capacityAfter = driveCapacity("E:\\");
    const manifest = {
      schema: "donggrol.p1_9500_step00_backup_manifest.v1",
      approval: APPROVAL,
      attempt_id: attemptId,
      created_at_utc: new Date().toISOString(),
      source_root: ROOT,
      backup_root: backupDir,
      source_authority_sha256: baseReport.authority_sha256,
      source_status_sha256: baseReport.status_sha256,
      targets: copied,
      files: copied.length,
      logical_bytes: copied.reduce((sum, row) => sum + row.bytes, 0),
      target_projection_sha256: shaJson(copied.map(({ path: relativePath, bytes, sha256 }) => ({ path: relativePath, bytes, sha256 }))),
    };
    const manifestBytes = jsonBuffer(manifest);
    const preterminalReport = {
      ...baseReport,
      attempt_id: attemptId,
      status: PRETERMINAL_STATUS,
      preterminal_at_utc: new Date().toISOString(),
      writes_performed: true,
      recovery: {
        attempt_id: attemptId,
        backup_dir: backupDir,
        evidence_dir: evidenceDir,
        manifest_path: manifestPath,
        manifest_sha256: sha(manifestBytes),
        backup_manifest_mirror_path: evidenceManifestPath,
        backup_preterminal_report_path: backupPreterminalPath,
        evidence_preterminal_report_path: evidencePreterminalPath,
        canonical_terminal_seal_path: terminalSealPath,
        files: manifest.files,
        logical_bytes: manifest.logical_bytes,
        backup_root_existed_before: backupRootExistedBefore,
        backup_root_created_during_attempt: backupRootCreatedDuringAttempt,
        evidence_root_existed_before: evidenceRootExistedBefore,
        evidence_root_created_during_attempt: evidenceRootCreatedDuringAttempt,
        e_drive_free_before_bytes: capacityBefore.free_bytes,
        e_drive_free_after_copy_phase_bytes: capacityAfter.free_bytes,
        copy_phase_observed_consumed_bytes: capacityBefore.free_bytes - capacityAfter.free_bytes,
      },
    };
    const preterminalBytes = jsonBuffer(preterminalReport);
    const presealArtifacts = [
      { label: "backup-manifest-primary", path: manifestPath, bytes: manifestBytes },
      { label: "backup-manifest-mirror", path: evidenceManifestPath, bytes: manifestBytes },
      { label: "preterminal-report-backup", path: backupPreterminalPath, bytes: preterminalBytes },
      { label: "preterminal-report-evidence", path: evidencePreterminalPath, bytes: preterminalBytes },
    ];
    const sealed = writeCanonicalTerminalSealLast({
      presealArtifacts,
      terminalPath: terminalSealPath,
      lifecycle: terminalLifecycle,
      buildTerminalSeal: () => ({
        ...preterminalReport,
        status: TERMINAL_STATUS,
        completed_at_utc: new Date().toISOString(),
        terminal_seal: {
          canonical: true,
          written_last: true,
          path: terminalSealPath,
          write_order: presealArtifacts.length + 1,
          manifest_sha256: sha(manifestBytes),
          preterminal_report_sha256: sha(preterminalBytes),
          preseal_artifacts: presealArtifacts.map((artifact, index) => ({
            order: index + 1,
            label: artifact.label,
            path: artifact.path,
            sha256: sha(artifact.bytes),
          })),
        },
      }),
    });
    return sealed.terminal_seal;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    if (terminalLifecycle.terminal_seal_write_started) {
      process.exitCode = 1;
      return {
        ...baseReport,
        status: "failed-closed-committed",
        completed_at_utc: new Date().toISOString(),
        writes_performed: true,
        recovery: {
          attempt_id: attemptId,
          backup_dir: backupDir,
          evidence_dir: evidenceDir,
          copied_files: copied.length,
          copied_bytes: copied.reduce((sum, row) => sum + row.bytes, 0),
          canonical_terminal_seal_path: terminalSealPath,
          terminal_seal_write_started: terminalLifecycle.terminal_seal_write_started,
          terminal_seal_readback_verified: terminalLifecycle.terminal_seal_readback_verified,
          terminal_state_transitions: terminalLifecycle.terminal_state_transitions,
        },
        error: errorMessage,
      };
    }
    fs.mkdirSync(backupDir, { recursive: true });
    fs.mkdirSync(evidenceDir, { recursive: true });
    const partialTargets = copied.map(({ path: relativePath, bytes, sha256, backup }) => ({ path: relativePath, bytes, sha256, backup }));
    const partialManifest = {
      schema: "donggrol.p1_9500_step00_partial_backup_manifest.v1",
      approval: APPROVAL,
      attempt_id: attemptId,
      status: "failed-closed-committed",
      created_at_utc: new Date().toISOString(),
      source_root: ROOT,
      backup_root: backupDir,
      source_authority_sha256: baseReport.authority_sha256,
      source_status_sha256: baseReport.status_sha256,
      error: errorMessage,
      targets: partialTargets,
      files: partialTargets.length,
      logical_bytes: partialTargets.reduce((sum, row) => sum + row.bytes, 0),
      target_projection_sha256: shaJson(partialTargets.map(({ path: relativePath, bytes, sha256 }) => ({ path: relativePath, bytes, sha256 }))),
    };
    const partialManifestBytes = jsonBuffer(partialManifest);
    const partialManifestSha256 = sha(partialManifestBytes);
    const failure = {
      ...baseReport,
      status: "failed-closed-committed",
      completed_at_utc: new Date().toISOString(),
      writes_performed: true,
      recovery: {
        attempt_id: attemptId,
        backup_dir: backupDir,
        evidence_dir: evidenceDir,
        copied_files: copied.length,
        copied_bytes: copied.reduce((sum, row) => sum + row.bytes, 0),
        partial_manifest_sha256: partialManifestSha256,
        backup_root_existed_before: backupRootExistedBefore,
        backup_root_created_during_attempt: backupRootCreatedDuringAttempt,
        evidence_root_existed_before: evidenceRootExistedBefore,
        evidence_root_created_during_attempt: evidenceRootCreatedDuringAttempt,
      },
      error: errorMessage,
    };
    const failureBytes = jsonBuffer(failure);
    const evidenceFailure = path.join(evidenceDir, "failure.json");
    const backupFailure = path.join(backupDir, "failure.json");
    const evidencePartialManifest = path.join(evidenceDir, "partial-backup-manifest.json");
    const backupPartialManifest = path.join(backupDir, "partial-backup-manifest.json");
    if (!fs.existsSync(evidencePartialManifest)) writeVerified(evidencePartialManifest, partialManifestBytes);
    if (!fs.existsSync(backupPartialManifest)) writeVerified(backupPartialManifest, partialManifestBytes);
    if (!fs.existsSync(evidenceFailure)) writeVerified(evidenceFailure, failureBytes);
    if (!fs.existsSync(backupFailure)) writeVerified(backupFailure, failureBytes);
    process.exitCode = 1;
    return failure;
  }
}

let outputReport;
try {
  outputReport = run();
} catch (error) {
  if (!apply) throw error;
  outputReport = activeApplyAttempt ? reportAttemptHandlerFailure(error, activeApplyAttempt) : preservePrewriteApplyFailure(error);
}
emit(outputReport);
