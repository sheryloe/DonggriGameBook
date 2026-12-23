import fs from "node:fs";
import path from "node:path";
import {
  ACCOUNTABLE_EVIDENCE_SCHEMA,
  buildAccountableEvidenceTemplate,
  buildPartEvidenceContext,
  hashValue
} from "./part2-4-accountable-evidence-v2.mjs";
import { PART_IDS } from "./part2-4-human-evidence.mjs";

const root = process.cwd();
const ops = path.join(root, "docs", "ops");
const kitPath = path.join(ops, "PART2_4_ACCOUNTABLE_EVIDENCE_V2_KIT.json");

function readJson(filePath, fallback = null) {
  if (!fs.existsSync(filePath)) return fallback;
  return JSON.parse(fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/u, ""));
}

function templatePath(partId) {
  return path.join(ops, `${partId.replace("P", "PART")}_ACCOUNTABLE_EVIDENCE_V2.template.json`);
}

const previousKit = readJson(kitPath, {});
const templates = {};
const parts = [];

for (const partId of PART_IDS) {
  const provisional = buildPartEvidenceContext(partId, root, new Date().toISOString());
  const previous = (previousKit.parts ?? []).find((row) => row.part_id === partId);
  const generatedAt = previous?.source_binding?.part_projection_sha256 === provisional.source_binding.part_projection_sha256
    && previous?.source_binding?.shared_contract_sha256 === provisional.source_binding.shared_contract_sha256
    ? previous.source_packet_generated_at
    : new Date().toISOString();
  const { template, context } = buildAccountableEvidenceTemplate(partId, root, generatedAt);
  templates[partId] = template;
  const audio = template.lanes.audio_listening.rows;
  const byChannel = Object.fromEntries(["bgm", "sfx", "voice", "scene_voice"]
    .map((channel) => [channel, audio.filter((row) => row.channel === channel).length]));
  const technicalPresent = audio.filter((row) => row.expected_sha256).length;
  parts.push({
    part_id: partId,
    source_binding: context.source_binding,
    source_packet_generated_at: context.packet.generated_at,
    template_path: path.relative(root, templatePath(partId)).replaceAll(path.sep, "/"),
    audio_rows: audio.length,
    audio_rows_by_channel: byChannel,
    technical_audio_present: technicalPresent,
    technical_audio_missing: audio.length - technicalPresent,
    visual_rows: template.lanes.visual_review.rows.length,
    inherited_exact_hash_visual_approvals: template.lanes.visual_review.rows.filter((row) => row.inherited_exact_hash_approval).length,
    blind_sessions: template.lanes.blind_playtest.sessions.length,
    blind_minimum_minutes: partId === "P4" ? 15 : 10,
    device_modes: template.lanes.physical_device.sessions.map((row) => row.platform_mode),
    release_go_allowed: false
  });
}

const kit = {
  schema: "donggrol.part_human_evidence_kit.v2",
  generated_at: new Date().toISOString(),
  status: "accountable_templates_ready_real_human_sessions_pending",
  input_schema: ACCOUNTABLE_EVIDENCE_SCHEMA,
  binding_policy: "Part-projected source hashes exclude volatile timestamps; shared contract hash remains global.",
  attempt_policy: {
    record_valid_quality_failed: "versioned valid_no_go attempt is preserved",
    record_invalid: "versioned rejected attempt is preserved when a safe Part and attempt ID are available",
    accepted: "eligible for completion-seal review but never grants release GO",
    overwrite: false
  },
  allowed_evidence_roots: [
    "E:\\DonggriPlatform_Asset\\evidence\\DonggrolGameBook",
    "G:\\Donggri_DevDrive\\storage\\codex-control\\reports\\DonggrolGameBook"
  ],
  parts,
  totals: {
    audio_rows: parts.reduce((sum, row) => sum + row.audio_rows, 0),
    audio_rows_by_channel: Object.fromEntries(["bgm", "sfx", "voice", "scene_voice"].map((channel) => [
      channel,
      parts.reduce((sum, row) => sum + row.audio_rows_by_channel[channel], 0)
    ])),
    visual_rows: parts.reduce((sum, row) => sum + row.visual_rows, 0),
    inherited_exact_hash_visual_approvals: parts.reduce((sum, row) => sum + row.inherited_exact_hash_visual_approvals, 0)
  },
  importer_command: "npm run ops:part2-4:import-accountable-evidence -- --input <filled.json> --confirm-real-evidence --apply",
  human_evidence_proven: false,
  scorecard_recompute_allowed: false,
  public_go_allowed: false,
  app_go_allowed: false,
  release_go_allowed: false
};
kit.contract_sha256 = hashValue({
  schema: kit.schema,
  input_schema: kit.input_schema,
  binding_policy: kit.binding_policy,
  attempt_policy: kit.attempt_policy,
  parts: parts.map((row) => ({ part_id: row.part_id, source_binding: row.source_binding }))
});

fs.mkdirSync(ops, { recursive: true });
for (const partId of PART_IDS) {
  fs.writeFileSync(templatePath(partId), `${JSON.stringify(templates[partId], null, 2)}\n`, "utf8");
}
fs.writeFileSync(kitPath, `${JSON.stringify(kit, null, 2)}\n`, "utf8");

const lines = [
  "# P2-P4 Accountable Human Evidence v2",
  "",
  `- 상태: \`${kit.status}\``,
  `- 계약 SHA-256: \`${kit.contract_sha256}\``,
  "- 실제 사람 증거: `미완료`",
  "- 출시 GO: `false`",
  "",
  "| Part | Audio B/S/V/SV | Present | Visual (inherited) | Blind | Device |",
  "| --- | --- | ---: | ---: | ---: | --- |",
  ...parts.map((row) => `| ${row.part_id} | ${row.audio_rows} (${row.audio_rows_by_channel.bgm}/${row.audio_rows_by_channel.sfx}/${row.audio_rows_by_channel.voice}/${row.audio_rows_by_channel.scene_voice}) | ${row.technical_audio_present}/${row.audio_rows} | ${row.visual_rows} (${row.inherited_exact_hash_visual_approvals}) | 3 x ${row.blind_minimum_minutes}m | Web/PWA + Toss 5m |`),
  "",
  "## 판정 원칙",
  "",
  "- 사람·실기기·청취 관찰을 자동으로 채우지 않는다.",
  "- 품질 실패나 중단도 source-bound `valid_no_go` 시도로 보존한다.",
  "- P4 exact-hash 승인 이미지 3개만 기존 Wave 11 권한을 상속한다.",
  "- Toss 실기기 세션은 하단 광고 콜백, blackout, SaveV2 복구, 하드웨어 Back을 모두 확인한다.",
  "- accepted 상태는 완료 봉인의 입력일 뿐 배포·번들·출시 승인이 아니다.",
  ""
];
fs.writeFileSync(path.join(ops, "PART2_4_ACCOUNTABLE_EVIDENCE_V2_KIT.md"), `${lines.join("\n")}\n`, "utf8");

console.log(`[accountable-evidence-v2] parts=3 audio=${kit.totals.audio_rows} visual=${kit.totals.visual_rows} inherited=${kit.totals.inherited_exact_hash_visual_approvals} releaseGo=false`);
