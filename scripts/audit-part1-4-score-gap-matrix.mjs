import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const scorecardPath = path.join(root, "docs", "ops", "PART1_4_950_SCORECARD_AUDIT.json");
const outJson = path.join(root, "docs", "ops", "PART1_4_SCORE_GAP_MATRIX.json");
const outMd = path.join(root, "docs", "ops", "PART1_4_SCORE_GAP_MATRIX.md");

const laneByItem = {
  "950-01": "blind_play_and_hook",
  "950-02": "blind_play_and_retention",
  "950-03": "choice_readability",
  "950-04": "choice_consequence_and_blind_play",
  "950-05": "fairness_and_player_trust",
  "950-06": "chapter_variety",
  "950-07": "boss_and_climax",
  "950-08": "atmosphere",
  "950-09": "npc_voice",
  "950-10": "replay_and_endings",
  "950-11": "human_bgm_listening",
  "950-12": "human_bgm_listening",
  "950-13": "human_sfx_listening",
  "950-14": "human_tts_listening",
  "950-15": "audio_controls",
  "950-16": "mobile_visual_review",
  "950-17": "physical_toss_back",
  "950-18": "physical_background_lifecycle",
  "950-19": "save_restore",
  "950-20": "release_evidence"
};

const automaticLeverageIds = new Set([
  "950-01",
  "950-02",
  "950-03",
  "950-04",
  "950-06",
  "950-07",
  "950-08",
  "950-09",
  "950-10",
  "950-15",
  "950-16",
  "950-18",
  "950-19"
]);

function sha256(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

const raw = fs.readFileSync(scorecardPath, "utf8").replace(/^\uFEFF/u, "");
const scorecard = JSON.parse(raw);
const expectedParts = ["P1", "P2", "P3", "P4"];
const partsById = new Map((scorecard.parts ?? []).map((part) => [part.part_id, part]));

const parts = expectedParts.map((partId) => {
  const source = partsById.get(partId);
  if (!source) throw new Error(`Missing ${partId} in canonical scorecard`);
  if ((source.items ?? []).length !== 20) throw new Error(`${partId} must contain exactly 20 score items`);

  const items = source.items.map((item) => ({
    id: item.id,
    title: item.title,
    current_score: item.score,
    floor: 48,
    product_gap_to_floor: Math.max(0, 48 - Number(item.score ?? 0)),
    floor_proven: Boolean(item.floor_proven),
    proof_gap: item.floor_proven ? 0 : 48,
    status: item.status,
    evidence_lane: laneByItem[item.id] ?? "unclassified",
    automatic_leverage_available: automaticLeverageIds.has(item.id),
    human_or_physical_gate_still_required: !item.floor_proven
  }));

  return {
    part_id: partId,
    candidate_product_score: source.candidate_product_score,
    provisional_evidence_score: source.provisional_evidence_score,
    release_evidence_score: source.release_evidence_score,
    release_gap_to_950: Math.max(0, 950 - Number(source.release_evidence_score ?? 0)),
    items_floor_proven: items.filter((item) => item.floor_proven).length,
    items_below_product_floor: items.filter((item) => item.current_score < 48).length,
    open_item_ids: items.filter((item) => !item.floor_proven).map((item) => item.id),
    automatic_leverage_item_ids: items
      .filter((item) => !item.floor_proven && item.automatic_leverage_available)
      .map((item) => item.id),
    items
  };
});

const report = {
  schema: "donggrol.part1_4.score_gap_matrix.v1",
  generated_at: new Date().toISOString(),
  source: "docs/ops/PART1_4_950_SCORECARD_AUDIT.json",
  source_sha256: sha256(raw),
  score_mutation_performed: false,
  completion_contract: {
    per_part_score: 950,
    per_item_floor: 48,
    full_campaign_score: 970
  },
  totals: {
    items: parts.reduce((sum, part) => sum + part.items.length, 0),
    items_floor_proven: parts.reduce((sum, part) => sum + part.items_floor_proven, 0),
    open_items: parts.reduce((sum, part) => sum + part.open_item_ids.length, 0),
    parts_at_release_target: parts.filter((part) => part.release_evidence_score >= 950 && part.items_floor_proven === 20).length
  },
  parts,
  release_go_allowed: false
};

fs.writeFileSync(outJson, `${JSON.stringify(report, null, 2)}\n`, "utf8");

const lines = [
  "# P1-P4 950 Score Gap Matrix",
  "",
  `- source sha256: \`${report.source_sha256}\``,
  `- floor proven: ${report.totals.items_floor_proven}/${report.totals.items}`,
  `- score mutation performed: ${report.score_mutation_performed}`,
  `- release GO: ${report.release_go_allowed}`,
  "",
  "| Part | Candidate | Provisional | Release evidence | Proven items | Product-floor gaps | Gap to 950 |",
  "| --- | ---: | ---: | ---: | ---: | ---: | ---: |",
  ...parts.map(
    (part) =>
      `| ${part.part_id} | ${part.candidate_product_score} | ${part.provisional_evidence_score} | ${part.release_evidence_score} | ${part.items_floor_proven}/20 | ${part.items_below_product_floor} | ${part.release_gap_to_950} |`
  ),
  "",
  "## Open Items",
  "",
  ...parts.flatMap((part) => [
    `### ${part.part_id}`,
    "",
    "| Item | Current | Product gap | Lane | Automatic leverage |",
    "| --- | ---: | ---: | --- | --- |",
    ...part.items
      .filter((item) => !item.floor_proven)
      .map(
        (item) =>
          `| ${item.id} ${item.title} | ${item.current_score}/50 | ${item.product_gap_to_floor} | ${item.evidence_lane} | ${item.automatic_leverage_available} |`
      ),
    ""
  ])
];

fs.writeFileSync(outMd, `${lines.join("\n")}\n`, "utf8");
console.log(
  `[score-gap-matrix] items=${report.totals.items} proven=${report.totals.items_floor_proven} open=${report.totals.open_items} scoreMutation=${report.score_mutation_performed}`
);
