import { mkdir, readFile, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";

const root = process.cwd();
const outDir = path.join(root, "docs", "ops");
const templatePath = "docs/ops/PART1_MANUAL_EVIDENCE_FILLED.template.json";
const guidePath = "docs/ops/PART1_MANUAL_EVIDENCE_FILLED_TEMPLATE.md";
const jsonOut = path.join(outDir, "PART1_MANUAL_EVIDENCE_FILLED_TEMPLATE_AUDIT.json");
const mdOut = path.join(outDir, "PART1_MANUAL_EVIDENCE_FILLED_TEMPLATE_AUDIT.md");

async function readJson(relativePath) {
  return JSON.parse((await readFile(path.join(root, relativePath), "utf8")).replace(/^\uFEFF/u, ""));
}

async function readText(relativePath) {
  return readFile(path.join(root, relativePath), "utf8");
}

function parseImportResult(result) {
  try {
    return JSON.parse(result.stdout);
  } catch {
    return null;
  }
}

function normalize(value) {
  return String(value ?? "").replaceAll("|", "/").replace(/\r?\n/gu, " ");
}

function boolKo(value) {
  return value ? "통과 (true)" : "실패 (false)";
}

function codepoints(...values) {
  return String.fromCodePoint(...values);
}

const mojibakeSentinels = [
  codepoints(0x3f, 0xc497),
  codepoints(0xf9e3, 0x3f),
  codepoints(0x5a9b, 0xba2f),
];

const [packet, comparisonPacket, challenge, template, guide] = await Promise.all([
  readJson("docs/ops/PART1_MANUAL_EVIDENCE_PACKET.json"),
  readJson("docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.json"),
  readJson("docs/ops/PART1_MANUAL_SESSION_CHALLENGE.json"),
  readJson(templatePath),
  readText(guidePath),
]);

const templateOnlyImport = spawnSync(process.execPath, ["scripts/import-part1-manual-evidence.mjs", "--self-test-template-only"], {
  cwd: root,
  encoding: "utf8",
});
const templateOnlyImportJson = parseImportResult(templateOnlyImport);
const rows = Array.isArray(template.tts?.rows_detail) ? template.tts.rows_detail : [];
const guideMustContain = [
  "Part 1 수동 증거 입력 템플릿",
  "PART1_MANUAL_EVIDENCE_FILLED.json",
  "template_only=false",
  "source_fingerprint",
  "PART1_TTS_20LINE_COMPARISON_PACKET.html",
  "npm run ops:part1:apply-tts-comparison",
  "comparison_decided_rows=20",
  "first_three_minute_completed_at",
  "npm run ops:part1:evidence-assets",
  "evidence_asset_file",
  "manual_session_challenge",
  "PART1_MANUAL_SESSION_CHALLENGE.json",
  "proof.json",
  "visible_text_transcript",
  "operator_visual_ack=true",
  "npm run ops:part1:manual-evidence-doctor",
  "npm run ops:part1:import-evidence",
  "doctor가 `import_ready=true`",
  "Public GO 증거가 아니다",
];

const checks = [
  {
    id: "TEMPLATE-001",
    requirement: "템플릿 schema, source packet, source fingerprint가 importer 계약과 일치한다.",
    pass:
      template.schema === "donggrol.part1.manual_evidence_export.v1" &&
      template.source_packet === "docs/ops/PART1_MANUAL_EVIDENCE_PACKET.html" &&
      template.generated_at === packet.generated_at &&
      JSON.stringify(template.source_fingerprint ?? null) === JSON.stringify(packet.source_fingerprint ?? null),
    evidence: `schema=${template.schema}, source=${template.source_packet}, generatedMatches=${template.generated_at === packet.generated_at}, fingerprintMatches=${JSON.stringify(template.source_fingerprint ?? null) === JSON.stringify(packet.source_fingerprint ?? null)}`,
  },
  {
    id: "TEMPLATE-002",
    requirement: "TTS 20개 행은 준비되어 있지만 실제 점수는 비어 있다.",
    pass:
      rows.length === 20 &&
      rows.every((row) => row.total === null && row.acting === null && row.korean === null && row.scene === null && row.technical === null && row.runtime === null),
    evidence: `rows=${rows.length}, scored=${rows.filter((row) => row.total !== null).length}`,
  },
  {
    id: "TEMPLATE-003",
    requirement: "재생성 결정과 모바일 실증거는 pending/blank 상태라 GO로 오인되지 않는다.",
    pass:
      template.regeneration?.decision === "pending" &&
      template.mobile?.evidence_asset_manifest === "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json" &&
      template.mobile?.evidence_asset_file === "" &&
      template.mobile?.first_three_minute_completed_at === "" &&
      template.mobile?.audio_unlock_result === "pending" &&
      template.mobile?.public_test_decision === "pending" &&
      template.public_test_ready === false,
    evidence: `regen=${template.regeneration?.decision}, assetManifest=${template.mobile?.evidence_asset_manifest}, assetFile=${template.mobile?.evidence_asset_file}, firstThreeCompleted=${template.mobile?.first_three_minute_completed_at}, audio=${template.mobile?.audio_unlock_result}, decision=${template.mobile?.public_test_decision}, ready=${template.public_test_ready}`,
  },
  {
    id: "TEMPLATE-003A",
    requirement: "Manual session challenge fields must be copied from the current challenge packet but remain operator-locked.",
    pass:
      template.manual_session_challenge?.challenge_packet === "docs/ops/PART1_MANUAL_SESSION_CHALLENGE.json" &&
      template.manual_session_challenge?.challenge_nonce === challenge.challenge_nonce &&
      template.manual_session_challenge?.challenge_phrase === challenge.challenge_phrase &&
      template.manual_session_challenge?.challenge_source_hash === challenge.challenge_source_hash &&
      template.manual_session_challenge?.operator_ack === false &&
      template.manual_session_challenge?.visible_in_screenshot_or_video === false &&
      template.manual_session_challenge?.mobile_capture_note === "" &&
      template.manual_session_challenge?.asset_manifest === "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json" &&
      template.manual_session_challenge?.asset_proof_sidecar_required === true &&
      template.manual_session_challenge?.asset_visible_text_transcript === "",
    evidence: `nonce=${template.manual_session_challenge?.challenge_nonce}, phrase=${template.manual_session_challenge?.challenge_phrase}, ack=${template.manual_session_challenge?.operator_ack}, visible=${template.manual_session_challenge?.visible_in_screenshot_or_video}, sidecar=${template.manual_session_challenge?.asset_proof_sidecar_required}`,
  },
  {
    id: "TEMPLATE-004",
    requirement: "가이드는 복사, template_only 전환, fingerprint 보존, 청취 점수, 비교 병합, asset manifest, doctor, import, 템플릿 금지선을 설명한다.",
    pass: guideMustContain.every((needle) => guide.includes(needle)),
    evidence: `guideBytes=${Buffer.byteLength(guide, "utf8")}, missing=${guideMustContain.filter((needle) => !guide.includes(needle)).join(",")}`,
  },
  {
    id: "TEMPLATE-005",
    requirement: "importer는 실제처럼 채워져도 template_only=true 입력을 거부한다.",
    pass:
      templateOnlyImport.status === 0 &&
      templateOnlyImportJson?.self_test_template_only === true &&
      templateOnlyImportJson?.expected_rejected === true &&
      templateOnlyImportJson?.valid_structure === false &&
      Number(templateOnlyImportJson?.errors ?? 0) > 0,
    evidence: `exit=${templateOnlyImport.status}, expectedRejected=${templateOnlyImportJson?.expected_rejected ?? "parse_failed"}, valid=${templateOnlyImportJson?.valid_structure ?? "parse_failed"}, errors=${templateOnlyImportJson?.errors ?? "parse_failed"}`,
  },
  {
    id: "TEMPLATE-006",
    requirement: "템플릿은 현재 TTS 비교 packet을 참조하고 20/20 결정 입력을 요구한다.",
    pass:
      template.regeneration?.tts_comparison_packet === "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html" &&
      template.regeneration?.comparison_packet_generated_at === comparisonPacket.generated_at &&
      template.regeneration?.comparison_decided_rows === 0 &&
      Array.isArray(template.regeneration?.keep_runtime_rows) &&
      Array.isArray(template.regeneration?.promote_chatterbox_rows) &&
      Array.isArray(template.regeneration?.regen_candidate_rows) &&
      Array.isArray(template.regeneration?.waiver_rows),
    evidence: `comparisonPacket=${template.regeneration?.tts_comparison_packet}, generatedMatches=${template.regeneration?.comparison_packet_generated_at === comparisonPacket.generated_at}, decidedRows=${template.regeneration?.comparison_decided_rows}`,
  },
  {
    id: "TEMPLATE-007",
    requirement: "사용자-facing 템플릿 안내와 JSON 안전 문구는 한국어로 읽히고 깨진 이전 문구를 포함하지 않는다.",
    pass:
      template.import_command.includes("복사본을") &&
      template.safety_note.includes("이 파일은 입력 템플릿이다") &&
      guide.includes("실제 증거가 채워지고") &&
      mojibakeSentinels.every((needle) => !guide.includes(needle)),
    evidence: `importCommand=${template.import_command}, safetyNote=${template.safety_note}, mojibakeSentinelsChecked=${mojibakeSentinels.length}`,
  },
];

const failed = checks.filter((item) => !item.pass);
const report = {
  schema: "donggrol.part1.manual_filled_template_audit.v1",
  generated_at: new Date().toISOString(),
  pass: failed.length === 0,
  template: templatePath,
  guide: guidePath,
  public_go_allowed: false,
  checks,
  failed: failed.length,
  note: "이 감사는 수동 증거 입력 템플릿이 현재 packet과 맞고, 실제 증거 없이 GO로 오인되지 않으며, 사용자-facing 안내가 한국어로 읽히는지 확인한다.",
};

function markdown() {
  return [
    "# Part 1 수동 증거 입력 템플릿 감사",
    "",
    `- generated_at: ${report.generated_at}`,
    `- pass: ${report.pass}`,
    `- failed: ${report.failed}`,
    `- 공개 테스트 GO 허용: ${report.public_go_allowed}`,
    "",
    "| ID | 요구사항 | 상태 | 증거 |",
    "|---|---|---|---|",
    ...checks.map((item) => `| ${item.id} | ${normalize(item.requirement)} | ${boolKo(item.pass)} | ${normalize(item.evidence)} |`),
    "",
    report.pass
      ? "- 템플릿은 실제 증거 입력용이며, 그 자체로는 공개 테스트 GO 증거가 아니다."
      : "- 템플릿 또는 가이드에 누락이 있다.",
    "",
  ].join("\n");
}

await mkdir(outDir, { recursive: true });
await writeFile(jsonOut, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await writeFile(mdOut, markdown(), "utf8");

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      checks: report.checks.length,
      failed: report.failed,
      public_go_allowed: report.public_go_allowed,
      json: path.relative(root, jsonOut),
      markdown: path.relative(root, mdOut),
    },
    null,
    2,
  ),
);

if (!report.pass) process.exitCode = 1;
