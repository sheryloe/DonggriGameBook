import { access, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { accountableIdentity } from "./part1-accountable-identity.mjs";
import {
  evaluateManualSessionChallengeAssetBinding,
  evaluateManualSessionChallengeEvidence,
} from "./part1-manual-session-challenge.mjs";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");

const consolePath = "docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.json";
const challengePath = "docs/ops/PART1_MANUAL_SESSION_CHALLENGE.json";
const assetManifestPath = "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json";
const scorecardPath = "docs/ops/PART1_950_SCORECARD_AUDIT.json";
const targetExportPath = "docs/ops/PART1_MOBILE_TOSS_CAPTURE_EXPORT.json";
const statusJsonPath = "docs/ops/PART1_MOBILE_TOSS_CAPTURE_IMPORTER_STATUS.json";
const statusMdPath = "docs/ops/PART1_MOBILE_TOSS_CAPTURE_IMPORTER_STATUS.md";
const defaultDownloadName = "PART1_MOBILE_TOSS_CAPTURE_EXPORT.json";
const numberedDownloadNames = Array.from({ length: 5 }, (_, index) =>
  `PART1_MOBILE_TOSS_CAPTURE_EXPORT (${index + 1}).json`,
);
const minViewport = 360;
const maxViewport = 430;
const minScore = 90;
const minElapsedSeconds = 180;

function parseArgs(argv) {
  const args = {
    input: "",
    dryRun: false,
    confirmRealCapture: false,
    replaceExisting: false,
    selfTest: "",
  };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--input") args.input = argv[++index] ?? "";
    else if (token === "--dry-run") args.dryRun = true;
    else if (token === "--confirm-real-capture") args.confirmRealCapture = true;
    else if (token === "--replace-existing") args.replaceExisting = true;
    else if (token === "--self-test-valid") args.selfTest = "valid";
    else if (token === "--self-test-missing-confirm") args.selfTest = "missing-confirm";
    else if (token === "--self-test-false-go") args.selfTest = "false-go";
    else if (token === "--self-test-stale-challenge") args.selfTest = "stale-challenge";
    else if (token === "--self-test-short-session") args.selfTest = "short-session";
    else if (token === "--self-test-low-score") args.selfTest = "low-score";
    else if (token === "--self-test-asset-unbound") args.selfTest = "asset-unbound";
    else if (token === "--self-test-thin-notes") args.selfTest = "thin-notes";
    else if (token === "--self-test-generic-notes") args.selfTest = "generic-notes";
    else if (token === "--self-test-duplicate-notes") args.selfTest = "duplicate-notes";
    else if (token === "--self-test-similar-notes") args.selfTest = "similar-notes";
    else if (token === "--self-test-invalid-hash") args.selfTest = "invalid-hash";
    else if (token === "--self-test-ambiguous-download") args.selfTest = "ambiguous-download";
    else if (token === "--self-test-target-overwrite") args.selfTest = "target-overwrite";
    else if (token === "--self-test-placeholder-operator") args.selfTest = "placeholder-operator";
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

function trim(value) {
  return String(value ?? "").trim();
}

function isSha256(value) {
  return /^[a-f0-9]{64}$/iu.test(trim(value));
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
  if (!args.confirmRealCapture) return [];
  if (candidateInspection.ambiguous) {
    return [
      `multiple default Mobile/Toss export download candidates found (${candidateInspection.present_count}); pass --input with the exact intended file`,
    ];
  }
  if (!candidateInspection.canonical_present && candidateInspection.numbered_present) {
    return ["canonical Mobile/Toss export filename is missing but numbered browser download exists; pass --input with the numbered file"];
  }
  return [];
}

function parseTime(value) {
  const time = Date.parse(trim(value));
  return Number.isFinite(time) ? time : null;
}

function secondsBetween(start, end) {
  const startMs = parseTime(start);
  const endMs = parseTime(end);
  if (startMs === null || endMs === null) return null;
  return Math.round((endMs - startMs) / 1000);
}

function numberInRange(value, min, max) {
  const number = Number(value);
  return Number.isFinite(number) && number >= min && number <= max;
}

function noteLongEnough(value, min = 12) {
  return trim(value).length >= min;
}

const genericNoteKeys = new Set([
  "ok",
  "good",
  "sounds good",
  "fine",
  "nice",
  "keep",
  "pass",
  "clear",
  "observed",
  "works",
  "\uC88B\uC74C",
  "\uC88B\uB2E4",
  "\uAD1C\uCC2E\uC74C",
  "\uAD1C\uCC2E\uB2E4",
  "\uD1B5\uACFC",
  "\uC624\uCF00\uC774",
]);
const noteSignalPattern =
  /(?:\b(tap|touch|route|back|scroll|audio|unlock|bgm|tts|mobile|phone|viewport|challenge|screenshot|video|hash|webview|toss|text|overlay|session|minutes|physical)\b|\uD130\uCE58|\uD0ED|\uB4A4\uB85C|\uC2A4\uD06C\uB864|\uC624\uB514\uC624|\uD574\uC81C|\uBAA8\uBC14\uC77C|\uD734\uB300\uD3F0|\uD654\uBA74|\uCC4C\uB9B0\uC9C0|\uC2A4\uD06C\uB9B0\uC0F7|\uC601\uC0C1|\uD574\uC2DC|\uC6F9\uBDF0|\uD1A0\uC2A4|\uD14D\uC2A4\uD2B8|\uC624\uBC84\uB808\uC774|\uC138\uC158)/iu;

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

function noteFields(mobile) {
  return [
    { name: "touch_response_notes", value: mobile?.touch_response_notes },
    { name: "first_three_minute_notes", value: mobile?.first_three_minute_notes },
    { name: "mobile.notes", value: mobile?.notes },
  ];
}

function duplicateNoteFields(fields) {
  const counts = new Map();
  for (const field of fields) {
    const key = noteKey(field.value);
    if (!key) continue;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return fields.filter((field) => counts.get(noteKey(field.value)) > 1).map((field) => field.name);
}

const noteSimilarityIgnoredTokens = new Set([
  "row",
  "rows",
  "slot",
  "slots",
  "field",
  "fields",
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

function similarNoteFields(fields) {
  const items = fields.map((field) => ({
    id: field.name,
    tokens: meaningfulNoteTokens(field.value),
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

function scorecardItem(scorecard, id) {
  return (scorecard?.items ?? []).find((item) => item.id === id) ?? {};
}

function exportToManualEvidence(exportData, challenge) {
  const mobile = exportData?.mobile ?? {};
  const transcript = trim(mobile.visible_text_transcript);
  const noteText = [mobile.touch_response_notes, mobile.first_three_minute_notes, mobile.notes].map(trim).filter(Boolean).join("\n");
  const challengePhrase = trim(exportData?.challenge_phrase);
  const nonce = challengePhrase.startsWith("DGB-P1-") ? challengePhrase.slice("DGB-P1-".length) : "";
  return {
    public_test_ready: exportData?.ready_for_manual_import === true,
    manual_session_challenge: {
      challenge_packet: challengePath,
      challenge_nonce: nonce,
      challenge_phrase: challengePhrase,
      challenge_source_hash: trim(exportData?.challenge_source_hash),
      operator_ack: mobile.operator_visual_ack === true,
      visible_in_screenshot_or_video: mobile.challenge_phrase_visible === true,
      mobile_capture_note: [transcript, noteText].filter(Boolean).join("\n"),
    },
    mobile: {
      screenshot_sha256: trim(mobile.screenshot_sha256).toLowerCase(),
      video_sha256: trim(mobile.video_sha256).toLowerCase(),
      notes: [transcript, noteText, challenge?.challenge_phrase].filter(Boolean).join("\n"),
    },
  };
}

function buildSyntheticAssetManifest(challenge, bound = true, hash = "a".repeat(64)) {
  return {
    schema: "donggrol.part1.manual_evidence_asset_manifest.v1",
    public_go_allowed: false,
    ready_for_manual_003_hash_entry: bound,
    screenshot_count: bound ? 1 : 0,
    video_count: 0,
    asset_count: bound ? 1 : 0,
    files: bound
      ? [
          {
            file: "docs/ops/manual-evidence-assets/self-test.png",
            kind: "screenshot",
            sha256: hash,
            proof_sidecar: "docs/ops/manual-evidence-assets/self-test.png.proof.json",
            challenge_phrase_visible: true,
            operator_visual_ack: true,
            visible_text_transcript: `Self-test capture shows ${challenge.challenge_phrase} on the phone screen.`,
          },
        ]
      : [],
  };
}

function buildFixture({ consoleData, challenge, mode }) {
  const hash = mode === "invalid-hash" ? "not-a-sha" : "a".repeat(64);
  const phrase = mode === "stale-challenge" ? "DGB-P1-STALE0000000000" : challenge.challenge_phrase;
  const sourceHash = mode === "stale-challenge" ? "b".repeat(64) : challenge.challenge_source_hash;
  const completedAt = mode === "short-session" ? "2099-01-01T00:11:00.000Z" : "2099-01-01T00:13:15.000Z";
  const elapsed = secondsBetween("2099-01-01T00:10:00.000Z", completedAt);
  const thin = mode === "thin-notes";
  const generic = mode === "generic-notes";
  const duplicate = mode === "duplicate-notes";
  const similar = mode === "similar-notes";
  const duplicateNote = "same physical mobile tap scroll audio unlock viewport challenge hash binding note copied";
  const similarNote = "Physical mobile tap scroll audio unlock viewport";
  return {
    schema: "donggrol.part1.mobile_toss_capture_export.v1",
    source_console: consoleData.json_path ?? consolePath,
    source_challenge: challengePath,
    challenge_phrase: phrase,
    challenge_source_hash: sourceHash,
    asset_manifest: assetManifestPath,
    target_filled_evidence_path: "docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json",
    exported_at: "2099-01-01T00:14:00.000Z",
    mobile: {
      operator: mode === "placeholder-operator" ? "self-test" : "Hyunwoo Kim",
      device_model: "self-test phone",
      os_browser: "self-test browser",
      webview_shell: "Toss-like WebView self-test",
      viewport_width: 390,
      test_started_at: "2099-01-01T00:10:00.000Z",
      audio_unlock_observed_at: "2099-01-01T00:10:10.000Z",
      first_three_minute_completed_at: completedAt,
      first_three_minute_elapsed_seconds: elapsed,
      first_three_minute_score: mode === "low-score" ? 88 : 94,
      back_behavior_result: "pass",
      scroll_result: "pass",
      audio_unlock_result: "pass",
      challenge_phrase_visible: true,
      operator_visual_ack: true,
      visible_text_transcript: `The phone capture visibly contains ${phrase} at the top of the game screen.`,
      evidence_asset_file: "docs/ops/manual-evidence-assets/self-test.png",
      screenshot_sha256: hash,
      video_sha256: "",
      touch_response_notes: thin || generic ? "ok" : duplicate ? duplicateNote : similar ? `${similarNote} one` : "Tap response, route choice, back guard, and scroll movement were observed on the physical phone.",
      first_three_minute_notes: thin
        ? "ok"
        : generic
          ? "sounds good"
          : duplicate
            ? duplicateNote
            : similar
              ? `${similarNote} two`
        : "The first three minutes completed with readable text, audible BGM/TTS, no blocking overlay, and stable interaction.",
      notes: thin
        ? "ok"
        : generic
          ? "pass"
          : duplicate
            ? duplicateNote
            : similar
              ? `${similarNote} three`
        : `Physical mobile session observed challenge ${phrase}, audio unlock after tap, safe back behavior, smooth scroll, and screenshot hash binding.`,
      public_test_decision: "go",
    },
    concrete_note_fields: thin || generic ? 0 : 3,
    duplicate_note_fields: duplicate ? 3 : 0,
    similar_note_fields: similar ? 3 : 0,
    note_quality_guard_pass: !(thin || generic || duplicate || similar),
    accountable_identity_guard_pass: mode !== "placeholder-operator",
    ready_for_manual_import: true,
    physical_toss_proven: mode === "false-go",
    public_go_allowed: mode === "false-go",
    manual_score_autofill_allowed: mode === "false-go",
    use_as_proof: mode === "false-go",
    template_only: false,
    writes_filled_evidence: mode === "false-go",
    writes_asset_sidecar: mode === "false-go",
  };
}

function validateExport({ exportData, consoleData, challenge, assetManifest, scorecard }) {
  const errors = [];
  const warnings = [];
  const mobile = exportData?.mobile ?? {};
  const elapsed = secondsBetween(mobile.test_started_at, mobile.first_three_minute_completed_at);
  const reportedElapsed = Number(mobile.first_three_minute_elapsed_seconds);
  const exportedAt = parseTime(exportData?.exported_at);
  const startAt = parseTime(mobile.test_started_at);
  const audioAt = parseTime(mobile.audio_unlock_observed_at);
  const completedAt = parseTime(mobile.first_three_minute_completed_at);
  const screenshotHash = trim(mobile.screenshot_sha256).toLowerCase();
  const videoHash = trim(mobile.video_sha256).toLowerCase();
  const hashes = [screenshotHash, videoHash].filter(Boolean);
  const validHashes = hashes.filter(isSha256);
  const manualEvidence = exportToManualEvidence(exportData, challenge);
  const challengeBinding = evaluateManualSessionChallengeEvidence(manualEvidence, challenge, { requireChallenge: true });
  const assetBinding = evaluateManualSessionChallengeAssetBinding(manualEvidence, assetManifest, challenge, {
    requireAssetBinding: true,
  });
  const scorecard95017 = scorecardItem(scorecard, "950-17");
  const scorecard95020 = scorecardItem(scorecard, "950-20");
  const fields = noteFields(mobile);
  const thinNoteFields = fields
    .filter((field) => trim(field.value).length < 24 || noteWordCount(field.value) < 5)
    .map((field) => field.name);
  const genericNoteFields = fields.filter((field) => genericNoteKeys.has(noteKey(field.value))).map((field) => field.name);
  const lowSignalNoteFields = fields.filter((field) => !noteSignalPattern.test(String(field.value ?? ""))).map((field) => field.name);
  const repeatedNoteFields = duplicateNoteFields(fields);
  const similarFields = similarNoteFields(fields);

  if (exportData?.schema !== "donggrol.part1.mobile_toss_capture_export.v1") {
    errors.push(`invalid schema: ${exportData?.schema ?? "missing"}`);
  }
  if (exportData?.source_console !== consolePath) errors.push(`source_console must be ${consolePath}`);
  if (consoleData?.schema !== "donggrol.part1.mobile_toss_capture_console.v1") errors.push("current Mobile/Toss capture console is missing or invalid");
  if (challenge?.schema !== "donggrol.part1.manual_session_challenge.v1") errors.push("current manual session challenge is missing or invalid");
  if (consoleData?.challenge_phrase !== challenge?.challenge_phrase) errors.push("current console challenge does not match current challenge packet");
  if (exportData?.source_challenge !== challengePath) errors.push(`source_challenge must be ${challengePath}`);
  if (exportData?.challenge_phrase !== challenge?.challenge_phrase) errors.push("export challenge phrase does not match current challenge");
  if (exportData?.challenge_source_hash !== challenge?.challenge_source_hash) errors.push("export challenge source hash does not match current challenge");
  if (exportData?.asset_manifest !== assetManifestPath) errors.push(`asset_manifest must be ${assetManifestPath}`);
  if (exportData?.target_filled_evidence_path !== "docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json") {
    errors.push("target_filled_evidence_path must point to docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json");
  }
  if (exportData?.template_only !== false) errors.push("operator export must have template_only=false");
  if (exportData?.ready_for_manual_import !== true) errors.push("operator export must explicitly be ready_for_manual_import=true");
  if (exportData?.physical_toss_proven !== false) errors.push("operator export must not claim physical_toss_proven by itself");
  if (exportData?.public_go_allowed !== false) errors.push("operator export must keep public_go_allowed=false");
  if (exportData?.app_go_allowed === true) errors.push("operator export must not claim app_go_allowed=true");
  if (exportData?.release_go_allowed === true) errors.push("operator export must not claim release_go_allowed=true");
  if (exportData?.manual_score_autofill_allowed !== false) errors.push("operator export must keep manual_score_autofill_allowed=false");
  if (exportData?.use_as_proof !== false) errors.push("operator export must keep use_as_proof=false until filled evidence import");
  if (exportData?.writes_filled_evidence !== false) errors.push("operator export must not write filled evidence");
  if (exportData?.writes_asset_sidecar !== false) errors.push("operator export must not write asset sidecars");

  const operator = trim(mobile.operator);
  if (!operator) errors.push("mobile.operator is required");
  if (operator && !accountableIdentity(operator)) errors.push("mobile.operator must be an accountable non-placeholder identity");
  if (!trim(mobile.device_model)) errors.push("mobile.device_model is required");
  if (!trim(mobile.os_browser)) errors.push("mobile.os_browser is required");
  if (!trim(mobile.webview_shell)) errors.push("mobile.webview_shell is required");
  if (!numberInRange(mobile.viewport_width, minViewport, maxViewport)) {
    errors.push(`viewport_width must be ${minViewport}-${maxViewport}: ${mobile.viewport_width ?? "missing"}`);
  }
  if (!numberInRange(mobile.first_three_minute_score, minScore, 100)) {
    errors.push(`first_three_minute_score must be ${minScore}-100: ${mobile.first_three_minute_score ?? "missing"}`);
  }
  if (startAt === null) errors.push("test_started_at must be a parseable timestamp");
  if (audioAt === null) errors.push("audio_unlock_observed_at must be a parseable timestamp");
  if (completedAt === null) errors.push("first_three_minute_completed_at must be a parseable timestamp");
  if (exportedAt === null) errors.push("exported_at must be a parseable timestamp");
  if (startAt !== null && audioAt !== null && audioAt < startAt) errors.push("audio unlock timestamp must be after test start");
  if (startAt !== null && completedAt !== null && completedAt < startAt) errors.push("first-three-minute completion must be after test start");
  if (completedAt !== null && exportedAt !== null && exportedAt < completedAt) errors.push("exported_at must be after completion timestamp");
  if (elapsed === null || elapsed < minElapsedSeconds) errors.push(`physical session must be at least ${minElapsedSeconds}s: ${elapsed ?? "pending"}`);
  if (Number.isFinite(reportedElapsed) && elapsed !== null && Math.abs(reportedElapsed - elapsed) > 2) {
    errors.push(`reported elapsed does not match timestamps: reported=${reportedElapsed}, computed=${elapsed}`);
  }
  if (mobile.back_behavior_result !== "pass") errors.push("back_behavior_result must be pass");
  if (mobile.scroll_result !== "pass") errors.push("scroll_result must be pass");
  if (mobile.audio_unlock_result !== "pass") errors.push("audio_unlock_result must be pass");
  if (mobile.challenge_phrase_visible !== true) errors.push("challenge_phrase_visible must be true");
  if (mobile.operator_visual_ack !== true) errors.push("operator_visual_ack must be true");
  if (!trim(mobile.visible_text_transcript).includes(challenge?.challenge_phrase ?? "")) {
    errors.push("visible_text_transcript must include the current challenge phrase");
  }
  if (!noteLongEnough(mobile.touch_response_notes, 24)) errors.push("touch_response_notes must be concrete");
  if (!noteLongEnough(mobile.first_three_minute_notes, 24)) errors.push("first_three_minute_notes must be concrete");
  if (!noteLongEnough(mobile.notes, 24)) errors.push("mobile.notes must be concrete");
  if (thinNoteFields.length > 0) errors.push(`mobile note fields must be at least 24 characters with 5 words: ${thinNoteFields.join(",")}`);
  if (genericNoteFields.length > 0) errors.push(`mobile note fields must not be generic: ${genericNoteFields.join(",")}`);
  if (lowSignalNoteFields.length > 0) errors.push(`mobile note fields must mention physical mobile/Toss observation substance: ${lowSignalNoteFields.join(",")}`);
  if (repeatedNoteFields.length > 0) errors.push(`mobile note fields must be distinct: ${repeatedNoteFields.join(",")}`);
  if (similarFields.length > 0) errors.push(`mobile note fields must not be near-duplicates with tiny row/order changes: ${similarFields.join(",")}`);
  if (exportData?.note_quality_guard_pass !== true) errors.push("note_quality_guard_pass must be true");
  if (exportData?.accountable_identity_guard_pass !== true) errors.push("accountable_identity_guard_pass must be true");
  if (Number(exportData?.concrete_note_fields ?? 0) !== 3) errors.push("concrete_note_fields must be 3");
  if (Number(exportData?.duplicate_note_fields ?? 0) !== 0) errors.push("duplicate_note_fields must be 0");
  if (Number(exportData?.similar_note_fields ?? 0) !== 0) errors.push("similar_note_fields must be 0");
  if (mobile.public_test_decision !== "go") errors.push("public_test_decision must be go");
  if (hashes.length === 0) errors.push("screenshot_sha256 or video_sha256 is required");
  if (hashes.length > validHashes.length) errors.push("screenshot/video SHA-256 fields must be valid 64-hex values");
  if (!challengeBinding.pass) errors.push(...challengeBinding.blockers.map((item) => `challenge binding: ${item}`));
  if (!assetBinding.pass) errors.push(...assetBinding.blockers.map((item) => `asset binding: ${item}`));
  if (scorecard95017.status !== "pending_manual" || scorecard95017.floor_proven === true) {
    warnings.push("950-17 should stay pending until filled manual evidence import updates MANUAL-003");
  }
  if (scorecard95020.status !== "pending_manual" || scorecard95020.floor_proven === true) {
    warnings.push("950-20 should stay pending until final completion evidence is imported");
  }

  return {
    pass: errors.length === 0,
    errors,
    warnings,
    challengeBinding,
    assetBinding,
    metrics: {
      viewport_width: Number(mobile.viewport_width ?? 0) || null,
      first_three_minute_score: Number(mobile.first_three_minute_score ?? 0) || null,
      first_three_minute_elapsed_seconds: elapsed,
      reported_elapsed_seconds: Number.isFinite(reportedElapsed) ? reportedElapsed : null,
      hash_count: hashes.length,
      valid_hash_count: validHashes.length,
      asset_manifest_file_count: Array.isArray(assetManifest?.files) ? assetManifest.files.length : 0,
      matched_asset_file_count: assetBinding.matched_file_count ?? 0,
      phrase_bound_file_count: assetBinding.phrase_bound_file_count ?? 0,
      notes_concrete:
        noteLongEnough(mobile.touch_response_notes, 24) &&
        noteLongEnough(mobile.first_three_minute_notes, 24) &&
        noteLongEnough(mobile.notes, 24),
      thin_note_fields: thinNoteFields.length,
      generic_note_fields: genericNoteFields.length,
      low_signal_note_fields: lowSignalNoteFields.length,
      repeated_note_fields: repeatedNoteFields.length,
      similar_note_fields: similarFields.length,
      note_quality_guard_pass: exportData?.note_quality_guard_pass === true,
      accountable_identity_guard_pass: exportData?.accountable_identity_guard_pass === true,
      concrete_note_fields: Number(exportData?.concrete_note_fields ?? 0),
      duplicate_note_fields: Number(exportData?.duplicate_note_fields ?? 0),
      similar_note_fields_reported: Number(exportData?.similar_note_fields ?? 0),
    },
  };
}

function renderMarkdown(report) {
  return [
    "# Part 1 Mobile/Toss Capture Export Importer Status",
    "",
    `- generated_at: ${report.generated_at}`,
    `- pass: ${report.pass}`,
    `- status: ${report.status}`,
    `- input_path: \`${report.input_path}\``,
    `- input_present: ${report.input_present}`,
    `- input_valid: ${report.input_valid}`,
    `- target_export_path: \`${report.target_export_path}\``,
    `- target_present_before: ${report.target_present_before}`,
    `- wrote_export: ${report.wrote_export}`,
    `- replace_existing: ${report.replace_existing}`,
    `- public_go_allowed: ${report.public_go_allowed}`,
    `- app_go_allowed: ${report.app_go_allowed}`,
    `- release_go_allowed: ${report.release_go_allowed}`,
    `- manual_score_autofill_allowed: ${report.manual_score_autofill_allowed}`,
    `- physical_toss_proven: ${report.physical_toss_proven}`,
    `- writes_filled_evidence: ${report.writes_filled_evidence}`,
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
    "## Reading",
    "",
    report.input_present
      ? report.input_valid
        ? "- Downloaded Mobile/Toss capture export is structurally valid for repo handoff, but it still does not prove Public GO until downstream apply/import/closure gates pass."
        : "- Downloaded Mobile/Toss capture export exists but is not safe to import. Fix the listed errors and rerun the importer."
      : "- No browser-downloaded Mobile/Toss capture export exists yet. This is a safe waiting state: no score lift or GO state changed.",
    "",
  ].join("\n");
}

async function buildReport(args, exportOverride = null, assetManifestOverride = null, candidateInspectionOverride = null, options = {}) {
  const inputPath = resolveInput(args.input);
  const [consoleData, challenge, assetManifest, scorecard, candidateInspection] = await Promise.all([
    readRepoJson(consolePath, {}),
    readRepoJson(challengePath, {}),
    readRepoJson(assetManifestPath, {}),
    readRepoJson(scorecardPath, {}),
    candidateInspectionOverride ?? inspectDefaultDownloadCandidates(),
  ]);
  const inputPresent = exportOverride ? true : await existsFile(inputPath);
  const targetPresent = options.targetPresentOverride ?? (await existsFile(path.join(root, targetExportPath)));
  const exportData = exportOverride ?? (inputPresent ? await readJsonFile(inputPath, null) : null);
  const manifest = assetManifestOverride ?? assetManifest;
  const validation = inputPresent && exportData ? validateExport({ exportData, consoleData, challenge, assetManifest: manifest, scorecard }) : null;
  const confirmed = args.confirmRealCapture === true;
  const consoleReady =
    consoleData?.schema === "donggrol.part1.mobile_toss_capture_console.v1" &&
    challenge?.schema === "donggrol.part1.manual_session_challenge.v1" &&
    consoleData?.challenge_phrase === challenge?.challenge_phrase;
  const errors = [];

  if (!consoleReady) errors.push("current Mobile/Toss capture console/challenge preflight must pass before import");
  if (inputPresent && !exportData) errors.push("input exists but is not valid JSON");
  if (inputPresent && validation && !validation.pass) errors.push(...validation.errors);
  if (inputPresent && validation?.pass === true && !confirmed) errors.push("refusing to import without --confirm-real-capture");
  errors.push(...downloadCandidateErrors({ args, candidateInspection }));

  const candidateBlocked = errors.some((error) => error.includes("download candidates") || error.includes("numbered browser download"));
  const overwriteBlocked = inputPresent && validation?.pass === true && confirmed && targetPresent && !args.replaceExisting;
  if (overwriteBlocked) errors.push("target Mobile/Toss export already exists; pass --replace-existing only after intentionally choosing to replace it");

  const writeRequested = inputPresent && confirmed && consoleReady && validation?.pass === true && !args.dryRun && !args.selfTest;

  const status = candidateBlocked
    ? "ambiguous_download_candidates"
    : overwriteBlocked
      ? "target_export_exists_needs_replace_existing"
      : !inputPresent
    ? "waiting_for_operator_download"
    : validation?.pass !== true
      ? "input_invalid"
      : !confirmed
        ? "waiting_for_confirm_real_capture"
        : args.dryRun
          ? "ready_to_import_dry_run"
          : writeRequested
            ? "imported"
            : "ready_to_import";

  const writeAllowed = !candidateBlocked && !overwriteBlocked;

  const report = {
    schema: "donggrol.part1.mobile_toss_capture_export_importer_status.v1",
    generated_at: new Date().toISOString(),
    pass: consoleReady && !candidateBlocked && !overwriteBlocked && (!inputPresent || errors.length === 0 || (!confirmed && validation?.pass === true)),
    status,
    input_path: inputPath,
    input_present: inputPresent,
    input_valid: validation?.pass ?? false,
    target_export_path: targetExportPath,
    target_present_before: targetPresent,
    wrote_export: false,
    dry_run: args.dryRun,
    confirm_real_capture: confirmed,
    replace_existing: args.replaceExisting,
    public_go_allowed: false,
    app_go_allowed: false,
    release_go_allowed: false,
    manual_score_autofill_allowed: false,
    physical_toss_proven: false,
    use_as_proof: false,
    writes_filled_evidence: false,
    writes_asset_sidecar: false,
    validation_metrics: validation?.metrics ?? null,
    download_candidate_inspection: candidateInspection,
    warnings: validation?.warnings ?? [],
    errors,
    next_commands: [
      "open docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.html",
      "npm run ops:part1:evidence-assets",
      "npm run ops:part1:evidence-asset-proof-bind",
      "npm run ops:part1:mobile-toss-evidence-closeout -- --confirm-real-capture",
      "npm run qa:part1:mobile-toss-evidence-closeout",
    ],
    no_fabrication_policy: [
      "No-argument run is status-only and never writes proof.",
      "Import requires a real operator-created browser download and --confirm-real-capture.",
      "Default import inspects browser download candidates first; use --input only after intentionally selecting an exact numbered download.",
      "If a canonical export already exists, replacement requires an explicit --replace-existing flag.",
      "The importer validates but does not create screenshot/video assets, proof sidecars, scores, or operator notes.",
      "The imported Mobile/Toss export still cannot prove physical Toss, Public GO, app GO, release GO, or final completion by itself.",
      "Asset hash and challenge binding must already exist in the current manual evidence asset manifest.",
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
      import_tool: "scripts/import-part1-mobile-toss-capture-export.mjs",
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
  const [consoleData, challenge, scorecard] = await Promise.all([
    readRepoJson(consolePath, {}),
    readRepoJson(challengePath, {}),
    readRepoJson(scorecardPath, {}),
  ]);
  const fixture = buildFixture({ consoleData, challenge, mode });
  const assetManifest = buildSyntheticAssetManifest(challenge, mode !== "asset-unbound");
  const validation = validateExport({ exportData: fixture, consoleData, challenge, assetManifest, scorecard });
  let ok = false;
  let status = validation.pass ? "fixture_valid" : "fixture_invalid";
  let errors = validation.errors;

  if (mode === "valid") {
    ok = validation.pass === true;
  } else if (mode === "ambiguous-download") {
    const report = await buildReport(
      { input: "", dryRun: true, confirmRealCapture: true, replaceExisting: false, selfTest: mode },
      fixture,
      assetManifest,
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
    ok = report.pass === false && report.status === "ambiguous_download_candidates";
    status = report.status;
    errors = report.errors;
  } else if (mode === "target-overwrite") {
    const report = await buildReport(
      { input: "", dryRun: false, confirmRealCapture: true, replaceExisting: false, selfTest: mode },
      fixture,
      assetManifest,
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
    ok = report.pass === false && report.status === "target_export_exists_needs_replace_existing";
    status = report.status;
    errors = report.errors;
  } else if (mode === "missing-confirm") {
    const report = await buildReport({ input: "", dryRun: false, confirmRealCapture: false, selfTest: mode }, fixture, assetManifest);
    ok = report.pass === true && report.status === "waiting_for_confirm_real_capture" && report.wrote_export === false;
    status = report.status;
    errors = report.errors;
  } else {
    ok = validation.pass === false && validation.errors.length > 0;
  }

  console.log(
    JSON.stringify(
      {
        self_test: mode,
        pass: ok,
        expected_rejected: mode === "valid" ? null : ok,
        validation_pass: validation.pass,
        status,
        errors,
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
        public_go_allowed: report.public_go_allowed,
        app_go_allowed: report.app_go_allowed,
        release_go_allowed: report.release_go_allowed,
        manual_score_autofill_allowed: report.manual_score_autofill_allowed,
        physical_toss_proven: report.physical_toss_proven,
        json: report.artifacts.json,
        markdown: report.artifacts.markdown,
      },
      null,
      2,
    ),
  );
  if (!report.pass || report.status === "input_invalid") process.exitCode = 1;
}
