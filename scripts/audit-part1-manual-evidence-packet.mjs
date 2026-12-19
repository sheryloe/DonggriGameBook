import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import vm from "node:vm";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const htmlPath = path.join(outputDir, "PART1_MANUAL_EVIDENCE_PACKET.html");
const jsonPath = path.join(outputDir, "PART1_MANUAL_EVIDENCE_PACKET.json");
const markdownPath = path.join(outputDir, "PART1_MANUAL_EVIDENCE_PACKET.md");
const auditJsonPath = path.join(outputDir, "PART1_MANUAL_EVIDENCE_PACKET_AUDIT.json");
const auditMdPath = path.join(outputDir, "PART1_MANUAL_EVIDENCE_PACKET_AUDIT.md");

function count(text, pattern) {
  return (text.match(pattern) ?? []).length;
}

function hasNoMojibake(text) {
  return !/[\uFFFD\u4E00-\u9FFF\uF900-\uFAFF\u00C2\u00C3\u00EA\u00EB\u00EC\u00ED\u00F0]/u.test(text);
}

function parseTime(value) {
  const time = Date.parse(String(value ?? ""));
  return Number.isFinite(time) ? time : null;
}

async function exists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function readJson(filePath) {
  const raw = await readFile(filePath, "utf8");
  return JSON.parse(raw.replace(/^\uFEFF/u, ""));
}

function extractAudioSources(html) {
  return [...html.matchAll(/<audio\b[^>]*\bsrc="([^"]+)"/giu)].map((match) => match[1]);
}

function resolveHtmlAsset(src) {
  return path.resolve(path.dirname(htmlPath), src.replaceAll("/", path.sep));
}

function extractScripts(html) {
  return [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/giu)].map((match) => match[1]);
}

function syntaxCheckScripts(scripts) {
  const errors = [];
  scripts.forEach((script, index) => {
    try {
      new vm.Script(script, { filename: `PART1_MANUAL_EVIDENCE_PACKET.inline-${index + 1}.js` });
    } catch (error) {
      errors.push(`script${index + 1}: ${error.message}`);
    }
  });
  return errors;
}

function boolKo(value) {
  return value ? "통과" : "실패";
}

function statusKo(value) {
  const labels = {
    pass: "통과",
    fail: "실패",
    review: "검토 필요",
    missing: "누락",
    pending: "대기",
  };
  return labels[value] ?? String(value ?? "알 수 없음");
}

function markdown(report) {
  return [
    "# Part 1 수동 증거 패킷 감사",
    "",
    `- 생성 시각: ${report.generated_at}`,
    `- 통과: ${boolKo(report.pass)}`,
    `- TTS 라인: ${report.metrics.tts_lines}`,
    `- 오디오 태그: ${report.metrics.audio_tags}`,
    `- 존재하는 오디오 파일: ${report.metrics.existing_audio_files}/${report.metrics.audio_sources}`,
    `- 채점 필드 세트: ${report.metrics.complete_score_field_sets}/20`,
    "",
    "## 검사",
    "",
    "| 검사 | 상태 | 증거 |",
    "|---|---|---|",
    ...report.checks.map((item) => `| ${item.id} | ${statusKo(item.status)} | ${item.evidence.replaceAll("|", "/")} |`),
    "",
    "## 해석",
    "",
    report.pass
      ? "- 증거 패킷 구조는 사람 청취와 실제 모바일 입력을 받을 준비가 되어 있다. 이 통과는 공개 테스트 GO 증명이 아니라 입력 도구 준비 상태다."
      : "- 증거 패킷 구조에 문제가 있다. 수동 리뷰 전에 먼저 고쳐야 한다.",
    "",
  ].join("\n");
}

const [html, packetRaw, packetMd, currentTts20, currentMobileCdp, currentTtsLock] = await Promise.all([
  readFile(htmlPath, "utf8"),
  readFile(jsonPath, "utf8"),
  readFile(markdownPath, "utf8"),
  readJson(path.join(outputDir, "PART1_TTS_20LINE_AUDIO_READINESS.json")),
  readJson(path.join(root, "output", "part1-mobile-cdp", "summary.json")),
  readJson(path.join(outputDir, "PART1_TTS_TEXT_LOCK.json")),
]);
const packet = JSON.parse(packetRaw.replace(/^\uFEFF/u, ""));
const audioSources = extractAudioSources(html);
const uniqueAudioSources = new Set(audioSources);
const packetRelativeAudioSources = new Set(
  (packet.tts_lines ?? []).map((line) => `../../${String(line.relative_path ?? "").replaceAll("\\", "/")}`),
);
const missingPacketAudioSources = audioSources.filter((src) => !packetRelativeAudioSources.has(src));
const existingAudio = await Promise.all(audioSources.map((src) => exists(resolveHtmlAsset(src))));
const inlineScripts = extractScripts(html);
const scriptSyntaxErrors = syntaxCheckScripts(inlineScripts);
const requiredScoreFields = ["total", "acting", "korean", "scene", "technical", "runtime", "note"];
const fieldCounts = Object.fromEntries(requiredScoreFields.map((field) => [field, count(html, new RegExp(`data-field="${field}"`, "gu"))]));
const completeScoreFieldSets = Math.min(...Object.values(fieldCounts));
const mobileIds = [
  "regenDecision",
  "decisionOwner",
  "regenNotes",
  "deviceModel",
  "osBrowser",
  "viewportWidth",
  "firstThreeScore",
  "mobileTestStartedAt",
  "audioUnlockObservedAt",
  "screenshotHash",
  "videoHash",
  "audioUnlock",
  "manualDecision",
  "mobileNotes",
];
const missingMobileIds = mobileIds.filter((id) => !html.includes(`id="${id}"`));
const exportIds = ["build", "copy", "download", "output"];
const missingExportIds = exportIds.filter((id) => !html.includes(`id="${id}"`));
const publicReadyChecks = [
  "evidence.tts.pass",
  'evidence.regeneration.decision === "selected"',
  'evidence.regeneration.decision === "waived"',
  "evidence.mobile.viewport_width >= 360",
  "evidence.mobile.viewport_width <= 430",
  "evidence.mobile.first_three_minute_score >= 90",
  'evidence.mobile.test_started_at !== ""',
  'evidence.mobile.audio_unlock_observed_at !== ""',
  'evidence.mobile.screenshot_sha256 !== "" || evidence.mobile.video_sha256 !== ""',
  'evidence.mobile.audio_unlock_result === "pass"',
  'evidence.mobile.public_test_decision === "go"',
];
const packetGeneratedAt = parseTime(packet.generated_at);
const currentTts20GeneratedAt = currentTts20.generated_at ?? null;
const currentMobileCdpGeneratedAt = currentMobileCdp.generated_at ?? currentMobileCdp.generatedAt ?? null;
const sourceTimes = [
  packet.preflight_sources?.tts_20line_generated_at,
  packet.preflight_sources?.mobile_cdp_generated_at,
  packet.preflight_sources?.public_gate_generated_at,
  packet.preflight_sources?.goal_audit_generated_at,
].map(parseTime);
const preflightTimesPresent = sourceTimes.every((time) => time !== null);
const packetAfterPreflights = packetGeneratedAt !== null && preflightTimesPresent && sourceTimes.every((time) => packetGeneratedAt >= time);
const packetMatchesCurrentPreflights = Boolean(
  packet.preflight_sources?.tts_20line_generated_at === currentTts20GeneratedAt &&
    packet.preflight_sources?.mobile_cdp_generated_at === currentMobileCdpGeneratedAt &&
    packet.mobile_cdp?.generated_at === currentMobileCdpGeneratedAt,
);
const sourceFingerprintMatches = Boolean(
  packet.source_fingerprint?.tts_text_lock_sha256 === currentTtsLock.content_sha256 &&
    packet.source_fingerprint?.tts_text_lock_generated_at === currentTtsLock.generated_at &&
    packet.source_fingerprint?.tts_20line_generated_at === currentTts20GeneratedAt &&
    packet.source_fingerprint?.mobile_cdp_generated_at === currentMobileCdpGeneratedAt &&
    packet.source_fingerprint?.public_gate_generated_at === packet.preflight_sources?.public_gate_generated_at &&
    packet.source_fingerprint?.goal_audit_generated_at === packet.preflight_sources?.goal_audit_generated_at &&
    html.includes("source_fingerprint") &&
    packetMd.includes("Fingerprint:"),
);

const checks = [
  {
    id: "PACKET-001",
    status: packet.schema === "donggrol.part1.manual_evidence_packet.v1" ? "pass" : "fail",
    evidence: `schema=${packet.schema}`,
  },
  {
    id: "PACKET-002",
    status: packet.tts_lines?.length === 20 ? "pass" : "fail",
    evidence: `ttsLines=${packet.tts_lines?.length ?? 0}`,
  },
  {
    id: "PACKET-003",
    status: audioSources.length === 20 && existingAudio.every(Boolean) ? "pass" : "fail",
    evidence: `audioSources=${audioSources.length}, existing=${existingAudio.filter(Boolean).length}`,
  },
  {
    id: "PACKET-004",
    status: completeScoreFieldSets === 20 ? "pass" : "fail",
    evidence: Object.entries(fieldCounts).map(([key, value]) => `${key}=${value}`).join(", "),
  },
  {
    id: "PACKET-005",
    status: missingMobileIds.length === 0 ? "pass" : "fail",
    evidence: missingMobileIds.length === 0 ? "all mobile/regeneration fields present" : `missing=${missingMobileIds.join(",")}`,
  },
  {
    id: "PACKET-006",
    status: missingExportIds.length === 0 && html.includes("PART1_MANUAL_EVIDENCE_FILLED.json") ? "pass" : "fail",
    evidence: missingExportIds.length === 0 ? "export buttons/output/download filename present" : `missing=${missingExportIds.join(",")}`,
  },
  {
    id: "PACKET-007",
    status: publicReadyChecks.every((needle) => html.includes(needle)) ? "pass" : "fail",
    evidence: `conditions=${publicReadyChecks.filter((needle) => html.includes(needle)).length}/${publicReadyChecks.length}`,
  },
  {
    id: "PACKET-008",
    status: packetMd.includes("ops:part1:import-evidence") && packetMd.includes("qa:part1:gates") ? "pass" : "fail",
    evidence: "markdown includes import and gate follow-up commands",
  },
  {
    id: "PACKET-009",
    status: [html, packetRaw, packetMd].every(hasNoMojibake) ? "pass" : "fail",
    evidence: "HTML/JSON/MD have no replacement or CJK mojibake codepoints",
  },
  {
    id: "PACKET-010",
    status: inlineScripts.length > 0 && scriptSyntaxErrors.length === 0 ? "pass" : "fail",
    evidence: `inlineScripts=${inlineScripts.length}, syntaxErrors=${scriptSyntaxErrors.length}${scriptSyntaxErrors.length ? `, first=${scriptSyntaxErrors[0]}` : ""}`,
  },
  {
    id: "PACKET-011",
    status: audioSources.length === 20 && uniqueAudioSources.size === 20 && missingPacketAudioSources.length === 0 ? "pass" : "fail",
    evidence: `uniqueAudioSources=${uniqueAudioSources.size}, packetMatches=${audioSources.length - missingPacketAudioSources.length}/${audioSources.length}`,
  },
  {
    id: "PACKET-012",
    status: packetAfterPreflights && packetMatchesCurrentPreflights ? "pass" : "fail",
    evidence: `packetGenerated=${packet.generated_at}, packetTts=${packet.preflight_sources?.tts_20line_generated_at}, currentTts=${currentTts20GeneratedAt}, packetMobile=${packet.preflight_sources?.mobile_cdp_generated_at}, currentMobile=${currentMobileCdpGeneratedAt}, gates=${packet.preflight_sources?.public_gate_generated_at}, goal=${packet.preflight_sources?.goal_audit_generated_at}`,
  },
  {
    id: "PACKET-013",
    status: sourceFingerprintMatches ? "pass" : "fail",
    evidence: `packetLock=${packet.source_fingerprint?.tts_text_lock_sha256}, currentLock=${currentTtsLock.content_sha256}, exportIncludesFingerprint=${html.includes("source_fingerprint")}, markdownIncludesFingerprint=${packetMd.includes("Fingerprint:")}`,
  },
];

const report = {
  schema: "donggrol.part1.manual_evidence_packet_audit.v1",
  generated_at: new Date().toISOString(),
  pass: checks.every((item) => item.status === "pass"),
  checks,
  metrics: {
    tts_lines: packet.tts_lines?.length ?? 0,
    audio_sources: audioSources.length,
    audio_tags: count(html, /<audio\b/giu),
    existing_audio_files: existingAudio.filter(Boolean).length,
    complete_score_field_sets: completeScoreFieldSets,
    mobile_field_count: mobileIds.length - missingMobileIds.length,
    export_field_count: exportIds.length - missingExportIds.length,
    inline_script_count: inlineScripts.length,
    inline_script_syntax_errors: scriptSyntaxErrors.length,
    unique_audio_sources: uniqueAudioSources.size,
    packet_audio_source_matches: audioSources.length - missingPacketAudioSources.length,
    packet_after_preflights: packetAfterPreflights,
    packet_matches_current_preflights: packetMatchesCurrentPreflights,
    source_fingerprint_matches: sourceFingerprintMatches,
  },
  artifacts: {
    html: "docs/ops/PART1_MANUAL_EVIDENCE_PACKET.html",
    json: "docs/ops/PART1_MANUAL_EVIDENCE_PACKET.json",
    markdown: "docs/ops/PART1_MANUAL_EVIDENCE_PACKET.md",
  },
};

await mkdir(outputDir, { recursive: true });
await writeFile(auditJsonPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await writeFile(auditMdPath, markdown(report), "utf8");

console.log(JSON.stringify({
  pass: report.pass,
  checks: `${checks.filter((item) => item.status === "pass").length}/${checks.length}`,
  audio: `${report.metrics.existing_audio_files}/${report.metrics.audio_sources}`,
  scoreFieldSets: report.metrics.complete_score_field_sets,
  json: path.relative(root, auditJsonPath),
  markdown: path.relative(root, auditMdPath),
}, null, 2));

if (!report.pass) process.exitCode = 1;
