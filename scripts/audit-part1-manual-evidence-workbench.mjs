import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import vm from "node:vm";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonPath = path.join(outputDir, "PART1_MANUAL_EVIDENCE_WORKBENCH.json");
const htmlPath = path.join(outputDir, "PART1_MANUAL_EVIDENCE_WORKBENCH.html");
const mdPath = path.join(outputDir, "PART1_MANUAL_EVIDENCE_WORKBENCH.md");
const auditJsonPath = path.join(outputDir, "PART1_MANUAL_EVIDENCE_WORKBENCH_AUDIT.json");
const auditMdPath = path.join(outputDir, "PART1_MANUAL_EVIDENCE_WORKBENCH_AUDIT.md");

async function readJson(filePath) {
  const raw = await readFile(filePath, "utf8");
  return JSON.parse(raw.replace(/^\uFEFF/u, ""));
}

async function exists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

function count(text, pattern) {
  return (text.match(pattern) ?? []).length;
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
      new vm.Script(script, { filename: `PART1_MANUAL_EVIDENCE_WORKBENCH.inline-${index + 1}.js` });
    } catch (error) {
      errors.push(`script${index + 1}: ${error.message}`);
    }
  });
  return errors;
}

function hasNoMojibake(text) {
  return !/[\uFFFD\u4E00-\u9FFF\uF900-\uFAFF\u00C2\u00C3\u00EA\u00EB\u00EC\u00ED\u00F0]/u.test(text);
}

function koBool(value) {
  return value ? "통과" : "실패";
}

function koStatus(status) {
  const labels = {
    pass: "통과",
    fail: "실패",
    pending: "대기",
    review: "검토 필요",
  };
  return labels[status] ?? String(status ?? "없음");
}

function markdown(report) {
  return [
    "# Part 1 수동 증거 Workbench 감사",
    "",
    `- 생성 시각: ${report.generated_at}`,
    `- 결과: ${koBool(report.pass)}`,
    `- TTS 줄: ${report.metrics.lines}`,
    `- audio 태그: ${report.metrics.audio_tags}`,
    `- 존재하는 audio 파일: ${report.metrics.existing_audio_files}/${report.metrics.audio_sources}`,
    `- export schema: ${report.metrics.output_export_schema}`,
    "",
    "## 검사",
    "",
    "| ID | 상태 | 증거 |",
    "|---|---|---|",
    ...report.checks.map((item) => `| ${item.id} | ${koStatus(item.status)} | ${item.evidence.replaceAll("|", "/")} |`),
    "",
    "## 해석",
    "",
    report.pass
      ? "- workbench 구조는 실제 청취와 실제 모바일 증거를 import 가능한 JSON으로 옮길 준비가 되어 있다. 아직 실제 증거 자체를 대체하지 않는다."
      : "- workbench 구조에 문제가 있다. 수동 증거 입력 전에 먼저 고쳐야 한다.",
    "",
  ].join("\n");
}

const [workbench, html, md, manualPacket, comparisonPacket] = await Promise.all([
  readJson(jsonPath),
  readFile(htmlPath, "utf8"),
  readFile(mdPath, "utf8"),
  readJson(path.join(outputDir, "PART1_MANUAL_EVIDENCE_PACKET.json")),
  readJson(path.join(outputDir, "PART1_TTS_20LINE_COMPARISON_PACKET.json")),
]);

const audioSources = extractAudioSources(html);
const existingAudio = await Promise.all(audioSources.map((src) => exists(resolveHtmlAsset(src))));
const inlineScripts = extractScripts(html);
const scriptErrors = syntaxCheckScripts(inlineScripts);
const decisions = ["keep_runtime", "promote_chatterbox", "regen_needed", "waive"];
const requiredHtmlIds = [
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
  "assetFile",
  "assetPicker",
  "audioUnlock",
  "manualDecision",
  "mobileNotes",
  "fillViewport",
  "markMobileStart",
  "markAudioUnlockPass",
  "markAudioUnlockFail",
  "appendMobileEvidenceNote",
  "proofTtsPass",
  "proofComparisonPass",
  "proofMobilePass",
  "proofPublicReady",
  "proofMissing",
  "build",
  "copy",
  "download",
  "output",
];
const requiredCommands = [
  "npm run ops:part1:evidence-assets",
  "npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json",
  "npm run qa:part1:gates",
  "npm run qa:part1:manual-proof",
  "npm run qa:part1:completion-path",
];
const missingHtmlIds = requiredHtmlIds.filter((id) => !html.includes(`id="${id}"`));
const missingCommands = requiredCommands.filter((command) => !md.includes(command) && !html.includes(command));
const runtimeSources = audioSources.filter((src) => src.includes("/generated/audio/tts/P1/"));
const chatterboxSources = audioSources.filter((src) => src.includes("chatterbox-multilingual-v2"));
const sourceFingerprintMatches = JSON.stringify(workbench.source_fingerprint ?? null) === JSON.stringify(manualPacket.source_fingerprint ?? null);
const rowDecisionNeedles = decisions.map((decision) => `value="${decision}"`);
const importerAlignmentNeedles = [
  "function validDate(value)",
  "function validSha256OrEmpty(value)",
  "unlockTime >= startedTime",
  "exportedTime >= unlockTime",
  "mobileHashFormatPass",
  "evidence_asset_manifest",
  "docs/ops/manual-evidence-assets/",
  "comparison_decided_rows",
  "keep_runtime_rows",
  "promote_chatterbox_rows",
  "regen_candidate_rows",
  "waiver_rows",
];
const browserHashNeedles = [
  "type=\"file\"",
  "accept=\"image/*,video/*\"",
  "function sha256Hex(file)",
  "file.arrayBuffer()",
  "crypto.subtle.digest(\"SHA-256\"",
  "docs/ops/manual-evidence-assets/",
  "file.type.startsWith(\"video/\")",
  "addEventListener(\"change\"",
];
const listeningSessionNeedles = [
  "sessionScored",
  "sessionDecided",
  "sessionAverage",
  "nextIncomplete",
  "pauseAllAudio",
  "preset-runtime-good",
  "preset-chatterbox-good",
  "preset-regen",
  "preset-waive",
  "updateSessionSummary",
];
const mobileHelperNeedles = [
  "function localDatetimeValue",
  "function fillViewportWidth",
  "function markMobileTestStart",
  "function markAudioUnlock(result)",
  "function appendMobileEvidenceNote",
  "실기기 화면 폭 자동 기록",
  "audio unlock 통과 관찰",
  "audio unlock 실패 관찰",
  'document.getElementById("fillViewport").addEventListener("click", fillViewportWidth)',
  'document.getElementById("markMobileStart").addEventListener("click", markMobileTestStart)',
  'document.getElementById("markAudioUnlockPass").addEventListener("click", () => markAudioUnlock("pass"))',
  'document.getElementById("markAudioUnlockFail").addEventListener("click", () => markAudioUnlock("fail"))',
  'document.getElementById("appendMobileEvidenceNote").addEventListener("click", appendMobileEvidenceNote)',
];
const proofPanelNeedles = [
  "Import Readiness",
  "function updateProofPanel(evidence)",
  "function refreshProofPanel()",
  "MANUAL-001 needs 20 human TTS scores",
  "MANUAL-002 needs 20 runtime/Chatterbox decisions",
  "MANUAL-003 needs physical 360-430px mobile proof",
  "setProofStatus(\"proofTtsPass\", ttsPass)",
  "setProofStatus(\"proofComparisonPass\", comparisonPass)",
  "setProofStatus(\"proofMobilePass\", mobilePass)",
  "setProofStatus(\"proofPublicReady\", evidence.public_test_ready === true)",
];
const firstThreeScoreAssignments = [
  ...html.matchAll(/document\.getElementById\("firstThreeScore"\)\.value\s*=/gu),
];
const mobileScoreHumanOnly =
  firstThreeScoreAssignments.length === 0 &&
  html.includes('first_three_minute_score: numberOrNull(document.getElementById("firstThreeScore").value)') &&
  html.includes('id="firstThreeScore" type="number"');
const comparisonEventIds = (comparisonPacket.lines ?? []).map((line) => String(line.runtime_event_id ?? "").trim()).filter(Boolean);
const workbenchEventIds = (workbench.lines ?? []).map((line) => String(line.runtime_event_id ?? "").trim()).filter(Boolean);
const workbenchRuntimeHashes = (workbench.lines ?? []).map((line) => String(line.runtime?.sha256 ?? ""));
const duplicateWorkbenchEventIds = workbenchEventIds.filter((id, index) => workbenchEventIds.indexOf(id) !== index);
const missingComparisonEventIds = comparisonEventIds.filter((id) => !workbenchEventIds.includes(id));
const extraWorkbenchEventIds = workbenchEventIds.filter((id) => !comparisonEventIds.includes(id));
const scoreFieldCounts = {
  runtime_score: count(html, /data-field="runtime_score"/gu),
  chatterbox_score: count(html, /data-field="chatterbox_score"/gu),
  acting: count(html, /data-field="acting"/gu),
  korean: count(html, /data-field="korean"/gu),
  scene: count(html, /data-field="scene"/gu),
  technical: count(html, /data-field="technical"/gu),
  runtime: count(html, /data-field="runtime"/gu),
  decision: count(html, /data-field="decision"/gu),
  note: count(html, /data-field="note"/gu),
};
const checks = [
  {
    id: "WORKBENCH-001",
    status: workbench.schema === "donggrol.part1.manual_evidence_workbench.v1" ? "pass" : "fail",
    evidence: `schema=${workbench.schema}`,
  },
  {
    id: "WORKBENCH-002",
    status: workbench.source_packet_generated_at === manualPacket.generated_at && sourceFingerprintMatches ? "pass" : "fail",
    evidence: `workbenchPacket=${workbench.source_packet_generated_at}, currentPacket=${manualPacket.generated_at}, fingerprint=${sourceFingerprintMatches}`,
  },
  {
    id: "WORKBENCH-003",
    status: workbench.comparison_packet_generated_at === comparisonPacket.generated_at ? "pass" : "fail",
    evidence: `workbenchComparison=${workbench.comparison_packet_generated_at}, currentComparison=${comparisonPacket.generated_at}`,
  },
  {
    id: "WORKBENCH-004",
    status: Array.isArray(workbench.lines) && workbench.lines.length === 20 ? "pass" : "fail",
    evidence: `lines=${workbench.lines?.length ?? 0}`,
  },
  {
    id: "WORKBENCH-005",
    status: audioSources.length === 40 && runtimeSources.length === 20 && chatterboxSources.length === 20 ? "pass" : "fail",
    evidence: `audio=${audioSources.length}, runtime=${runtimeSources.length}, chatterbox=${chatterboxSources.length}`,
  },
  {
    id: "WORKBENCH-006",
    status: existingAudio.every(Boolean) ? "pass" : "fail",
    evidence: `existing=${existingAudio.filter(Boolean).length}/${existingAudio.length}`,
  },
  {
    id: "WORKBENCH-007",
    status: Object.values(scoreFieldCounts).every((value) => value === 20) ? "pass" : "fail",
    evidence: Object.entries(scoreFieldCounts).map(([key, value]) => `${key}=${value}`).join(", "),
  },
  {
    id: "WORKBENCH-008",
    status: rowDecisionNeedles.every((needle) => html.includes(needle)) ? "pass" : "fail",
    evidence: `decisionOptions=${rowDecisionNeedles.filter((needle) => html.includes(needle)).length}/${rowDecisionNeedles.length}`,
  },
  {
    id: "WORKBENCH-009",
    status: missingHtmlIds.length === 0 ? "pass" : "fail",
    evidence: missingHtmlIds.length === 0 ? "all owner/mobile/export controls present" : `missing=${missingHtmlIds.join(",")}`,
  },
  {
    id: "WORKBENCH-010",
    status: workbench.output_export_schema === "donggrol.part1.manual_evidence_export.v1" && html.includes("donggrol.part1.manual_evidence_export.v1") ? "pass" : "fail",
    evidence: `schema=${workbench.output_export_schema}, htmlIncludes=${html.includes("donggrol.part1.manual_evidence_export.v1")}`,
  },
  {
    id: "WORKBENCH-011",
    status: html.includes("template_only: false") && html.includes("comparison_decided_rows") && html.includes("evidence_asset_manifest") ? "pass" : "fail",
    evidence: "export includes template_only=false, comparison buckets, and asset manifest field",
  },
  {
    id: "WORKBENCH-012",
    status: missingCommands.length === 0 ? "pass" : "fail",
    evidence: missingCommands.length === 0 ? "follow-up commands present" : `missing=${missingCommands.join(" / ")}`,
  },
  {
    id: "WORKBENCH-013",
    status: inlineScripts.length > 0 && scriptErrors.length === 0 ? "pass" : "fail",
    evidence: `inlineScripts=${inlineScripts.length}, errors=${scriptErrors.length}${scriptErrors.length ? `, first=${scriptErrors[0]}` : ""}`,
  },
  {
    id: "WORKBENCH-014",
    status: [html, md, JSON.stringify(workbench)].every(hasNoMojibake) ? "pass" : "fail",
    evidence: "HTML/MD/JSON generated surface has no mojibake codepoints",
  },
  {
    id: "WORKBENCH-015",
    status: workbench.public_go_allowed === false && !html.includes("public_go_allowed: true") && html.includes("Public GO를 자동 선언하지 않습니다") ? "pass" : "fail",
    evidence: `public_go_allowed=${workbench.public_go_allowed}`,
  },
  {
    id: "WORKBENCH-016",
    status:
      comparisonEventIds.length === 20 &&
      workbenchEventIds.length === 20 &&
      duplicateWorkbenchEventIds.length === 0 &&
      missingComparisonEventIds.length === 0 &&
      extraWorkbenchEventIds.length === 0
        ? "pass"
        : "fail",
    evidence: `comparisonIds=${comparisonEventIds.length}, workbenchIds=${workbenchEventIds.length}, duplicate=${duplicateWorkbenchEventIds.length}, missing=${missingComparisonEventIds.join(",") || "none"}, extra=${extraWorkbenchEventIds.join(",") || "none"}`,
  },
  {
    id: "WORKBENCH-017",
    status: importerAlignmentNeedles.every((needle) => html.includes(needle)) ? "pass" : "fail",
    evidence: `importerAlignment=${importerAlignmentNeedles.filter((needle) => html.includes(needle)).length}/${importerAlignmentNeedles.length}`,
  },
  {
    id: "WORKBENCH-018",
    status: browserHashNeedles.every((needle) => html.includes(needle)) && md.includes("SHA-256을 자동 계산") ? "pass" : "fail",
    evidence: `browserHash=${browserHashNeedles.filter((needle) => html.includes(needle)).length}/${browserHashNeedles.length}, markdown=${md.includes("SHA-256을 자동 계산")}`,
  },
  {
    id: "WORKBENCH-019",
    status:
      workbench.runtime_audio_set_fingerprint === comparisonPacket.runtime_audio_set_fingerprint &&
      /^[a-f0-9]{64}$/iu.test(String(workbench.runtime_audio_set_fingerprint ?? ""))
        ? "pass"
        : "fail",
    evidence: `workbench=${workbench.runtime_audio_set_fingerprint}, comparison=${comparisonPacket.runtime_audio_set_fingerprint}`,
  },
  {
    id: "WORKBENCH-020",
    status:
      workbenchRuntimeHashes.length === 20 &&
      workbenchRuntimeHashes.every((hash) => /^[a-f0-9]{64}$/iu.test(hash)) &&
      html.includes("runtime_sha256") &&
      html.includes("runtime_audio_set_fingerprint")
        ? "pass"
        : "fail",
    evidence: `runtimeHashes=${workbenchRuntimeHashes.filter((hash) => /^[a-f0-9]{64}$/iu.test(hash)).length}/20, exportHashField=${html.includes("runtime_sha256")}, exportFingerprint=${html.includes("runtime_audio_set_fingerprint")}`,
  },
  {
    id: "WORKBENCH-021",
    status: listeningSessionNeedles.every((needle) => html.includes(needle)) ? "pass" : "fail",
    evidence: `listeningSession=${listeningSessionNeedles.filter((needle) => html.includes(needle)).length}/${listeningSessionNeedles.length}`,
  },
  {
    id: "WORKBENCH-022",
    status: mobileHelperNeedles.every((needle) => html.includes(needle)) ? "pass" : "fail",
    evidence: `mobileHelpers=${mobileHelperNeedles.filter((needle) => html.includes(needle)).length}/${mobileHelperNeedles.length}`,
  },
  {
    id: "WORKBENCH-023",
    status: mobileScoreHumanOnly ? "pass" : "fail",
    evidence: `firstThreeScoreAssignments=${firstThreeScoreAssignments.length}, exportReadsHumanInput=${html.includes('first_three_minute_score: numberOrNull(document.getElementById("firstThreeScore").value)')}`,
  },
  {
    id: "WORKBENCH-024",
    status: proofPanelNeedles.every((needle) => html.includes(needle)) ? "pass" : "fail",
    evidence: `proofPanel=${proofPanelNeedles.filter((needle) => html.includes(needle)).length}/${proofPanelNeedles.length}`,
  },
];

const report = {
  schema: "donggrol.part1.manual_evidence_workbench_audit.v1",
  generated_at: new Date().toISOString(),
  pass: checks.every((item) => item.status === "pass"),
  checks,
  metrics: {
    lines: workbench.lines?.length ?? 0,
    audio_sources: audioSources.length,
    audio_tags: count(html, /<audio\b/giu),
    existing_audio_files: existingAudio.filter(Boolean).length,
    output_export_schema: workbench.output_export_schema,
    source_packet_generated_at: workbench.source_packet_generated_at,
    comparison_packet_generated_at: workbench.comparison_packet_generated_at,
  },
};

await mkdir(outputDir, { recursive: true });
await writeFile(auditJsonPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await writeFile(auditMdPath, markdown(report), "utf8");

console.log(JSON.stringify({
  schema: report.schema,
  pass: report.pass,
  checks: checks.length,
  failed: checks.filter((item) => item.status !== "pass").map((item) => item.id),
  json: path.relative(root, auditJsonPath),
  markdown: path.relative(root, auditMdPath),
}, null, 2));

if (!report.pass) {
  process.exitCode = 1;
}
