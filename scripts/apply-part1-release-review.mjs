import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const defaultInputPath = path.join(root, "docs", "ops", "PART1_RELEASE_REVIEW_RESULTS.json");
const statusPath = path.join(root, "docs", "ops", "PART1_MANUAL_PUBLIC_TEST_STATUS.json");
const templatePath = path.join(root, "docs", "ops", "PART1_TTS_20LINE_LISTENING_TEMPLATE.md");
const assetManifestPath = path.join(root, "docs", "ops", "PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json");
const TTS_THRESHOLD = 90;
const MOBILE_THRESHOLD = 90;

function parseArgs(argv) {
  const args = {
    input: defaultInputPath,
    contract: false,
    selfTestLinkedAsset: false,
    selfTestUnlinkedAsset: false,
    selfTestLegacyMobile: false,
    dryRun: false,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--contract" || token === "--help") args.contract = true;
    else if (token === "--self-test-linked-asset") args.selfTestLinkedAsset = true;
    else if (token === "--self-test-unlinked-asset") args.selfTestUnlinkedAsset = true;
    else if (token === "--self-test-legacy-mobile") args.selfTestLegacyMobile = true;
    else if (token === "--dry-run") args.dryRun = true;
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
    command: "npm run ops:part1:apply-review -- --input docs/ops/PART1_RELEASE_REVIEW_RESULTS.json",
    input_schema: "donggrol.part1.release_review_results.v2",
    legacy_schema_accepted_as_non_go: "donggrol.part1.release_review_results.v1",
    writes_when_not_dry_run: [
      "docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json",
      "docs/ops/PART1_TTS_20LINE_LISTENING_TEMPLATE.md",
    ],
    pass_criteria: {
      tts: "20/20 scored rows, average >= 90, critical defect count 0",
      regeneration: "waive_no_regeneration_needed or select_candidates with regeneration notes",
      mobile: "real-device notes present, viewport 360-430px, first-three-minute score >= 90, audio_unlock_result=pass, public_test_decision=go, chronological timestamps present, screenshot/video SHA-256 present, and at least one hash matches docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json",
    },
    safety: "This legacy review importer cannot open Public GO from mobile notes alone. MANUAL-003 requires a manifest-linked screenshot/video hash.",
  };
}

function readJson(filePath, fallback = null) {
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/u, ""));
  } catch {
    return fallback;
  }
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
  const hashIndex = new Map();
  for (const file of manifestFiles) {
    const hash = normalizedSha256(file.sha256);
    if (!hash || !["screenshot", "video"].includes(String(file.kind ?? ""))) continue;
    const matches = hashIndex.get(hash) ?? [];
    matches.push({ file: file.file, kind: file.kind, bytes: file.bytes ?? null });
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
    manifest_file_count: manifestFiles.length,
    manifest_hash_count: hashIndex.size,
    matched,
    unmatched,
    has_match: matched.length > 0,
  };
}

function nonEmpty(value) {
  return String(value ?? "").trim().length > 0;
}

function parseTime(value) {
  const time = Date.parse(String(value ?? ""));
  return Number.isFinite(time) ? time : null;
}

function isNumberInRange(value, min, max) {
  const number = Number(value);
  return Number.isFinite(number) && number >= min && number <= max;
}

function isCritical(note) {
  return /critical|fatal|p0_fail|\bfail\b|regenerate|치명|실패|재생성/iu.test(String(note ?? ""));
}

function scoreLine(row) {
  const total = Number(row.total);
  return Number.isFinite(total) ? total : null;
}

function hasRegenerationSignal(row) {
  return /regenerate|재생성/iu.test(String(row?.note ?? ""));
}

function validateReview(review, assetManifest) {
  const errors = [];
  const warnings = [];
  if (!["donggrol.part1.release_review_results.v1", "donggrol.part1.release_review_results.v2"].includes(review?.schema)) {
    errors.push("schema must be donggrol.part1.release_review_results.v1 or v2");
  }

  const ttsRows = Array.isArray(review?.tts_reviews) ? review.tts_reviews : [];
  const scoredRows = ttsRows.filter((row) => scoreLine(row) !== null);
  const totalScore = scoredRows.reduce((sum, row) => sum + Number(row.total), 0);
  const averageScore = scoredRows.length > 0 ? Number((totalScore / scoredRows.length).toFixed(2)) : null;
  const criticalDefects = ttsRows.filter((row) => isCritical(row.note)).length;
  const ttsComplete = ttsRows.length === 20 && scoredRows.length === 20;
  const ttsPass = ttsComplete && averageScore !== null && averageScore >= TTS_THRESHOLD && criticalDefects === 0;
  if (ttsRows.length !== 20) errors.push(`tts_reviews must contain 20 rows, got ${ttsRows.length}`);
  if (scoredRows.length !== 20) warnings.push(`tts_reviews has ${scoredRows.length}/20 scored rows`);
  if (averageScore !== null && averageScore < TTS_THRESHOLD) warnings.push(`TTS average ${averageScore} is below ${TTS_THRESHOLD}`);
  if (criticalDefects > 0) warnings.push(`critical-like TTS notes found: ${criticalDefects}`);

  const regenerationWaived = review?.tts_candidate_decision === "waive_no_regeneration_needed";
  const regenerationSelected =
    review?.tts_candidate_decision === "select_candidates" && ttsRows.some((row) => hasRegenerationSignal(row));
  const regenerationPass = ttsPass && (regenerationWaived || regenerationSelected);
  if (!["waive_no_regeneration_needed", "select_candidates"].includes(String(review?.tts_candidate_decision ?? ""))) {
    warnings.push("tts_candidate_decision must be waive_no_regeneration_needed or select_candidates");
  }

  const mobile = review?.mobile_review ?? {};
  const testStartedAt = parseTime(mobile.test_started_at);
  const audioUnlockObservedAt = parseTime(mobile.audio_unlock_observed_at);
  const exportedAt = parseTime(review?.exported_at);
  const now = Date.now();
  const futureSlackMs = 5 * 60 * 1000;
  const chronological = Boolean(
    testStartedAt !== null &&
      audioUnlockObservedAt !== null &&
      audioUnlockObservedAt >= testStartedAt &&
      (exportedAt === null || exportedAt >= audioUnlockObservedAt) &&
      testStartedAt <= now + futureSlackMs &&
      audioUnlockObservedAt <= now + futureSlackMs,
  );
  const assetMatch = assetHashMatches(assetManifest, mobile);
  const mobilePass =
    isNumberInRange(mobile.first_three_minute_score, MOBILE_THRESHOLD, 100) &&
    isNumberInRange(mobile.viewport_width, 360, 430) &&
    nonEmpty(mobile.device_model) &&
    nonEmpty(mobile.os_browser) &&
    nonEmpty(mobile.first_three_minute_notes) &&
    nonEmpty(mobile.touch_response_notes) &&
    nonEmpty(mobile.test_started_at) &&
    nonEmpty(mobile.audio_unlock_observed_at) &&
    chronological &&
    mobileEvidenceHashes(mobile).length > 0 &&
    assetMatch.has_match &&
    String(mobile.evidence_asset_manifest ?? "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json") ===
      "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json" &&
    mobile.audio_unlock_result === "pass" &&
    mobile.public_test_decision === "go";

  if (!isNumberInRange(mobile.viewport_width, 360, 430)) warnings.push("mobile viewport_width must be 360-430");
  if (!isNumberInRange(mobile.first_three_minute_score, MOBILE_THRESHOLD, 100)) {
    warnings.push(`mobile first_three_minute_score must be ${MOBILE_THRESHOLD}-100`);
  }
  if (testStartedAt === null) warnings.push("mobile test_started_at is required");
  if (audioUnlockObservedAt === null) warnings.push("mobile audio_unlock_observed_at is required");
  if (testStartedAt !== null && audioUnlockObservedAt !== null && audioUnlockObservedAt < testStartedAt) {
    warnings.push("mobile audio_unlock_observed_at is earlier than test_started_at");
  }
  if (exportedAt !== null && audioUnlockObservedAt !== null && exportedAt < audioUnlockObservedAt) {
    warnings.push("exported_at is earlier than audio_unlock_observed_at");
  }
  if (testStartedAt !== null && testStartedAt > now + futureSlackMs) warnings.push("mobile test_started_at is in the future");
  if (audioUnlockObservedAt !== null && audioUnlockObservedAt > now + futureSlackMs) {
    warnings.push("mobile audio_unlock_observed_at is in the future");
  }
  if (mobileEvidenceHashes(mobile).length === 0) warnings.push("mobile screenshot_sha256 or video_sha256 is required");
  if (mobileEvidenceHashes(mobile).length > 0 && !assetMatch.has_match) {
    errors.push("MANUAL-003 requires a screenshot/video SHA-256 matching PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json");
  }
  if (mobile.audio_unlock_result !== "pass") warnings.push("mobile audio_unlock_result must be pass");
  if (mobile.public_test_decision !== "go") warnings.push("mobile public_test_decision must be go");

  return {
    valid_structure: errors.length === 0,
    public_test_ready: errors.length === 0 && ttsPass && regenerationPass && mobilePass,
    errors,
    warnings,
    ttsRows,
    scoredRows,
    averageScore,
    totalScore,
    criticalDefects,
    ttsPass,
    regenerationPass,
    mobilePass,
    assetMatch,
  };
}

function fixtureReview({ linkedAsset = true, legacyMobile = false } = {}) {
  const now = new Date();
  const started = new Date(now.getTime() - 8 * 60 * 1000);
  const unlocked = new Date(now.getTime() - 7 * 60 * 1000);
  const hash = linkedAsset
    ? "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"
    : "cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc";
  const mobileReview = legacyMobile
    ? {
        device_model: "Self-test phone",
        os_browser: "Self-test browser",
        viewport_width: 390,
        first_three_minute_score: 94,
        first_three_minute_notes: "Legacy mobile fixture without timestamp or asset hash.",
        touch_response_notes: "Touch response pass.",
        audio_unlock_result: "pass",
        replay_fatigue_notes: "none",
        public_test_decision: "go",
      }
    : {
        device_model: "Self-test phone",
        os_browser: "Self-test browser",
        viewport_width: 390,
        first_three_minute_score: 94,
        first_three_minute_notes: "Self-test first three minutes pass.",
        touch_response_notes: "Self-test touch response pass.",
        test_started_at: started.toISOString(),
        audio_unlock_observed_at: unlocked.toISOString(),
        evidence_asset_manifest: "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json",
        evidence_asset_file: "docs/ops/manual-evidence-assets/self-test-linked-screenshot.png",
        screenshot_sha256: hash,
        video_sha256: "",
        audio_unlock_result: "pass",
        replay_fatigue_notes: "none",
        public_test_decision: "go",
      };
  return {
    schema: "donggrol.part1.release_review_results.v2",
    exported_at: now.toISOString(),
    listener: "self-test",
    device_or_headphones: "self-test headphones",
    tts_candidate_decision: "waive_no_regeneration_needed",
    tts_reviews: Array.from({ length: 20 }, (_, index) => ({
      no: index + 1,
      id: `SELF-TEST-${String(index + 1).padStart(2, "0")}`,
      total: 94,
      acting: 9,
      korean: 10,
      scene: 9,
      technical: 9,
      runtime: 10,
      note: "pass",
    })),
    mobile_review: mobileReview,
  };
}

function syntheticAssetManifest() {
  return {
    schema: "donggrol.part1.manual_evidence_asset_manifest.v1",
    files: [
      {
        file: "docs/ops/manual-evidence-assets/self-test-linked-screenshot.png",
        kind: "screenshot",
        bytes: 1200,
        sha256: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
      },
    ],
  };
}

function runSelfTest(args) {
  const review = fixtureReview({
    linkedAsset: !args.selfTestUnlinkedAsset,
    legacyMobile: args.selfTestLegacyMobile,
  });
  const validation = validateReview(review, syntheticAssetManifest());
  const expectedRejected = args.selfTestUnlinkedAsset || args.selfTestLegacyMobile;
  const pass = expectedRejected ? validation.public_test_ready === false : validation.public_test_ready === true;
  return {
    pass,
    expected_rejected: expectedRejected,
    public_test_ready: validation.public_test_ready,
    errors: validation.errors,
    warnings: validation.warnings,
    gates: {
      "MANUAL-001": validation.ttsPass ? "pass" : "pending",
      "MANUAL-002": validation.regenerationPass ? "pass" : "pending",
      "MANUAL-003": validation.mobilePass ? "pass" : "pending",
    },
  };
}

function updateGate(status, id, updater) {
  const gate = status.gates.find((entry) => entry.id === id);
  if (!gate) throw new Error(`Missing manual gate ${id}`);
  updater(gate);
}

function applyReview(review, validation, inputPath) {
  const status = readJson(statusPath);
  const template = fs.readFileSync(templatePath, "utf8");
  if (!status) throw new Error(`Missing status JSON: ${path.relative(root, statusPath)}`);

  const source = path.relative(root, inputPath).replace(/\\/gu, "/");
  updateGate(status, "MANUAL-001", (gate) => {
    gate.status = validation.ttsPass ? "pass" : validation.scoredRows.length === 20 ? "fail" : "pending";
    gate.evidence = {
      rows: validation.ttsRows.length,
      scored_rows: validation.scoredRows.length,
      unscored_rows: Math.max(0, 20 - validation.scoredRows.length),
      score_total: validation.scoredRows.length === 20 ? validation.totalScore : null,
      score_average: validation.scoredRows.length === 20 ? validation.averageScore : null,
      critical_defect_count: validation.criticalDefects,
      listener: review.listener ?? "",
      device_or_headphones: review.device_or_headphones ?? "",
      source,
    };
  });

  updateGate(status, "MANUAL-002", (gate) => {
    gate.status = validation.regenerationPass ? "pass" : "pending";
    gate.evidence = {
      candidate_count: validation.ttsRows.filter((row) => hasRegenerationSignal(row)).length,
      selected_line_ids: validation.ttsRows.filter((row) => hasRegenerationSignal(row)).map((row) => row.id),
      waiver_reason:
        review.tts_candidate_decision === "waive_no_regeneration_needed"
          ? "All 20 P0 lines passed with no regeneration required."
          : "",
      decision_owner: review.listener ?? "",
      source,
    };
  });

  const mobile = review.mobile_review ?? {};
  updateGate(status, "MANUAL-003", (gate) => {
    gate.status = validation.mobilePass ? "pass" : "pending";
    gate.evidence = {
      device_model: mobile.device_model ?? "",
      os_browser: mobile.os_browser ?? "",
      viewport_width: mobile.viewport_width ?? null,
      first_three_minute_score: mobile.first_three_minute_score ?? null,
      first_three_minute_notes: mobile.first_three_minute_notes ?? "",
      touch_response_notes: mobile.touch_response_notes ?? "",
      test_started_at: mobile.test_started_at ?? "",
      audio_unlock_observed_at: mobile.audio_unlock_observed_at ?? "",
      evidence_asset_manifest: "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json",
      evidence_asset_file: mobile.evidence_asset_file ?? "",
      screenshot_sha256: mobile.screenshot_sha256 ?? "",
      video_sha256: mobile.video_sha256 ?? "",
      evidence_asset_hash_match: validation.assetMatch.has_match,
      evidence_asset_matched_files: validation.assetMatch.matched.flatMap((item) => item.files.map((file) => file.file)),
      audio_unlock_result: mobile.audio_unlock_result ?? "",
      replay_fatigue_notes: mobile.replay_fatigue_notes ?? "",
      public_test_decision: mobile.public_test_decision ?? "pending",
      source,
    };
  });

  status.updated_at = new Date().toISOString();
  status.decision = status.gates.every((gate) => gate.status === "pass") && validation.public_test_ready ? "go" : "pending";
  status.public_test_ready = status.decision === "go";
  status.notes = status.public_test_ready
    ? "Manual TTS listening, regeneration decision, real-device mobile checks, and manifest-linked mobile asset evidence are recorded as pass."
    : "Manual gates remain pending until review results satisfy pass criteria and MANUAL-003 has manifest-linked screenshot/video evidence.";

  const reviewById = new Map(validation.ttsRows.map((row) => [row.id, row]));
  const updatedTemplate = template.replace(
    /^\| (\d+) \| P0 \| (P1-[^|]+) \| ([^|]+) \| ([^|]+) \| ([^|]+) \| ([^|]+) \| ([^|]+) \| ([^|]+) \| ([^|]+) \| ([^|]+) \|$/gmu,
    (line, no, id, desc) => {
      const row = reviewById.get(id);
      if (!row) return line;
      const total = row.total === null || row.total === undefined ? "/100" : `${row.total}/100`;
      const acting = row.acting === null || row.acting === undefined ? "/10" : `${row.acting}/10`;
      const korean = row.korean === null || row.korean === undefined ? "/10" : `${row.korean}/10`;
      const scene = row.scene === null || row.scene === undefined ? "/10" : `${row.scene}/10`;
      const technical = row.technical === null || row.technical === undefined ? "/10" : `${row.technical}/10`;
      const runtime = row.runtime === null || row.runtime === undefined ? "/10" : `${row.runtime}/10`;
      const note = String(row.note ?? "").trim() || "pass";
      return `| ${no} | P0 | ${id} | ${desc.trim()} | ${total} | ${acting} | ${korean} | ${scene} | ${technical} | ${runtime} | ${note} |`;
    },
  );

  return { status, updatedTemplate };
}

const args = parseArgs(process.argv.slice(2));
if (args.contract) {
  console.log(JSON.stringify(contract(), null, 2));
  process.exit(0);
}
if (args.selfTestLinkedAsset || args.selfTestUnlinkedAsset || args.selfTestLegacyMobile) {
  console.log(JSON.stringify(runSelfTest(args), null, 2));
  process.exit(0);
}

if (!fs.existsSync(args.input)) {
  throw new Error(`Missing review result JSON: ${path.relative(root, args.input)}`);
}

const review = readJson(args.input);
const assetManifest = readJson(assetManifestPath, { schema: "donggrol.part1.manual_evidence_asset_manifest.v1", files: [] });
const validation = validateReview(review, assetManifest);
const applied = applyReview(review, validation, args.input);

if (!args.dryRun) {
  fs.writeFileSync(statusPath, `${JSON.stringify(applied.status, null, 2)}\n`, "utf8");
  fs.writeFileSync(templatePath, applied.updatedTemplate, "utf8");
}

console.log(
  JSON.stringify(
    {
      manual001: applied.status.gates.find((gate) => gate.id === "MANUAL-001")?.status,
      manual002: applied.status.gates.find((gate) => gate.id === "MANUAL-002")?.status,
      manual003: applied.status.gates.find((gate) => gate.id === "MANUAL-003")?.status,
      averageScore: validation.averageScore,
      criticalDefects: validation.criticalDefects,
      mobileHashMatch: validation.assetMatch.has_match,
      validStructure: validation.valid_structure,
      errors: validation.errors.length,
      warnings: validation.warnings.length,
      publicTestReady: applied.status.public_test_ready,
      dryRun: args.dryRun,
    },
    null,
    2,
  ),
);
