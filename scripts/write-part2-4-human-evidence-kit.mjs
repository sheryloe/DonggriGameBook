import fs from "node:fs";
import path from "node:path";
import Ajv2020 from "ajv/dist/2020.js";
import {
  HUMAN_EVIDENCE_SCHEMA,
  LANE_IDS,
  OPERATOR_DECLARATION,
  PART_CONTRACTS,
  PART_IDS,
  buildHumanEvidenceTemplate,
  buildSourcePacket,
  humanEvidenceCoverage,
  loadHumanEvidenceSources
} from "./part2-4-human-evidence.mjs";

const root = process.cwd();
const opsDir = path.join(root, "docs", "ops");
const schemaPath = path.join(root, "schemas", "part2-4-human-evidence.schema.json");
const kitJsonPath = path.join(opsDir, "PART2_4_HUMAN_EVIDENCE_KIT.json");
const kitMdPath = path.join(opsDir, "PART2_4_HUMAN_EVIDENCE_KIT.md");
const sources = loadHumanEvidenceSources(root);
const provisionalPacket = buildSourcePacket(root, new Date().toISOString(), sources);

let generatedAt = provisionalPacket.generated_at;
if (fs.existsSync(kitJsonPath)) {
  try {
    const previous = JSON.parse(fs.readFileSync(kitJsonPath, "utf8"));
    if (previous.source_packet?.packet_fingerprint === provisionalPacket.packet_fingerprint) {
      generatedAt = previous.source_packet.generated_at;
    }
  } catch {
    // A malformed old kit is replaced by a current source-derived kit.
  }
}

const sourcePacket = buildSourcePacket(root, generatedAt, sources);
const schema = JSON.parse(fs.readFileSync(schemaPath, "utf8"));
const ajv = new Ajv2020({ allErrors: true, strict: false });
const validate = ajv.compile(schema);
const templates = Object.fromEntries(PART_IDS.map((partId) => [partId, buildHumanEvidenceTemplate(partId, root, sourcePacket, sources)]));

for (const [partId, template] of Object.entries(templates)) {
  if (!validate(template)) {
    throw new Error(`${partId} template schema failure: ${ajv.errorsText(validate.errors, { separator: "; " })}`);
  }
}

const partSummaries = PART_IDS.map((partId) => {
  const template = templates[partId];
  const audioRows = template.lanes.audio_listening.rows;
  const audioRowsByChannel = Object.fromEntries(["bgm", "sfx", "voice", "scene_voice"].map((channel) => [channel, audioRows.filter((row) => row.channel === channel).length]));
  const missingAudioRowsByChannel = Object.fromEntries(["bgm", "sfx", "voice", "scene_voice"].map((channel) => [channel, audioRows.filter((row) => row.channel === channel && !row.expected_sha256).length]));
  return {
    part_id: partId,
    chapter_range: PART_CONTRACTS[partId].chapter_range,
    template_path: `docs/ops/${partId.replace("P", "PART")}_HUMAN_EVIDENCE_FILLED.template.json`,
    expected_audio_rows: audioRows.length,
    audio_rows_by_channel: audioRowsByChannel,
    missing_audio_rows_by_channel: missingAudioRowsByChannel,
    missing_bgm_rows: missingAudioRowsByChannel.bgm,
    expected_visual_rows: template.lanes.visual_review.rows.length,
    required_blind_sessions: template.lanes.blind_playtest.sessions.length,
    required_device_modes: template.lanes.physical_device.sessions.map((session) => session.platform_mode),
    scorecard_coverage: humanEvidenceCoverage(partId),
    all_lanes_ready: false,
    release_go_allowed: false
  };
});

const kit = {
  schema: "donggrol.part2_4.human_evidence_kit.v1",
  generated_at: generatedAt,
  status: "operator_templates_ready_real_evidence_pending",
  source_packet: sourcePacket,
  input_schema: HUMAN_EVIDENCE_SCHEMA,
  operator_declaration: OPERATOR_DECLARATION,
  allowed_large_evidence_root: "E:\\DonggriPlatform_Asset\\evidence\\DonggrolGameBook",
  allowed_report_evidence_root: "G:\\Donggri_DevDrive\\storage\\codex-control\\reports\\DonggrolGameBook",
  required_lanes: LANE_IDS,
  part_summaries: partSummaries,
  instructions: [
    "Copy only the matching Part template to PARTx_HUMAN_EVIDENCE_FILLED.json after real sessions begin.",
    "Keep template_only=true and use_as_proof=false until every required lane is completed by real people.",
    "Store large screenshots and videos under the allowed E evidence root or grouped G reports root, then record exact hashes and byte counts.",
    "Run the importer with --confirm-real-evidence. The importer validates evidence but never grants release GO.",
    "Re-run this kit after any audio, visual, content, or scorecard source change; stale packet fingerprints are rejected."
  ],
  human_evidence_proven: false,
  scorecard_recompute_allowed: false,
  public_go_allowed: false,
  app_go_allowed: false,
  release_go_allowed: false
};

fs.mkdirSync(opsDir, { recursive: true });
for (const [partId, template] of Object.entries(templates)) {
  const partLabel = partId.replace("P", "PART");
  fs.writeFileSync(path.join(opsDir, `${partLabel}_HUMAN_EVIDENCE_FILLED.template.json`), `${JSON.stringify(template, null, 2)}\n`, "utf8");
}
fs.writeFileSync(kitJsonPath, `${JSON.stringify(kit, null, 2)}\n`, "utf8");

const markdown = [
  "# P2-P4 Human Evidence Kit",
  "",
  `- status: \`${kit.status}\``,
  `- source packet: \`${sourcePacket.packet_fingerprint}\``,
  "- human evidence proven: `false`",
  "- scorecard recompute allowed: `false`",
  "- release GO: `false`",
  "",
  "## 완료 계약",
  "",
  "각 Part는 오디오 전수 청취, 서로 다른 참가자 3명의 블라인드 플레이, 현재 비주얼 전수 검수, Web/PWA와 Toss WebView 실기기 세션을 모두 제출해야 한다. 모든 평가 점수는 48/50 이상이어야 하며 캡처 파일의 실제 SHA-256과 바이트 수가 기록값과 일치해야 한다.",
  "",
  "| Part | Audio rows (B/S/V/SV) | Missing (B/S/V/SV) | Visual rows | Blind sessions | Device modes |",
  "| --- | --- | --- | ---: | ---: | --- |",
  ...partSummaries.map((part) => `| ${part.part_id} | ${part.expected_audio_rows} (${part.audio_rows_by_channel.bgm}/${part.audio_rows_by_channel.sfx}/${part.audio_rows_by_channel.voice}/${part.audio_rows_by_channel.scene_voice}) | ${part.missing_audio_rows_by_channel.bgm}/${part.missing_audio_rows_by_channel.sfx}/${part.missing_audio_rows_by_channel.voice}/${part.missing_audio_rows_by_channel.scene_voice} | ${part.expected_visual_rows} | ${part.required_blind_sessions} | ${part.required_device_modes.join(", ")} |`),
  "",
  "## 실행 순서",
  "",
  "1. BGM 파일을 정확한 runtime path에 넣고 `npm run audio-prompts:part2-4`와 `npm run ops:part2-4:human-evidence-kit`을 다시 실행한다.",
  "2. 해당 Part의 `.template.json`을 `PARTx_HUMAN_EVIDENCE_FILLED.json`으로 만든 뒤 실제 세션 중에만 값을 기록한다.",
  "3. 캡처 파일은 허용된 E evidence 또는 G reports 경로에 보관하고 SHA-256·바이트·시각을 입력한다.",
  "4. `npm run ops:part2-4:import-human-evidence -- --input docs/ops/PARTx_HUMAN_EVIDENCE_FILLED.json --confirm-real-evidence`를 실행한다.",
  "5. importer 통과 뒤에도 출시 GO는 닫힌 상태이며, 별도 scorecard recompute와 전체 캠페인 회귀가 필요하다.",
  "",
  "## 운영자 선언",
  "",
  `\`${OPERATOR_DECLARATION}\``,
  ""
];
fs.writeFileSync(kitMdPath, `${markdown.join("\n")}\n`, "utf8");

console.log(`[part2-4-human-evidence-kit] packet=${sourcePacket.packet_fingerprint.slice(0, 12)} parts=${PART_IDS.length} missingBgm=${partSummaries.reduce((sum, part) => sum + part.missing_bgm_rows, 0)}`);
