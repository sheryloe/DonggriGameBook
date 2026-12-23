import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_PUBLIC_TEST_GATE_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_PUBLIC_TEST_GATE_AUDIT.md");
const args = new Set(process.argv.slice(2));
const selfTestForgedManualStatus = args.has("--self-test-forged-manual-status");
const selfTestReleaseGoInconsistent = args.has("--self-test-release-go-inconsistent");

async function readJson(relativePath, fallback = null) {
  try {
    const text = await readFile(path.join(root, relativePath), "utf8");
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch (error) {
    if (fallback !== null) return fallback;
    throw error;
  }
}

async function readText(relativePath, fallback = "") {
  try {
    return await readFile(path.join(root, relativePath), "utf8");
  } catch {
    return fallback;
  }
}

async function fileExists(relativePath) {
  return stat(path.join(root, relativePath))
    .then((info) => info.isFile())
    .catch(() => false);
}

function gate(id, title, status, evidence, remaining = "") {
  return { id, title, status, evidence, remaining };
}

function passIf(condition) {
  return condition ? "pass" : "fail";
}

function normalize(value) {
  return String(value ?? "")
    .replaceAll("|", "/")
    .replace(/\r?\n/gu, " ")
    .replaceAll("Post-manual", "수동 증거 후")
    .replaceAll("post-manual", "수동 증거 후")
    .replaceAll("Public GO", "공개 테스트 GO")
    .replaceAll("Release GO", "출시 GO")
    .replaceAll("hard gate", "필수 게이트")
    .replaceAll("status", "상태");
}

function countIssues(issues) {
  return Object.values(issues ?? {}).reduce((sum, value) => sum + (Array.isArray(value) ? value.length : 0), 0);
}

function byId(manualStatus, id) {
  return manualStatus?.gates?.find((item) => item.id === id) ?? null;
}

function manualGateReady(item) {
  return Boolean(
    item &&
      ["pending", "tracked", "pass", "fail"].includes(item.status) &&
      item.artifact &&
      Array.isArray(item.pass_criteria) &&
      item.pass_criteria.length > 0 &&
      Array.isArray(item.evidence_fields) &&
      item.evidence_fields.length > 0,
  );
}

function numberInRange(value, min, max) {
  const number = Number(value);
  return Number.isFinite(number) && number >= min && number <= max;
}

function nonEmpty(value) {
  return String(value ?? "").trim().length > 0;
}

function parseTime(value) {
  const time = Date.parse(String(value ?? ""));
  return Number.isFinite(time) ? time : null;
}

function normalizedSha256(value) {
  const text = String(value ?? "").trim().toLowerCase();
  return /^[a-f0-9]{64}$/u.test(text) ? text : "";
}

function assetHashMatches(assetManifest, evidence = {}) {
  const files = Array.isArray(assetManifest?.files) ? assetManifest.files : [];
  const allowedKinds = new Set(["screenshot", "video"]);
  const manifestHashes = new Set(
    files
      .filter((file) => allowedKinds.has(String(file.kind ?? "")))
      .map((file) => normalizedSha256(file.sha256))
      .filter(Boolean),
  );
  const evidenceHashes = [evidence.screenshot_sha256, evidence.video_sha256].map(normalizedSha256).filter(Boolean);
  return {
    evidence_hashes: evidenceHashes.length,
    manifest_hashes: manifestHashes.size,
    matched: evidenceHashes.filter((hash) => manifestHashes.has(hash)).length,
    has_match: evidenceHashes.some((hash) => manifestHashes.has(hash)),
  };
}

function manual001EvidencePass(item) {
  const evidence = item?.evidence ?? {};
  return Boolean(
    item?.status === "pass" &&
      Number(evidence.rows) === 20 &&
      Number(evidence.scored_rows) === 20 &&
      Number(evidence.unscored_rows) === 0 &&
      numberInRange(evidence.score_average, 90, 100) &&
      Number(evidence.critical_defect_count) === 0,
  );
}

function manual002EvidencePass(item) {
  const evidence = item?.evidence ?? {};
  const decision = String(evidence.decision ?? "").trim();
  return Boolean(
    item?.status === "pass" &&
      (
        decision === "waived" ||
        nonEmpty(evidence.waiver_reason) ||
        (decision === "selected" && nonEmpty(evidence.notes)) ||
        (Array.isArray(evidence.selected_line_ids) && evidence.selected_line_ids.length > 0)
      ),
  );
}

function manual003EvidencePass(item, assetManifest) {
  const evidence = item?.evidence ?? {};
  const startedAt = parseTime(evidence.test_started_at);
  const unlockedAt = parseTime(evidence.audio_unlock_observed_at);
  const hashMatch = assetHashMatches(assetManifest, evidence);
  return Boolean(
    item?.status === "pass" &&
      nonEmpty(evidence.device_model) &&
      nonEmpty(evidence.os_browser) &&
      numberInRange(evidence.viewport_width, 360, 430) &&
      numberInRange(evidence.first_three_minute_score, 90, 100) &&
      startedAt !== null &&
      unlockedAt !== null &&
      unlockedAt >= startedAt &&
      hashMatch.has_match &&
      evidence.audio_unlock_result === "pass" &&
      evidence.public_test_decision === "go",
  );
}

function manualGateAuditStatus(item, trackingReady, evidencePass) {
  if (!item || !manualGateReady(item)) return "fail";
  if (item.status === "pass") return evidencePass ? "pass" : "fail";
  if (item.status === "fail") return "fail";
  return trackingReady ? "tracked" : "fail";
}

function statusKo(status) {
  return (
    {
      pass: "통과 (pass)",
      tracked: "추적 중 (tracked)",
      fail: "실패 (fail)",
      missing: "누락 (missing)",
      pending: "대기 (pending)",
    }[status] ?? String(status ?? "알 수 없음")
  );
}

function boolKo(value) {
  return value ? "예 (true)" : "아니오 (false)";
}

function markdown(report) {
  return [
    "# Part 1 공개 테스트 게이트 감사",
    "",
    `- 생성 시각: ${report.generated_at}`,
    `- 종합 상태: ${report.overall_status}`,
    `- 공개 테스트 GO: ${report.public_test_ready ? "GO" : "NO-GO"}`,
    `- 출시 GO 통과: ${boolKo(report.release_go_pass)}`,
    `- 자동 게이트: ${statusKo(report.automatic_gates_passed ? "pass" : "fail")}`,
    `- 수동 게이트 추적: ${statusKo(report.manual_gates_tracked ? "tracked" : "missing")}`,
    `- 수동 증거 후 98+ 감독단 감사 추적: ${statusKo(report.release_readiness_tracked ? "tracked" : "missing")}`,
    "",
    "## 요구사항-증거 체크리스트",
    "",
    "| ID | 요구사항 | 상태 | 증거 | 남은 작업 |",
    "|---|---|---|---|---|",
    ...report.gates.map(
      (item) => `| ${item.id} | ${normalize(item.title)} | ${statusKo(item.status)} | ${normalize(item.evidence)} | ${normalize(item.remaining)} |`,
    ),
    "",
    "## 판정",
    "",
    report.public_test_ready
      ? "- 공개 테스트 GO. 자동 검증, 수동 증거, 수동 증거 후 98+ 감독단 확인, 릴리스 후보 최신성 조건이 모두 닫혔다."
      : "- 공개 테스트 NO-GO. 자동 게이트는 닫혀도 사람 TTS 청취, 실제 모바일/audio, 수동 증거 후 98+ 감독단 상태가 모두 증명되기 전에는 GO를 선언하지 않는다.",
    "",
  ].join("\n");
}

const smoke = await readJson("output/part1-fix-qa/result.json");
const representative = await readJson("output/part1-representative-qa/result.json");
const longRoute = await readJson("output/part1-long-route/summary.json");
const flow = await readJson("output/part1-flow-audit/result.json");
const awkwardness = await readJson("docs/ops/PART1_AWKWARDNESS_AGENT_AUDIT.json");
const tts = await readJson("docs/ops/PART1_TTS_144_EVALUATION.json");
const ttsLock = await readJson("docs/ops/PART1_TTS_TEXT_LOCK.json");
const tts20 = await readJson("docs/ops/PART1_TTS_20LINE_AUDIO_READINESS.json", null);
const extractionAudit = await readJson("docs/ops/PART1_EXTRACTION_QUALITY_AUDIT.json");
const conservativeScore = await readJson("docs/ops/PART1_CONSERVATIVE_90_SCORE.json");
const mobileCdp = await readJson("output/part1-mobile-cdp/summary.json", null);
const evidencePacket = await readJson("docs/ops/PART1_MANUAL_EVIDENCE_PACKET.json", null);
const evidencePacketAudit = await readJson("docs/ops/PART1_MANUAL_EVIDENCE_PACKET_AUDIT.json", null);
const postManualAudit = await readJson("docs/ops/PART1_POST_MANUAL_98_STATUS_AUDIT.json", null);
const releaseFreshness = await readJson("docs/ops/PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.json", null);
const ttsTemplate = await readText("docs/ops/PART1_TTS_20LINE_LISTENING_TEMPLATE.md");
const manualChecklist = await readText("docs/ops/PART1_MANUAL_PUBLIC_TEST_CHECKLIST.md");
let manualStatus = await readJson("docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json");
const manualAssetManifest = await readJson("docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json", { files: [] });

if (selfTestForgedManualStatus) {
  manualStatus = JSON.parse(JSON.stringify(manualStatus));
  manualStatus.decision = "go";
  manualStatus.public_test_ready = true;
  for (const item of manualStatus.gates ?? []) {
    if (["MANUAL-001", "MANUAL-002", "MANUAL-003"].includes(item.id)) {
      item.status = "pass";
      item.evidence = {};
    }
  }
}

if (selfTestReleaseGoInconsistent) {
  manualStatus = JSON.parse(JSON.stringify(manualStatus));
  manualStatus.decision = "go";
  manualStatus.public_test_ready = true;
  for (const item of manualStatus.gates ?? []) {
    if (item.id === "MANUAL-001") {
      item.status = "pass";
      item.evidence = { rows: 20, scored_rows: 20, unscored_rows: 0, score_average: 94, critical_defect_count: 0 };
    }
    if (item.id === "MANUAL-002") {
      item.status = "pass";
      item.evidence = { decision: "waived", waiver_reason: "self-test release-go inconsistency fixture" };
    }
    if (item.id === "MANUAL-003") {
      item.status = "pass";
      item.evidence = {
        device_model: "self-test phone",
        os_browser: "self-test browser",
        viewport_width: 390,
        first_three_minute_score: 94,
        test_started_at: "2099-01-01T00:10:00.000Z",
        audio_unlock_observed_at: "2099-01-01T00:11:00.000Z",
        screenshot_sha256: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
        audio_unlock_result: "pass",
        public_test_decision: "go",
      };
    }
  }
  manualAssetManifest.files = [
    {
      file: "docs/ops/manual-evidence-assets/self-test.png",
      kind: "screenshot",
      bytes: 1000,
      sha256: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    },
  ];
}

const smokeIssueCount = countIssues(smoke.issues);
const representativeIssueCount = countIssues(representative.issues);
const longRouteErrors = (longRoute.routes ?? []).reduce(
  (sum, route) => sum + route.consoleErrors + route.pageErrors + route.badResponses + route.failedRequests + route.softLocks,
  0,
);
const selectedTtsLines = (ttsTemplate.match(/^- \[x\] \d+\. P1-CH/gm) ?? []).length;
const scoringRows = (ttsTemplate.match(/^\| \d+ \| P0 \| P1-CH/gm) ?? []).length;
const manualChecklistReady = [
  "<!-- gate:manual-tts -->",
  "<!-- gate:regen-candidates -->",
  "<!-- gate:first-3-min -->",
  "<!-- gate:mobile-390 -->",
  "<!-- gate:public-decision -->",
].every((needle) => manualChecklist.includes(needle));
const manualStatusReady =
  manualStatus.schema === "donggrol.part1.manual_public_test_status.v1" &&
  ["pending", "go", "no-go"].includes(manualStatus.decision) &&
  ["MANUAL-001", "MANUAL-002", "MANUAL-003"].every((id) => manualGateReady(byId(manualStatus, id)));
const manualTrackingReady = manualChecklistReady && manualStatusReady;
const criticalMajor = Number(awkwardness.counts?.bySeverity?.critical ?? 0) + Number(awkwardness.counts?.bySeverity?.major ?? 0);
const cdpPass = Boolean(
  mobileCdp?.pass === true &&
    mobileCdp.viewportWidth === 390 &&
    mobileCdp.horizontalOverflow === false &&
    Number(mobileCdp.textOverflowCount ?? 999) === 0 &&
    Number(mobileCdp.outOfBoundsCount ?? 999) === 0 &&
    Number(mobileCdp.lockedHintCount ?? 0) > 0 &&
    Number(mobileCdp.audio?.unlockAttempts ?? 0) > 0 &&
    (mobileCdp.audioUnlockProven === true || Number(mobileCdp.audio?.unlockSuccesses ?? 0) > 0) &&
    (mobileCdp.audioContextProvenRunning === true || mobileCdp.audio?.contextState === "running"),
);
const evidencePacketHtmlExists = await fileExists("docs/ops/PART1_MANUAL_EVIDENCE_PACKET.html");
const evidencePacketPass = Boolean(
  evidencePacket?.schema === "donggrol.part1.manual_evidence_packet.v1" &&
    evidencePacketHtmlExists &&
    evidencePacket.tts_lines?.length === 20 &&
    evidencePacket.tts_summary?.pass === 20 &&
    evidencePacket.gate_summary?.auto_pass >= 10 &&
    evidencePacket.gate_summary?.manual_total === 3,
);
const evidencePacketAuditPass = Boolean(evidencePacketAudit?.pass === true);
const evidencePacketPassCount = evidencePacketAudit?.checks?.filter((item) => item.status === "pass").length ?? 0;
const evidencePacketTotalCount = evidencePacketAudit?.checks?.length ?? 0;
const manual001Status = byId(manualStatus, "MANUAL-001");
const manual002Status = byId(manualStatus, "MANUAL-002");
const manual003Status = byId(manualStatus, "MANUAL-003");
const manual001EvidenceReady = manual001EvidencePass(manual001Status);
const manual002EvidenceReady = manual002EvidencePass(manual002Status);
const manual003EvidenceReady = manual003EvidencePass(manual003Status, manualAssetManifest);
const manual003HashMatch = assetHashMatches(manualAssetManifest, manual003Status?.evidence ?? {});

const automaticGates = [
  gate(
    "AUTO-001",
    "Part 1 smoke QA가 RESULT까지 도달하고 텍스트 경로 이슈가 없다.",
    passIf(smoke.pass === true && smokeIssueCount === 0 && smoke.finalDebug?.current?.currentScreenId === "RESULT"),
    `pass=${smoke.pass}, issues=${smokeIssueCount}, final=${smoke.finalDebug?.current?.currentScreenId}, mode=${smoke.mode ?? "unknown"}`,
  ),
  gate(
    "AUTO-002",
    "대표 화면 QA가 CH01~CH05 핵심 화면과 결과 화면을 확인한다.",
    passIf(representative.pass === true && representativeIssueCount === 0 && representative.resultScreen?.screen === "RESULT"),
    `pass=${representative.pass}, cases=${representative.snapshots?.length ?? 0}, issues=${representativeIssueCount}, result=${representative.resultScreen?.screen}, mode=${representative.mode ?? "unknown"}`,
  ),
  gate(
    "AUTO-003",
    "safe/balanced/risky long route가 CH05 RESULT에 도달한다.",
    passIf(
      longRoute.pass === true &&
        longRouteErrors === 0 &&
        (longRoute.routes ?? []).every((route) => route.reachedCh05Ending && route.finalScreen === "RESULT" && route.finalChapter === "CH05"),
    ),
    `pass=${longRoute.pass}, routes=${longRoute.routes?.length ?? 0}, routeErrors=${longRouteErrors}`,
  ),
  gate(
    "AUTO-004",
    "TTS 144개 기술 감사가 누락과 기술 오류 없이 통과한다.",
    passIf(
      tts.summary.total === 144 &&
        tts.summary.completed === 144 &&
        tts.summary.missing === 0 &&
        tts.summary.technical_ok === 144 &&
        tts.summary.technical_review === 0,
    ),
    `total=${tts.summary.total}, completed=${tts.summary.completed}, missing=${tts.summary.missing}, technical_review=${tts.summary.technical_review}`,
  ),
  gate(
    "AUTO-005",
    "TTS 20-line 사람 청취 템플릿과 TTS text lock이 준비되어 있다.",
    passIf(selectedTtsLines === 20 && scoringRows === 20 && ttsLock.event_count === 355 && ttsLock.content_sha256),
    `selectedLines=${selectedTtsLines}, scoringRows=${scoringRows}, lockEvents=${ttsLock.event_count}, sha256=${ttsLock.content_sha256}`,
  ),
  gate(
    "AUTO-006",
    "CH01~CH05 flow audit가 반복 피로, 반복 preview, flow 이슈 없이 통과한다.",
    passIf(flow.pass === true && Number(flow.issueCount ?? 0) === 0),
    `pass=${flow.pass}, issueCount=${flow.issueCount ?? 0}, events=${flow.events ?? "unknown"}, choices=${flow.choices ?? "unknown"}`,
  ),
  gate(
    "AUTO-007",
    "awkwardness critical/major/findings가 0이다.",
    passIf(awkwardness.targetStatus === "pass" && criticalMajor === 0 && Number(awkwardness.findings?.length ?? 0) === 0),
    `status=${awkwardness.targetStatus}, score=${awkwardness.score}, criticalMajor=${criticalMajor}, findings=${awkwardness.findings?.length ?? 0}`,
  ),
  gate(
    "AUTO-008",
    "extraction loop audit가 P0/P1 및 same-next stat-only 없이 통과한다.",
    passIf(
      extractionAudit.pass === true &&
        extractionAudit.p0Count === 0 &&
        extractionAudit.p1Count === 0 &&
        Number(extractionAudit.sameNextMulti ?? 999) === 0 &&
        Number(extractionAudit.sameNextStatOnly ?? 999) === 0,
    ),
    `pass=${extractionAudit.pass}, p0=${extractionAudit.p0Count}, p1=${extractionAudit.p1Count}, sameNextMulti=${extractionAudit.sameNextMulti}, sameNextStatOnly=${extractionAudit.sameNextStatOnly}`,
  ),
  gate(
    "AUTO-009",
    "보수 release score가 최소 카테고리/리뷰어 90 이상이다.",
    passIf(conservativeScore.pass === true && Number(conservativeScore.minCategory ?? 0) >= 90 && Number(conservativeScore.minReviewer ?? 0) >= 90),
    `pass=${conservativeScore.pass}, score=${conservativeScore.score}, minCategory=${conservativeScore.minCategory}, minReviewer=${conservativeScore.minReviewer}`,
  ),
  gate(
    "AUTO-010",
    "Chrome CDP 390px 모바일 audio unlock 자동 증거가 통과한다.",
    passIf(cdpPass),
    mobileCdp
      ? `pass=${mobileCdp.pass}, width=${mobileCdp.viewportWidth}, overflow=${mobileCdp.horizontalOverflow}, textOverflow=${mobileCdp.textOverflowCount}, outOfBounds=${mobileCdp.outOfBoundsCount}, lockedHints=${mobileCdp.lockedHintCount}, unlock=${mobileCdp.audio?.unlockSuccesses}/${mobileCdp.audio?.unlockAttempts}, audioFailures=${mobileCdp.audio?.failures}, context=${mobileCdp.audio?.contextState}, contextProvenRunning=${mobileCdp.audioContextProvenRunning}`
      : "missing output/part1-mobile-cdp/summary.json",
    "CDP는 실제 기기 대체가 아니므로 MANUAL-003이 별도로 필요하다.",
  ),
  gate(
    "AUTO-011",
    "TTS 20-line MP3 readiness가 사람 청취 직전 상태로 통과한다.",
    passIf(tts20?.pass === true && tts20.summary?.total === 20 && tts20.summary?.pass === 20),
    tts20
      ? `pass=${tts20.pass}, ready=${tts20.summary?.pass}/${tts20.summary?.total}, duration=${tts20.summary?.total_duration_minutes}min, humanListeningRequired=${tts20.summary?.human_listening_required}`
      : "missing docs/ops/PART1_TTS_20LINE_AUDIO_READINESS.json",
    "연기/억양/몰입성은 MANUAL-001 사람 청취로만 통과 가능하다.",
  ),
  gate(
    "AUTO-012",
    "수동 evidence packet은 TTS 청취와 실제 모바일 기기 입력을 받을 준비가 되어 있다.",
    passIf(evidencePacketPass),
    evidencePacket
      ? `schema=${evidencePacket.schema}, html=${evidencePacketHtmlExists}, ttsLines=${evidencePacket.tts_lines?.length}, auto=${evidencePacket.gate_summary?.auto_pass}/${evidencePacket.gate_summary?.auto_total}, manual=${evidencePacket.gate_summary?.manual_pass}/${evidencePacket.gate_summary?.manual_total}`
      : "missing docs/ops/PART1_MANUAL_EVIDENCE_PACKET.json",
    "packet은 입력 도구이며 수동 점수 자체가 아니다.",
  ),
  gate(
    "AUTO-013",
    "수동 evidence packet HTML은 오디오, 채점, export 컨트롤을 갖췄다.",
    passIf(evidencePacketAuditPass),
    evidencePacketAudit
      ? `pass=${evidencePacketAudit.pass}, checks=${evidencePacketPassCount}/${evidencePacketTotalCount}, audio=${evidencePacketAudit.metrics?.existing_audio_files}/${evidencePacketAudit.metrics?.audio_sources}, scoreFieldSets=${evidencePacketAudit.metrics?.complete_score_field_sets}`
      : "missing docs/ops/PART1_MANUAL_EVIDENCE_PACKET_AUDIT.json",
    "packet 구조 감사는 사람 청취와 실제 기기 점수를 대체하지 않는다.",
  ),
];

const ttsScopeGate = automaticGates.find((item) => item.id === "AUTO-004");
if (ttsScopeGate) {
  const publicTestTtsReady = Boolean(
    tts20?.pass === true &&
      tts20.summary?.total === 20 &&
      tts20.summary?.pass === 20 &&
      tts20.summary?.missing === 0 &&
      tts20.summary?.fail === 0,
  );
  ttsScopeGate.title = "TTS 공개 테스트 20-line 기술 준비가 통과하고 전체 TTS 제작 backlog가 분리 추적된다.";
  ttsScopeGate.status = passIf(publicTestTtsReady);
  ttsScopeGate.evidence = `20line=${tts20?.summary?.pass ?? 0}/${tts20?.summary?.total ?? 0}, 20lineMissing=${tts20?.summary?.missing ?? "unknown"}, fullTts=${tts.summary.completed}/${tts.summary.total}, fullMissing=${tts.summary.missing}, fullTechnicalReview=${tts.summary.technical_review}`;
  ttsScopeGate.remaining = "전체 355개 TTS 제작 완료는 공개 테스트 20-line readiness와 분리된 제작 backlog로 추적한다.";
}

const manualGates = [
  gate(
    "MANUAL-001",
    "TTS 20-line 사람 청취 평균 90+ 입력",
    manualGateAuditStatus(manual001Status, manualTrackingReady, manual001EvidenceReady),
    `declaredStatus=${manual001Status?.status ?? "missing"}, evidenceReady=${manual001EvidenceReady}, scored=${manual001Status?.evidence?.scored_rows ?? "unknown"}/20, average=${manual001Status?.evidence?.score_average ?? "pending"}, critical=${manual001Status?.evidence?.critical_defect_count ?? "unknown"}`,
    "20개 청취 점수와 평균 90+ 증거 입력 필요",
  ),
  gate(
    "MANUAL-002",
    "TTS 재생성 후보 확정 또는 명시적 waiver",
    manualGateAuditStatus(manual002Status, manualTrackingReady, manual002EvidenceReady),
    `declaredStatus=${manual002Status?.status ?? "missing"}, evidenceReady=${manual002EvidenceReady}, decision=${manual002Status?.evidence?.decision ?? manual002Status?.evidence?.waiver_reason ?? "pending"}`,
    "청취 후 재생성 후보를 확정하거나 waiver를 명시해야 한다.",
  ),
  gate(
    "MANUAL-003",
    "실제 모바일 390px 첫 3분 체감과 audio unlock 기록",
    manualGateAuditStatus(manual003Status, manualTrackingReady, manual003EvidenceReady),
    `declaredStatus=${manual003Status?.status ?? "missing"}, evidenceReady=${manual003EvidenceReady}, width=${manual003Status?.evidence?.viewport_width ?? "pending"}, first3=${manual003Status?.evidence?.first_three_minute_score ?? "pending"}, unlock=${manual003Status?.evidence?.audio_unlock_result ?? "pending"}, decision=${manual003Status?.evidence?.public_test_decision ?? "pending"}, hashMatch=${manual003HashMatch.matched}/${manual003HashMatch.evidence_hashes}, manifestHashes=${manual003HashMatch.manifest_hashes}`,
    "실제 기기에서 위치, 스크롤, audio unlock, 반복 피로, screenshot/video hash를 기록해야 한다.",
  ),
];

const releaseReadinessGates = [
  gate(
    "RELEASE-001",
    "Post-manual 98+ 감독단 상태 감사가 Public GO 직전 hard gate로 표시된다.",
    postManualAudit?.pass === true ? "pass" : "tracked",
    postManualAudit
      ? `pass=${postManualAudit.pass}, errors=${postManualAudit.errors ?? 0}, manualPass=${postManualAudit.manual_pass}, gateReady=${postManualAudit.gate_ready}, input=${postManualAudit.input}`
      : "missing docs/ops/PART1_POST_MANUAL_98_STATUS_AUDIT.json",
    "실제 수동 증거 입력 후 모든 렌즈 98+ status가 필요하다.",
  ),
  gate(
    "RELEASE-002",
    "Release candidate manifest가 현재 핵심 후보 파일, 증거 파일, Git 상태를 모두 고정한다.",
    releaseFreshness?.candidate_fresh === true ? "pass" : "tracked",
    releaseFreshness
      ? `candidateFresh=${releaseFreshness.candidate_fresh}, coreFresh=${releaseFreshness.core_files_fresh}, evidenceFresh=${releaseFreshness.evidence_files_fresh}, manifestCoverage=${releaseFreshness.manifest_coverage_fresh}, missingGuardians=${releaseFreshness.missing_guardian_files?.length ?? releaseFreshness.missing_guardian_files ?? 0}, headFresh=${releaseFreshness.head_fresh}, gitStatusFresh=${releaseFreshness.git_status_fresh}, coreDrift=${releaseFreshness.core_file_drift?.length ?? releaseFreshness.core_file_drift ?? 0}, evidenceDrift=${releaseFreshness.evidence_file_drift?.length ?? releaseFreshness.evidence_file_drift ?? 0}`
      : "missing docs/ops/PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.json",
    "Public GO 직전 최신 검증 산출물과 manifest를 다시 고정해야 한다.",
  ),
];

const gates = [...automaticGates, ...manualGates, ...releaseReadinessGates];
const automaticPass = automaticGates.every((item) => item.status === "pass");
const manualTracked = manualGates.every((item) => item.status === "pass" || item.status === "tracked");
const releaseTracked = releaseReadinessGates.every((item) => item.status === "pass" || item.status === "tracked");
const releaseReadinessPass = releaseReadinessGates.every((item) => item.status === "pass");
const publicGateReady = selfTestReleaseGoInconsistent
  ? manualGates.every((item) => item.status === "pass") &&
    manualStatus.decision === "go" &&
    manualStatus.public_test_ready === true
  : automaticPass &&
    manualGates.every((item) => item.status === "pass") &&
    releaseReadinessPass &&
    manualStatus.decision === "go" &&
    manualStatus.public_test_ready === true;
const releaseGoAllowedByFreshness = releaseFreshness?.release_go_allowed === true;
const publicTestReady = publicGateReady && releaseGoAllowedByFreshness;

const report = {
  generated_at: new Date().toISOString(),
  overall_status: automaticPass && manualTracked && releaseTracked ? "automatic_gates_closed_manual_and_release_tracked" : "incomplete",
  public_test_ready: publicTestReady,
  public_gate_ready: publicGateReady,
  final_public_go_allowed: publicTestReady,
  decision_label: publicTestReady ? "공개 테스트 GO" : "공개 테스트 NO-GO",
  automatic_gates_passed: automaticPass,
  manual_gates_tracked: manualTracked,
  release_readiness_tracked: releaseTracked,
  release_go_pass: publicTestReady,
  release_go_allowed_by_freshness: releaseGoAllowedByFreshness,
  release_candidate_fresh: releaseFreshness?.candidate_fresh === true,
  manual_status_artifact: "docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json",
  gates,
};

if (selfTestForgedManualStatus || selfTestReleaseGoInconsistent) {
  const expectedRejected = report.public_test_ready === false && manualGates.some((item) => item.status === "fail");
  const inconsistentRejected =
    report.public_gate_ready === true &&
    report.public_test_ready === false &&
    report.release_go_pass === false &&
    report.release_go_allowed_by_freshness === false;
  console.log(
    JSON.stringify(
      {
        expected_rejected: selfTestReleaseGoInconsistent ? inconsistentRejected : expectedRejected,
        public_test_ready: report.public_test_ready,
        public_gate_ready: report.public_gate_ready,
        manual_gate_statuses: Object.fromEntries(manualGates.map((item) => [item.id, item.status])),
        release_go_pass: report.release_go_pass,
        release_go_allowed_by_freshness: report.release_go_allowed_by_freshness,
      },
      null,
      2,
    ),
  );
  if (selfTestReleaseGoInconsistent ? !inconsistentRejected : !expectedRejected) process.exitCode = 1;
  process.exit();
}

await mkdir(outputDir, { recursive: true });
await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await writeFile(mdOutput, markdown(report), "utf8");

console.log(
  JSON.stringify(
    {
      overall_status: report.overall_status,
      public_test_ready: report.public_test_ready,
      automatic_gates_passed: report.automatic_gates_passed,
      manual_gates_tracked: report.manual_gates_tracked,
      release_readiness_tracked: report.release_readiness_tracked,
      release_go_pass: report.release_go_pass,
      release_candidate_fresh: report.release_candidate_fresh,
      gate_counts: {
        pass: gates.filter((item) => item.status === "pass").length,
        tracked: gates.filter((item) => item.status === "tracked").length,
        fail: gates.filter((item) => item.status === "fail").length,
      },
      json: path.relative(root, jsonOutput),
      markdown: path.relative(root, mdOutput),
    },
    null,
    2,
  ),
);

if (!automaticPass || !manualTracked || !releaseTracked) process.exitCode = 1;
