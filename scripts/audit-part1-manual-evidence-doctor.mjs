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
const outputDir = path.join(root, "docs", "ops");
const defaultInput = path.join(outputDir, "PART1_MANUAL_EVIDENCE_FILLED.json");
const templateInput = path.join(outputDir, "PART1_MANUAL_EVIDENCE_FILLED.template.json");
const packetPath = path.join(outputDir, "PART1_MANUAL_EVIDENCE_PACKET.json");
const comparisonPath = path.join(outputDir, "PART1_TTS_20LINE_COMPARISON_PACKET.json");
const assetManifestPath = path.join(outputDir, "PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json");
const challengePath = path.join(outputDir, "PART1_MANUAL_SESSION_CHALLENGE.json");
const scorecardPath = path.join(outputDir, "PART1_950_SCORECARD_AUDIT.json");
const jsonOutput = path.join(outputDir, "PART1_MANUAL_EVIDENCE_DOCTOR.json");
const mdOutput = path.join(outputDir, "PART1_MANUAL_EVIDENCE_DOCTOR.md");
const TTS_THRESHOLD = 90;
const MOBILE_THRESHOLD = 90;

function parseArgs(argv) {
  const args = {
    input: defaultInput,
    noWrite: false,
    requireReady: false,
    selfTestTemplate: false,
    selfTestForgedReady: false,
    selfTestRubberStamp: false,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--input") {
      const next = argv[index + 1];
      if (!next) throw new Error("--input requires a path");
      args.input = path.resolve(root, next);
      index += 1;
    } else if (token === "--no-write") args.noWrite = true;
    else if (token === "--require-ready") args.requireReady = true;
    else if (token === "--self-test-template") {
      args.selfTestTemplate = true;
      args.input = templateInput;
      args.noWrite = true;
    } else if (token === "--self-test-forged-ready") {
      args.selfTestForgedReady = true;
      args.input = templateInput;
      args.noWrite = true;
    } else if (token === "--self-test-rubber-stamp") {
      args.selfTestRubberStamp = true;
      args.noWrite = true;
    } else if (!token.startsWith("--")) {
      args.input = path.resolve(root, token);
    } else {
      throw new Error(`Unknown argument: ${token}`);
    }
  }
  return args;
}

async function readJsonOrNull(file) {
  try {
    const text = await readFile(file, "utf8");
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch {
    return null;
  }
}

function nonEmpty(value) {
  return String(value ?? "").trim().length > 0;
}

function numberInRange(value, min, max) {
  const number = Number(value);
  return Number.isFinite(number) && number >= min && number <= max;
}

function validIso(value) {
  const time = Date.parse(String(value ?? ""));
  return Number.isFinite(time) ? time : null;
}

function validSha256OrEmpty(value) {
  const text = String(value ?? "").trim();
  return text === "" || /^[a-f0-9]{64}$/iu.test(text);
}

function hasCriticalSignal(note) {
  return /critical|fatal|p0_fail|fail|regenerate|치명|실패|재생성/iu.test(String(note ?? ""));
}

function collectHashes(mobile) {
  return [mobile?.screenshot_sha256, mobile?.video_sha256]
    .map((value) => String(value ?? "").trim().toLowerCase())
    .filter((value) => /^[a-f0-9]{64}$/u.test(value));
}

function manifestHashes(assetManifest) {
  return new Set(
    (assetManifest?.files ?? [])
      .map((file) => String(file?.sha256 ?? "").trim().toLowerCase())
      .filter((value) => /^[a-f0-9]{64}$/u.test(value)),
  );
}

function firstManifestHash(assetManifest) {
  return [...manifestHashes(assetManifest)][0] ?? "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";
}

function rubberStampEvidenceFixture(comparison, assetManifest) {
  const challenge = selfTestChallenge();
  const lines = Array.isArray(comparison?.lines) ? comparison.lines.slice(0, 20) : [];
  const ids = lines.map((line, index) => line.runtime_event_id ?? `EV_RUBBER_${String(index + 1).padStart(2, "0")}`);
  return {
    schema: "donggrol.part1.manual_evidence_export.v1",
    template_only: false,
    exported_at: new Date().toISOString(),
    manual_session_challenge: {
      challenge_packet: "docs/ops/PART1_MANUAL_SESSION_CHALLENGE.json",
      challenge_nonce: challenge.challenge_nonce,
      challenge_phrase: challenge.challenge_phrase,
      challenge_source_hash: challenge.challenge_source_hash,
      operator_ack: true,
      visible_in_screenshot_or_video: true,
      mobile_capture_note: `Rubber-stamp self-test capture includes ${challenge.challenge_phrase}.`,
    },
    tts: {
      rows: 20,
      scored_rows: 20,
      unscored_rows: 0,
      score_average: 94,
      critical_defect_count: 0,
      pass: true,
      runtime_audio_set_fingerprint:
        comparison?.runtime_audio_set_fingerprint ?? comparison?.source_artifacts?.runtime_audio_set_fingerprint ?? "",
      rows_detail: ids.map((id, index) => ({
        runtime_event_id: id,
        runtime_sha256:
          lines[index]?.runtime?.sha256 ?? `${String(index + 1).padStart(2, "0")}`.repeat(32),
        no: index + 1,
        total: 94,
        acting: 9,
        korean: 10,
        scene: 9,
        technical: 9,
        runtime: 10,
        note: "pass",
      })),
    },
    regeneration: {
      decision: "waived",
      decision_owner: "rubber-stamp-self-test",
      notes: "waived",
      keep_runtime_rows: ids,
      promote_chatterbox_rows: [],
      regen_candidate_rows: [],
      waiver_rows: [],
    },
    mobile: {
      device_model: "rubber stamp phone",
      os_browser: "rubber stamp browser",
      viewport_width: 390,
      first_three_minute_score: 94,
      test_started_at: "2026-07-13T10:00:00.000Z",
      audio_unlock_observed_at: "2026-07-13T10:01:00.000Z",
      first_three_minute_completed_at: "2026-07-13T10:03:05.000Z",
      screenshot_sha256: firstManifestHash(assetManifest),
      video_sha256: "",
      audio_unlock_result: "pass",
      public_test_decision: "go",
      notes: `ok ${challenge.challenge_phrase}`,
    },
    public_test_ready: true,
  };
}

function comparisonSummary(evidence, comparison) {
  const regeneration = evidence?.regeneration ?? {};
  const rows = Array.isArray(comparison?.lines) ? comparison.lines : [];
  const comparisonIds = new Set(rows.map((line) => line.runtime_event_id).filter(Boolean));
  const runtimeShaById = new Map(rows.map((line) => [line.runtime_event_id, line.runtime?.sha256]).filter(([id, sha]) => id && sha));
  const decisionRows = [
    ...(regeneration.keep_runtime_rows ?? []),
    ...(regeneration.promote_chatterbox_rows ?? []),
    ...(regeneration.regen_candidate_rows ?? []),
    ...(regeneration.waiver_rows ?? []),
  ].map(String);
  const uniqueDecisionRows = [...new Set(decisionRows)];
  const unknownIds = uniqueDecisionRows.filter((id) => !comparisonIds.has(id));
  const missingRuntimeHashIds = [];
  const mismatchedRuntimeHashIds = [];
  for (const row of evidence?.tts?.rows_detail ?? []) {
    const id = row.runtime_event_id ?? row.event_id;
    if (!id) continue;
    const actual = String(row.runtime_sha256 ?? "").trim().toLowerCase();
    const expected = String(runtimeShaById.get(id) ?? "").trim().toLowerCase();
    if (!actual) missingRuntimeHashIds.push(id);
    else if (expected && actual !== expected) mismatchedRuntimeHashIds.push(id);
  }
  const expectedFingerprint = comparison?.runtime_audio_set_fingerprint ?? comparison?.source_artifacts?.runtime_audio_set_fingerprint ?? "";
  const evidenceFingerprint = evidence?.tts?.runtime_audio_set_fingerprint ?? regeneration.runtime_audio_set_fingerprint ?? "";
  return {
    packet_exists: Boolean(comparison),
    packet_generated_at: comparison?.generated_at ?? "",
    expected_runtime_audio_set_fingerprint: expectedFingerprint,
    runtime_audio_set_fingerprint: evidenceFingerprint,
    audio_set_fingerprint_match: nonEmpty(expectedFingerprint) && evidenceFingerprint === expectedFingerprint,
    comparison_decided_rows: uniqueDecisionRows.length,
    comparison_total_rows: rows.length,
    comparison_unknown_ids: unknownIds,
    missing_runtime_hash_ids: missingRuntimeHashIds,
    mismatched_runtime_hash_ids: mismatchedRuntimeHashIds,
    keep_runtime_count: (regeneration.keep_runtime_rows ?? []).length,
    promote_chatterbox_count: (regeneration.promote_chatterbox_rows ?? []).length,
    regen_candidate_count: (regeneration.regen_candidate_rows ?? []).length,
    waiver_count: (regeneration.waiver_rows ?? []).length,
  };
}

function evaluate(evidence, sources) {
  const missing = [];
  const warnings = [];
  const errors = [];
  const templateOnly = evidence?.template_only === true;
  const substance = evaluateManualEvidenceSubstance(evidence);
  const sessionChallengeFreshness = validateManualSessionChallenge(
    sources.challenge ?? null,
    sources.expectedChallenge ?? null,
  );
  const sessionChallenge = evaluateManualSessionChallengeEvidence(evidence, sources.challenge ?? null);
  const sessionChallengeAsset = evaluateManualSessionChallengeAssetBinding(
    evidence,
    sources.assetManifest ?? null,
    sources.challenge ?? null,
  );
  const rows = Array.isArray(evidence?.tts?.rows_detail) ? evidence.tts.rows_detail : [];
  const scoredRows = rows.filter((row) => numberInRange(row.total, 0, 100));
  const scoreTotal = scoredRows.reduce((sum, row) => sum + Number(row.total), 0);
  const scoreAverage = scoredRows.length > 0 ? Number((scoreTotal / scoredRows.length).toFixed(2)) : null;
  const criticalDefects = rows.filter((row) => hasCriticalSignal(row.note)).length;
  const declaredCritical = Number(evidence?.tts?.critical_defect_count ?? criticalDefects);
  const manual001Pass =
    rows.length === 20 &&
    scoredRows.length === 20 &&
    scoreAverage !== null &&
    scoreAverage >= TTS_THRESHOLD &&
    criticalDefects === 0 &&
    declaredCritical === 0;

  if (rows.length !== 20) missing.push(`MANUAL-001: TTS rows 20개 필요, 현재 ${rows.length}개`);
  if (scoredRows.length !== 20) missing.push(`MANUAL-001: 사람 청취 점수 20/20 필요, 현재 ${scoredRows.length}/20`);
  if (scoreAverage !== null && scoreAverage < TTS_THRESHOLD) warnings.push(`MANUAL-001: 평균 ${scoreAverage} < ${TTS_THRESHOLD}`);
  if (criticalDefects > 0 || declaredCritical > 0) warnings.push(`MANUAL-001: critical defect ${Math.max(criticalDefects, declaredCritical)}개`);

  const regeneration = evidence?.regeneration ?? {};
  const regenDecision = String(regeneration.decision ?? "pending");
  const comparison = comparisonSummary(evidence, sources.comparison);
  const comparisonPass =
    comparison.packet_exists &&
    comparison.comparison_total_rows === 20 &&
    comparison.comparison_decided_rows === 20 &&
    comparison.comparison_unknown_ids.length === 0 &&
    comparison.audio_set_fingerprint_match &&
    comparison.missing_runtime_hash_ids.length === 0 &&
    comparison.mismatched_runtime_hash_ids.length === 0;
  const regenerationDecisionPass =
    (regenDecision === "waived" && nonEmpty(regeneration.decision_owner) && nonEmpty(regeneration.notes)) ||
    (regenDecision === "selected" &&
      nonEmpty(regeneration.decision_owner) &&
      nonEmpty(regeneration.notes) &&
      comparison.regen_candidate_count > 0);
  const manual002Pass = manual001Pass && comparisonPass && regenerationDecisionPass;

  if (!["selected", "waived", "pending"].includes(regenDecision)) errors.push(`MANUAL-002: unknown regeneration decision ${regenDecision}`);
  if (!comparison.packet_exists) missing.push("MANUAL-002: TTS comparison packet 없음");
  if (comparison.comparison_decided_rows !== 20) missing.push(`MANUAL-002: runtime/Chatterbox 결정 20/20 필요, 현재 ${comparison.comparison_decided_rows}/20`);
  if (!comparison.audio_set_fingerprint_match) missing.push("MANUAL-002: runtime audio fingerprint 불일치 또는 누락");
  if (comparison.missing_runtime_hash_ids.length > 0) missing.push(`MANUAL-002: runtime SHA-256 누락 ${comparison.missing_runtime_hash_ids.length}개`);
  if (comparison.mismatched_runtime_hash_ids.length > 0) warnings.push(`MANUAL-002: runtime SHA-256 불일치 ${comparison.mismatched_runtime_hash_ids.length}개`);
  if (!nonEmpty(regeneration.decision_owner)) missing.push("MANUAL-002: decision_owner 필요");
  if ((regenDecision === "selected" || regenDecision === "waived") && !nonEmpty(regeneration.notes)) missing.push("MANUAL-002: regen/waiver notes 필요");
  if (regenDecision === "selected" && comparison.regen_candidate_count === 0) missing.push("MANUAL-002: selected 결정은 regen_candidate_rows 필요");

  const mobile = evidence?.mobile ?? {};
  const mobileStart = validIso(mobile.test_started_at);
  const audioUnlock = validIso(mobile.audio_unlock_observed_at);
  const firstThreeCompleted = validIso(mobile.first_three_minute_completed_at);
  const evidenceHashes = collectHashes(mobile);
  const knownHashes = manifestHashes(sources.assetManifest);
  const matchedHashes = evidenceHashes.filter((hash) => knownHashes.has(hash));
  const timestampsChronological =
    mobileStart !== null &&
    audioUnlock !== null &&
    firstThreeCompleted !== null &&
    audioUnlock >= mobileStart &&
    firstThreeCompleted >= mobileStart + 180000 &&
    firstThreeCompleted >= audioUnlock;
  const mobilePass =
    nonEmpty(mobile.device_model) &&
    nonEmpty(mobile.os_browser) &&
    numberInRange(mobile.viewport_width, 360, 430) &&
    numberInRange(mobile.first_three_minute_score, MOBILE_THRESHOLD, 100) &&
    timestampsChronological &&
    validSha256OrEmpty(mobile.screenshot_sha256) &&
    validSha256OrEmpty(mobile.video_sha256) &&
    evidenceHashes.length > 0 &&
    matchedHashes.length > 0 &&
    sessionChallengeFreshness.pass === true &&
    sessionChallenge.pass === true &&
    sessionChallengeAsset.pass === true &&
    mobile.audio_unlock_result === "pass" &&
    mobile.public_test_decision === "go" &&
    nonEmpty(mobile.notes);

  if (!nonEmpty(mobile.device_model)) missing.push("MANUAL-003: 실제 기기 model 필요");
  if (!nonEmpty(mobile.os_browser)) missing.push("MANUAL-003: OS/browser 필요");
  if (!numberInRange(mobile.viewport_width, 360, 430)) missing.push("MANUAL-003: viewport_width 360-430 필요");
  if (!numberInRange(mobile.first_three_minute_score, MOBILE_THRESHOLD, 100)) missing.push("MANUAL-003: 첫 3분 점수 90-100 필요");
  if (mobileStart === null) missing.push("MANUAL-003: test_started_at ISO timestamp 필요");
  if (audioUnlock === null) missing.push("MANUAL-003: audio_unlock_observed_at ISO timestamp 필요");
  if (firstThreeCompleted === null) missing.push("MANUAL-003: first_three_minute_completed_at ISO timestamp 필요");
  if (mobileStart !== null && audioUnlock !== null && audioUnlock < mobileStart) warnings.push("MANUAL-003: audio unlock timestamp가 시작보다 빠름");
  if (mobileStart !== null && firstThreeCompleted !== null && firstThreeCompleted < mobileStart + 180000) {
    warnings.push("MANUAL-003: first_three_minute_completed_at가 시작 후 180초보다 빠름");
  }
  if (!validSha256OrEmpty(mobile.screenshot_sha256) || !validSha256OrEmpty(mobile.video_sha256)) warnings.push("MANUAL-003: screenshot/video SHA-256 형식 오류");
  if (evidenceHashes.length === 0) missing.push("MANUAL-003: screenshot 또는 video SHA-256 필요");
  if (evidenceHashes.length > 0 && matchedHashes.length === 0) missing.push("MANUAL-003: SHA-256이 asset manifest와 연결되지 않음");
  if (mobile.audio_unlock_result !== "pass") missing.push("MANUAL-003: audio_unlock_result pass 필요");
  if (mobile.public_test_decision !== "go") missing.push("MANUAL-003: public_test_decision go 필요");
  if (!nonEmpty(mobile.notes)) missing.push("MANUAL-003: 모바일 owner notes 필요");

  const declaredReady = evidence?.public_test_ready === true;
  const substancePass = substance.pass === true;
  const sessionChallengeFreshnessPass = sessionChallengeFreshness.pass === true;
  const sessionChallengePass = sessionChallenge.pass === true;
  const sessionChallengeAssetPass = sessionChallengeAsset.pass === true;
  const realEvidenceReady =
    manual001Pass &&
    manual002Pass &&
    mobilePass &&
    substancePass &&
    sessionChallengeFreshnessPass &&
    sessionChallengePass &&
    sessionChallengeAssetPass;
  const importReady = declaredReady && realEvidenceReady && !templateOnly && errors.length === 0;
  const unsafeFalseReady = declaredReady && (!realEvidenceReady || templateOnly || errors.length > 0);
  if (templateOnly) missing.push("수동 증거 파일이 template_only=true 상태임");
  if (!substancePass) {
    missing.push(`SUBSTANCE: ${substance.blockers.length}개 substance blocker 해결 필요`);
    if (declaredReady) errors.push("public_test_ready=true가 반복/얕은 수동 증거 substance guard와 모순됨");
  }
  if (!sessionChallengePass) {
    missing.push(`SESSION-CHALLENGE: ${sessionChallenge.blockers.length}개 challenge blocker 해결 필요`);
    if (declaredReady) errors.push("public_test_ready=true가 manual session challenge guard와 모순됨");
  }
  if (!sessionChallengeFreshnessPass) {
    missing.push(`SESSION-CHALLENGE-FRESHNESS: ${sessionChallengeFreshness.blockers.length}개 challenge freshness blocker 해결 필요`);
    if (declaredReady) errors.push("public_test_ready=true가 manual session challenge freshness guard와 모순됨");
  }
  if (!sessionChallengeAssetPass) {
    missing.push(`SESSION-CHALLENGE-ASSET: ${sessionChallengeAsset.blockers.length}개 challenge asset blocker 해결 필요`);
    if (declaredReady) errors.push("public_test_ready=true가 manual session challenge asset binding과 모순됨");
  }
  if (unsafeFalseReady) errors.push("public_test_ready=true가 재계산 증거와 모순됨");

  return {
    template_only: templateOnly,
    declared_public_test_ready: declaredReady,
    real_evidence_ready: realEvidenceReady,
    import_ready: importReady,
    public_go_allowed: false,
    unsafe_false_ready_detected: unsafeFalseReady,
    substance_guard: substance,
    substance_guard_pass: substancePass,
    substance_guard_blocker_count: substance.blockers.length,
    manual_session_challenge_guard: sessionChallenge,
    manual_session_challenge_freshness_guard: sessionChallengeFreshness,
    manual_session_challenge_freshness_pass: sessionChallengeFreshnessPass,
    manual_session_challenge_freshness_blocker_count: sessionChallengeFreshness.blockers.length,
    manual_session_challenge_pass: sessionChallengePass,
    manual_session_challenge_blocker_count: sessionChallenge.blockers.length,
    manual_session_challenge_asset_binding_guard: sessionChallengeAsset,
    manual_session_challenge_asset_binding_pass: sessionChallengeAssetPass,
    manual_session_challenge_asset_binding_blocker_count: sessionChallengeAsset.blockers.length,
    missing,
    warnings,
    errors,
    gates: {
      "MANUAL-001": {
        status: manual001Pass ? "pass" : scoredRows.length > 0 ? "fail" : "pending",
        rows: rows.length,
        scored_rows: scoredRows.length,
        score_average: scoreAverage,
        critical_defect_count: Math.max(criticalDefects, Number.isFinite(declaredCritical) ? declaredCritical : 0),
      },
      "MANUAL-002": {
        status: manual002Pass ? "pass" : comparison.comparison_decided_rows > 0 || regenDecision !== "pending" ? "fail" : "pending",
        decision: regenDecision,
        decision_owner: regeneration.decision_owner ?? "",
        comparison,
      },
      "MANUAL-003": {
        status: mobilePass ? "pass" : evidenceHashes.length > 0 || nonEmpty(mobile.device_model) ? "fail" : "pending",
        device_model: mobile.device_model ?? "",
        os_browser: mobile.os_browser ?? "",
        viewport_width: mobile.viewport_width ?? null,
        first_three_minute_score: mobile.first_three_minute_score ?? null,
        first_three_minute_completed_at: mobile.first_three_minute_completed_at ?? "",
        audio_unlock_result: mobile.audio_unlock_result ?? "pending",
        public_test_decision: mobile.public_test_decision ?? "pending",
        evidence_hash_count: evidenceHashes.length,
        manifest_hash_match_count: matchedHashes.length,
        challenge_freshness_pass: sessionChallengeFreshnessPass,
        challenge_pass: sessionChallengePass,
        challenge_asset_binding_pass: sessionChallengeAssetPass,
      },
    },
  };
}

function renderMarkdown(report) {
  return [
    "# Part 1 수동 증거 Doctor",
    "",
    `- generated_at: ${report.generated_at}`,
    `- input: \`${report.input}\``,
    `- status: ${report.status}`,
    `- pass: ${report.pass}`,
    `- public_go_allowed: ${report.public_go_allowed}`,
    `- import_ready: ${report.import_ready}`,
    `- real_evidence_ready: ${report.real_evidence_ready}`,
    `- declared_public_test_ready: ${report.declared_public_test_ready}`,
    `- unsafe_false_ready_detected: ${report.unsafe_false_ready_detected}`,
    `- substance_guard_pass: ${report.substance_guard_pass ?? false}`,
    `- substance_guard_blockers: ${report.substance_guard_blocker_count ?? 0}`,
    `- manual_session_challenge_freshness_pass: ${report.manual_session_challenge_freshness_pass ?? false}`,
    `- manual_session_challenge_freshness_blockers: ${report.manual_session_challenge_freshness_blocker_count ?? 0}`,
    `- manual_session_challenge_pass: ${report.manual_session_challenge_pass ?? false}`,
    `- manual_session_challenge_blockers: ${report.manual_session_challenge_blocker_count ?? 0}`,
    `- manual_session_challenge_asset_binding_pass: ${report.manual_session_challenge_asset_binding_pass ?? false}`,
    `- manual_session_challenge_asset_binding_blockers: ${report.manual_session_challenge_asset_binding_blocker_count ?? 0}`,
    "",
    "## Gate Status",
    "",
    "| gate | status | evidence |",
    "| --- | --- | --- |",
    ...Object.entries(report.gates).map(([id, gate]) => `| ${id} | ${gate.status} | ${JSON.stringify(gate).replaceAll("|", "/")} |`),
    "",
    "## Missing",
    "",
    ...(report.missing.length > 0 ? report.missing.map((item) => `- ${item}`) : ["- 없음"]),
    "",
    "## Substance Guard",
    "",
    `- status: ${report.substance_guard?.status ?? "waiting_for_filled_evidence"}`,
    `- pass: ${report.substance_guard?.pass ?? false}`,
    `- tts_substantive_notes: ${report.substance_guard?.tts?.substantive_note_count ?? 0}`,
    `- tts_distinct_total_scores: ${report.substance_guard?.tts?.distinct_total_scores ?? 0}`,
    `- mobile_observation_categories: ${(report.substance_guard?.mobile?.observation_categories ?? []).join(", ")}`,
    `- mobile_first_three_minute_duration_seconds: ${report.substance_guard?.mobile?.first_three_minute_duration_seconds ?? ""}`,
    "",
    ...(report.substance_guard?.blockers?.length > 0 ? report.substance_guard.blockers.map((item) => `- ${item}`) : ["- 없음"]),
    "",
    "## Session Challenge Guard",
    "",
    `- status: ${report.manual_session_challenge_guard?.status ?? "waiting_for_filled_evidence"}`,
    `- pass: ${report.manual_session_challenge_guard?.pass ?? false}`,
    `- challenge_phrase: ${report.manual_session_challenge_guard?.challenge_phrase ?? ""}`,
    "",
    ...(report.manual_session_challenge_guard?.blockers?.length > 0
      ? report.manual_session_challenge_guard.blockers.map((item) => `- ${item}`)
      : ["- 없음"]),
    "",
    "## Field Checklist",
    "",
    "| id | gate | status | target | ready_when | source |",
    "| --- | --- | --- | --- | --- | --- |",
    ...(report.field_checklist ?? []).map((item) =>
      `| ${item.id} | ${item.gate} | ${item.status} | ${item.target.replaceAll("|", "/")} | ${item.ready_when.replaceAll("|", "/")} | ${item.source.replaceAll("|", "/")} |`,
    ),
    "",
    "## Action Plan",
    "",
    ...(report.action_plan ?? []).map((item) => `- ${item}`),
    "",
    "## Warnings",
    "",
    ...(report.warnings.length > 0 ? report.warnings.map((item) => `- ${item}`) : ["- 없음"]),
    "",
    "## Errors",
    "",
    ...(report.errors.length > 0 ? report.errors.map((item) => `- ${item}`) : ["- 없음"]),
    "",
    "## Next Commands",
    "",
    "- `npm run ops:part1:manual-workbench`",
    "- `npm run ops:part1:manual-evidence-doctor`",
    "- `npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json`",
    "- `npm run qa:part1:gates`",
    "- `npm run qa:part1:manual-proof`",
    "- `npm run qa:part1:completion-path`",
    "",
  ].join("\n");
}

function checklistStatus(report, gateId) {
  return report.gates?.[gateId]?.status === "pass" ? "pass" : "pending";
}

function buildFieldChecklist(report) {
  return [
    {
      id: "FIELD-001",
      gate: "MANUAL-001",
      status: checklistStatus(report, "MANUAL-001"),
      target: "tts.rows_detail[0..19].total",
      ready_when: "20 human listening scores exist and average is >= 90",
      source: "docs/ops/PART1_MANUAL_EVIDENCE_WORKBENCH.html",
    },
    {
      id: "FIELD-002",
      gate: "MANUAL-001",
      status: checklistStatus(report, "MANUAL-001"),
      target: "tts.rows_detail[0..19].acting/korean/scene/technical/runtime",
      ready_when: "all reviewer sub-scores are filled from real listening, not autofill",
      source: "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html",
    },
    {
      id: "FIELD-003",
      gate: "MANUAL-001",
      status: checklistStatus(report, "MANUAL-001"),
      target: "tts.critical_defect_count and rows_detail[].note",
      ready_when: "critical_defect_count is 0 and every risk note is resolved",
      source: "human TTS listening session",
    },
    {
      id: "FIELD-004",
      gate: "MANUAL-002",
      status: checklistStatus(report, "MANUAL-002"),
      target: "regeneration.keep_runtime_rows/promote_chatterbox_rows/regen_candidate_rows/waiver_rows",
      ready_when: "exactly 20 runtime/Chatterbox decisions are present",
      source: "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html",
    },
    {
      id: "FIELD-005",
      gate: "MANUAL-002",
      status: checklistStatus(report, "MANUAL-002"),
      target: "regeneration.decision_owner and regeneration.notes",
      ready_when: "owner and notes explain every regen or waiver decision",
      source: "operator judgement after listening",
    },
    {
      id: "FIELD-006",
      gate: "MANUAL-002",
      status: checklistStatus(report, "MANUAL-002"),
      target: "tts.runtime_audio_set_fingerprint and rows_detail[].runtime_sha256",
      ready_when: "fingerprint and row hashes match the current comparison packet",
      source: "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.json",
    },
    {
      id: "FIELD-007",
      gate: "MANUAL-003",
      status: checklistStatus(report, "MANUAL-003"),
      target: "mobile.device_model, mobile.os_browser, mobile.viewport_width",
      ready_when: "physical phone or Toss-like WebView is 360-430px wide",
      source: "physical mobile session",
    },
    {
      id: "FIELD-008",
      gate: "MANUAL-003",
      status: checklistStatus(report, "MANUAL-003"),
      target: "mobile.first_three_minute_score",
      ready_when: "first-three-minute human score is >= 90",
      source: "physical mobile playthrough",
    },
    {
      id: "FIELD-009",
      gate: "MANUAL-003",
      status: checklistStatus(report, "MANUAL-003"),
      target: "mobile.test_started_at, mobile.audio_unlock_observed_at, mobile.first_three_minute_completed_at",
      ready_when: "timestamps are ISO-like; completion is at least 180 seconds after session start",
      source: "physical mobile session",
    },
    {
      id: "FIELD-010",
      gate: "MANUAL-003",
      status: checklistStatus(report, "MANUAL-003"),
      target: "mobile.screenshot_sha256 or mobile.video_sha256",
      ready_when: "at least one SHA-256 matches docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json",
      source: "npm run ops:part1:evidence-assets",
    },
    {
      id: "FIELD-011",
      gate: "MANUAL-003",
      status: checklistStatus(report, "MANUAL-003"),
      target: "mobile.audio_unlock_result, mobile.public_test_decision, mobile.notes",
      ready_when: "audio_unlock_result=pass, public_test_decision=go, notes include concrete audio/navigation/scroll/viewport/hash observations",
      source: "operator mobile evidence notes",
    },
    {
      id: "FIELD-012",
      gate: "IMPORT",
      status: report.import_ready === true ? "pass" : "pending",
      target: "template_only=false and public_test_ready=true",
      ready_when: "all MANUAL gates pass; otherwise keep Public GO closed",
      source: "npm run ops:part1:manual-evidence-doctor",
    },
    {
      id: "FIELD-013",
      gate: "MANUAL-003",
      status: report.manual_session_challenge_pass === true ? "pass" : "pending",
      target: "manual_session_challenge.* and mobile notes",
      ready_when: "current challenge phrase is visible in screenshot/video and repeated in filled JSON notes",
      source: "docs/ops/PART1_MANUAL_SESSION_CHALLENGE.json",
    },
    {
      id: "FIELD-014",
      gate: "MANUAL-003",
      status: report.manual_session_challenge_asset_binding_pass === true ? "pass" : "pending",
      target: "asset_manifest.files[].visible_text_transcript",
      ready_when: "matched screenshot/video asset sidecar transcript contains the current challenge phrase with operator_visual_ack=true",
      source: "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json",
    },
    {
      id: "FIELD-015",
      gate: "MANUAL-003",
      status: report.manual_session_challenge_freshness_pass === true ? "pass" : "pending",
      target: "docs/ops/PART1_MANUAL_SESSION_CHALLENGE.json",
      ready_when: "challenge nonce, phrase, and source hash match the current packet, TTS comparison, and 950 scorecard",
      source: "npm run ops:part1:manual-session-challenge",
    },
  ];
}

function buildActionPlan(report) {
  if (report.import_ready === true) {
    return [
      "Doctor says import_ready=true. Run import, then rerun public gates, post-manual review, 950 scorecard, final closure, and completion path.",
    ];
  }
  if (report.status === "missing_input") {
    return [
      "Create the filled evidence file only from real operator input; do not fabricate scores or mobile proof.",
      "Use docs/ops/PART1_MANUAL_EVIDENCE_WORKBENCH.html for the 20 TTS rows.",
      "Use docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html for runtime/Chatterbox decisions.",
      "Use a physical 360-430px phone or Toss-like WebView for MANUAL-003.",
      "Run npm run ops:part1:evidence-assets after placing screenshot/video proof under the manual evidence asset folder.",
      "Run npm run ops:part1:manual-evidence-doctor again and import only when import_ready=true.",
    ];
  }
  return [
    "Resolve every pending or failed Field Checklist row.",
    "Keep public_test_ready=false until MANUAL-001, MANUAL-002, and MANUAL-003 all pass.",
    "Run npm run ops:part1:manual-evidence-doctor again before importing.",
  ];
}

function attachGuide(report) {
  const fieldChecklist = buildFieldChecklist(report);
  return {
    ...report,
    field_checklist: fieldChecklist,
    field_checklist_total: fieldChecklist.length,
    field_checklist_pending: fieldChecklist.filter((item) => item.status !== "pass").length,
    action_plan: buildActionPlan(report),
    import_blocked_until: report.import_ready
      ? null
      : "MANUAL-001, MANUAL-002, MANUAL-003 pass with real evidence and public_test_ready=true",
  };
}

const args = parseArgs(process.argv.slice(2));
const [packet, comparison, assetManifest, challenge, scorecard] = await Promise.all([
  readJsonOrNull(packetPath),
  readJsonOrNull(comparisonPath),
  readJsonOrNull(assetManifestPath),
  readJsonOrNull(challengePath),
  readJsonOrNull(scorecardPath),
]);
const inputEvidence = args.selfTestRubberStamp
  ? rubberStampEvidenceFixture(comparison, assetManifest)
  : await readJsonOrNull(args.input);

let report;
if (!inputEvidence) {
  report = {
    schema: "donggrol.part1.manual_evidence_doctor.v1",
    generated_at: new Date().toISOString(),
    input: path.relative(root, args.input),
    status: "missing_input",
    pass: !args.requireReady,
    public_go_allowed: false,
    declared_public_test_ready: false,
    real_evidence_ready: false,
    import_ready: false,
    unsafe_false_ready_detected: false,
    substance_guard_pass: false,
    substance_guard_blocker_count: 0,
    substance_guard: {
      schema: "donggrol.part1.manual_evidence_substance_guard.v1",
      status: "waiting_for_filled_evidence",
      pass: false,
      blockers: [],
      warnings: [],
    },
    manual_session_challenge_freshness_pass: false,
    manual_session_challenge_freshness_blocker_count: 0,
    manual_session_challenge_freshness_guard: {
      schema: "donggrol.part1.manual_session_challenge_audit_result.v1",
      status: "waiting_for_filled_evidence",
      pass: false,
      blockers: [],
      warnings: [],
    },
    manual_session_challenge_pass: false,
    manual_session_challenge_blocker_count: 0,
    manual_session_challenge_guard: {
      schema: "donggrol.part1.manual_session_challenge_evidence.v1",
      status: "waiting_for_filled_evidence",
      pass: false,
      required: false,
      challenge_nonce: challenge?.challenge_nonce ?? "",
      challenge_phrase: challenge?.challenge_phrase ?? "",
      blockers: [],
      warnings: [],
    },
    manual_session_challenge_asset_binding_pass: false,
    manual_session_challenge_asset_binding_blocker_count: 0,
    manual_session_challenge_asset_binding_guard: {
      schema: "donggrol.part1.manual_session_challenge_asset_binding.v1",
      status: "waiting_for_filled_evidence",
      pass: false,
      required: false,
      challenge_nonce: challenge?.challenge_nonce ?? "",
      challenge_phrase: challenge?.challenge_phrase ?? "",
      evidence_hash_count: 0,
      manifest_file_count: assetManifest?.files?.length ?? 0,
      matched_file_count: 0,
      phrase_bound_file_count: 0,
      matched_files: [],
      blockers: [],
      warnings: [],
    },
    missing: [
      "docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json 없음",
      "MANUAL-001: 사람 TTS 20-line 청취 증거 필요",
      "MANUAL-002: runtime/Chatterbox 20/20 결정 및 regen/waiver 필요",
      "MANUAL-003: 실제 모바일 360-430px/audio unlock/asset SHA-256 증거 필요",
    ],
    warnings: [],
    errors: args.requireReady ? ["--require-ready requested but input is missing"] : [],
    gates: {
      "MANUAL-001": { status: "pending" },
      "MANUAL-002": { status: "pending" },
      "MANUAL-003": { status: "pending" },
    },
  };
} else {
  const evidence = args.selfTestForgedReady ? { ...inputEvidence, public_test_ready: true } : inputEvidence;
  const effectiveChallenge = args.selfTestRubberStamp ? selfTestChallenge() : challenge;
  const expectedChallenge = args.selfTestRubberStamp
    ? selfTestChallenge()
    : packet && comparison && scorecard
      ? buildManualSessionChallenge({
          packet,
          comparison,
          scorecard,
          generatedAt: effectiveChallenge?.generated_at ?? new Date().toISOString(),
        })
      : null;
  const evaluation = evaluate(evidence, { comparison, assetManifest, challenge: effectiveChallenge, expectedChallenge });
  const selfTestPass =
    args.selfTestForgedReady || args.selfTestRubberStamp
      ? evaluation.unsafe_false_ready_detected && evaluation.substance_guard_pass === false
      : !evaluation.unsafe_false_ready_detected;
  report = {
    schema: "donggrol.part1.manual_evidence_doctor.v1",
    generated_at: new Date().toISOString(),
    input: path.relative(root, args.input),
    status: evaluation.import_ready ? "import_ready" : evaluation.unsafe_false_ready_detected ? "unsafe_false_ready" : "manual_evidence_pending",
    pass:
      args.selfTestTemplate || args.selfTestForgedReady || args.selfTestRubberStamp
        ? selfTestPass
        : !evaluation.unsafe_false_ready_detected && (!args.requireReady || evaluation.import_ready),
    self_test_template: args.selfTestTemplate,
    self_test_forged_ready: args.selfTestForgedReady,
    self_test_rubber_stamp: args.selfTestRubberStamp,
    ...evaluation,
  };
}
report = attachGuide(report);

if (!args.noWrite) {
  await mkdir(outputDir, { recursive: true });
  await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  await writeFile(mdOutput, renderMarkdown(report), "utf8");
}

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      status: report.status,
      import_ready: report.import_ready,
      real_evidence_ready: report.real_evidence_ready,
      declared_public_test_ready: report.declared_public_test_ready,
      public_go_allowed: report.public_go_allowed,
      unsafe_false_ready_detected: report.unsafe_false_ready_detected,
      substance_guard_pass: report.substance_guard_pass,
      substance_guard_blockers: report.substance_guard_blocker_count,
      manual_session_challenge_freshness_pass: report.manual_session_challenge_freshness_pass,
      manual_session_challenge_freshness_blockers: report.manual_session_challenge_freshness_blocker_count,
      manual_session_challenge_pass: report.manual_session_challenge_pass,
      manual_session_challenge_blockers: report.manual_session_challenge_blocker_count,
      manual_session_challenge_asset_binding_pass: report.manual_session_challenge_asset_binding_pass,
      manual_session_challenge_asset_binding_blockers: report.manual_session_challenge_asset_binding_blocker_count,
      missing: report.missing.length,
      errors: report.errors.length,
      field_checklist_total: report.field_checklist_total,
      field_checklist_pending: report.field_checklist_pending,
      json: args.noWrite ? null : path.relative(root, jsonOutput),
      markdown: args.noWrite ? null : path.relative(root, mdOutput),
    },
    null,
    2,
  ),
);

if (!report.pass) process.exitCode = 1;
