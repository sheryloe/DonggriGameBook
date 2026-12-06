import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const defaultInput = path.join(root, "docs", "ops", "PART1_DIRECTOR_98_POST_MANUAL_STATUS.json");
const jsonOutput = path.join(outputDir, "PART1_POST_MANUAL_98_STATUS_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_POST_MANUAL_98_STATUS_AUDIT.md");
const requiredLenses = [
  "executive_game_director",
  "narrative_storyline_director",
  "systems_gameplay_director",
  "ux_mobile_director",
  "release_qa_director",
  "gemini_technical_reviewer",
];

function parseArgs(argv) {
  const args = {
    input: defaultInput,
    requireReady: false,
    selfTestAllReady: false,
    selfTestGenericEvidence: false,
    selfTestStaleReviewFingerprint: false,
    selfTestLowScore: false,
    selfTestP1Finding: false,
    selfTestRequiredFollowUp: false,
    selfTestUnexpectedLens: false,
    contract: false,
    noWrite: false,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--require-ready") args.requireReady = true;
    else if (token === "--self-test-all-ready") args.selfTestAllReady = true;
    else if (token === "--self-test-generic-evidence") args.selfTestGenericEvidence = true;
    else if (token === "--self-test-stale-review-fingerprint") args.selfTestStaleReviewFingerprint = true;
    else if (token === "--self-test-low-score") args.selfTestLowScore = true;
    else if (token === "--self-test-p1-finding") args.selfTestP1Finding = true;
    else if (token === "--self-test-required-follow-up") args.selfTestRequiredFollowUp = true;
    else if (token === "--self-test-unexpected-lens") args.selfTestUnexpectedLens = true;
    else if (token === "--contract") args.contract = true;
    else if (token === "--no-write") args.noWrite = true;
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

function simulatedStatus() {
  const manualStatus = simulatedManualStatus();
  const gateAudit = simulatedGateAudit();
  const assetManifest = simulatedAssetManifest();
  const releaseAudit = simulatedReleaseAudit();
  const currentCouncil = simulatedCurrentCouncil();
  return {
    schema: "donggrol.part1.director_98_post_manual_status.v1",
    generated_at: "2026-05-29T12:10:00.000Z",
    review_source_fingerprint: reviewSourceFingerprint({
      manualStatus,
      gateAudit,
      assetManifest,
      releaseAudit,
      currentCouncil,
    }),
    public_go_status: "all_lenses_98_plus_confirmed",
    all_lenses_98_plus: true,
    release_go_allowed: true,
    scores: requiredLenses.map((lens) => ({
      lens,
      flash_score: 98,
      pro_score: 98,
      is_98_plus: true,
      evidence: [
        "self-test automatic QA artifact: docs/ops/PART1_PUBLIC_TEST_GATE_AUDIT.json AUTO-001 pass",
        "self-test current 20-year council artifact: docs/ops/PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW.json current council 98+ pass",
        "self-test manual TTS listening evidence: docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json MANUAL-001 pass",
        "self-test physical mobile/audio evidence: docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json MANUAL-003 SHA-256 linked asset pass",
      ],
      findings: [],
    })),
    p1_findings: [],
    p2_findings: [],
    required_follow_up: [],
  };
}

function simulatedGenericEvidenceStatus() {
  const status = simulatedStatus();
  status.scores = status.scores.map((score) => ({
    ...score,
    evidence: [
      "automatic QA looked good",
      "human TTS listening sounded good",
      "physical mobile audio unlock looked good",
    ],
  }));
  return status;
}

function simulatedStaleReviewFingerprintStatus() {
  const status = simulatedStatus();
  status.review_source_fingerprint = {
    ...status.review_source_fingerprint,
    manual_public_test_status_sha256: "cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc",
  };
  return status;
}

function simulatedLowScoreStatus() {
  const status = simulatedStatus();
  status.scores = status.scores.map((score, index) =>
    index === 0
      ? {
          ...score,
          flash_score: 97,
          is_98_plus: false,
        }
      : score,
  );
  return status;
}

function simulatedP1FindingStatus() {
  const status = simulatedStatus();
  status.scores = status.scores.map((score, index) =>
    index === 0
      ? {
          ...score,
          findings: ["P1: self-test unresolved public-test blocker"],
        }
      : score,
  );
  status.p1_findings = ["P1: self-test unresolved public-test blocker"];
  return status;
}

function simulatedRequiredFollowUpStatus() {
  const status = simulatedStatus();
  status.required_follow_up = ["self-test follow-up must be closed before public-test GO"];
  return status;
}

function simulatedUnexpectedLensStatus() {
  const status = simulatedStatus();
  status.scores = [
    ...status.scores,
    {
      lens: "unexpected_marketing_reviewer",
      flash_score: 98,
      pro_score: 98,
      is_98_plus: true,
      evidence: [
        "self-test automatic QA artifact: docs/ops/PART1_PUBLIC_TEST_GATE_AUDIT.json AUTO-001 pass",
        "self-test current 20-year council artifact: docs/ops/PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW.json current council 98+ pass",
        "self-test manual TTS listening evidence: docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json MANUAL-001 pass",
        "self-test physical mobile/audio evidence: docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json MANUAL-003 SHA-256 linked asset pass",
      ],
      findings: ["P1: self-test unexpected lens blocker should not be hidden"],
    },
  ];
  return status;
}

function simulatedManualStatus() {
  return {
    updated_at: "2026-05-29T12:00:00.000Z",
    decision: "go",
    public_test_ready: true,
    gates: ["MANUAL-001", "MANUAL-002", "MANUAL-003"].map((id) => ({ id, status: "pass" })),
  };
}

function simulatedGateAudit() {
  return {
    generated_at: "2026-05-29T12:05:00.000Z",
    automatic_gates_passed: true,
    public_test_ready: true,
    release_go_pass: true,
    release_candidate_fresh: true,
    gates: [
      { id: "AUTO-001", status: "pass" },
      { id: "MANUAL-001", status: "pass" },
      { id: "MANUAL-002", status: "pass" },
      { id: "MANUAL-003", status: "pass" },
      { id: "RELEASE-002", status: "pass" },
    ],
  };
}

function simulatedAssetManifest() {
  return {
    generated_at: "2026-05-29T12:01:00.000Z",
    files: [
      {
        file: "docs/ops/manual-evidence-assets/self-test-mobile.png",
        kind: "screenshot",
        sha256: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
      },
    ],
  };
}

function simulatedReleaseAudit() {
  return {
    generated_at: "2026-05-29T12:06:00.000Z",
    candidate_fresh: true,
    release_go_allowed: true,
  };
}

function simulatedCurrentCouncil() {
  return {
    schema: "donggrol.part1.20year_game_director_current_98_review.v1",
    generated_at: "2026-05-29T12:07:00.000Z",
    current_authority: true,
    internal_all_lenses_98_plus: true,
    public_go_proven: false,
    council_average: 98.5,
    min_council_score: 98,
    directors: requiredLenses.map((lens) => ({
      lens,
      council_score: 98,
      is_98_plus: true,
      public_go_proven: false,
    })),
  };
}

function expectedStatusContract() {
  return {
    command: "npm run qa:part1:post-manual-98 -- --input docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS.json",
    input_schema: "donggrol.part1.director_98_post_manual_status.v1",
    audit_schema: "donggrol.part1.post_manual_98_status_audit.v1",
    output_when_not_self_test: [
      "docs/ops/PART1_POST_MANUAL_98_STATUS_AUDIT.json",
      "docs/ops/PART1_POST_MANUAL_98_STATUS_AUDIT.md",
    ],
    required_lenses: requiredLenses,
    required_top_level_fields: {
      schema: "donggrol.part1.director_98_post_manual_status.v1",
      generated_at: "ISO-8601 timestamp, not in the future, newer than manual status and public gate audit",
      review_source_fingerprint:
        "must exactly match current manual status, public gate audit, asset manifest, release audit, and current 20-year council source hashes",
      public_go_status: "all_lenses_98_plus_confirmed",
      all_lenses_98_plus: true,
      release_go_allowed: true,
      p1_findings: [],
      required_follow_up: [],
    },
    score_contract: {
      one_score_per_required_lens: true,
      flash_score_minimum: 98,
      pro_score_minimum: 98,
      is_98_plus: true,
      findings: "empty or no P1/critical/blocker findings",
      evidence_must_include_all: [
        "automatic QA/gate/score/audit evidence with a concrete PART1_* artifact or AUTO-001 reference",
        "current 20-year director council 98+ evidence with PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW reference",
        "human TTS/audio listening evidence with PART1_MANUAL_PUBLIC_TEST_STATUS, PART1_TTS_20LINE_AUDIO_READINESS, or MANUAL-001 reference",
        "physical mobile/device/audio unlock evidence with MANUAL-003, PART1_MANUAL_EVIDENCE_ASSET_MANIFEST/AUDIT, or SHA-256 linked asset reference",
      ],
    },
    preconditions: {
      manual_public_test_status: "decision=go, public_test_ready=true, MANUAL-001/002/003 pass",
      public_gate_audit:
        "automatic_gates_passed=true, release_candidate_fresh=true, MANUAL-001/002/003 pass signals present",
    },
    negative_self_tests: {
      generic_evidence: "rejects good-sounding but non-artifact evidence",
      stale_review_fingerprint:
        "rejects review output whose source fingerprint does not match current manual/gate/asset/release/current-council evidence",
      low_score: "rejects any lens below 98 or not marked is_98_plus",
      p1_finding: "rejects any P1/critical/blocker finding",
      required_follow_up: "rejects unresolved required follow-up items",
      unexpected_lens: "rejects extra lenses so P1/critical/blocker findings cannot be hidden outside the required six-lens rubric",
    },
    example_status_shape: simulatedStatus(),
    human_summary_ko:
      "수동 증거 후 98+ 상태 파일은 점수 주장만으로 통과할 수 없다. 모든 렌즈가 자동 QA, 사람 TTS 청취, 실제 모바일/audio 증거를 구체 산출물 또는 MANUAL 게이트와 함께 인용해야 한다.",
  };
}

const noFallback = Symbol("noFallback");

async function readJson(relativeOrAbsolute, fallback = noFallback) {
  try {
    const fullPath = path.isAbsolute(relativeOrAbsolute)
      ? relativeOrAbsolute
      : path.join(root, relativeOrAbsolute);
    const text = await readFile(fullPath, "utf8");
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch (error) {
    if (fallback !== noFallback) return fallback;
    throw error;
  }
}

function parseTimestamp(value) {
  const time = Date.parse(value ?? "");
  return Number.isFinite(time) ? time : null;
}

function stableJson(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableJson(value[key])}`).join(",")}}`;
}

function sha256Json(value) {
  return createHash("sha256").update(stableJson(value)).digest("hex");
}

function reviewSourceFingerprint({ manualStatus, gateAudit, assetManifest, releaseAudit, currentCouncil }) {
  return {
    manual_public_test_status_sha256: sha256Json(manualStatus ?? null),
    manual_public_test_status_updated_at: manualStatus?.updated_at ?? null,
    public_gate_audit_sha256: sha256Json(gateAudit ?? null),
    public_gate_audit_generated_at: gateAudit?.generated_at ?? null,
    manual_asset_manifest_sha256: sha256Json(assetManifest ?? null),
    manual_asset_manifest_generated_at: assetManifest?.generated_at ?? null,
    release_candidate_audit_sha256: sha256Json(releaseAudit ?? null),
    release_candidate_audit_generated_at: releaseAudit?.generated_at ?? null,
    current_20year_council_sha256: sha256Json(currentCouncil ?? null),
    current_20year_council_generated_at: currentCouncil?.generated_at ?? null,
  };
}

function evidenceItems(score) {
  if (Array.isArray(score?.evidence)) return score.evidence.map((item) => String(item));
  if (typeof score?.evidence === "string") return [score.evidence];
  return [];
}

function hasEvidenceSignal(items, pattern) {
  return items.some((item) => pattern.test(item));
}

const concreteArtifactPatterns = {
  automatic:
    /PART1_(PUBLIC_TEST_GATE_AUDIT|RELEASE_CANDIDATE_FRESHNESS_AUDIT|GEMINI_DIRECTOR_EVIDENCE_AUDIT|COMPLETION_PATH_AUDIT|DIRECTOR_98_POST_POLISH_STATUS|GOAL_COMPLETION_AUDIT|98_COMPLETION_EVIDENCE_AUDIT)|AUTO-001/i,
  currentCouncil:
    /PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW|current 20-year|20-year council|20년차.*현재.*98|감독단.*현재.*98/i,
  tts:
    /PART1_(MANUAL_PUBLIC_TEST_STATUS|TTS_20LINE_AUDIO_READINESS|MANUAL_EVIDENCE_PACKET)|MANUAL-001|TTS_20LINE/i,
  mobile:
    /PART1_(MANUAL_EVIDENCE_ASSET_MANIFEST|MANUAL_EVIDENCE_ASSET_AUDIT|MANUAL_PUBLIC_TEST_STATUS|PUBLIC_TEST_GATE_AUDIT)|MANUAL-003|SHA-?256|sha-?256|docs\/ops\/manual-evidence-assets\//i,
};

function gateById(source, id) {
  return source?.gates?.find((gate) => gate.id === id) ?? null;
}

function preReleaseGateReady(gateAudit, manualStatus) {
  const manualGatesPass = ["MANUAL-001", "MANUAL-002", "MANUAL-003"].every(
    (id) => gateById(manualStatus, id)?.status === "pass" || gateById(gateAudit, id)?.status === "pass",
  );
  return Boolean(
    gateAudit?.automatic_gates_passed === true &&
      manualGatesPass &&
      gateAudit?.release_candidate_fresh === true,
  );
}

function checkStatus(status, manualStatus, gateAudit, sourceFingerprint) {
  const errors = [];
  const warnings = [];
  if (!status) errors.push("수동 증거 후 감독단 상태 파일이 없다");
  if (status && status.schema !== "donggrol.part1.director_98_post_manual_status.v1") errors.push("schema가 맞지 않는다");
  if (status && status.public_go_status !== "all_lenses_98_plus_confirmed") {
    errors.push(`public_go_status가 ${status.public_go_status ?? "missing"} 상태다`);
  }
  if (status && status.all_lenses_98_plus !== true) errors.push("all_lenses_98_plus가 true가 아니다");
  if (status && status.release_go_allowed !== true) errors.push("release_go_allowed가 true가 아니다");
  if (status && stableJson(status.review_source_fingerprint ?? null) !== stableJson(sourceFingerprint ?? null)) {
    errors.push("review_source_fingerprint가 현재 수동 상태, 공개 게이트, 자산 manifest, release 감사 증거와 일치하지 않는다");
  }

  const statusGeneratedAt = parseTimestamp(status?.generated_at);
  const manualUpdatedAt = parseTimestamp(manualStatus?.updated_at);
  const gateGeneratedAt = parseTimestamp(gateAudit?.generated_at);
  const now = Date.now();
  if (status && statusGeneratedAt === null) errors.push("generated_at이 유효한 ISO-8601 시각이 아니다");
  if (statusGeneratedAt !== null && statusGeneratedAt > now + 60_000) {
    errors.push("generated_at이 현재보다 미래다");
  }
  if (statusGeneratedAt !== null && manualUpdatedAt !== null && statusGeneratedAt < manualUpdatedAt) {
    errors.push("수동 증거 후 상태가 수동 공개 테스트 상태보다 오래됐다");
  }
  if (statusGeneratedAt !== null && gateGeneratedAt !== null && statusGeneratedAt < gateGeneratedAt) {
    errors.push("수동 증거 후 상태가 공개 테스트 게이트 감사보다 오래됐다");
  }

  const scores = Array.isArray(status?.scores) ? status.scores : [];
  if (status) {
    const byLens = new Map(scores.map((score) => [score.lens, score]));
    if (scores.length !== requiredLenses.length) {
      errors.push(`scores 수가 필수 렌즈 수와 다르다: actual=${scores.length}, required=${requiredLenses.length}`);
    }
    const unexpectedLenses = scores.filter((score) => !requiredLenses.includes(score.lens));
    if (unexpectedLenses.length > 0) {
      errors.push(`예상하지 않은 렌즈가 있다: ${unexpectedLenses.map((score) => score.lens ?? "missing").join(", ")}`);
    }
    for (const lens of requiredLenses) {
      const score = byLens.get(lens);
      if (!score) {
        errors.push(`렌즈 누락: ${lens}`);
        continue;
      }
      if (score.is_98_plus !== true) errors.push(`${lens} is_98_plus가 true가 아니다`);
      if (Number(score.flash_score ?? 0) < 98) errors.push(`${lens} flash_score가 98 미만이다`);
      if (Number(score.pro_score ?? 0) < 98) errors.push(`${lens} pro_score가 98 미만이다`);
      const evidence = evidenceItems(score);
      if (evidence.length === 0 || evidence.every((item) => item.trim().length === 0)) {
        errors.push(`${lens} evidence가 비어 있다`);
      }
      if (!hasEvidenceSignal(evidence, /automatic|자동|qa|score|gate|audit/i)) {
        errors.push(`${lens} evidence에 자동 QA/게이트 근거가 없다`);
      }
      if (!hasEvidenceSignal(evidence, concreteArtifactPatterns.currentCouncil)) {
        errors.push(`${lens} evidence에 현재 20년차 감독단 98+ 산출물 참조가 없다`);
      }
      if (!hasEvidenceSignal(evidence, concreteArtifactPatterns.automatic)) {
        errors.push(`${lens} evidence에 구체적인 자동 QA 산출물 참조가 없다`);
      }
      if (!hasEvidenceSignal(evidence, /tts|listening|청취|voice|audio/i)) {
        errors.push(`${lens} evidence에 TTS/audio 청취 근거가 없다`);
      }
      if (!hasEvidenceSignal(evidence, concreteArtifactPatterns.tts)) {
        errors.push(`${lens} evidence에 구체적인 수동 TTS/청취 산출물 참조가 없다`);
      }
      if (!hasEvidenceSignal(evidence, /mobile|device|physical|390|360|430|기기|모바일|audio unlock/i)) {
        errors.push(`${lens} evidence에 실제 모바일/audio 근거가 없다`);
      }
      if (!hasEvidenceSignal(evidence, concreteArtifactPatterns.mobile)) {
        errors.push(`${lens} evidence에 구체적인 모바일/audio 자산 또는 MANUAL-003 참조가 없다`);
      }
      if (Array.isArray(score.findings) && score.findings.some((finding) => /p1|critical|blocker/i.test(String(finding)))) {
        errors.push(`${lens}에 차단 finding이 있다`);
      }
    }
    for (const score of scores) {
      if (Array.isArray(score.findings) && score.findings.some((finding) => /p1|critical|blocker/i.test(String(finding)))) {
        errors.push(`${score.lens ?? "unknown"}에 차단 finding이 있다`);
      }
    }
    if (Array.isArray(status?.p1_findings) && status.p1_findings.length > 0) {
      errors.push(`p1_findings가 ${status.p1_findings.length}개 있다`);
    }
    if (Array.isArray(status?.required_follow_up) && status.required_follow_up.length > 0) {
      errors.push(`required_follow_up이 ${status.required_follow_up.length}개 있다`);
    }
  }

  const manualPass = Boolean(
    manualStatus?.decision === "go" &&
      manualStatus?.public_test_ready === true &&
      ["MANUAL-001", "MANUAL-002", "MANUAL-003"].every((id) =>
        manualStatus.gates?.some((gate) => gate.id === id && gate.status === "pass"),
      ),
  );
  const gateReady = preReleaseGateReady(gateAudit, manualStatus);
  if (!manualPass) errors.push("수동 공개 테스트 상태가 pass/go가 아니다");
  if (!gateReady) errors.push("공개 테스트 게이트 감사가 수동 증거 후 리뷰 직전 상태가 아니다");

  return {
    pass: errors.length === 0,
    errors,
    warnings,
    required_lenses: requiredLenses,
    lens_count: scores.length,
    manual_pass: manualPass,
    gate_ready: gateReady,
  };
}

function markdown(report) {
  return [
    "# Part 1 수동 증거 후 98+ 상태 감사",
    "",
    `- 생성 시각: ${report.generated_at}`,
    `- 입력 파일: \`${report.input}\``,
    `- 통과: ${report.pass}`,
    `- 수동 증거 통과/GO: ${report.manual_pass}`,
    `- 공개 테스트 게이트 준비: ${report.gate_ready}`,
    `- 렌즈 수: ${report.lens_count}`,
    "",
    "## 오류",
    "",
    ...(report.errors.length > 0 ? report.errors.map((item) => `- ${item}`) : ["- 없음"]),
    "",
    "## 경고",
    "",
    ...(report.warnings.length > 0 ? report.warnings.map((item) => `- ${item}`) : ["- 없음"]),
    "",
    "## 판정",
    "",
    report.pass
      ? "- 모든 렌즈 98+, 수동 증거, 공개 테스트 게이트가 함께 통과했다."
      : "- 아직 공개 테스트 GO가 아니다. 사람 TTS 청취, 실제 모바일/audio 증거, 수동 증거 후 감독단 상태가 모두 닫혀야 한다.",
    "",
  ].join("\n");
}

const args = parseArgs(process.argv.slice(2));
if (args.contract) {
  console.log(JSON.stringify(expectedStatusContract(), null, 2));
  process.exit(0);
}

const inputRelative = path.relative(root, args.input).replace(/\\/gu, "/");
const selfTestMode =
  args.selfTestAllReady ||
  args.selfTestGenericEvidence ||
  args.selfTestStaleReviewFingerprint ||
  args.selfTestLowScore ||
  args.selfTestP1Finding ||
  args.selfTestRequiredFollowUp ||
  args.selfTestUnexpectedLens;

const [status, manualStatus, gateAudit] = args.selfTestAllReady
  ? [simulatedStatus(), simulatedManualStatus(), simulatedGateAudit()]
  : args.selfTestGenericEvidence
    ? [simulatedGenericEvidenceStatus(), simulatedManualStatus(), simulatedGateAudit()]
    : args.selfTestStaleReviewFingerprint
      ? [simulatedStaleReviewFingerprintStatus(), simulatedManualStatus(), simulatedGateAudit()]
      : args.selfTestLowScore
        ? [simulatedLowScoreStatus(), simulatedManualStatus(), simulatedGateAudit()]
        : args.selfTestP1Finding
          ? [simulatedP1FindingStatus(), simulatedManualStatus(), simulatedGateAudit()]
          : args.selfTestRequiredFollowUp
            ? [simulatedRequiredFollowUpStatus(), simulatedManualStatus(), simulatedGateAudit()]
            : args.selfTestUnexpectedLens
              ? [simulatedUnexpectedLensStatus(), simulatedManualStatus(), simulatedGateAudit()]
              : await Promise.all([
                  readJson(args.input, null),
                  readJson("docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json", null),
                  readJson("docs/ops/PART1_PUBLIC_TEST_GATE_AUDIT.json", null),
                ]);

const [assetManifest, releaseAudit, currentCouncil] = selfTestMode
  ? [simulatedAssetManifest(), simulatedReleaseAudit(), simulatedCurrentCouncil()]
  : await Promise.all([
      readJson("docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json", null),
      readJson("docs/ops/PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.json", null),
      readJson("docs/ops/PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW.json", null),
    ]);

const sourceFingerprint = reviewSourceFingerprint({ manualStatus, gateAudit, assetManifest, releaseAudit, currentCouncil });

const audit = {
  schema: "donggrol.part1.post_manual_98_status_audit.v1",
  generated_at: new Date().toISOString(),
  input: selfTestMode ? "self-test-memory-only" : inputRelative,
  self_test_all_ready: args.selfTestAllReady,
  self_test_generic_evidence: args.selfTestGenericEvidence,
  self_test_stale_review_fingerprint: args.selfTestStaleReviewFingerprint,
  self_test_low_score: args.selfTestLowScore,
  self_test_p1_finding: args.selfTestP1Finding,
  self_test_required_follow_up: args.selfTestRequiredFollowUp,
  self_test_unexpected_lens: args.selfTestUnexpectedLens,
  expected_review_source_fingerprint: sourceFingerprint,
  ...checkStatus(status, manualStatus, gateAudit, sourceFingerprint),
};

if (!selfTestMode && !args.noWrite) {
  await mkdir(outputDir, { recursive: true });
  await writeFile(jsonOutput, `${JSON.stringify(audit, null, 2)}\n`, "utf8");
  await writeFile(mdOutput, markdown(audit), "utf8");
}

console.log(JSON.stringify({
  pass: audit.pass,
  errors: audit.errors.length,
  warnings: audit.warnings.length,
  manual_pass: audit.manual_pass,
  gate_ready: audit.gate_ready,
  self_test_all_ready: audit.self_test_all_ready,
  self_test_generic_evidence: audit.self_test_generic_evidence,
  self_test_stale_review_fingerprint: audit.self_test_stale_review_fingerprint,
  self_test_low_score: audit.self_test_low_score,
  self_test_p1_finding: audit.self_test_p1_finding,
  self_test_required_follow_up: audit.self_test_required_follow_up,
  self_test_unexpected_lens: audit.self_test_unexpected_lens,
  expected_rejected:
    args.selfTestGenericEvidence ||
    args.selfTestStaleReviewFingerprint ||
    args.selfTestLowScore ||
    args.selfTestP1Finding ||
    args.selfTestRequiredFollowUp ||
    args.selfTestUnexpectedLens
      ? !audit.pass
      : undefined,
  json: selfTestMode || args.noWrite ? null : path.relative(root, jsonOutput),
  markdown: selfTestMode || args.noWrite ? null : path.relative(root, mdOutput),
}, null, 2));

if (args.requireReady && !audit.pass) process.exitCode = 1;
if (args.selfTestGenericEvidence && audit.pass) process.exitCode = 1;
if (args.selfTestStaleReviewFingerprint && audit.pass) process.exitCode = 1;
if (args.selfTestLowScore && audit.pass) process.exitCode = 1;
if (args.selfTestP1Finding && audit.pass) process.exitCode = 1;
if (args.selfTestRequiredFollowUp && audit.pass) process.exitCode = 1;
if (args.selfTestUnexpectedLens && audit.pass) process.exitCode = 1;
