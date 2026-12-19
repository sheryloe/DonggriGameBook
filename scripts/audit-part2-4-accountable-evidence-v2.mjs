import fs from "node:fs";
import path from "node:path";
import {
  ACCOUNTABLE_EVIDENCE_SCHEMA,
  buildAccountableEvidenceTemplate,
  buildPartEvidenceContext,
  currentAcceptedEvidenceAudit
} from "./part2-4-accountable-evidence-v2.mjs";
import { PART_IDS, TOSS_DEVICE_CHECK_IDS } from "./part2-4-human-evidence.mjs";

const root = process.cwd();
const ops = path.join(root, "docs", "ops");
const kitPath = path.join(ops, "PART2_4_ACCOUNTABLE_EVIDENCE_V2_KIT.json");
const packagePath = path.join(root, "package.json");
const selfTest = process.argv.find((argument) => argument.startsWith("--self-test-")) ?? null;
const noWrite = process.argv.includes("--no-write");

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/u, ""));
}

function templatePath(partId) {
  return path.join(ops, `${partId.replace("P", "PART")}_ACCOUNTABLE_EVIDENCE_V2.template.json`);
}

function same(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

if (!fs.existsSync(kitPath)) throw new Error("Accountable evidence v2 kit missing; run its writer first");
const kit = readJson(kitPath);
const packageJson = readJson(packagePath);
const templates = Object.fromEntries(PART_IDS.map((partId) => [partId, readJson(templatePath(partId))]));

if (selfTest === "--self-test-false-human") {
  templates.P2.template_only = false;
  templates.P2.operator.real_person_confirmation = true;
}
if (selfTest === "--self-test-source-drift") templates.P3.source_binding.part_projection_sha256 = "f".repeat(64);
if (selfTest === "--self-test-drop-scene-voice") templates.P2.lanes.audio_listening.rows = templates.P2.lanes.audio_listening.rows.filter((row) => row.channel !== "scene_voice");
if (selfTest === "--self-test-forged-inherited") {
  const row = templates.P4.lanes.visual_review.rows.find((item) => item.inherited_exact_hash_approval);
  row.inherited_exact_hash_approval.sha256 = "e".repeat(64);
}
if (selfTest === "--self-test-false-go") kit.release_go_allowed = true;

const parts = PART_IDS.map((partId) => {
  const template = templates[partId];
  const current = buildAccountableEvidenceTemplate(partId, root, template.source_packet.generated_at);
  const audio = template.lanes?.audio_listening?.rows ?? [];
  const byChannel = Object.fromEntries(["bgm", "sfx", "voice", "scene_voice"].map((channel) => [channel, audio.filter((row) => row.channel === channel).length]));
  const visual = template.lanes?.visual_review?.rows ?? [];
  const inherited = visual.filter((row) => row.inherited_exact_hash_approval);
  const currentInherited = current.template.lanes.visual_review.rows.filter((row) => row.inherited_exact_hash_approval);
  const toss = template.lanes?.physical_device?.sessions?.find((row) => row.platform_mode === "toss_webview");
  const safeTemplate = template.schema === ACCOUNTABLE_EVIDENCE_SCHEMA
    && template.template_only === true
    && template.use_as_proof === false
    && template.attempt_complete === false
    && template.attempt_id === ""
    && template.release_go_allowed === false
    && template.operator?.real_person_confirmation === false
    && template.evidence_assets?.length === 0
    && template.record_outcome?.declared_status === "pending";
  return {
    part_id: partId,
    pass: safeTemplate
      && same(template.source_binding, current.context.source_binding)
      && audio.length === current.template.lanes.audio_listening.rows.length
      && audio.every((row, index) => row.asset_id === current.template.lanes.audio_listening.rows[index].asset_id
        && row.expected_sha256 === current.template.lanes.audio_listening.rows[index].expected_sha256)
      && visual.length === current.template.lanes.visual_review.rows.length
      && inherited.length === currentInherited.length
      && inherited.every((row, index) => same(row.inherited_exact_hash_approval, currentInherited[index].inherited_exact_hash_approval))
      && TOSS_DEVICE_CHECK_IDS.every((checkId) => toss?.checks?.some((check) => check.check_id === checkId)),
    safe_template: safeTemplate,
    source_binding_matches: same(template.source_binding, current.context.source_binding),
    audio_rows: audio.length,
    audio_rows_by_channel: byChannel,
    visual_rows: visual.length,
    inherited_exact_hash_visual_approvals: inherited.length,
    blind_sessions: template.lanes?.blind_playtest?.sessions?.length ?? 0,
    device_modes: (template.lanes?.physical_device?.sessions ?? []).map((row) => row.platform_mode),
    accepted_attempt: currentAcceptedEvidenceAudit(root, partId)
  };
});

const expectedCounts = {
  P2: { audio: 35, bgm: 7, sfx: 4, voice: 12, scene_voice: 12, visual: 29, inherited: 0 },
  P3: { audio: 20, bgm: 5, sfx: 4, voice: 11, scene_voice: 0, visual: 38, inherited: 0 },
  P4: { audio: 39, bgm: 12, sfx: 10, voice: 17, scene_voice: 0, visual: 45, inherited: 3 }
};
const countPass = parts.every((part) => {
  const expected = expectedCounts[part.part_id];
  return part.audio_rows === expected.audio
    && part.audio_rows_by_channel.bgm === expected.bgm
    && part.audio_rows_by_channel.sfx === expected.sfx
    && part.audio_rows_by_channel.voice === expected.voice
    && part.audio_rows_by_channel.scene_voice === expected.scene_voice
    && part.visual_rows === expected.visual
    && part.inherited_exact_hash_visual_approvals === expected.inherited;
});
const aliases = [
  "ops:part2-4:accountable-evidence-v2",
  "ops:part2-4:import-accountable-evidence",
  "qa:part2-4:accountable-evidence-v2",
  "qa:part2-4:accountable-evidence-v2-negative"
];
const checks = [
  { id: "ACCOUNTABLE-V2-001", pass: kit.schema === "donggrol.part_human_evidence_kit.v2" && kit.input_schema === ACCOUNTABLE_EVIDENCE_SCHEMA, detail: "kit and input schema are v2" },
  { id: "ACCOUNTABLE-V2-002", pass: parts.every((part) => part.pass), detail: "all templates match current Part-projected sources and remain non-proof templates" },
  { id: "ACCOUNTABLE-V2-003", pass: countPass, detail: "audio 94=P2 35/P3 20/P4 39 and visual 112=P2 29/P3 38/P4 45, including three APR-027 CH10 route results" },
  { id: "ACCOUNTABLE-V2-004", pass: parts.find((part) => part.part_id === "P4")?.inherited_exact_hash_visual_approvals === 3, detail: "only the three Wave 11 P4 exact-hash approvals are inherited" },
  { id: "ACCOUNTABLE-V2-005", pass: parts.every((part) => part.blind_sessions === 3 && same(part.device_modes, ["web_pwa", "toss_webview"])), detail: "three blind sessions plus both physical device modes per Part" },
  { id: "ACCOUNTABLE-V2-006", pass: aliases.every((key) => typeof packageJson.scripts?.[key] === "string"), detail: "writer, importer, audit, and negative aliases are registered" },
  { id: "ACCOUNTABLE-V2-007", pass: kit.human_evidence_proven === false && kit.scorecard_recompute_allowed === false && kit.release_go_allowed === false, detail: "template generation cannot create human proof, score uplift, or release GO" },
  { id: "ACCOUNTABLE-V2-008", pass: parts.every((part) => !part.accepted_attempt || part.accepted_attempt.audit.accepted_for_downstream_review === true), detail: "only current quality-passed versioned attempts can be selected" }
];
const pass = checks.every((check) => check.pass);

if (selfTest) {
  if (pass) {
    console.error(`[accountable-evidence-v2] negative mutation escaped: ${selfTest}`);
    process.exit(1);
  }
  console.log(`[accountable-evidence-v2] negative mutation detected: ${selfTest}`);
  process.exit(0);
}

const report = {
  schema: "donggrol.part_human_evidence_readiness_audit.v2",
  generated_at: new Date().toISOString(),
  pass,
  status: pass ? "operator_ready_real_human_evidence_pending" : "contract_failure",
  checks,
  parts: parts.map((part) => ({ ...part, accepted_attempt: part.accepted_attempt ? {
    path: path.relative(root, part.accepted_attempt.auditPath).replaceAll(path.sep, "/"),
    input_sha256: part.accepted_attempt.audit.input_sha256
  } : null })),
  human_evidence_proven: parts.every((part) => Boolean(part.accepted_attempt)),
  scorecard_recompute_allowed: parts.every((part) => Boolean(part.accepted_attempt)),
  public_go_allowed: false,
  app_go_allowed: false,
  release_go_allowed: false
};
if (!noWrite) {
  fs.writeFileSync(path.join(ops, "PART2_4_ACCOUNTABLE_EVIDENCE_V2_AUDIT.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
  fs.writeFileSync(path.join(ops, "PART2_4_ACCOUNTABLE_EVIDENCE_V2_AUDIT.md"), `${[
  "# P2-P4 Accountable Evidence v2 Audit",
  "",
  `- pass: ${pass}`,
  `- status: \`${report.status}\``,
  `- 실제 사람 증거 완료: ${report.human_evidence_proven}`,
  "- release GO: `false`",
  "",
  "| Check | Pass | Detail |",
  "| --- | --- | --- |",
  ...checks.map((check) => `| ${check.id} | ${check.pass} | ${check.detail} |`),
  ""
].join("\n")}\n`, "utf8");
}
console.log(`[accountable-evidence-v2] pass=${pass} checks=${checks.filter((check) => check.pass).length}/${checks.length} accepted=${parts.filter((part) => part.accepted_attempt).length}/3 releaseGo=false`);
if (!pass) process.exit(1);
