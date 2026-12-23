import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const OPS = path.join(ROOT, "docs", "ops");
const SCORECARD_PATH = path.join(OPS, "PART1_4_950_SCORECARD_AUDIT.json");
const CURRENT_PRODUCT_PATH = path.join(OPS, "PART2_4_CURRENT_PRODUCT_SCORE_AUDIT.json");
const AUDIO_RUNTIME_PATH = path.join(OPS, "PART2_4_AUDIO_RUNTIME_AUDIT.json");
const HUMAN_EVIDENCE_SPINE_PATH = path.join(OPS, "PART2_4_HUMAN_EVIDENCE_SPINE_AUDIT.json");
const FULL_CAMPAIGN_PATH = path.join(OPS, "PART1_4_FULL_CAMPAIGN_REGRESSION.json");
const SCORE_GAP_PATH = path.join(OPS, "PART1_4_SCORE_GAP_MATRIX.json");
const CHOICE_HORIZON_PATH = path.join(OPS, "PART2_4_CHOICE_CONSEQUENCE_HORIZON.json");
const BGM_BATCH_KIT_PATH = path.join(OPS, "PART2_4_GEMINI_BGM_BATCH_KIT.json");
const P2_RETENTION_PATH = path.join(OPS, "PART2_FIRST_TEN_MINUTE_RETENTION_AUDIT.json");
const P3_INVESTIGATION_PATH = path.join(OPS, "PART3_FIRST_TEN_MINUTE_INVESTIGATION_AUDIT.json");
const OUT_JSON = path.join(OPS, "PART1_4_QA_SPINE_AUDIT.json");
const OUT_MD = path.join(OPS, "PART1_4_QA_SPINE_AUDIT.md");

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/u, ""));
}

function check(id, pass, detail) {
  return { id, pass: Boolean(pass), detail };
}

const scorecard = readJson(SCORECARD_PATH);
const currentProduct = readJson(CURRENT_PRODUCT_PATH);
const audioRuntime = readJson(AUDIO_RUNTIME_PATH);
const humanEvidenceSpine = readJson(HUMAN_EVIDENCE_SPINE_PATH);
const fullCampaign = readJson(FULL_CAMPAIGN_PATH);
const scoreGap = readJson(SCORE_GAP_PATH);
const choiceHorizon = readJson(CHOICE_HORIZON_PATH);
const bgmBatchKit = readJson(BGM_BATCH_KIT_PATH);
const p2Retention = readJson(P2_RETENTION_PATH);
const p3Investigation = readJson(P3_INVESTIGATION_PATH);
const scorecardRaw = fs.readFileSync(SCORECARD_PATH, "utf8").replace(/^\uFEFF/u, "");
const scorecardSha256 = crypto.createHash("sha256").update(scorecardRaw).digest("hex");
const currentProductRaw = fs.readFileSync(CURRENT_PRODUCT_PATH, "utf8").replace(/^\uFEFF/u, "");
const currentProductSha256 = crypto.createHash("sha256").update(currentProductRaw).digest("hex");
const parts = new Map((scorecard.parts ?? []).map((part) => [part.part_id, part]));
const currentProductParts = new Map((currentProduct.parts ?? []).map((part) => [part.part_id, part]));
const checks = [
  check("SPINE-001", scorecard.pass === true && parts.size === 4, `parts=${parts.size}, scorecardPass=${scorecard.pass}`),
  check("SPINE-002", [...parts.values()].every((part) => part.item_count === 20), "all Parts expose exactly 20 items"),
  check("SPINE-003", [...parts.values()].every((part) => part.facts.chapters === 5 && part.facts.bosses === 5), "each Part has five chapters and five bosses"),
  check("SPINE-004", [...parts.values()].every((part) => part.facts.production_build_present), "P1-P4 production build outputs exist"),
  check("SPINE-005", [...parts.values()].every((part) => part.facts.korean_integrity_pass), "P1-P4 Korean integrity audit passes"),
  check("SPINE-006", ["P2", "P3", "P4"].every((id) => {
    const part = parts.get(id);
    return part.release_evidence_score === 0;
  }) && audioRuntime.pass === true
    && audioRuntime.contract_integrity_ready === true
    && audioRuntime.required_files?.bgm === 24
    && audioRuntime.required_files?.sfx === 18
    && audioRuntime.required_files?.voice === 40
    && audioRuntime.required_files?.scene_voice === 12
    && audioRuntime.present_files?.bgm === 0
    && audioRuntime.present_files?.sfx === 18
    && audioRuntime.present_files?.voice === 6
    && audioRuntime.present_files?.scene_voice === 0
    && audioRuntime.generation_complete === false
    && audioRuntime.human_listening_proven === false && audioRuntime.release_go_allowed === false,
  "audio v3 contract is intact while partial technical generation cannot contribute human-listening or release evidence"),
  check("SPINE-007", [...parts.values()].every((part) => !part.public_go_allowed && !part.app_go_allowed && !part.release_go_allowed), "all current Parts remain NO-GO"),
  check("SPINE-008", parts.get("P1")?.pending_item_ids?.join(",") === "950-05,950-14,950-17,950-20", `P1 pending=${parts.get("P1")?.pending_item_ids?.join(",")}`),
  check("SPINE-009", ["P2", "P3", "P4"].every((id) => parts.get(id)?.score_source === "implementation_backed_candidate_v1"
    && parts.get(id)?.candidate_source_sha256 === currentProductSha256),
  "P2-P4 candidate estimates are imported from the current hashed product audit"),
  check("SPINE-010", [...parts.values()].every((part) => part.release_evidence_score < 950 || part.all_items_48_plus_proven), "no score-only completion claim"),
  check("SPINE-011", humanEvidenceSpine.pass === true && humanEvidenceSpine.human_evidence_proven === false && humanEvidenceSpine.release_go_allowed === false,
    "P2-P4 guarded importers are ready while human evidence and release GO remain false"),
  check("SPINE-012", fullCampaign.pass === true && fullCampaign.automatic_campaign_regression_proven === true
    && fullCampaign.human_long_session_proven === false && fullCampaign.physical_device_proven === false
    && fullCampaign.campaign_970_proven === false && fullCampaign.release_go_allowed === false,
  "CH01-CH20 automatic regression passes without fabricating long-session, device, 970, or GO proof"),
  check("SPINE-013", scoreGap.totals?.items === 80 && scoreGap.source_sha256 === scorecardSha256
    && scoreGap.score_mutation_performed === false && scoreGap.release_go_allowed === false,
  "80-item gap matrix is current, read-only, and cannot assert GO"),
  check("SPINE-014", choiceHorizon.pass === true && choiceHorizon.automatic_choice_contract_proven === true
    && choiceHorizon.visible_choice_receipt_proven === true
    && choiceHorizon.visible_decision_ledger_proven === true
    && choiceHorizon.bounded_state_signature_persistence_proven === true
    && choiceHorizon.felt_agency_proven === false && choiceHorizon.fairness_proven === false
    && choiceHorizon.narrative_branching_proven === false
    && choiceHorizon.release_go_allowed === false,
  "choice state persists and immediate plus boss/result decision feedback is visible without claiming narrative branching, agency, or fairness"),
  check("SPINE-015", bgmBatchKit.track_count === 24 && bgmBatchKit.part_counts?.P2 === 7
    && bgmBatchKit.part_counts?.P3 === 5 && bgmBatchKit.part_counts?.P4 === 12
    && bgmBatchKit.human_listening_proven === false && bgmBatchKit.release_go_allowed === false,
  "24-track Gemini production kit is complete without claiming listening or release proof"),
  check("SPINE-016", currentProduct.pass === true && currentProductParts.size === 3
    && ["P2", "P3", "P4"].every((id) => {
      const candidate = currentProductParts.get(id);
      const canonical = parts.get(id);
      return candidate?.item_count === 20
        && candidate?.candidate_product_score === canonical?.candidate_product_score
        && candidate?.release_evidence_score === 0
        && candidate?.items_floor_proven === 0
        && candidate?.items?.every((item) => item.floor_proven === false && item.release_score_contribution === 0);
    })
    && currentProduct.human_listening_proven === false
    && currentProduct.physical_device_proven === false
    && currentProduct.release_go_allowed === false,
  "evidence-capped candidate scores remain separate from human proof, floor proof, release points, and GO")
  ,
  check("SPINE-017", p2Retention.pass === true
    && p2Retention.first_30_second_structure_proven === true
    && p2Retention.first_three_minute_divergence_proven === true
    && p2Retention.blind_retention_proven === false
    && p2Retention.felt_agency_proven === false
    && p2Retention.fairness_proven === false
    && p2Retention.release_go_allowed === false,
  "P2 early pressure, three distinct callbacks, and three route anchors are automatic structure only; human retention, agency, fairness, and GO remain open")
  ,
  check("SPINE-018", p3Investigation.pass === true
    && p3Investigation.first_30_second_structure_proven === true
    && p3Investigation.first_three_minute_divergence_proven === true
    && p3Investigation.blind_retention_proven === false
    && p3Investigation.felt_agency_proven === false
    && p3Investigation.fairness_proven === false
    && p3Investigation.physical_device_proven === false
    && p3Investigation.release_go_allowed === false,
  "P3 investigation, distinct callbacks, case integrity, and anchor findings are automatic structure only; human retention, agency, fairness, device proof, and GO remain open")
];

const report = {
  schema: "donggrol.part1_4.qa_spine_audit.v6",
  generated_at: new Date().toISOString(),
  pass: checks.every((entry) => entry.pass),
  status: checks.every((entry) => entry.pass) ? "qa_spine_ready_release_blocked" : "qa_spine_failure",
  public_go_allowed: false,
  app_go_allowed: false,
  release_go_allowed: false,
  checks,
  next_safe_actions: [
    "Close P1 BGM human listening evidence without autofill.",
    "After BGM closeout, close P1 TTS and physical Mobile/Toss evidence.",
    "Produce and human-review all 24 P2-P4 BGM tracks before audio score uplift.",
    "Run three blind playtests and Web/PWA plus Toss physical-device sessions for each P2-P4 Part.",
    "Run one human CH01-CH20 long session after all Part evidence packets are accepted."
  ]
};

fs.mkdirSync(OPS, { recursive: true });
fs.writeFileSync(OUT_JSON, `${JSON.stringify(report, null, 2)}\n`, "utf8");
const lines = ["# Part 1-4 QA Spine Audit", "", `- pass: ${report.pass}`, `- status: ${report.status}`, "- public/app/release GO: false", "", "| Check | Pass | Detail |", "| --- | --- | --- |", ...checks.map((entry) => `| ${entry.id} | ${entry.pass} | ${entry.detail} |`), ""];
fs.writeFileSync(OUT_MD, `${lines.join("\n")}\n`, "utf8");
console.log(`[part1-4-qa-spine] pass=${report.pass} checks=${checks.filter((entry) => entry.pass).length}/${checks.length}`);
if (!report.pass) process.exit(1);
