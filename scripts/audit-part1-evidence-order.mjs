import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_EVIDENCE_ORDER_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_EVIDENCE_ORDER_AUDIT.md");
const selfTestPostManifestClosureInManifest = process.argv.includes("--self-test-post-manifest-closure-in-manifest");

async function readJson(relativePath, required = true) {
  try {
    const text = await readFile(path.join(root, relativePath), "utf8");
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch (error) {
    if (required) throw error;
    return null;
  }
}

function timestampOf(source, label) {
  const value = source?.generated_at ?? source?.updated_at ?? source?.created_at ?? null;
  const time = Date.parse(value ?? "");
  return {
    label,
    value,
    time,
    valid: Number.isFinite(time),
  };
}

function afterOrEqual(subject, dependencies) {
  const errors = [];
  if (!subject.valid) errors.push(`${subject.label} missing valid timestamp`);
  for (const dependency of dependencies) {
    if (!dependency.valid) {
      errors.push(`${dependency.label} missing valid timestamp`);
      continue;
    }
    if (subject.valid && subject.time < dependency.time) {
      errors.push(`${subject.label} ${subject.value} is older than ${dependency.label} ${dependency.value}`);
    }
  }
  return errors;
}

function check(id, requirement, errors, evidence, artifact) {
  return {
    id,
    requirement,
    status: errors.length === 0 ? "pass" : "fail",
    errors,
    evidence,
    artifact,
  };
}

function sameTimestamp(a, b) {
  return Boolean(a && b && Date.parse(a) === Date.parse(b));
}

function normalize(value) {
  return String(value ?? "").replaceAll("|", "/").replace(/\r?\n/gu, " ");
}

function statusKo(value) {
  if (value === "pass") return "통과 (pass)";
  if (value === "fail") return "실패 (fail)";
  return String(value ?? "");
}

const [
  sourceRuntime,
  geminiDirector,
  geminiUsage,
  evaluationCurrentness,
  koreanSurface,
  koreanOps,
  mobileCdp,
  tts20,
  packet,
  packetAudit,
  importerContract,
  postManual,
  publicGates,
  manualProof,
  releaseManifest,
  releaseFreshness,
  completionEvidence,
  goalAudit,
  objectiveRequirements,
  objectiveKoreanReadback,
] = await Promise.all([
  readJson("docs/ops/PART1_SOURCE_RUNTIME_SYNC_AUDIT.json"),
  readJson("docs/ops/PART1_GEMINI_DIRECTOR_EVIDENCE_AUDIT.json"),
  readJson("docs/ops/PART1_GEMINI_USAGE_EVIDENCE_AUDIT.json"),
  readJson("docs/ops/PART1_EVALUATION_CURRENTNESS_AUDIT.json"),
  readJson("docs/ops/PART1_KOREAN_SURFACE_AUDIT.json"),
  readJson("docs/ops/PART1_KOREAN_OPS_TEXT_AUDIT.json"),
  readJson("output/part1-mobile-cdp/summary.json"),
  readJson("docs/ops/PART1_TTS_20LINE_AUDIO_READINESS.json"),
  readJson("docs/ops/PART1_MANUAL_EVIDENCE_PACKET.json"),
  readJson("docs/ops/PART1_MANUAL_EVIDENCE_PACKET_AUDIT.json"),
  readJson("docs/ops/PART1_MANUAL_EVIDENCE_IMPORTER_CONTRACT_AUDIT.json"),
  readJson("docs/ops/PART1_POST_MANUAL_98_STATUS_AUDIT.json"),
  readJson("docs/ops/PART1_PUBLIC_TEST_GATE_AUDIT.json"),
  readJson("docs/ops/PART1_MANUAL_PROOF_READINESS_AUDIT.json"),
  readJson("docs/ops/PART1_RELEASE_CANDIDATE_MANIFEST.json"),
  readJson("docs/ops/PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.json"),
  readJson("docs/ops/PART1_98_COMPLETION_EVIDENCE_AUDIT.json"),
  readJson("docs/ops/PART1_GOAL_COMPLETION_AUDIT.json"),
  readJson("docs/ops/PART1_OBJECTIVE_REQUIREMENTS_AUDIT.json"),
  readJson("docs/ops/PART1_OBJECTIVE_KOREAN_READBACK_AUDIT.json"),
]);

const ts = {
  sourceRuntime: timestampOf(sourceRuntime, "source/runtime sync"),
  geminiDirector: timestampOf(geminiDirector, "Gemini/director evidence"),
  geminiUsage: timestampOf(geminiUsage, "Gemini usage evidence"),
  evaluationCurrentness: timestampOf(evaluationCurrentness, "evaluation currentness"),
  koreanSurface: timestampOf(koreanSurface, "Korean surface"),
  koreanOps: timestampOf(koreanOps, "Korean ops"),
  mobileCdp: timestampOf(mobileCdp, "mobile CDP"),
  tts20: timestampOf(tts20, "TTS 20-line"),
  packet: timestampOf(packet, "manual evidence packet"),
  packetAudit: timestampOf(packetAudit, "manual evidence packet audit"),
  importerContract: timestampOf(importerContract, "manual evidence importer contract audit"),
  postManual: timestampOf(postManual, "post-manual 98 audit"),
  publicGates: timestampOf(publicGates, "public gates"),
  manualProof: timestampOf(manualProof, "manual proof"),
  releaseManifest: timestampOf(releaseManifest, "release candidate manifest"),
  releaseFreshness: timestampOf(releaseFreshness, "release freshness"),
  completionEvidence: timestampOf(completionEvidence, "98 completion evidence"),
  goalAudit: timestampOf(goalAudit, "goal completion audit"),
  objectiveRequirements: timestampOf(objectiveRequirements, "objective requirements audit"),
  objectiveKoreanReadback: timestampOf(objectiveKoreanReadback, "objective Korean readback audit"),
};

const postManifestClosureFiles = [
  "docs/ops/PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.json",
  "docs/ops/PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.md",
  "docs/ops/PART1_98_COMPLETION_EVIDENCE_AUDIT.json",
  "docs/ops/PART1_98_COMPLETION_EVIDENCE_AUDIT.md",
  "docs/ops/PART1_GOAL_COMPLETION_AUDIT.json",
  "docs/ops/PART1_GOAL_COMPLETION_AUDIT.md",
  "docs/ops/PART1_GOAL_BLOCKER_AUDIT.json",
  "docs/ops/PART1_GOAL_BLOCKER_AUDIT.md",
  "docs/ops/PART1_OBJECTIVE_REQUIREMENTS_AUDIT.json",
  "docs/ops/PART1_OBJECTIVE_REQUIREMENTS_AUDIT.md",
  "docs/ops/PART1_OBJECTIVE_KOREAN_READBACK_AUDIT.json",
  "docs/ops/PART1_OBJECTIVE_KOREAN_READBACK_AUDIT.md",
  "docs/ops/PART1_EVIDENCE_ORDER_AUDIT.json",
  "docs/ops/PART1_EVIDENCE_ORDER_AUDIT.md",
  "docs/ops/PART1_COMPLETION_PATH_AUDIT.json",
  "docs/ops/PART1_COMPLETION_PATH_AUDIT.md",
];

const releaseManifestFiles = [
  ...(releaseManifest.files ?? []),
  ...(selfTestPostManifestClosureInManifest ? [{ file: postManifestClosureFiles[0] }] : []),
];

const manifestEvidenceFiles = releaseManifestFiles
  .map((entry) => entry.file)
  .filter((file) => /^docs\/ops\/PART1_.*\.json$/u.test(file))
  .filter((file) => !postManifestClosureFiles.includes(file));

const manifestEvidenceTimestamps = [];
for (const file of manifestEvidenceFiles) {
  const artifact = await readJson(file, false);
  const stamp = timestampOf(artifact, file);
  if (stamp.valid) manifestEvidenceTimestamps.push(stamp);
}

const packetSourceErrors = [];
if (!sameTimestamp(packet.preflight_sources?.mobile_cdp_generated_at, mobileCdp.generated_at)) {
  packetSourceErrors.push("packet mobile_cdp_generated_at does not match current mobile CDP generated_at");
}
if (!sameTimestamp(packet.preflight_sources?.tts_20line_generated_at, tts20.generated_at)) {
  packetSourceErrors.push("packet tts_20line_generated_at does not match current TTS 20-line generated_at");
}

const checks = [
  check(
    "ORDER-001",
    "수동 증거 패킷은 포함한 모바일/TTS 사전 평가 산출물보다 최신이어야 한다.",
    [...afterOrEqual(ts.packet, [ts.mobileCdp, ts.tts20]), ...packetSourceErrors],
    `packet=${ts.packet.value}, mobile=${ts.mobileCdp.value}, tts20=${ts.tts20.value}`,
    "docs/ops/PART1_MANUAL_EVIDENCE_PACKET.json; output/part1-mobile-cdp/summary.json; docs/ops/PART1_TTS_20LINE_AUDIO_READINESS.json",
  ),
  check(
    "ORDER-002",
    "수동 증거 패킷 감사는 감사 대상 패킷보다 최신이어야 한다.",
    afterOrEqual(ts.packetAudit, [ts.packet]),
    `packetAudit=${ts.packetAudit.value}, packet=${ts.packet.value}`,
    "docs/ops/PART1_MANUAL_EVIDENCE_PACKET_AUDIT.json",
  ),
  check(
    "ORDER-003",
    "수동 증거 준비도 감사는 패킷 감사, 공개 게이트, 수동 증거 후 상태보다 최신이어야 한다.",
    afterOrEqual(ts.manualProof, [ts.packetAudit, ts.publicGates, ts.postManual]),
    `manualProof=${ts.manualProof.value}, packetAudit=${ts.packetAudit.value}, publicGates=${ts.publicGates.value}, afterManual=${ts.postManual.value}`,
    "docs/ops/PART1_MANUAL_PROOF_READINESS_AUDIT.json",
  ),
  check(
    "ORDER-003A",
    "수동 증거 importer 계약 감사가 생성된 뒤 Korean ops 문구 감사가 다시 실행되어야 한다.",
    afterOrEqual(ts.koreanOps, [ts.importerContract]),
    `koreanOps=${ts.koreanOps.value}, importerContract=${ts.importerContract.value}`,
    "docs/ops/PART1_KOREAN_OPS_TEXT_AUDIT.json; docs/ops/PART1_MANUAL_EVIDENCE_IMPORTER_CONTRACT_AUDIT.json",
  ),
  check(
    "ORDER-004",
    "릴리스 후보 manifest는 해시로 묶은 모든 생성 증거 산출물보다 최신이어야 한다.",
    afterOrEqual(ts.releaseManifest, manifestEvidenceTimestamps),
    `manifest=${ts.releaseManifest.value}, hashedGeneratedEvidence=${manifestEvidenceTimestamps.length}`,
    "docs/ops/PART1_RELEASE_CANDIDATE_MANIFEST.json",
  ),
  check(
    "ORDER-005",
    "릴리스 후보 freshness 감사는 릴리스 후보 manifest보다 최신이어야 한다.",
    afterOrEqual(ts.releaseFreshness, [ts.releaseManifest]),
    `releaseFreshness=${ts.releaseFreshness.value}, manifest=${ts.releaseManifest.value}`,
    "docs/ops/PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.json",
  ),
  check(
    "ORDER-006",
    "98 완료 증거 감사는 요약 대상 자동/수동 준비 증거와 freshness 감사보다 최신이어야 한다.",
    afterOrEqual(ts.completionEvidence, [
      ts.sourceRuntime,
      ts.geminiDirector,
      ts.geminiUsage,
      ts.evaluationCurrentness,
      ts.koreanSurface,
      ts.koreanOps,
      ts.importerContract,
      ts.mobileCdp,
      ts.tts20,
      ts.packetAudit,
      ts.postManual,
      ts.publicGates,
      ts.manualProof,
      ts.releaseFreshness,
    ]),
    `completionEvidence=${ts.completionEvidence.value}, releaseFreshness=${ts.releaseFreshness.value}, manualProof=${ts.manualProof.value}, importerContract=${ts.importerContract.value}, geminiUsage=${ts.geminiUsage.value}, evaluationCurrentness=${ts.evaluationCurrentness.value}`,
    "docs/ops/PART1_98_COMPLETION_EVIDENCE_AUDIT.json",
  ),
  check(
    "ORDER-007",
    "최종 goal 감사는 현재 98 완료 증거 매트릭스보다 최신이어야 한다.",
    afterOrEqual(ts.goalAudit, [ts.completionEvidence]),
    `goalAudit=${ts.goalAudit.value}, completionEvidence=${ts.completionEvidence.value}`,
    "docs/ops/PART1_GOAL_COMPLETION_AUDIT.json; docs/ops/PART1_98_COMPLETION_EVIDENCE_AUDIT.json",
  ),
  check(
    "ORDER-008",
    "Release manifest must intentionally exclude self-updating post-manifest closure audit files.",
    postManifestClosureFiles
      .filter((file) => releaseManifestFiles.some((entry) => entry.file === file))
      .map((file) => `manifest includes post-manifest closure file: ${file}`),
    `manifestFiles=${releaseManifest.files?.length ?? 0}, postManifestClosureFiles=${postManifestClosureFiles.length}`,
    "docs/ops/PART1_RELEASE_CANDIDATE_MANIFEST.json",
  ),
  check(
    "ORDER-009",
    "Objective requirements audit must be newer than final goal and release-freshness evidence.",
    afterOrEqual(ts.objectiveRequirements, [ts.goalAudit, ts.releaseFreshness]),
    `objective=${ts.objectiveRequirements.value}, goal=${ts.goalAudit.value}, releaseFreshness=${ts.releaseFreshness.value}`,
    "docs/ops/PART1_OBJECTIVE_REQUIREMENTS_AUDIT.json",
  ),
  check(
    "ORDER-010",
    "Objective Korean readback audit must be newer than objective requirements evidence.",
    afterOrEqual(ts.objectiveKoreanReadback, [ts.objectiveRequirements]),
    `objectiveKorean=${ts.objectiveKoreanReadback.value}, objective=${ts.objectiveRequirements.value}`,
    "docs/ops/PART1_OBJECTIVE_KOREAN_READBACK_AUDIT.json",
  ),
];

const failed = checks.filter((item) => item.status === "fail");
const report = {
  schema: "donggrol.part1.evidence_order_audit.v1",
  generated_at: new Date().toISOString(),
  summary_ko:
    failed.length === 0
      ? "Part 1 98+ 증거 체인의 생성 순서가 유효하다. 단, 실제 공개 테스트 GO는 사람 TTS 청취와 실제 모바일/audio 증거 이후에만 선언한다."
      : "Part 1 98+ 증거 체인의 생성 순서에 실패 항목이 있다. 최신 증거를 다시 생성한 뒤 GO 판단해야 한다.",
  pass: failed.length === 0,
  checks,
  timestamps: Object.fromEntries(Object.entries(ts).map(([key, value]) => [key, value.value])),
  manifest_evidence_files: manifestEvidenceFiles,
  post_manifest_closure_files: postManifestClosureFiles,
  self_test_post_manifest_closure_in_manifest: selfTestPostManifestClosureInManifest
    ? {
        injected_file: postManifestClosureFiles[0],
        expected_rejected: failed.some((item) => item.id === "ORDER-008"),
      }
    : null,
};

function markdown() {
  return [
    "# Part 1 증거 순서 감사",
    "",
    `- 생성 시각: ${report.generated_at}`,
    `- 요약: ${report.summary_ko}`,
    `- 통과: ${report.pass}`,
    `- 검사: ${checks.length}`,
    `- 실패: ${failed.length}`,
    "",
    "## 평가",
    "",
    "| ID | 상태 | 요구사항 | 증거 |",
    "|---|---|---|---|",
    ...checks.map((item) => `| ${item.id} | ${statusKo(item.status)} | ${normalize(item.requirement)} | ${normalize(item.evidence)} |`),
    "",
    "## 실패",
    "",
    ...(failed.length ? failed.map((item) => `- ${item.id}: ${item.errors.map(normalize).join("; ")}`) : ["- 없음"]),
    "",
  ].join("\n");
}

if (!selfTestPostManifestClosureInManifest) {
  await mkdir(outputDir, { recursive: true });
  await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  await writeFile(mdOutput, markdown(), "utf8");
}

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      summary_ko: report.summary_ko,
      checks: checks.length,
      failed: failed.length,
      self_test_post_manifest_closure_in_manifest: selfTestPostManifestClosureInManifest,
      expected_rejected: report.self_test_post_manifest_closure_in_manifest?.expected_rejected,
      json: path.relative(root, jsonOutput),
      markdown: path.relative(root, mdOutput),
    },
    null,
    2,
  ),
);

if (selfTestPostManifestClosureInManifest) {
  if (report.self_test_post_manifest_closure_in_manifest?.expected_rejected !== true) process.exitCode = 1;
} else if (!report.pass) {
  process.exitCode = 1;
}
