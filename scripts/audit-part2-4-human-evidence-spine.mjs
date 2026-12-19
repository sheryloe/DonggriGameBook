import fs from "node:fs";
import path from "node:path";
import Ajv2020 from "ajv/dist/2020.js";
import {
  LANE_IDS,
  PART_IDS,
  buildSourcePacket,
  expectedAudioRows,
  expectedVisualRows,
  loadHumanEvidenceSources
} from "./part2-4-human-evidence.mjs";

const root = process.cwd();
const opsDir = path.join(root, "docs", "ops");
const schemaPath = path.join(root, "schemas", "part2-4-human-evidence.schema.json");
const kitPath = path.join(opsDir, "PART2_4_HUMAN_EVIDENCE_KIT.json");
const packagePath = path.join(root, "package.json");
const selfTest = process.argv.find((argument) => argument.startsWith("--self-test-")) ?? null;

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function templatePath(partId) {
  return path.join(opsDir, `${partId.replace("P", "PART")}_HUMAN_EVIDENCE_FILLED.template.json`);
}

function acceptedPath(partId) {
  return path.join(opsDir, `${partId.replace("P", "PART")}_HUMAN_EVIDENCE_IMPORT_AUDIT.json`);
}

const sources = loadHumanEvidenceSources(root);
const schema = readJson(schemaPath);
const ajv = new Ajv2020({ allErrors: true, strict: false });
const validate = ajv.compile(schema);
const packageJson = readJson(packagePath);
const kit = readJson(kitPath);
const templates = Object.fromEntries(PART_IDS.map((partId) => [partId, readJson(templatePath(partId))]));
const acceptedAudits = Object.fromEntries(PART_IDS.flatMap((partId) => fs.existsSync(acceptedPath(partId)) ? [[partId, readJson(acceptedPath(partId))]] : []));

if (selfTest === "--self-test-false-go") kit.release_go_allowed = true;
if (selfTest === "--self-test-autofill") {
  templates.P2.template_only = false;
  templates.P2.use_as_proof = true;
  templates.P2.operator.real_person_confirmation = true;
}
if (selfTest === "--self-test-drop-part") delete templates.P4;
if (selfTest === "--self-test-stale-packet") templates.P3.source_packet.content_pack_sha256 = "f".repeat(64);
if (selfTest === "--self-test-fake-import") acceptedAudits.P2 = {
  pass: true,
  source_packet_fingerprint: kit.source_packet.packet_fingerprint,
  release_go_allowed: true
};

const currentPacket = buildSourcePacket(root, kit.source_packet.generated_at, sources);
const expectedScriptKeys = [
  "ops:part2-4:human-evidence-kit",
  "ops:part2-4:import-human-evidence",
  "qa:part2-4:human-evidence-spine",
  "qa:part2-4:human-evidence-spine-negative"
];

const schemaResults = PART_IDS.map((partId) => {
  const template = templates[partId];
  if (!template) return { part_id: partId, pass: false, errors: ["missing template"] };
  const pass = validate(template);
  return {
    part_id: partId,
    pass,
    errors: pass ? [] : (validate.errors ?? []).map((error) => `${error.instancePath || "/"} ${error.message}`)
  };
});

const partResults = PART_IDS.map((partId) => {
  const template = templates[partId];
  if (!template) return { part_id: partId, pass: false, reason: "missing template" };
  const expectedAudio = expectedAudioRows(partId, root, sources);
  const expectedVisual = expectedVisualRows(partId, sources);
  const actualAudio = template.lanes?.audio_listening?.rows ?? [];
  const actualVisual = template.lanes?.visual_review?.rows ?? [];
  const sourcePacketMatches = Object.entries(currentPacket).every(([key, value]) => template.source_packet?.[key] === value);
  const audioRowsByChannel = Object.fromEntries(["bgm", "sfx", "voice", "scene_voice"].map((channel) => [channel, actualAudio.filter((row) => row.channel === channel).length]));
  const missingAudioRowsByChannel = Object.fromEntries(["bgm", "sfx", "voice", "scene_voice"].map((channel) => [channel, actualAudio.filter((row) => row.channel === channel && !row.expected_sha256).length]));
  const technicalPresent = actualAudio.filter((row) => row.expected_sha256).length;
  const safeTemplate = template.template_only === true
    && template.use_as_proof === false
    && template.release_go_allowed === false
    && template.operator?.real_person_confirmation === false
    && template.evidence_assets?.length === 0
    && LANE_IDS.every((laneId) => template.lanes?.[laneId]?.completed === false);
  const blindSessions = template.lanes?.blind_playtest?.sessions ?? [];
  const deviceModes = new Set((template.lanes?.physical_device?.sessions ?? []).map((session) => session.platform_mode));
  const pass = sourcePacketMatches
    && safeTemplate
    && actualAudio.length === expectedAudio.length
    && actualAudio.every((row, index) => row.asset_id === expectedAudio[index].asset_id && row.expected_sha256 === expectedAudio[index].expected_sha256)
    && actualVisual.length === expectedVisual.length
    && actualVisual.every((row, index) => row.review_id === expectedVisual[index].review_id && row.expected_sha256 === expectedVisual[index].expected_sha256)
    && blindSessions.length === 3
    && deviceModes.has("web_pwa")
    && deviceModes.has("toss_webview");
  return {
    part_id: partId,
    pass,
    source_packet_matches: sourcePacketMatches,
    safe_template: safeTemplate,
    audio_rows: actualAudio.length,
    audio_rows_by_channel: audioRowsByChannel,
    missing_audio_rows_by_channel: missingAudioRowsByChannel,
    audio_files_present: technicalPresent,
    missing_bgm_rows: missingAudioRowsByChannel.bgm,
    visual_rows: actualVisual.length,
    blind_sessions: blindSessions.length,
    device_modes: [...deviceModes]
  };
});

const acceptedResults = PART_IDS.map((partId) => {
  const audit = acceptedAudits[partId] ?? null;
  return {
    part_id: partId,
    present: Boolean(audit),
    valid: Boolean(audit)
      && audit.pass === true
      && audit.accepted_for_downstream_review === true
      && audit.source_packet_fingerprint === currentPacket.packet_fingerprint
      && audit.public_go_allowed === false
      && audit.app_go_allowed === false
      && audit.release_go_allowed === false
  };
});

const checks = [
  {
    id: "HUMAN-SPINE-001",
    pass: currentPacket.packet_fingerprint === kit.source_packet.packet_fingerprint
      && Object.entries(currentPacket).every(([key, value]) => kit.source_packet[key] === value),
    detail: "kit source packet matches current audio manifest, voice, music, visual, content, and scorecard hashes"
  },
  {
    id: "HUMAN-SPINE-002",
    pass: schemaResults.length === 3 && schemaResults.every((result) => result.pass),
    detail: `three strict-schema templates ${schemaResults.filter((result) => result.pass).length}/3`
  },
  {
    id: "HUMAN-SPINE-003",
    pass: partResults.length === 3 && partResults.every((result) => result.pass),
    detail: "Part templates exactly cover current audio, visual, blind-play, and device contracts"
  },
  {
    id: "HUMAN-SPINE-004",
    pass: JSON.stringify(Object.fromEntries(partResults.map((part) => [part.part_id, part.audio_rows]))) === JSON.stringify({ P2: 35, P3: 20, P4: 39 })
      && ["bgm", "sfx", "voice", "scene_voice"].every((channel) => partResults.reduce((sum, part) => sum + part.audio_rows_by_channel[channel], 0) === ({ bgm: 24, sfx: 18, voice: 40, scene_voice: 12 })[channel])
      && partResults.reduce((sum, part) => sum + part.audio_files_present + Object.values(part.missing_audio_rows_by_channel).reduce((inner, count) => inner + count, 0), 0) === 94,
    detail: "94 independent rows are exact: P2 35, P3 20, P4 39; BGM 24, SFX 18, voice 40, scene voice 12"
  },
  {
    id: "HUMAN-SPINE-005",
    pass: expectedScriptKeys.every((key) => typeof packageJson.scripts?.[key] === "string"),
    detail: "operator kit, guarded importer, spine audit, and negative audit commands are registered"
  },
  {
    id: "HUMAN-SPINE-006",
    pass: kit.human_evidence_proven === false
      && kit.scorecard_recompute_allowed === false
      && kit.public_go_allowed === false
      && kit.app_go_allowed === false
      && kit.release_go_allowed === false,
    detail: "generated templates cannot claim human evidence, score recompute, or GO"
  },
  {
    id: "HUMAN-SPINE-007",
    pass: acceptedResults.every((result) => !result.present || result.valid),
    detail: "any accepted Part audit must match the current packet and keep every GO false"
  }
];

const pass = checks.every((check) => check.pass);
if (selfTest) {
  if (pass) {
    console.error(`[part2-4-human-evidence-spine] negative mutation escaped: ${selfTest}`);
    process.exit(1);
  }
  console.log(`[part2-4-human-evidence-spine] negative mutation detected: ${selfTest}`);
  process.exit(0);
}

const allHumanEvidenceImported = acceptedResults.every((result) => result.valid);
const report = {
  schema: "donggrol.part2_4.human_evidence_spine_audit.v1",
  generated_at: new Date().toISOString(),
  pass,
  status: pass
    ? allHumanEvidenceImported
      ? "all_part_human_evidence_imported_scorecard_recompute_pending"
      : "guarded_importer_ready_human_evidence_pending"
    : "human_evidence_spine_failure",
  source_packet: currentPacket,
  checks,
  schema_results: schemaResults,
  parts: partResults,
  accepted_imports: acceptedResults,
  human_evidence_proven: allHumanEvidenceImported,
  scorecard_recompute_allowed: allHumanEvidenceImported,
  public_go_allowed: false,
  app_go_allowed: false,
  release_go_allowed: false
};

fs.writeFileSync(path.join(opsDir, "PART2_4_HUMAN_EVIDENCE_SPINE_AUDIT.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
fs.writeFileSync(path.join(opsDir, "PART2_4_HUMAN_EVIDENCE_SPINE_AUDIT.md"), `${[
  "# P2-P4 Human Evidence Spine Audit",
  "",
  `- pass: ${pass}`,
  `- status: \`${report.status}\``,
  `- source packet: \`${currentPacket.packet_fingerprint}\``,
  `- human evidence proven: ${report.human_evidence_proven}`,
  `- scorecard recompute allowed: ${report.scorecard_recompute_allowed}`,
  "- public/app/release GO: `false/false/false`",
  "",
  "| Check | Pass | Detail |",
  "| --- | --- | --- |",
  ...checks.map((check) => `| ${check.id} | ${check.pass} | ${check.detail} |`),
  "",
  "| Part | Audio (B/S/V) | Missing (B/S/V/SV) | Visual | Blind | Device modes | Accepted import |",
  "| --- | --- | --- | ---: | ---: | --- | --- |",
  ...partResults.map((part) => {
    const accepted = acceptedResults.find((result) => result.part_id === part.part_id);
    return `| ${part.part_id} | ${part.audio_rows} (${part.audio_rows_by_channel.bgm}/${part.audio_rows_by_channel.sfx}/${part.audio_rows_by_channel.voice}/${part.audio_rows_by_channel.scene_voice}) | ${part.missing_audio_rows_by_channel.bgm}/${part.missing_audio_rows_by_channel.sfx}/${part.missing_audio_rows_by_channel.voice}/${part.missing_audio_rows_by_channel.scene_voice} | ${part.visual_rows} | ${part.blind_sessions} | ${part.device_modes.join(", ")} | ${accepted?.valid ?? false} |`;
  }),
  ""
].join("\n")}\n`, "utf8");

console.log(`[part2-4-human-evidence-spine] pass=${pass} checks=${checks.filter((check) => check.pass).length}/${checks.length} humanEvidence=${allHumanEvidenceImported} releaseGo=false`);
if (!pass) process.exit(1);
