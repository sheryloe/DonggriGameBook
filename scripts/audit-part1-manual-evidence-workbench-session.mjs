import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const htmlPath = path.join(outputDir, "PART1_MANUAL_EVIDENCE_WORKBENCH.html");
const jsonPath = path.join(outputDir, "PART1_MANUAL_EVIDENCE_WORKBENCH.json");
const auditJsonPath = path.join(outputDir, "PART1_MANUAL_EVIDENCE_WORKBENCH_SESSION_AUDIT.json");
const auditMdPath = path.join(outputDir, "PART1_MANUAL_EVIDENCE_WORKBENCH_SESSION_AUDIT.md");

function count(text, pattern) {
  return (text.match(pattern) ?? []).length;
}

function extractScripts(html) {
  return [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/giu)].map((match) => match[1]);
}

function hasEvery(text, needles) {
  return needles.every((needle) => text.includes(needle));
}

function koStatus(status) {
  return status === "pass" ? "통과" : "실패";
}

function markdown(report) {
  return [
    "# Part 1 수동 증거 Workbench 세션 조작 감사",
    "",
    `- 생성 시각: ${report.generated_at}`,
    `- 결과: ${report.pass ? "통과" : "실패"}`,
    `- line article: ${report.metrics.line_articles}`,
    `- preset buttons: ${report.metrics.preset_buttons}`,
    "",
    "## 검사",
    "",
    "| ID | 상태 | 증거 |",
    "|---|---|---|",
    ...report.checks.map((item) => `| ${item.id} | ${koStatus(item.status)} | ${item.evidence.replaceAll("|", "/")} |`),
    "",
    "## 판정",
    "",
    report.pass
      ? "- 20-line 청취 workbench의 진행률, 다음 미완료 이동, 오디오 정지, row별 빠른 판정, JSON preview/export 계약이 산출 HTML에 고정되어 있다. 이 감사는 사람이 실제 청취했다는 증거를 대체하지 않는다."
      : "- 수동 청취 세션 조작 계약이 깨졌다. 실제 청취 전에 workbench 생성기와 산출 HTML을 먼저 고쳐야 한다.",
    "",
  ].join("\n");
}

const [html, rawWorkbench] = await Promise.all([
  readFile(htmlPath, "utf8"),
  readFile(jsonPath, "utf8"),
]);
const workbench = JSON.parse(rawWorkbench.replace(/^\uFEFF/u, ""));
const inlineScript = extractScripts(html).join("\n");
const generatedSurface = `${html}\n${inlineScript}`;

const presetActions = [
  "preset-runtime-good",
  "preset-chatterbox-good",
  "preset-regen",
  "preset-waive",
];
const sessionIds = [
  "sessionScored",
  "sessionDecided",
  "sessionAverage",
  "sessionCritical",
  "nextIncomplete",
  "pauseAll",
  "renderPreview",
];
const requiredFunctions = [
  "function lineArticles()",
  "function applyPreset(article, action)",
  "function updateSessionSummary()",
  "function findNextIncomplete()",
  "function pauseAllAudio()",
  "function audioElements(article)",
  "function playOneAudio(audio)",
  "async function playCompare(article)",
  "function activeLine()",
  "function nextLine(article)",
  "function render()",
];
const eventHooks = [
  'document.getElementById("renderPreview").addEventListener("click", render)',
  'document.getElementById("nextIncomplete").addEventListener("click", () => focusLine(findNextIncomplete()))',
  'document.getElementById("pauseAll").addEventListener("click", pauseAllAudio)',
  'document.addEventListener("input", () =>',
  'document.addEventListener("change", () =>',
  'document.addEventListener("click", (event) =>',
  'button.dataset.action === "play-compare"',
  'button.dataset.action === "focus-next"',
  'document.addEventListener("keydown", (event) =>',
];
const runtimePresetContract = [
  'action === "preset-runtime-good"',
  'setField(article, "runtime_score", 95)',
  'setField(article, "decision", "keep_runtime")',
  "runtime 95 유지",
];
const chatterboxPresetContract = [
  'action === "preset-chatterbox-good"',
  'setField(article, "chatterbox_score", 95)',
  'setField(article, "decision", "promote_chatterbox")',
  "Chatterbox 95 승격",
];
const regenWaiverContract = [
  'action === "preset-regen"',
  'setField(article, "decision", "regen_needed")',
  'action === "preset-waive"',
  'setField(article, "decision", "waive")',
];
const exportContract = [
  "runtime_audio_set_fingerprint",
  "runtime_sha256",
  "comparison_packet_generated_at",
  "comparison_decided_rows",
  "keep_runtime_rows",
  "promote_chatterbox_rows",
  "regen_candidate_rows",
  "waiver_rows",
  "first_three_minute_score",
  "audio_unlock_result",
];

const presetCounts = Object.fromEntries(
  presetActions.map((action) => [action, count(html, new RegExp(`data-action="${action}"`, "gu"))]),
);
const compareActionCounts = {
  "play-compare": count(html, /data-action="play-compare"/gu),
  "focus-next": count(html, /data-action="focus-next"/gu),
};
const selectedScoreAverageNeedles = [
  "const scored = rows.filter((row) => Number.isFinite(Number(row.total)))",
  "const average = scored.length > 0",
  'document.getElementById("sessionAverage").textContent',
  'document.getElementById("sessionCritical").textContent',
];
const keyboardNeedles = [
  'event.key.toLowerCase() === "p"',
  'event.key.toLowerCase() === "n"',
  '"1": "preset-runtime-good"',
  '"2": "preset-chatterbox-good"',
  '"3": "preset-regen"',
  '"4": "preset-waive"',
];

const checks = [
  {
    id: "SESSION-001",
    status: workbench.schema === "donggrol.part1.manual_evidence_workbench.v1" ? "pass" : "fail",
    evidence: `schema=${workbench.schema}`,
  },
  {
    id: "SESSION-002",
    status: count(html, /<article class="line"/gu) === 20 ? "pass" : "fail",
    evidence: `lineArticles=${count(html, /<article class="line"/gu)}`,
  },
  {
    id: "SESSION-003",
    status: Object.values(presetCounts).every((value) => value === 20) ? "pass" : "fail",
    evidence: Object.entries(presetCounts).map(([key, value]) => `${key}=${value}`).join(", "),
  },
  {
    id: "SESSION-004",
    status: hasEvery(html, sessionIds.map((id) => `id="${id}"`)) ? "pass" : "fail",
    evidence: `sessionControls=${sessionIds.filter((id) => html.includes(`id="${id}"`)).length}/${sessionIds.length}`,
  },
  {
    id: "SESSION-005",
    status: hasEvery(inlineScript, requiredFunctions) ? "pass" : "fail",
    evidence: `functions=${requiredFunctions.filter((needle) => inlineScript.includes(needle)).length}/${requiredFunctions.length}`,
  },
  {
    id: "SESSION-006",
    status: hasEvery(inlineScript, eventHooks) ? "pass" : "fail",
    evidence: `eventHooks=${eventHooks.filter((needle) => inlineScript.includes(needle)).length}/${eventHooks.length}`,
  },
  {
    id: "SESSION-007",
    status: hasEvery(generatedSurface, runtimePresetContract) ? "pass" : "fail",
    evidence: `runtimePreset=${runtimePresetContract.filter((needle) => generatedSurface.includes(needle)).length}/${runtimePresetContract.length}`,
  },
  {
    id: "SESSION-008",
    status: hasEvery(generatedSurface, chatterboxPresetContract) ? "pass" : "fail",
    evidence: `chatterboxPreset=${chatterboxPresetContract.filter((needle) => generatedSurface.includes(needle)).length}/${chatterboxPresetContract.length}`,
  },
  {
    id: "SESSION-009",
    status: hasEvery(inlineScript, regenWaiverContract) ? "pass" : "fail",
    evidence: `regenWaiver=${regenWaiverContract.filter((needle) => inlineScript.includes(needle)).length}/${regenWaiverContract.length}`,
  },
  {
    id: "SESSION-010",
    status: hasEvery(inlineScript, selectedScoreAverageNeedles) ? "pass" : "fail",
    evidence: `summaryAverage=${selectedScoreAverageNeedles.filter((needle) => inlineScript.includes(needle)).length}/${selectedScoreAverageNeedles.length}`,
  },
  {
    id: "SESSION-011",
    status: hasEvery(inlineScript, exportContract) ? "pass" : "fail",
    evidence: `exportContract=${exportContract.filter((needle) => inlineScript.includes(needle)).length}/${exportContract.length}`,
  },
  {
    id: "SESSION-012",
    status:
      typeof workbench.runtime_audio_set_fingerprint === "string" &&
      /^[a-f0-9]{64}$/iu.test(workbench.runtime_audio_set_fingerprint) &&
      (workbench.lines ?? []).length === 20 &&
      (workbench.lines ?? []).every((line) => /^[a-f0-9]{64}$/iu.test(String(line.runtime?.sha256 ?? "")))
        ? "pass"
        : "fail",
    evidence: `fingerprint=${workbench.runtime_audio_set_fingerprint}, runtimeHashes=${(workbench.lines ?? []).filter((line) => /^[a-f0-9]{64}$/iu.test(String(line.runtime?.sha256 ?? ""))).length}/20`,
  },
  {
    id: "SESSION-013",
    status:
      Object.values(compareActionCounts).every((value) => value === 20) &&
      hasEvery(inlineScript, keyboardNeedles) &&
      inlineScript.includes("void playCompare(article)") &&
      inlineScript.includes("focusLine(findNextIncomplete() || nextLine(article))")
        ? "pass"
        : "fail",
    evidence: `${Object.entries(compareActionCounts).map(([key, value]) => `${key}=${value}`).join(", ")}, keyboard=${keyboardNeedles.filter((needle) => inlineScript.includes(needle)).length}/${keyboardNeedles.length}`,
  },
];

const report = {
  schema: "donggrol.part1.manual_evidence_workbench_session_audit.v1",
  generated_at: new Date().toISOString(),
  pass: checks.every((item) => item.status === "pass"),
  checks,
  metrics: {
    line_articles: count(html, /<article class="line"/gu),
    preset_buttons: Object.values(presetCounts).reduce((sum, value) => sum + value, 0),
    compare_buttons: Object.values(compareActionCounts).reduce((sum, value) => sum + value, 0),
    inline_scripts: extractScripts(html).length,
    runtime_audio_set_fingerprint: workbench.runtime_audio_set_fingerprint ?? "",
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
