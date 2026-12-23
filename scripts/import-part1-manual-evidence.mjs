import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { evaluateManualEvidenceSubstance } from "./part1-manual-evidence-substance.mjs";
import {
  buildManualSessionChallenge,
  evaluateManualSessionChallengeAssetBinding,
  evaluateManualSessionChallengeEvidence,
  selfTestChallenge,
  validateManualSessionChallenge,
} from "./part1-manual-session-challenge.mjs";

const root = process.cwd();
const defaultInput = path.join(root, "docs", "ops", "PART1_MANUAL_EVIDENCE_FILLED.json");
const statusPath = path.join(root, "docs", "ops", "PART1_MANUAL_PUBLIC_TEST_STATUS.json");
const auditJsonPath = path.join(root, "docs", "ops", "PART1_MANUAL_EVIDENCE_IMPORT_AUDIT.json");
const auditMdPath = path.join(root, "docs", "ops", "PART1_MANUAL_EVIDENCE_IMPORT_AUDIT.md");
const assetManifestPath = path.join(root, "docs", "ops", "PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json");
const ttsComparisonPacketPath = path.join(root, "docs", "ops", "PART1_TTS_20LINE_COMPARISON_PACKET.json");
const manualSessionChallengePath = path.join(root, "docs", "ops", "PART1_MANUAL_SESSION_CHALLENGE.json");
const scorecardPath = path.join(root, "docs", "ops", "PART1_950_SCORECARD_AUDIT.json");
const outputDir = path.join(root, "docs", "ops");
const TTS_THRESHOLD = 90;
const SELF_TEST_TTS_EVENT_IDS = Array.from({ length: 20 }, (_, index) => `EV_SELFTEST_${String(index + 1).padStart(2, "0")}`);
const SELF_TEST_RUNTIME_AUDIO_SET_FINGERPRINT = "dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd";
const SELF_TEST_RUNTIME_SHA_BY_EVENT = new Map(
  SELF_TEST_TTS_EVENT_IDS.map((eventId, index) => [eventId, `${String(index + 1).padStart(2, "0")}`.repeat(32)]),
);
const SELF_TEST_SOURCE_FINGERPRINT = {
  tts_text_lock_sha256: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  tts_text_lock_generated_at: "2099-01-01T00:00:00.000Z",
  tts_20line_generated_at: "2099-01-01T00:00:00.000Z",
  mobile_cdp_generated_at: "2099-01-01T00:00:00.000Z",
  public_gate_generated_at: "2099-01-01T00:00:00.000Z",
  goal_audit_generated_at: "2099-01-01T00:00:00.000Z",
};
const MOBILE_THRESHOLD = 90;
const SELF_TEST_TTS_TOTALS = [94, 96, 93, 95, 92, 97, 94, 95, 93, 96, 94, 92, 95, 97, 93, 94, 96, 92, 95, 94];

function parseArgs(argv) {
  const args = {
    input: defaultInput,
    dryRun: false,
    selfTest: false,
    selfTestInvalid: false,
    selfTestTemplateOnly: false,
    selfTestUnlinkedAsset: false,
    selfTestLinkedAsset: false,
    selfTestLowTtsAverage: false,
    selfTestCriticalTtsDefect: false,
    selfTestRegenerationNoNotes: false,
    selfTestRegenerationUnknownDecision: false,
    selfTestMobileLowScore: false,
    selfTestMobileAudioFail: false,
    selfTestMobileViewportOutOfRange: false,
    selfTestStalePacket: false,
    selfTestFutureTimestamp: false,
    selfTestReverseTimestamp: false,
    selfTestTtsComparisonMissing: false,
    selfTestTtsFingerprintMismatch: false,
    selfTestRubberStampedTts: false,
    selfTestRubberStampedMobile: false,
    selfTestShortMobileSession: false,
    selfTestMissingChallenge: false,
    selfTestStaleChallenge: false,
    selfTestStaleChallengePacket: false,
    selfTestChallengeNotVisible: false,
    selfTestChallengeAssetMissing: false,
    contract: false,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--dry-run") args.dryRun = true;
    else if (token === "--self-test") args.selfTest = true;
    else if (token === "--self-test-invalid") args.selfTestInvalid = true;
    else if (token === "--self-test-template-only") args.selfTestTemplateOnly = true;
    else if (token === "--self-test-unlinked-asset") args.selfTestUnlinkedAsset = true;
    else if (token === "--self-test-linked-asset") args.selfTestLinkedAsset = true;
    else if (token === "--self-test-low-tts-average") args.selfTestLowTtsAverage = true;
    else if (token === "--self-test-critical-tts-defect") args.selfTestCriticalTtsDefect = true;
    else if (token === "--self-test-regeneration-no-notes") args.selfTestRegenerationNoNotes = true;
    else if (token === "--self-test-regeneration-unknown-decision") args.selfTestRegenerationUnknownDecision = true;
    else if (token === "--self-test-mobile-low-score") args.selfTestMobileLowScore = true;
    else if (token === "--self-test-mobile-audio-fail") args.selfTestMobileAudioFail = true;
    else if (token === "--self-test-mobile-viewport-out-of-range") args.selfTestMobileViewportOutOfRange = true;
    else if (token === "--self-test-stale-packet") args.selfTestStalePacket = true;
    else if (token === "--self-test-future-timestamp") args.selfTestFutureTimestamp = true;
    else if (token === "--self-test-reverse-timestamp") args.selfTestReverseTimestamp = true;
    else if (token === "--self-test-tts-comparison-missing") args.selfTestTtsComparisonMissing = true;
    else if (token === "--self-test-tts-fingerprint-mismatch") args.selfTestTtsFingerprintMismatch = true;
    else if (token === "--self-test-rubber-stamped-tts") args.selfTestRubberStampedTts = true;
    else if (token === "--self-test-rubber-stamped-mobile") args.selfTestRubberStampedMobile = true;
    else if (token === "--self-test-short-mobile-session") args.selfTestShortMobileSession = true;
    else if (token === "--self-test-missing-challenge") args.selfTestMissingChallenge = true;
    else if (token === "--self-test-stale-challenge") args.selfTestStaleChallenge = true;
    else if (token === "--self-test-stale-challenge-packet") args.selfTestStaleChallengePacket = true;
    else if (token === "--self-test-challenge-not-visible") args.selfTestChallengeNotVisible = true;
    else if (token === "--self-test-challenge-asset-missing") args.selfTestChallengeAssetMissing = true;
    else if (token === "--contract" || token === "--help") args.contract = true;
    else if (token === "--input") {
      const next = argv[index + 1];
      if (!next) throw new Error("--input requires a path");
      args.input = path.resolve(root, next);
      index += 1;
    } else if (!token.startsWith("--")) {
      args.input = path.resolve(root, token);
    } else {
      throw new Error(`Unknown argument: ${token}`);
    }
  }
  return args;
}

function contract() {
  return {
    command: "npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json",
    input_schema: "donggrol.part1.manual_evidence_export.v1",
    writes_when_not_dry_run: [
      "docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json",
      "docs/ops/PART1_MANUAL_EVIDENCE_IMPORT_AUDIT.json",
      "docs/ops/PART1_MANUAL_EVIDENCE_IMPORT_AUDIT.md",
    ],
    pass_criteria: {
      freshness: "source_packet is the current manual evidence packet, generated_at matches docs/ops/PART1_MANUAL_EVIDENCE_PACKET.json, and source_fingerprint matches the current packet/TTS lock/preflight sources",
      template: "template_only must be absent or false; copied templates must be converted to filled evidence before import",
      tts: "20/20 scored rows, average >= 90, critical defect count 0",
      substance_guard: "TTS row notes and scores, regeneration notes, and mobile notes/session duration must not be rubber-stamped or shallow",
      session_challenge: "manual_session_challenge nonce, phrase, source hash, operator acknowledgement, visible capture flag, mobile notes, and a matching screenshot/video asset manifest transcript must match the current docs/ops/PART1_MANUAL_SESSION_CHALLENGE.json",
      regeneration: "decision is selected or waived; selected requires notes",
      tts_comparison: "current docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html is referenced, generated_at matches the current comparison packet, runtime_audio_set_fingerprint matches, 20/20 runtime SHA-256 hashes match, and 20/20 runtime-vs-Chatterbox line decisions are recorded",
      mobile: "real-device notes present, viewport 360-430px, first-three-minute score >= 90, audio unlock pass, first_three_minute_completed_at at least 180 seconds after start, decision go, chronological device/export timestamps present, screenshot/video hash evidence present, and at least one hash matches docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json",
    },
    safety: "This importer does not create manual evidence. It only validates and records a filled export.",
  };
}

function sampleEvidence() {
  const challenge = selfTestChallenge();
  const noteTemplates = [
    "Line 01 kept tension while the actor breath stayed clear in the stairwell.",
    "Line 02 preserved Korean consonants and did not smear the radio cue.",
    "Line 03 matched the collapse beat with clean runtime pacing.",
    "Line 04 made the survivor command readable without metallic clipping.",
    "Line 05 carried fear softly enough for the safehouse transition.",
    "Line 06 held the choice consequence without flattening the last word.",
    "Line 07 sounded urgent while leaving room for BGM under the line.",
    "Line 08 kept the monster-distance image understandable on phone speakers.",
    "Line 09 gave the extraction warning a distinct pause before the number.",
    "Line 10 stayed natural in Korean and avoided over-acted shouting.",
    "Line 11 kept scene texture while the runtime file hash matched.",
    "Line 12 delivered the decision line with enough low-volume clarity.",
    "Line 13 sounded like a tired operator rather than a generic narrator.",
    "Line 14 preserved the breath break before the final instruction.",
    "Line 15 kept technical playback clean with no buzz or clipped start.",
    "Line 16 separated the route hint from the danger warning.",
    "Line 17 kept the panic controlled so player choice remained readable.",
    "Line 18 matched the corridor ambience without masking the Korean line.",
    "Line 19 made the boss aftermath feel specific to the current scene.",
    "Line 20 closed the sequence with clear runtime timing and no defect.",
  ];
  return {
    schema: "donggrol.part1.manual_evidence_export.v1",
    source_packet: "docs/ops/PART1_MANUAL_EVIDENCE_PACKET.html",
    generated_at: "2099-01-01T00:00:00.000Z",
    source_fingerprint: SELF_TEST_SOURCE_FINGERPRINT,
    exported_at: "2099-01-01T00:00:00.000Z",
    manual_session_challenge: {
      challenge_packet: "docs/ops/PART1_MANUAL_SESSION_CHALLENGE.json",
      challenge_nonce: challenge.challenge_nonce,
      challenge_phrase: challenge.challenge_phrase,
      challenge_source_hash: challenge.challenge_source_hash,
      operator_ack: true,
      visible_in_screenshot_or_video: true,
      mobile_capture_note: `Self-test capture visibly includes ${challenge.challenge_phrase} on the mobile screen.`,
    },
    tts: {
      rows: 20,
      scored_rows: 20,
      unscored_rows: 0,
      score_average: 94,
      critical_defect_count: 0,
      pass: true,
      runtime_audio_set_fingerprint: SELF_TEST_RUNTIME_AUDIO_SET_FINGERPRINT,
      rows_detail: Array.from({ length: 20 }, (_, index) => ({
        runtime_event_id: SELF_TEST_TTS_EVENT_IDS[index],
        runtime_sha256: SELF_TEST_RUNTIME_SHA_BY_EVENT.get(SELF_TEST_TTS_EVENT_IDS[index]),
        no: index + 1,
        total: SELF_TEST_TTS_TOTALS[index],
        acting: 9,
        korean: 10,
        scene: 9,
        technical: 9,
        runtime: 10,
        note: noteTemplates[index],
      })),
    },
    regeneration: {
      decision: "waived",
      decision_owner: "self-test",
      notes:
        "Synthetic fixture: runtime and Chatterbox comparison was reviewed across 20 lines; all runtime rows are kept because no audible defect or regeneration candidate remained.",
      tts_comparison_packet: "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html",
      comparison_packet_generated_at: "2099-01-01T00:00:00.000Z",
      comparison_decided_rows: 20,
      keep_runtime_rows: SELF_TEST_TTS_EVENT_IDS,
      promote_chatterbox_rows: [],
      regen_candidate_rows: [],
      waiver_rows: [],
    },
    mobile: {
      device_model: "self-test phone",
      os_browser: "self-test browser",
      viewport_width: 390,
      first_three_minute_score: 94,
      test_started_at: "2099-01-01T00:10",
      audio_unlock_observed_at: "2099-01-01T00:11",
      first_three_minute_completed_at: "2099-01-01T00:13:05",
      screenshot_sha256: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      video_sha256: "",
      audio_unlock_result: "pass",
      public_test_decision: "go",
      notes:
        `Synthetic fixture: 390px mobile WebView audio unlock passed after tap, back gesture returned safely, scroll stayed smooth, BGM/TTS remained audible, screenshot SHA-256 matched the manifest, and capture phrase ${challenge.challenge_phrase} was visible.`,
    },
    public_test_ready: true,
  };
}

function invalidSampleEvidence() {
  const evidence = sampleEvidence();
  evidence.tts.score_average = 82;
  evidence.tts.rows_detail = evidence.tts.rows_detail.map((row, index) => ({
    ...row,
    total: index === 0 ? 70 : 82,
    note: index === 0 ? "critical defect in self-test fixture" : "self-test low score",
  }));
  evidence.regeneration = {
    decision: "selected",
    decision_owner: "self-test",
    notes: "",
  };
  evidence.mobile = {
    device_model: "",
    os_browser: "",
    viewport_width: 500,
    first_three_minute_score: 80,
    test_started_at: "",
    audio_unlock_observed_at: "",
    first_three_minute_completed_at: "",
    screenshot_sha256: "",
    video_sha256: "",
    audio_unlock_result: "fail",
    public_test_decision: "go",
    notes: "",
  };
  evidence.public_test_ready = true;
  return evidence;
}

function templateOnlySampleEvidence() {
  const evidence = sampleEvidence();
  evidence.template_only = true;
  return evidence;
}

function unlinkedAssetSampleEvidence() {
  const evidence = sampleEvidence();
  evidence.mobile.screenshot_sha256 = "cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc";
  evidence.mobile.video_sha256 = "";
  evidence.mobile.notes = "Self-test fixture: otherwise valid evidence with a hash not present in the asset manifest.";
  return evidence;
}

function linkedAssetSampleEvidence() {
  const evidence = sampleEvidence();
  evidence.mobile.screenshot_sha256 = "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";
  evidence.mobile.video_sha256 = "";
  evidence.mobile.notes =
    `Synthetic fixture: 390px mobile WebView audio unlock passed after tap, back gesture returned safely, scroll stayed smooth, BGM/TTS stayed audible, screenshot SHA-256 matched the manifest, and challenge ${evidence.manual_session_challenge.challenge_phrase} was visible.`;
  return evidence;
}

function lowTtsAverageSampleEvidence() {
  const evidence = linkedAssetSampleEvidence();
  evidence.tts.score_average = 88;
  evidence.tts.rows_detail = evidence.tts.rows_detail.map((row) => ({
    ...row,
    total: 88,
    note: "self-test low TTS average",
  }));
  return evidence;
}

function criticalTtsDefectSampleEvidence() {
  const evidence = linkedAssetSampleEvidence();
  evidence.tts.critical_defect_count = 1;
  evidence.tts.rows_detail = evidence.tts.rows_detail.map((row, index) => ({
    ...row,
    note: index === 0 ? "critical defect in self-test fixture" : row.note,
  }));
  return evidence;
}

function regenerationNoNotesSampleEvidence() {
  const evidence = linkedAssetSampleEvidence();
  evidence.regeneration = {
    decision: "selected",
    decision_owner: "self-test",
    notes: "",
  };
  return evidence;
}

function regenerationUnknownDecisionSampleEvidence() {
  const evidence = linkedAssetSampleEvidence();
  evidence.regeneration = {
    decision: "later",
    decision_owner: "self-test",
    notes: "Self-test fixture: unknown regeneration decision must not open Public GO.",
  };
  return evidence;
}

function mobileLowScoreSampleEvidence() {
  const evidence = linkedAssetSampleEvidence();
  evidence.mobile.first_three_minute_score = 88;
  evidence.mobile.notes = "Self-test fixture: otherwise valid mobile evidence with first-three-minute score below threshold.";
  return evidence;
}

function mobileAudioFailSampleEvidence() {
  const evidence = linkedAssetSampleEvidence();
  evidence.mobile.audio_unlock_result = "fail";
  evidence.mobile.notes = "Self-test fixture: otherwise valid mobile evidence with audio unlock failure.";
  return evidence;
}

function mobileViewportOutOfRangeSampleEvidence() {
  const evidence = linkedAssetSampleEvidence();
  evidence.mobile.viewport_width = 500;
  evidence.mobile.notes = "Self-test fixture: otherwise valid mobile evidence with viewport outside 360-430px.";
  return evidence;
}

function stalePacketSampleEvidence() {
  const evidence = linkedAssetSampleEvidence();
  evidence.generated_at = "2098-12-31T23:59:00.000Z";
  evidence.exported_at = "2099-01-01T00:00:00.000Z";
  return evidence;
}

function futureTimestampSampleEvidence() {
  const evidence = linkedAssetSampleEvidence();
  evidence.generated_at = "2026-01-01T00:00:00.000Z";
  evidence.exported_at = "2099-01-01T00:00:00.000Z";
  evidence.mobile.test_started_at = "2099-01-01T00:10";
  evidence.mobile.audio_unlock_observed_at = "2099-01-01T00:11";
  return evidence;
}

function reverseTimestampSampleEvidence() {
  const evidence = linkedAssetSampleEvidence();
  evidence.mobile.test_started_at = "2099-01-01T00:12";
  evidence.mobile.audio_unlock_observed_at = "2099-01-01T00:11";
  evidence.exported_at = "2099-01-01T00:10";
  return evidence;
}

function ttsComparisonMissingSampleEvidence() {
  const evidence = linkedAssetSampleEvidence();
  evidence.regeneration.tts_comparison_packet = "";
  evidence.regeneration.comparison_packet_generated_at = "2098-12-31T23:59:00.000Z";
  evidence.regeneration.comparison_decided_rows = 19;
  evidence.regeneration.keep_runtime_rows = SELF_TEST_TTS_EVENT_IDS.slice(0, 19);
  return evidence;
}

function ttsFingerprintMismatchSampleEvidence() {
  const evidence = linkedAssetSampleEvidence();
  evidence.tts.runtime_audio_set_fingerprint = "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee";
  evidence.tts.rows_detail = evidence.tts.rows_detail.map((row, index) => ({
    ...row,
    runtime_sha256: index === 0 ? "ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff" : row.runtime_sha256,
  }));
  return evidence;
}

function rubberStampedTtsSampleEvidence() {
  const evidence = linkedAssetSampleEvidence();
  evidence.tts.score_average = 94;
  evidence.tts.rows_detail = evidence.tts.rows_detail.map((row) => ({
    ...row,
    total: 94,
    note: "pass",
  }));
  return evidence;
}

function rubberStampedMobileSampleEvidence() {
  const evidence = linkedAssetSampleEvidence();
  evidence.mobile.notes = "ok";
  return evidence;
}

function shortMobileSessionSampleEvidence() {
  const evidence = linkedAssetSampleEvidence();
  evidence.mobile.first_three_minute_completed_at = "2099-01-01T00:12:00";
  evidence.mobile.notes =
    "Synthetic fixture: 390px mobile WebView audio unlock passed, back gesture returned, scroll stayed smooth, BGM/TTS stayed audible, and screenshot hash matched.";
  return evidence;
}

function missingChallengeSampleEvidence() {
  const evidence = linkedAssetSampleEvidence();
  delete evidence.manual_session_challenge;
  return evidence;
}

function staleChallengeSampleEvidence() {
  const evidence = linkedAssetSampleEvidence();
  evidence.manual_session_challenge = {
    challenge_packet: "docs/ops/PART1_MANUAL_SESSION_CHALLENGE.json",
    challenge_nonce: "0000000000000000",
    challenge_phrase: "DGB-P1-0000000000000000",
    challenge_source_hash: "0".repeat(64),
    operator_ack: true,
    visible_in_screenshot_or_video: true,
    mobile_capture_note: "Self-test stale challenge DGB-P1-0000000000000000 was visible.",
  };
  evidence.mobile.notes =
    "Synthetic fixture: 390px mobile WebView audio unlock passed after tap, back gesture returned safely, scroll stayed smooth, BGM/TTS stayed audible, screenshot SHA-256 matched the manifest, and stale challenge DGB-P1-0000000000000000 was visible.";
  return evidence;
}

function staleChallengePacket() {
  return {
    ...selfTestChallenge(),
    challenge_nonce: "DEADBEEFDEADBEEF",
    challenge_phrase: "DGB-P1-DEADBEEFDEADBEEF",
    challenge_source_hash: "b".repeat(64),
    required_visible_capture_text: "DGB-P1-DEADBEEFDEADBEEF",
  };
}

function staleChallengePacketSampleEvidence() {
  const challenge = staleChallengePacket();
  const evidence = linkedAssetSampleEvidence();
  evidence.manual_session_challenge = {
    challenge_packet: "docs/ops/PART1_MANUAL_SESSION_CHALLENGE.json",
    challenge_nonce: challenge.challenge_nonce,
    challenge_phrase: challenge.challenge_phrase,
    challenge_source_hash: challenge.challenge_source_hash,
    operator_ack: true,
    visible_in_screenshot_or_video: true,
    mobile_capture_note: `Self-test stale packet capture visibly includes ${challenge.challenge_phrase}.`,
  };
  evidence.mobile.notes =
    `Synthetic fixture: 390px mobile WebView audio unlock passed after tap, back gesture returned safely, scroll stayed smooth, BGM/TTS stayed audible, screenshot SHA-256 matched the manifest, and stale packet challenge ${challenge.challenge_phrase} was visible.`;
  return evidence;
}

function challengeNotVisibleSampleEvidence() {
  const evidence = linkedAssetSampleEvidence();
  evidence.manual_session_challenge.visible_in_screenshot_or_video = false;
  evidence.manual_session_challenge.mobile_capture_note = "Self-test capture note omits the current challenge phrase.";
  evidence.mobile.notes =
    "Synthetic fixture: 390px mobile WebView audio unlock passed after tap, back gesture returned safely, scroll stayed smooth, BGM/TTS stayed audible, and screenshot SHA-256 matched the manifest.";
  return evidence;
}

function challengeAssetMissingSampleEvidence() {
  return linkedAssetSampleEvidence();
}

function syntheticAssetManifest(args) {
  if (
    !args.selfTest &&
    !args.selfTestLinkedAsset &&
    !args.selfTestLowTtsAverage &&
    !args.selfTestCriticalTtsDefect &&
    !args.selfTestRegenerationNoNotes &&
    !args.selfTestRegenerationUnknownDecision &&
    !args.selfTestMobileLowScore &&
    !args.selfTestMobileAudioFail &&
    !args.selfTestMobileViewportOutOfRange &&
    !args.selfTestStalePacket &&
    !args.selfTestFutureTimestamp &&
    !args.selfTestReverseTimestamp &&
    !args.selfTestTtsComparisonMissing &&
    !args.selfTestTtsFingerprintMismatch &&
    !args.selfTestRubberStampedTts &&
    !args.selfTestRubberStampedMobile &&
    !args.selfTestShortMobileSession &&
    !args.selfTestMissingChallenge &&
    !args.selfTestStaleChallenge &&
    !args.selfTestStaleChallengePacket &&
    !args.selfTestChallengeNotVisible &&
    !args.selfTestChallengeAssetMissing
  ) {
    return { schema: "donggrol.part1.manual_evidence_asset_manifest.v1", files: [] };
  }
  const challenge = args.selfTestStaleChallengePacket ? staleChallengePacket() : selfTestChallenge();
  const challengeProof = args.selfTestChallengeAssetMissing
    ? {}
    : {
        challenge_phrase_visible: true,
        operator_visual_ack: true,
        visible_text_transcript: `Physical capture shows current phrase ${challenge.challenge_phrase}.`,
        challenge_phrase_transcript: challenge.challenge_phrase,
        proof_sidecar: "docs/ops/manual-evidence-assets/self-test-linked-screenshot.png.proof.json",
      };
  return {
    schema: "donggrol.part1.manual_evidence_asset_manifest.v1",
    files: [
      {
        file: args.selfTest
          ? "docs/ops/manual-evidence-assets/self-test-screenshot.png"
          : "docs/ops/manual-evidence-assets/self-test-linked-screenshot.png",
        kind: "screenshot",
        bytes: 1200,
        sha256: args.selfTest
          ? "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
          : "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
        ...challengeProof,
      },
    ],
  };
}

function isFiniteNumber(value, min, max) {
  const number = Number(value);
  return Number.isFinite(number) && number >= min && number <= max;
}

function noteHasCriticalSignal(note) {
  return /critical|fatal|p0_fail|fail|regenerate|\uCE58\uBA85|\uC2E4\uD328|\uC7AC\uC0DD\uC131/iu.test(String(note ?? ""));
}

function nonEmpty(value) {
  return String(value ?? "").trim().length > 0;
}

function validSha256OrEmpty(value) {
  const text = String(value ?? "").trim();
  return text === "" || /^[a-f0-9]{64}$/iu.test(text);
}

function hasEvidenceHash(mobile) {
  return /^[a-f0-9]{64}$/iu.test(String(mobile?.screenshot_sha256 ?? "").trim()) ||
    /^[a-f0-9]{64}$/iu.test(String(mobile?.video_sha256 ?? "").trim());
}

function normalizedSha256(value) {
  const text = String(value ?? "").trim().toLowerCase();
  return /^[a-f0-9]{64}$/u.test(text) ? text : "";
}

function mobileEvidenceHashes(mobile) {
  return [
    { field: "screenshot_sha256", hash: normalizedSha256(mobile?.screenshot_sha256) },
    { field: "video_sha256", hash: normalizedSha256(mobile?.video_sha256) },
  ].filter((item) => item.hash);
}

function assetHashMatches(assetManifest, mobile) {
  const manifestFiles = Array.isArray(assetManifest?.files) ? assetManifest.files : [];
  const allowedKinds = new Set(["screenshot", "video"]);
  const hashIndex = new Map();
  for (const file of manifestFiles) {
    const hash = normalizedSha256(file.sha256);
    if (!hash || !allowedKinds.has(file.kind)) continue;
    const matches = hashIndex.get(hash) ?? [];
    matches.push({
      file: file.file,
      kind: file.kind,
      bytes: file.bytes ?? null,
    });
    hashIndex.set(hash, matches);
  }
  const matched = [];
  const unmatched = [];
  for (const item of mobileEvidenceHashes(mobile)) {
    const files = hashIndex.get(item.hash) ?? [];
    if (files.length > 0) matched.push({ ...item, files });
    else unmatched.push(item);
  }
  return {
    manifest_schema: assetManifest?.schema ?? null,
    manifest_file_count: manifestFiles.length,
    manifest_hash_count: hashIndex.size,
    matched,
    unmatched,
    has_match: matched.length > 0,
  };
}

function validIsoDate(value) {
  const time = Date.parse(String(value ?? ""));
  return Number.isFinite(time) ? time : null;
}

function arrayOfStrings(value) {
  return Array.isArray(value) ? value.map((item) => String(item ?? "").trim()).filter(Boolean) : [];
}

function ttsComparisonDecisionSummary(regeneration, comparisonPacket, ttsEvidence) {
  const expectedHashById = new Map(
    (comparisonPacket?.lines ?? [])
      .map((line) => [
        String(line.runtime_event_id ?? "").trim(),
        String(line.runtime?.sha256 ?? "").trim().toLowerCase(),
      ])
      .filter(([id]) => Boolean(id)),
  );
  const expectedIds = new Set(expectedHashById.keys());
  const evidenceRows = Array.isArray(ttsEvidence?.rows_detail) ? ttsEvidence.rows_detail : [];
  const evidenceHashById = new Map(
    evidenceRows
      .map((row) => [
        String(row.runtime_event_id ?? "").trim(),
        String(row.runtime_sha256 ?? "").trim().toLowerCase(),
      ])
      .filter(([id]) => Boolean(id)),
  );
  const missingEvidenceHashIds = [...expectedIds].filter((id) => !/^[a-f0-9]{64}$/u.test(evidenceHashById.get(id) ?? ""));
  const mismatchedEvidenceHashIds = [...expectedIds].filter((id) => {
    const expected = expectedHashById.get(id) ?? "";
    const actual = evidenceHashById.get(id) ?? "";
    return /^[a-f0-9]{64}$/u.test(expected) && /^[a-f0-9]{64}$/u.test(actual) && expected !== actual;
  });
  const expectedAudioSetFingerprint = String(comparisonPacket?.runtime_audio_set_fingerprint ?? "").trim().toLowerCase();
  const evidenceAudioSetFingerprint = String(ttsEvidence?.runtime_audio_set_fingerprint ?? "").trim().toLowerCase();
  const audioSetFingerprintMatch =
    /^[a-f0-9]{64}$/u.test(expectedAudioSetFingerprint) &&
    /^[a-f0-9]{64}$/u.test(evidenceAudioSetFingerprint) &&
    expectedAudioSetFingerprint === evidenceAudioSetFingerprint;
  const buckets = {
    keep_runtime_rows: arrayOfStrings(regeneration?.keep_runtime_rows),
    promote_chatterbox_rows: arrayOfStrings(regeneration?.promote_chatterbox_rows),
    regen_candidate_rows: arrayOfStrings(regeneration?.regen_candidate_rows),
    waiver_rows: arrayOfStrings(regeneration?.waiver_rows),
  };
  const all = Object.values(buckets).flat();
  const unique = new Set(all);
  const unknown = all.filter((id) => !expectedIds.has(id));
  return {
    packet_path: regeneration?.tts_comparison_packet ?? "",
    packet_generated_at: regeneration?.comparison_packet_generated_at ?? "",
    expected_count: expectedIds.size,
    decided_rows: Number(regeneration?.comparison_decided_rows ?? 0),
    unique_decision_count: unique.size,
    duplicate_count: Math.max(0, all.length - unique.size),
    unknown_ids: [...new Set(unknown)],
    expected_audio_set_fingerprint: expectedAudioSetFingerprint,
    evidence_audio_set_fingerprint: evidenceAudioSetFingerprint,
    audio_set_fingerprint_match: audioSetFingerprintMatch,
    runtime_hash_count: evidenceRows.filter((row) => /^[a-f0-9]{64}$/u.test(String(row.runtime_sha256 ?? "").trim().toLowerCase())).length,
    missing_runtime_hash_ids: missingEvidenceHashIds,
    mismatched_runtime_hash_ids: mismatchedEvidenceHashIds,
    regen_candidate_count: buckets.regen_candidate_rows.length,
    waiver_count: buckets.waiver_rows.length,
    keep_runtime_count: buckets.keep_runtime_rows.length,
    promote_chatterbox_count: buckets.promote_chatterbox_rows.length,
    pass:
      regeneration?.tts_comparison_packet === "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html" &&
      regeneration?.comparison_packet_generated_at === comparisonPacket?.generated_at &&
      expectedIds.size === 20 &&
      Number(regeneration?.comparison_decided_rows ?? 0) === 20 &&
      unique.size === 20 &&
      all.length === 20 &&
      unknown.length === 0 &&
      audioSetFingerprintMatch &&
      missingEvidenceHashIds.length === 0 &&
      mismatchedEvidenceHashIds.length === 0,
  };
}

function stableJson(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableJson(value[key])}`).join(",")}}`;
}

function validateEvidence(evidence, packetMetadata, options = {}) {
  const errors = [];
  const warnings = [];
  const allowFutureTimestamps = options.allowFutureTimestamps === true;
  const allowUnlinkedAssetHash = options.allowUnlinkedAssetHash === true;
  const substance = evaluateManualEvidenceSubstance(evidence, { allowFutureTimestamps });
  const sessionChallengeFreshness = validateManualSessionChallenge(
    options.manualSessionChallenge ?? null,
    options.expectedManualSessionChallenge ?? null,
  );
  const sessionChallenge = evaluateManualSessionChallengeEvidence(evidence, options.manualSessionChallenge ?? null);
  const assetMatch = assetHashMatches(options.assetManifest ?? null, evidence?.mobile ?? {});
  const sessionChallengeAsset = evaluateManualSessionChallengeAssetBinding(
    evidence,
    options.assetManifest ?? null,
    options.manualSessionChallenge ?? null,
  );
  const now = Date.now();
  const futureSlackMs = 5 * 60 * 1000;
  if (evidence?.schema !== "donggrol.part1.manual_evidence_export.v1") {
    errors.push("schema must be donggrol.part1.manual_evidence_export.v1");
  }
  if (evidence?.template_only === true) {
    errors.push("template_only=true cannot be imported as real manual evidence; set template_only=false after filling real evidence");
  }
  if (evidence?.source_packet !== "docs/ops/PART1_MANUAL_EVIDENCE_PACKET.html") {
    errors.push("source_packet must be docs/ops/PART1_MANUAL_EVIDENCE_PACKET.html");
  }
  const packetGeneratedAt = packetMetadata?.generated_at ?? null;
  if (!nonEmpty(evidence?.generated_at)) {
    errors.push("generated_at from source packet is required");
  } else if (packetGeneratedAt && evidence.generated_at !== packetGeneratedAt) {
    errors.push("generated_at does not match current manual evidence packet; regenerate or refill evidence");
  }
  const expectedFingerprint = packetMetadata?.source_fingerprint ?? null;
  if (expectedFingerprint && stableJson(evidence?.source_fingerprint ?? null) !== stableJson(expectedFingerprint)) {
    errors.push("source_fingerprint does not match current manual evidence packet; regenerate or refill evidence");
  }
  const generatedTime = validIsoDate(evidence?.generated_at);
  const exportedTime = validIsoDate(evidence?.exported_at);
  if (generatedTime === null) errors.push("generated_at must be an ISO timestamp");
  if (exportedTime === null) errors.push("exported_at must be an ISO timestamp");
  if (generatedTime !== null && exportedTime !== null && exportedTime < generatedTime) {
    errors.push("exported_at is earlier than source packet generated_at");
  }
  if (!allowFutureTimestamps && exportedTime !== null && exportedTime > now + futureSlackMs) {
    errors.push("exported_at is in the future");
  }

  const rows = Array.isArray(evidence?.tts?.rows_detail) ? evidence.tts.rows_detail : [];
  const scoredRows = rows.filter((row) => isFiniteNumber(row.total, 0, 100));
  const scoreTotal = scoredRows.reduce((sum, row) => sum + Number(row.total), 0);
  const scoreAverage = scoredRows.length > 0 ? Number((scoreTotal / scoredRows.length).toFixed(2)) : null;
  const criticalDefects = rows.filter((row) => noteHasCriticalSignal(row.note)).length;
  const ttsPass =
    rows.length === 20 &&
    scoredRows.length === 20 &&
    scoreAverage !== null &&
    scoreAverage >= TTS_THRESHOLD &&
    criticalDefects === 0 &&
    Number(evidence?.tts?.critical_defect_count ?? criticalDefects) === 0;

  if (rows.length !== 20) errors.push(`tts.rows_detail must contain 20 rows, got ${rows.length}`);
  if (scoredRows.length !== 20) errors.push(`tts rows must all have numeric total scores, got ${scoredRows.length}/20`);
  for (const row of rows) {
    for (const field of ["acting", "korean", "scene", "technical", "runtime"]) {
      if (row[field] !== null && row[field] !== undefined && row[field] !== "" && !isFiniteNumber(row[field], 0, 10)) {
        warnings.push(`tts row ${row.no ?? "unknown"} has non-0..10 ${field}`);
      }
    }
  }
  if (scoreAverage !== null && scoreAverage < TTS_THRESHOLD) warnings.push(`tts average ${scoreAverage} is below ${TTS_THRESHOLD}`);
  if (criticalDefects > 0) warnings.push(`critical-like TTS notes found: ${criticalDefects}`);
  if (evidence.public_test_ready === true && !ttsPass) {
    errors.push("public_test_ready=true requires TTS 20/20 average >= 90 and critical defect count 0");
  }

  const regeneration = evidence?.regeneration ?? {};
  const regenDecision = String(regeneration.decision ?? "pending");
  const comparisonSummary = ttsComparisonDecisionSummary(regeneration, options.ttsComparisonPacket ?? null, evidence?.tts ?? {});
  const regenerationPass =
    comparisonSummary.pass &&
    ((regenDecision === "waived" && nonEmpty(regeneration.decision_owner) && nonEmpty(regeneration.notes)) ||
      (regenDecision === "selected" && nonEmpty(regeneration.decision_owner) && nonEmpty(regeneration.notes) && comparisonSummary.regen_candidate_count > 0));
  if (!["selected", "waived", "pending"].includes(regenDecision)) errors.push(`unknown regeneration decision: ${regenDecision}`);
  if (!comparisonSummary.pass) {
    warnings.push("TTS comparison decision coverage, runtime audio fingerprint, and 20/20 runtime SHA-256 hashes must match the current comparison packet");
  }
  if (!nonEmpty(regeneration.decision_owner)) warnings.push("regeneration decision_owner is required");
  if (regenDecision === "selected" && comparisonSummary.regen_candidate_count === 0) {
    warnings.push("selected regeneration decision requires at least one regen_candidate_rows item");
  }
  if ((regenDecision === "selected" || regenDecision === "waived") && !nonEmpty(regeneration.notes)) {
    warnings.push("regeneration decision needs notes");
  }
  if (evidence.public_test_ready === true && !regenerationPass) {
    errors.push("public_test_ready=true requires current TTS comparison coverage plus a waived or selected regeneration decision with owner and notes");
  }

  const mobile = evidence?.mobile ?? {};
  const mobileStartedTime = validIsoDate(mobile.test_started_at);
  const audioUnlockTime = validIsoDate(mobile.audio_unlock_observed_at);
  const firstThreeCompletedTime = validIsoDate(mobile.first_three_minute_completed_at);
  const mobileTimestampsChronological = Boolean(
    mobileStartedTime !== null &&
      audioUnlockTime !== null &&
      audioUnlockTime >= mobileStartedTime &&
      firstThreeCompletedTime !== null &&
      firstThreeCompletedTime >= mobileStartedTime + 180000 &&
      firstThreeCompletedTime >= audioUnlockTime &&
      (exportedTime === null || exportedTime >= audioUnlockTime) &&
      (exportedTime === null || exportedTime >= firstThreeCompletedTime) &&
      (allowFutureTimestamps ||
        (mobileStartedTime <= now + futureSlackMs &&
          audioUnlockTime <= now + futureSlackMs &&
          firstThreeCompletedTime <= now + futureSlackMs)),
  );
  const mobilePass =
    nonEmpty(mobile.device_model) &&
    nonEmpty(mobile.os_browser) &&
    isFiniteNumber(mobile.viewport_width, 360, 430) &&
    isFiniteNumber(mobile.first_three_minute_score, MOBILE_THRESHOLD, 100) &&
    nonEmpty(mobile.test_started_at) &&
    nonEmpty(mobile.audio_unlock_observed_at) &&
    nonEmpty(mobile.first_three_minute_completed_at) &&
    mobileTimestampsChronological &&
    validSha256OrEmpty(mobile.screenshot_sha256) &&
    validSha256OrEmpty(mobile.video_sha256) &&
    hasEvidenceHash(mobile) &&
    (assetMatch.has_match || allowUnlinkedAssetHash) &&
    mobile.audio_unlock_result === "pass" &&
    mobile.public_test_decision === "go" &&
    nonEmpty(mobile.notes);
  if (!nonEmpty(mobile.device_model)) warnings.push("mobile device_model is empty");
  if (!nonEmpty(mobile.os_browser)) warnings.push("mobile os_browser is empty");
  if (!isFiniteNumber(mobile.viewport_width, 360, 430)) warnings.push("mobile viewport_width must be 360-430");
  if (!isFiniteNumber(mobile.first_three_minute_score, MOBILE_THRESHOLD, 100)) {
    warnings.push(`mobile first_three_minute_score must be ${MOBILE_THRESHOLD}-100`);
  }
  if (!nonEmpty(mobile.test_started_at) || mobileStartedTime === null) {
    warnings.push("mobile test_started_at must be present and parseable");
  }
  if (!nonEmpty(mobile.audio_unlock_observed_at) || audioUnlockTime === null) {
    warnings.push("mobile audio_unlock_observed_at must be present and parseable");
  }
  if (!nonEmpty(mobile.first_three_minute_completed_at) || firstThreeCompletedTime === null) {
    warnings.push("mobile first_three_minute_completed_at must be present and parseable");
  }
  if (mobileStartedTime !== null && audioUnlockTime !== null && audioUnlockTime < mobileStartedTime) {
    warnings.push("mobile audio_unlock_observed_at is earlier than test_started_at");
  }
  if (mobileStartedTime !== null && firstThreeCompletedTime !== null && firstThreeCompletedTime < mobileStartedTime + 180000) {
    warnings.push("mobile first_three_minute_completed_at must be at least 180 seconds after test_started_at");
  }
  if (exportedTime !== null && audioUnlockTime !== null && exportedTime < audioUnlockTime) {
    warnings.push("exported_at is earlier than audio_unlock_observed_at");
  }
  if (exportedTime !== null && firstThreeCompletedTime !== null && exportedTime < firstThreeCompletedTime) {
    warnings.push("exported_at is earlier than first_three_minute_completed_at");
  }
  if (!allowFutureTimestamps && mobileStartedTime !== null && mobileStartedTime > now + futureSlackMs) {
    warnings.push("mobile test_started_at is in the future");
  }
  if (!allowFutureTimestamps && audioUnlockTime !== null && audioUnlockTime > now + futureSlackMs) {
    warnings.push("mobile audio_unlock_observed_at is in the future");
  }
  if (!allowFutureTimestamps && firstThreeCompletedTime !== null && firstThreeCompletedTime > now + futureSlackMs) {
    warnings.push("mobile first_three_minute_completed_at is in the future");
  }
  if (!validSha256OrEmpty(mobile.screenshot_sha256)) warnings.push("mobile screenshot_sha256 must be a SHA-256 hex hash when present");
  if (!validSha256OrEmpty(mobile.video_sha256)) warnings.push("mobile video_sha256 must be a SHA-256 hex hash when present");
  if (!hasEvidenceHash(mobile)) warnings.push("mobile screenshot_sha256 or video_sha256 evidence hash is required");
  if (hasEvidenceHash(mobile) && !assetMatch.has_match && !allowUnlinkedAssetHash) {
    warnings.push("mobile screenshot/video SHA-256 does not match docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json");
  }
  if (evidence.public_test_ready === true && hasEvidenceHash(mobile) && !assetMatch.has_match && !allowUnlinkedAssetHash) {
    errors.push("public_test_ready=true requires at least one mobile screenshot/video SHA-256 to match the asset manifest");
  }
  if (mobile.audio_unlock_result !== "pass") warnings.push("mobile audio_unlock_result must be pass");
  if (mobile.public_test_decision !== "go") warnings.push("mobile public_test_decision must be go");
  if (!nonEmpty(mobile.notes)) warnings.push("mobile notes are empty");
  if (evidence.public_test_ready === true && !mobilePass) {
    errors.push("public_test_ready=true requires real-device mobile 360-430px score >= 90, audio unlock pass, and manifest-linked screenshot/video evidence");
  }
  if (evidence.public_test_ready === true && !substance.pass) {
    errors.push(
      `public_test_ready=true requires non-rubber-stamped manual evidence substance: ${substance.blockers.join("; ")}`,
    );
  }
  if (evidence.public_test_ready === true && !sessionChallenge.pass) {
    errors.push(
      `public_test_ready=true requires current manual session challenge binding: ${sessionChallenge.blockers.join("; ")}`,
    );
  }
  if (evidence.public_test_ready === true && !sessionChallengeFreshness.pass) {
    errors.push(
      `public_test_ready=true requires current manual session challenge packet freshness: ${sessionChallengeFreshness.blockers.join("; ")}`,
    );
  }
  if (evidence.public_test_ready === true && !sessionChallengeAsset.pass) {
    errors.push(
      `public_test_ready=true requires challenge phrase to be bound to a matched screenshot/video asset transcript: ${sessionChallengeAsset.blockers.join("; ")}`,
    );
  }
  for (const warning of substance.warnings) warnings.push(`substance guard: ${warning}`);
  for (const warning of sessionChallengeFreshness.warnings) warnings.push(`session challenge freshness: ${warning}`);
  for (const warning of sessionChallenge.warnings) warnings.push(`session challenge: ${warning}`);
  for (const warning of sessionChallengeAsset.warnings) warnings.push(`session challenge asset: ${warning}`);

  const manual003Pass = mobilePass && sessionChallengeFreshness.pass && sessionChallenge.pass && sessionChallengeAsset.pass;

  const publicReady =
    errors.length === 0 &&
    ttsPass &&
    regenerationPass &&
    manual003Pass &&
    substance.pass &&
    evidence.public_test_ready === true;
  if (publicReady !== true && evidence.public_test_ready === true) {
    errors.push("public_test_ready=true contradicts recomputed evidence checks");
  }

  return {
    valid_structure: errors.length === 0,
    public_test_ready: publicReady,
    gates: {
      "MANUAL-001": {
        status: ttsPass ? "pass" : rows.length === 20 && scoredRows.length === 20 ? "fail" : "pending",
        evidence: {
          rows: rows.length,
          scored_rows: scoredRows.length,
          unscored_rows: Math.max(0, 20 - scoredRows.length),
          score_total: scoredRows.length === 20 ? scoreTotal : null,
          score_average: scoredRows.length === 20 ? scoreAverage : null,
          critical_defect_count: criticalDefects,
          pass_threshold_average: TTS_THRESHOLD,
          source: null,
        },
      },
      "MANUAL-002": {
        status: regenerationPass && ttsPass ? "pass" : "pending",
        evidence: {
          decision: regenDecision,
          decision_owner: regeneration.decision_owner ?? "",
          notes: regeneration.notes ?? "",
          tts_comparison_packet: regeneration.tts_comparison_packet ?? "",
          comparison_packet_generated_at: regeneration.comparison_packet_generated_at ?? "",
          comparison_decided_rows: comparisonSummary.decided_rows,
          comparison_unique_decision_count: comparisonSummary.unique_decision_count,
          comparison_unknown_ids: comparisonSummary.unknown_ids,
          runtime_audio_set_fingerprint: comparisonSummary.evidence_audio_set_fingerprint,
          expected_runtime_audio_set_fingerprint: comparisonSummary.expected_audio_set_fingerprint,
          audio_set_fingerprint_match: comparisonSummary.audio_set_fingerprint_match,
          runtime_hash_count: comparisonSummary.runtime_hash_count,
          missing_runtime_hash_ids: comparisonSummary.missing_runtime_hash_ids,
          mismatched_runtime_hash_ids: comparisonSummary.mismatched_runtime_hash_ids,
          keep_runtime_count: comparisonSummary.keep_runtime_count,
          promote_chatterbox_count: comparisonSummary.promote_chatterbox_count,
          regen_candidate_count: comparisonSummary.regen_candidate_count,
          waiver_count: comparisonSummary.waiver_count,
          source: null,
        },
      },
      "MANUAL-003": {
        status: manual003Pass ? "pass" : "pending",
        evidence: {
          device_model: mobile.device_model ?? "",
          os_browser: mobile.os_browser ?? "",
          viewport_width: mobile.viewport_width ?? null,
          first_three_minute_score: mobile.first_three_minute_score ?? null,
          test_started_at: mobile.test_started_at ?? "",
          audio_unlock_observed_at: mobile.audio_unlock_observed_at ?? "",
          first_three_minute_completed_at: mobile.first_three_minute_completed_at ?? "",
          screenshot_sha256: mobile.screenshot_sha256 ?? "",
          video_sha256: mobile.video_sha256 ?? "",
          evidence_asset_manifest: "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json",
          evidence_asset_hash_match: assetMatch.has_match,
          evidence_asset_matched_files: assetMatch.matched.flatMap((item) => item.files.map((file) => file.file)),
          challenge_packet_freshness_pass: sessionChallengeFreshness.pass,
          challenge_packet_freshness_status: sessionChallengeFreshness.status,
          challenge_pass: sessionChallenge.pass,
          challenge_asset_binding_pass: sessionChallengeAsset.pass,
          challenge_asset_phrase_bound_files: sessionChallengeAsset.phrase_bound_file_count,
          audio_unlock_result: mobile.audio_unlock_result ?? "pending",
          public_test_decision: mobile.public_test_decision ?? "pending",
          notes: mobile.notes ?? "",
          source: null,
        },
      },
    },
    metrics: {
      source_packet: evidence?.source_packet ?? null,
      packet_generated_at: packetGeneratedAt,
      evidence_generated_at: evidence?.generated_at ?? null,
      evidence_exported_at: evidence?.exported_at ?? null,
      source_fingerprint_match:
        packetMetadata?.source_fingerprint
          ? stableJson(evidence?.source_fingerprint ?? null) === stableJson(packetMetadata.source_fingerprint)
          : null,
      tts_rows: rows.length,
      tts_scored_rows: scoredRows.length,
      tts_average: scoreAverage,
      tts_critical_defects: criticalDefects,
      regeneration_decision: regenDecision,
      tts_comparison_packet: comparisonSummary.packet_path,
      tts_comparison_packet_generated_at: comparisonSummary.packet_generated_at,
      tts_comparison_decided_rows: comparisonSummary.decided_rows,
      tts_comparison_unique_decision_count: comparisonSummary.unique_decision_count,
      tts_comparison_duplicate_count: comparisonSummary.duplicate_count,
      tts_comparison_unknown_ids: comparisonSummary.unknown_ids.join(","),
      tts_comparison_pass: comparisonSummary.pass,
      tts_runtime_audio_set_fingerprint: comparisonSummary.evidence_audio_set_fingerprint,
      tts_expected_audio_set_fingerprint: comparisonSummary.expected_audio_set_fingerprint,
      tts_audio_set_fingerprint_match: comparisonSummary.audio_set_fingerprint_match,
      tts_runtime_hash_count: comparisonSummary.runtime_hash_count,
      tts_missing_runtime_hash_ids: comparisonSummary.missing_runtime_hash_ids.join(","),
      tts_mismatched_runtime_hash_ids: comparisonSummary.mismatched_runtime_hash_ids.join(","),
      mobile_viewport_width: mobile.viewport_width ?? null,
      mobile_first_three_minute_score: mobile.first_three_minute_score ?? null,
      mobile_test_started_at: mobile.test_started_at ?? "",
      mobile_audio_unlock_observed_at: mobile.audio_unlock_observed_at ?? "",
      mobile_first_three_minute_completed_at: mobile.first_three_minute_completed_at ?? "",
      mobile_timestamps_chronological: mobileTimestampsChronological,
      mobile_has_artifact_hash: hasEvidenceHash(mobile),
      mobile_asset_manifest_schema: assetMatch.manifest_schema,
      mobile_asset_manifest_file_count: assetMatch.manifest_file_count,
      mobile_asset_manifest_hash_count: assetMatch.manifest_hash_count,
      mobile_asset_hash_match: assetMatch.has_match,
      mobile_asset_matched_files: assetMatch.matched.flatMap((item) => item.files.map((file) => file.file)),
      mobile_asset_unmatched_hash_fields: assetMatch.unmatched.map((item) => item.field),
      mobile_audio_unlock_result: mobile.audio_unlock_result ?? "pending",
      mobile_public_test_decision: mobile.public_test_decision ?? "pending",
      substance_guard_pass: substance.pass,
      substance_guard_blockers: substance.blockers,
      tts_substantive_note_count: substance.tts.substantive_note_count,
      tts_distinct_substantive_note_count: substance.tts.distinct_substantive_note_count,
      tts_distinct_total_scores: substance.tts.distinct_total_scores,
      mobile_observation_category_count: substance.mobile.observation_category_count,
      mobile_first_three_minute_duration_seconds: substance.mobile.first_three_minute_duration_seconds,
      manual_session_challenge_pass: sessionChallenge.pass,
      manual_session_challenge_status: sessionChallenge.status,
      manual_session_challenge_nonce: sessionChallenge.challenge_nonce,
      manual_session_challenge_phrase: sessionChallenge.challenge_phrase,
      manual_session_challenge_freshness_pass: sessionChallengeFreshness.pass,
      manual_session_challenge_freshness_status: sessionChallengeFreshness.status,
      manual_session_challenge_asset_binding_pass: sessionChallengeAsset.pass,
      manual_session_challenge_asset_binding_status: sessionChallengeAsset.status,
      manual_session_challenge_asset_phrase_bound_files: sessionChallengeAsset.phrase_bound_file_count,
    },
    substance_guard: substance,
    manual_session_challenge_guard: sessionChallenge,
    manual_session_challenge_freshness_guard: sessionChallengeFreshness,
    manual_session_challenge_asset_binding_guard: sessionChallengeAsset,
    errors,
    warnings,
  };
}

function gate(status, id) {
  const item = status.gates.find((entry) => entry.id === id);
  if (!item) throw new Error(`Missing manual gate ${id}`);
  return item;
}

function applyStatus(status, validation, inputPath) {
  const source = path.relative(root, inputPath).replace(/\\/gu, "/");
  for (const id of ["MANUAL-001", "MANUAL-002", "MANUAL-003"]) {
    const target = gate(status, id);
    target.status = validation.gates[id].status;
    target.evidence = {
      ...validation.gates[id].evidence,
      source,
    };
  }
  status.updated_at = new Date().toISOString();
  status.decision = validation.public_test_ready ? "go" : "pending";
  status.public_test_ready = validation.public_test_ready;
  status.notes = validation.public_test_ready
    ? "Filled manual evidence import validated TTS listening, regeneration decision, and real-device mobile checks as pass."
    : "Filled manual evidence import did not satisfy every Public Test GO condition.";
  status.last_manual_evidence_import = {
    source,
    public_test_ready: validation.public_test_ready,
    imported_at: status.updated_at,
  };
  return status;
}

function markdown(audit) {
  return [
    "# Part 1 Manual Evidence Import Audit",
    "",
    `- Generated: ${audit.generated_at}`,
    `- Input: \`${audit.input}\``,
    `- Dry run: ${audit.dry_run}`,
    `- Valid structure: ${audit.validation.valid_structure}`,
    `- Public Test GO evidence: ${audit.validation.public_test_ready ? "pass" : "not proven"}`,
    "",
    "## Metrics",
    "",
    "| Item | Value |",
    "|---|---|",
    ...Object.entries(audit.validation.metrics).map(([key, value]) => `| ${key} | ${String(value ?? "")} |`),
    "",
    "## Gate Results",
    "",
    "| Gate | Status |",
    "|---|---|",
    ...Object.entries(audit.validation.gates).map(([id, value]) => `| ${id} | ${value.status} |`),
    "",
    "## Errors",
    "",
    ...(audit.validation.errors.length > 0 ? audit.validation.errors.map((item) => `- ${item}`) : ["- none"]),
    "",
    "## Warnings",
    "",
    ...(audit.validation.warnings.length > 0 ? audit.validation.warnings.map((item) => `- ${item}`) : ["- none"]),
    "",
  ].join("\n");
}

const args = parseArgs(process.argv.slice(2));

if (args.contract) {
  console.log(JSON.stringify(contract(), null, 2));
  process.exit(0);
}

const selfTestMode =
  args.selfTest ||
  args.selfTestInvalid ||
  args.selfTestTemplateOnly ||
  args.selfTestUnlinkedAsset ||
  args.selfTestLinkedAsset ||
  args.selfTestLowTtsAverage ||
  args.selfTestCriticalTtsDefect ||
  args.selfTestRegenerationNoNotes ||
  args.selfTestRegenerationUnknownDecision ||
  args.selfTestMobileLowScore ||
  args.selfTestMobileAudioFail ||
  args.selfTestMobileViewportOutOfRange ||
  args.selfTestStalePacket ||
  args.selfTestFutureTimestamp ||
  args.selfTestReverseTimestamp ||
  args.selfTestTtsComparisonMissing ||
  args.selfTestTtsFingerprintMismatch ||
  args.selfTestRubberStampedTts ||
  args.selfTestRubberStampedMobile ||
  args.selfTestShortMobileSession ||
  args.selfTestMissingChallenge ||
  args.selfTestStaleChallenge ||
  args.selfTestStaleChallengePacket ||
  args.selfTestChallengeNotVisible ||
  args.selfTestChallengeAssetMissing;
const inputPath = selfTestMode ? path.join(root, "self-test-memory-only.json") : args.input;
const evidence = args.selfTest
  ? sampleEvidence()
  : args.selfTestInvalid
    ? invalidSampleEvidence()
    : args.selfTestTemplateOnly
      ? templateOnlySampleEvidence()
      : args.selfTestUnlinkedAsset
        ? unlinkedAssetSampleEvidence()
        : args.selfTestLinkedAsset
          ? linkedAssetSampleEvidence()
          : args.selfTestLowTtsAverage
            ? lowTtsAverageSampleEvidence()
            : args.selfTestCriticalTtsDefect
              ? criticalTtsDefectSampleEvidence()
              : args.selfTestRegenerationNoNotes
                ? regenerationNoNotesSampleEvidence()
                : args.selfTestRegenerationUnknownDecision
                  ? regenerationUnknownDecisionSampleEvidence()
                  : args.selfTestMobileLowScore
                    ? mobileLowScoreSampleEvidence()
                    : args.selfTestMobileAudioFail
                      ? mobileAudioFailSampleEvidence()
                      : args.selfTestMobileViewportOutOfRange
                        ? mobileViewportOutOfRangeSampleEvidence()
                        : args.selfTestStalePacket
                          ? stalePacketSampleEvidence()
                        : args.selfTestFutureTimestamp
                          ? futureTimestampSampleEvidence()
                          : args.selfTestReverseTimestamp
                            ? reverseTimestampSampleEvidence()
                            : args.selfTestTtsComparisonMissing
                              ? ttsComparisonMissingSampleEvidence()
                              : args.selfTestTtsFingerprintMismatch
                                ? ttsFingerprintMismatchSampleEvidence()
                                : args.selfTestRubberStampedTts
                                  ? rubberStampedTtsSampleEvidence()
                                  : args.selfTestRubberStampedMobile
                                    ? rubberStampedMobileSampleEvidence()
                                    : args.selfTestShortMobileSession
                                      ? shortMobileSessionSampleEvidence()
                                      : args.selfTestMissingChallenge
                                        ? missingChallengeSampleEvidence()
                                        : args.selfTestStaleChallenge
                                          ? staleChallengeSampleEvidence()
                                          : args.selfTestStaleChallengePacket
                                            ? staleChallengePacketSampleEvidence()
                                            : args.selfTestChallengeNotVisible
                                              ? challengeNotVisibleSampleEvidence()
                                              : args.selfTestChallengeAssetMissing
                                                ? challengeAssetMissingSampleEvidence()
                                      : JSON.parse((await readFile(inputPath, "utf8")).replace(/^\uFEFF/u, ""));
const packetMetadata = selfTestMode
  ? {
      generated_at: args.selfTestFutureTimestamp ? "2026-01-01T00:00:00.000Z" : "2099-01-01T00:00:00.000Z",
      source_fingerprint: SELF_TEST_SOURCE_FINGERPRINT,
    }
  : JSON.parse((await readFile(path.join(root, "docs", "ops", "PART1_MANUAL_EVIDENCE_PACKET.json"), "utf8")).replace(/^\uFEFF/u, ""));
const ttsComparisonPacket = selfTestMode
  ? {
      generated_at: "2099-01-01T00:00:00.000Z",
      runtime_audio_set_fingerprint: SELF_TEST_RUNTIME_AUDIO_SET_FINGERPRINT,
      lines: SELF_TEST_TTS_EVENT_IDS.map((runtime_event_id) => ({
        runtime_event_id,
        runtime: { sha256: SELF_TEST_RUNTIME_SHA_BY_EVENT.get(runtime_event_id) },
      })),
    }
  : JSON.parse((await readFile(ttsComparisonPacketPath, "utf8")).replace(/^\uFEFF/u, ""));
const assetManifest = selfTestMode
  ? syntheticAssetManifest(args)
  : JSON.parse((await readFile(assetManifestPath, "utf8")).replace(/^\uFEFF/u, ""));
const manualSessionChallenge = selfTestMode
  ? args.selfTestStaleChallengePacket
    ? staleChallengePacket()
    : selfTestChallenge()
  : JSON.parse((await readFile(manualSessionChallengePath, "utf8")).replace(/^\uFEFF/u, ""));
const scorecard = selfTestMode
  ? null
  : JSON.parse((await readFile(scorecardPath, "utf8")).replace(/^\uFEFF/u, ""));
const expectedManualSessionChallenge = selfTestMode
  ? selfTestChallenge()
  : buildManualSessionChallenge({
      packet: packetMetadata,
      comparison: ttsComparisonPacket,
      scorecard,
      generatedAt: manualSessionChallenge?.generated_at ?? new Date().toISOString(),
    });
const validation = validateEvidence(evidence, packetMetadata, {
  allowFutureTimestamps: selfTestMode && !args.selfTestFutureTimestamp,
  allowUnlinkedAssetHash: args.selfTest || args.selfTestInvalid || args.selfTestTemplateOnly,
  assetManifest,
  ttsComparisonPacket,
  manualSessionChallenge,
  expectedManualSessionChallenge,
});
for (const id of Object.keys(validation.gates)) {
  validation.gates[id].evidence.source = selfTestMode ? "self-test-memory-only" : path.relative(root, inputPath).replace(/\\/gu, "/");
}

const audit = {
  schema: "donggrol.part1.manual_evidence_import_audit.v1",
  generated_at: new Date().toISOString(),
  input: selfTestMode ? "self-test-memory-only" : path.relative(root, inputPath).replace(/\\/gu, "/"),
  dry_run: args.dryRun || selfTestMode,
  self_test: args.selfTest,
  self_test_invalid: args.selfTestInvalid,
  self_test_template_only: args.selfTestTemplateOnly,
  self_test_unlinked_asset: args.selfTestUnlinkedAsset,
  self_test_linked_asset: args.selfTestLinkedAsset,
  self_test_low_tts_average: args.selfTestLowTtsAverage,
  self_test_critical_tts_defect: args.selfTestCriticalTtsDefect,
  self_test_regeneration_no_notes: args.selfTestRegenerationNoNotes,
  self_test_regeneration_unknown_decision: args.selfTestRegenerationUnknownDecision,
  self_test_mobile_low_score: args.selfTestMobileLowScore,
  self_test_mobile_audio_fail: args.selfTestMobileAudioFail,
  self_test_mobile_viewport_out_of_range: args.selfTestMobileViewportOutOfRange,
  self_test_stale_packet: args.selfTestStalePacket,
  self_test_future_timestamp: args.selfTestFutureTimestamp,
  self_test_reverse_timestamp: args.selfTestReverseTimestamp,
  self_test_tts_comparison_missing: args.selfTestTtsComparisonMissing,
  self_test_tts_fingerprint_mismatch: args.selfTestTtsFingerprintMismatch,
  self_test_rubber_stamped_tts: args.selfTestRubberStampedTts,
  self_test_rubber_stamped_mobile: args.selfTestRubberStampedMobile,
  self_test_short_mobile_session: args.selfTestShortMobileSession,
  self_test_missing_challenge: args.selfTestMissingChallenge,
  self_test_stale_challenge: args.selfTestStaleChallenge,
  self_test_stale_challenge_packet: args.selfTestStaleChallengePacket,
  self_test_challenge_not_visible: args.selfTestChallengeNotVisible,
  self_test_challenge_asset_missing: args.selfTestChallengeAssetMissing,
  validation,
  wrote_status: false,
  wrote_audit: !selfTestMode,
};

if (!selfTestMode) {
  await mkdir(outputDir, { recursive: true });
  if (validation.valid_structure && !args.dryRun) {
    const status = JSON.parse((await readFile(statusPath, "utf8")).replace(/^\uFEFF/u, ""));
    applyStatus(status, validation, inputPath);
    await writeFile(statusPath, `${JSON.stringify(status, null, 2)}\n`, "utf8");
    audit.wrote_status = true;
  }
  await writeFile(auditJsonPath, `${JSON.stringify(audit, null, 2)}\n`, "utf8");
  await writeFile(auditMdPath, markdown(audit), "utf8");
}

const expectedRejected =
  args.selfTestInvalid ||
  args.selfTestTemplateOnly ||
  args.selfTestUnlinkedAsset ||
  args.selfTestLowTtsAverage ||
  args.selfTestCriticalTtsDefect ||
  args.selfTestRegenerationNoNotes ||
  args.selfTestRegenerationUnknownDecision ||
  args.selfTestMobileLowScore ||
  args.selfTestMobileAudioFail ||
  args.selfTestMobileViewportOutOfRange ||
  args.selfTestStalePacket ||
  args.selfTestFutureTimestamp ||
  args.selfTestReverseTimestamp ||
  args.selfTestTtsComparisonMissing ||
  args.selfTestTtsFingerprintMismatch ||
  args.selfTestRubberStampedTts ||
  args.selfTestRubberStampedMobile ||
  args.selfTestShortMobileSession ||
  args.selfTestMissingChallenge ||
  args.selfTestStaleChallenge ||
  args.selfTestStaleChallengePacket ||
  args.selfTestChallengeNotVisible ||
  args.selfTestChallengeAssetMissing
  ? !validation.valid_structure &&
    validation.public_test_ready === false &&
    validation.errors.length > 0
  : null;

console.log(JSON.stringify({
  valid_structure: validation.valid_structure,
  public_test_ready: validation.public_test_ready,
  dry_run: audit.dry_run,
  self_test: args.selfTest,
  self_test_invalid: args.selfTestInvalid,
  self_test_template_only: args.selfTestTemplateOnly,
  self_test_unlinked_asset: args.selfTestUnlinkedAsset,
  self_test_linked_asset: args.selfTestLinkedAsset,
  self_test_low_tts_average: args.selfTestLowTtsAverage,
  self_test_critical_tts_defect: args.selfTestCriticalTtsDefect,
  self_test_regeneration_no_notes: args.selfTestRegenerationNoNotes,
  self_test_regeneration_unknown_decision: args.selfTestRegenerationUnknownDecision,
  self_test_mobile_low_score: args.selfTestMobileLowScore,
  self_test_mobile_audio_fail: args.selfTestMobileAudioFail,
  self_test_mobile_viewport_out_of_range: args.selfTestMobileViewportOutOfRange,
  self_test_stale_packet: args.selfTestStalePacket,
  self_test_future_timestamp: args.selfTestFutureTimestamp,
  self_test_reverse_timestamp: args.selfTestReverseTimestamp,
  self_test_tts_comparison_missing: args.selfTestTtsComparisonMissing,
  self_test_tts_fingerprint_mismatch: args.selfTestTtsFingerprintMismatch,
  self_test_rubber_stamped_tts: args.selfTestRubberStampedTts,
  self_test_rubber_stamped_mobile: args.selfTestRubberStampedMobile,
  self_test_short_mobile_session: args.selfTestShortMobileSession,
  self_test_missing_challenge: args.selfTestMissingChallenge,
  self_test_stale_challenge: args.selfTestStaleChallenge,
  self_test_stale_challenge_packet: args.selfTestStaleChallengePacket,
  self_test_challenge_not_visible: args.selfTestChallengeNotVisible,
  self_test_challenge_asset_missing: args.selfTestChallengeAssetMissing,
  expected_rejected: expectedRejected,
  wrote_status: audit.wrote_status,
  errors: validation.errors.length,
  warnings: validation.warnings.length,
  substance_guard_pass: validation.substance_guard.pass,
  substance_guard_blockers: validation.substance_guard.blockers.length,
  manual_session_challenge_pass: validation.manual_session_challenge_guard.pass,
  manual_session_challenge_blockers: validation.manual_session_challenge_guard.blockers.length,
  manual_session_challenge_freshness_pass: validation.manual_session_challenge_freshness_guard.pass,
  manual_session_challenge_freshness_blockers: validation.manual_session_challenge_freshness_guard.blockers.length,
  manual_session_challenge_asset_binding_pass: validation.manual_session_challenge_asset_binding_guard.pass,
  manual_session_challenge_asset_binding_blockers: validation.manual_session_challenge_asset_binding_guard.blockers.length,
  gates: Object.fromEntries(Object.entries(validation.gates).map(([id, value]) => [id, value.status])),
}, null, 2));

if (
  args.selfTestInvalid ||
  args.selfTestTemplateOnly ||
  args.selfTestUnlinkedAsset ||
  args.selfTestLowTtsAverage ||
  args.selfTestCriticalTtsDefect ||
  args.selfTestRegenerationNoNotes ||
  args.selfTestRegenerationUnknownDecision ||
  args.selfTestMobileLowScore ||
  args.selfTestMobileAudioFail ||
  args.selfTestMobileViewportOutOfRange ||
  args.selfTestStalePacket ||
  args.selfTestFutureTimestamp ||
  args.selfTestReverseTimestamp ||
  args.selfTestTtsComparisonMissing ||
  args.selfTestTtsFingerprintMismatch ||
    args.selfTestRubberStampedTts ||
    args.selfTestRubberStampedMobile ||
    args.selfTestShortMobileSession ||
    args.selfTestMissingChallenge ||
    args.selfTestStaleChallenge ||
    args.selfTestStaleChallengePacket ||
    args.selfTestChallengeNotVisible ||
    args.selfTestChallengeAssetMissing
  ) {
  if (!expectedRejected) process.exitCode = 1;
} else if (!validation.valid_structure) {
  process.exitCode = 1;
}
