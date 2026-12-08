import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  evaluateManualSessionChallengeAssetBinding,
  evaluateManualSessionChallengeEvidence,
} from "./part1-manual-session-challenge.mjs";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const defaultExportPath = "docs/ops/PART1_MOBILE_TOSS_CAPTURE_EXPORT.json";
const consolePath = "docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.json";
const challengePath = "docs/ops/PART1_MANUAL_SESSION_CHALLENGE.json";
const assetManifestPath = "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json";
const scorecardPath = "docs/ops/PART1_950_SCORECARD_AUDIT.json";
const jsonOutput = path.join(outputDir, "PART1_MOBILE_TOSS_CAPTURE_EXPORT_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_MOBILE_TOSS_CAPTURE_EXPORT_AUDIT.md");
const minViewport = 360;
const maxViewport = 430;
const minScore = 90;
const minElapsedSeconds = 180;

function parseArgs(argv) {
  const args = {
    exportPath: defaultExportPath,
    selfTest: "",
  };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--export") args.exportPath = argv[++index] ?? args.exportPath;
    else if (token === "--self-test-valid") args.selfTest = "valid";
    else if (token === "--self-test-stale-challenge") args.selfTest = "stale-challenge";
    else if (token === "--self-test-short-session") args.selfTest = "short-session";
    else if (token === "--self-test-low-score") args.selfTest = "low-score";
    else if (token === "--self-test-asset-unbound") args.selfTest = "asset-unbound";
    else if (token === "--self-test-false-go") args.selfTest = "false-go";
    else if (token === "--self-test-thin-notes") args.selfTest = "thin-notes";
    else if (token === "--self-test-invalid-hash") args.selfTest = "invalid-hash";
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

async function readJson(relativePath, fallback = null) {
  try {
    const text = await readFile(path.join(root, relativePath), "utf8");
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch {
    return fallback;
  }
}

function normalize(value) {
  return String(value ?? "").replaceAll("|", "/").replace(/\r?\n/gu, " ");
}

function isSha256(value) {
  return /^[a-f0-9]{64}$/iu.test(String(value ?? ""));
}

function trim(value) {
  return String(value ?? "").trim();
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

function check(id, title, pass, evidence) {
  return {
    id,
    title,
    status: pass ? "pass" : "fail",
    pass: Boolean(pass),
    evidence,
  };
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
      operator: "self-test",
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
      touch_response_notes: thin ? "ok" : "Tap response, route choice, back guard, and scroll movement were observed on the physical phone.",
      first_three_minute_notes: thin
        ? "ok"
        : "The first three minutes completed with readable text, audible BGM/TTS, no blocking overlay, and stable interaction.",
      notes: thin
        ? "ok"
        : `Physical mobile session observed challenge ${phrase}, audio unlock after tap, safe back behavior, smooth scroll, and screenshot hash binding.`,
      public_test_decision: "go",
    },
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

  if (exportData?.schema !== "donggrol.part1.mobile_toss_capture_export.v1") {
    errors.push(`invalid schema: ${exportData?.schema ?? "missing"}`);
  }
  if (exportData?.source_console !== consolePath) errors.push(`source_console must be ${consolePath}`);
  if (consoleData?.schema !== "donggrol.part1.mobile_toss_capture_console.v1") errors.push("current Mobile/Toss capture console is missing or invalid");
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
  if (exportData?.manual_score_autofill_allowed !== false) errors.push("operator export must keep manual_score_autofill_allowed=false");
  if (exportData?.use_as_proof !== false) errors.push("operator export must keep use_as_proof=false until filled evidence import");
  if (exportData?.writes_filled_evidence !== false) errors.push("operator export must not write filled evidence");
  if (exportData?.writes_asset_sidecar !== false) errors.push("operator export must not write asset sidecars");

  if (!trim(mobile.operator)) errors.push("mobile.operator is required");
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
    },
  };
}

function renderMarkdown(report) {
  return [
    "# Part 1 Mobile/Toss Capture Export Audit",
    "",
    `- generated_at: ${report.generated_at}`,
    `- pass: ${report.pass}`,
    `- status: ${report.status}`,
    `- export_path: \`${report.export_path}\``,
    `- export_present: ${report.export_present}`,
    `- export_ready_for_filled_evidence: ${report.export_ready_for_filled_evidence}`,
    `- public_go_allowed: ${report.public_go_allowed}`,
    `- manual_score_autofill_allowed: ${report.manual_score_autofill_allowed}`,
    `- physical_toss_proven: ${report.physical_toss_proven}`,
    `- scorecard_950_17_status: ${report.scorecard_950_17_status}`,
    `- scorecard_950_20_status: ${report.scorecard_950_20_status}`,
    `- elapsed_seconds: ${report.metrics.first_three_minute_elapsed_seconds ?? "(pending)"}`,
    `- phrase_bound_file_count: ${report.metrics.phrase_bound_file_count ?? 0}`,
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
    "## Reading",
    "",
    report.export_present
      ? report.export_ready_for_filled_evidence
        ? "- Mobile/Toss capture export is valid enough to copy into the filled manual evidence path, but this audit still does not open Public GO by itself."
        : "- Mobile/Toss capture export exists but is not safe to use. Fix the listed errors before importing filled manual evidence."
      : "- No Mobile/Toss capture export exists yet. This is a safe waiting state: 950-17 and 950-20 must remain pending until real physical capture evidence is supplied.",
    "",
  ].join("\n");
}

async function buildReport({ exportPath, exportDataOverride = null, assetManifestOverride = null }) {
  const [consoleData, challenge, assetManifest, scorecard] = await Promise.all([
    readJson(consolePath, {}),
    readJson(challengePath, {}),
    readJson(assetManifestPath, {}),
    readJson(scorecardPath, {}),
  ]);
  const present = exportDataOverride ? true : await exists(exportPath);
  const exportData = exportDataOverride ?? (present ? await readJson(exportPath, null) : null);
  const manifest = assetManifestOverride ?? assetManifest;
  const validation = present ? validateExport({ exportData, consoleData, challenge, assetManifest: manifest, scorecard }) : null;
  const waitingSafely = !present;
  const exportReady = present && validation?.pass === true;
  const scorecard95017 = scorecardItem(scorecard, "950-17");
  const scorecard95020 = scorecardItem(scorecard, "950-20");
  const checks = [
    check(
      "MOBILE-EXPORT-001",
      "Current Mobile/Toss capture console and challenge are available.",
      consoleData?.schema === "donggrol.part1.mobile_toss_capture_console.v1" &&
        challenge?.schema === "donggrol.part1.manual_session_challenge.v1" &&
        consoleData?.challenge_phrase === challenge?.challenge_phrase,
      `console=${consoleData?.schema ?? "missing"}, challenge=${challenge?.challenge_phrase ?? "missing"}, consoleChallenge=${consoleData?.challenge_phrase ?? "missing"}`,
    ),
    check(
      "MOBILE-EXPORT-002",
      "Missing export is safe waiting, while present export must be structurally valid.",
      waitingSafely || exportReady,
      present ? `status=${exportReady ? "valid" : "invalid"}, errors=${validation?.errors.join("; ") || "none"}` : "waiting_for_operator_export",
    ),
    check(
      "MOBILE-EXPORT-003",
      "Present export must stay tied to the current challenge and manualCapture console.",
      waitingSafely ||
        (exportData?.source_console === consolePath &&
          exportData?.source_challenge === challengePath &&
          exportData?.challenge_phrase === challenge?.challenge_phrase &&
          exportData?.challenge_source_hash === challenge?.challenge_source_hash),
      present
        ? `source=${exportData?.source_console}, phrase=${exportData?.challenge_phrase}, current=${challenge?.challenge_phrase}`
        : "waiting_for_operator_export",
    ),
    check(
      "MOBILE-EXPORT-004",
      "Operator export cannot claim proof, Public GO, score autofill, or repository writes.",
      waitingSafely ||
        (exportData?.physical_toss_proven === false &&
          exportData?.public_go_allowed === false &&
          exportData?.manual_score_autofill_allowed === false &&
          exportData?.use_as_proof === false &&
          exportData?.writes_filled_evidence === false &&
          exportData?.writes_asset_sidecar === false),
      present
        ? `physical=${exportData?.physical_toss_proven}, go=${exportData?.public_go_allowed}, autofill=${exportData?.manual_score_autofill_allowed}, proof=${exportData?.use_as_proof}`
        : "waiting_for_operator_export",
    ),
    check(
      "MOBILE-EXPORT-005",
      "Physical session metrics must satisfy viewport, score, timestamps, and pass states.",
      waitingSafely ||
        (numberInRange(exportData?.mobile?.viewport_width, minViewport, maxViewport) &&
          numberInRange(exportData?.mobile?.first_three_minute_score, minScore, 100) &&
          (validation?.metrics.first_three_minute_elapsed_seconds ?? 0) >= minElapsedSeconds &&
          exportData?.mobile?.back_behavior_result === "pass" &&
          exportData?.mobile?.scroll_result === "pass" &&
          exportData?.mobile?.audio_unlock_result === "pass"),
      present
        ? `viewport=${exportData?.mobile?.viewport_width}, score=${exportData?.mobile?.first_three_minute_score}, elapsed=${validation?.metrics.first_three_minute_elapsed_seconds}, back=${exportData?.mobile?.back_behavior_result}, scroll=${exportData?.mobile?.scroll_result}, audio=${exportData?.mobile?.audio_unlock_result}`
        : "waiting_for_operator_export",
    ),
    check(
      "MOBILE-EXPORT-006",
      "Challenge text and concrete operator observations must be present.",
      waitingSafely ||
        (exportData?.mobile?.challenge_phrase_visible === true &&
          exportData?.mobile?.operator_visual_ack === true &&
          trim(exportData?.mobile?.visible_text_transcript).includes(challenge?.challenge_phrase ?? "") &&
          validation?.metrics.notes_concrete === true),
      present
        ? `visible=${exportData?.mobile?.challenge_phrase_visible}, ack=${exportData?.mobile?.operator_visual_ack}, notes=${validation?.metrics.notes_concrete}`
        : "waiting_for_operator_export",
    ),
    check(
      "MOBILE-EXPORT-007",
      "Screenshot/video hash must be bound to an asset manifest proof sidecar containing the challenge phrase.",
      waitingSafely || validation?.assetBinding?.pass === true,
      present
        ? `hashes=${validation?.metrics.valid_hash_count}/${validation?.metrics.hash_count}, manifestFiles=${validation?.metrics.asset_manifest_file_count}, matched=${validation?.metrics.matched_asset_file_count}, phraseBound=${validation?.metrics.phrase_bound_file_count}`
        : "waiting_for_operator_export",
    ),
    check(
      "MOBILE-EXPORT-008",
      "Scorecard 950-17 and 950-20 remain pending until filled evidence import and final completion.",
      scorecard95017.status === "pending_manual" &&
        scorecard95017.floor_proven !== true &&
        scorecard95020.status === "pending_manual" &&
        scorecard95020.floor_proven !== true,
      `950-17=${scorecard95017.status}/${scorecard95017.floor_proven}, 950-20=${scorecard95020.status}/${scorecard95020.floor_proven}`,
    ),
  ];
  const failed = checks.filter((item) => !item.pass);
  return {
    schema: "donggrol.part1.mobile_toss_capture_export_audit.v1",
    generated_at: new Date().toISOString(),
    pass: failed.length === 0,
    status: waitingSafely ? "waiting_for_operator_export" : exportReady ? "export_valid_ready_for_filled_evidence" : "export_invalid",
    export_path: exportPath,
    export_present: present,
    export_ready_for_filled_evidence: exportReady,
    public_go_allowed: false,
    manual_score_autofill_allowed: false,
    physical_toss_proven: false,
    scorecard_950_17_status: scorecard95017.status ?? "missing",
    scorecard_950_17_floor_proven: scorecard95017.floor_proven === true,
    scorecard_950_20_status: scorecard95020.status ?? "missing",
    scorecard_950_20_floor_proven: scorecard95020.floor_proven === true,
    metrics:
      validation?.metrics ?? {
        viewport_width: null,
        first_three_minute_score: null,
        first_three_minute_elapsed_seconds: null,
        reported_elapsed_seconds: null,
        hash_count: 0,
        valid_hash_count: 0,
        asset_manifest_file_count: Array.isArray(assetManifest?.files) ? assetManifest.files.length : 0,
        matched_asset_file_count: 0,
        phrase_bound_file_count: 0,
        notes_concrete: false,
      },
    challenge_binding: validation?.challengeBinding ?? null,
    asset_binding: validation?.assetBinding ?? null,
    errors: validation?.errors ?? [],
    warnings: validation?.warnings ?? [],
    checks,
    failed: failed.map((item) => ({ id: item.id, evidence: item.evidence })),
    artifacts: {
      json: "docs/ops/PART1_MOBILE_TOSS_CAPTURE_EXPORT_AUDIT.json",
      markdown: "docs/ops/PART1_MOBILE_TOSS_CAPTURE_EXPORT_AUDIT.md",
    },
  };
}

async function runSelfTest(mode) {
  const [consoleData, challenge] = await Promise.all([readJson(consolePath, {}), readJson(challengePath, {})]);
  const exportData = buildFixture({ consoleData, challenge, mode });
  const assetManifest = buildSyntheticAssetManifest(challenge, mode !== "asset-unbound");
  const report = await buildReport({
    exportPath: "self-test",
    exportDataOverride: exportData,
    assetManifestOverride: assetManifest,
  });
  const expectedValid = mode === "valid";
  const ok =
    report.pass === expectedValid &&
    (expectedValid
      ? report.export_ready_for_filled_evidence === true && report.public_go_allowed === false
      : report.errors.length > 0 && report.export_ready_for_filled_evidence === false);
  console.log(
    JSON.stringify(
      {
        self_test: mode,
        pass: ok,
        expected_valid: expectedValid,
        report_pass: report.pass,
        status: report.status,
        export_ready_for_filled_evidence: report.export_ready_for_filled_evidence,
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

  const report = await buildReport({ exportPath: args.exportPath });
  await mkdir(outputDir, { recursive: true });
  await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  await writeFile(mdOutput, renderMarkdown(report), "utf8");
  console.log(
    JSON.stringify(
      {
        pass: report.pass,
        status: report.status,
        export_present: report.export_present,
        export_ready_for_filled_evidence: report.export_ready_for_filled_evidence,
        public_go_allowed: report.public_go_allowed,
        manual_score_autofill_allowed: report.manual_score_autofill_allowed,
        physical_toss_proven: report.physical_toss_proven,
        scorecard_950_17_status: report.scorecard_950_17_status,
        scorecard_950_20_status: report.scorecard_950_20_status,
        checks: report.checks.length,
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
