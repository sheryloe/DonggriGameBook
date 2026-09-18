import assert from "node:assert/strict";
import {
  createCampaignLineageSnapshot,
  derivePart1CampaignAxes,
  hasCompletePart1Evidence,
  part1CampaignAxisStats,
  PART1_CAMPAIGN_AXIS_STAT_KEYS
} from "../packages/app-runtime/src/services/campaignHandoff";

const completeFlags = {
  part1_evidence_ch01: true,
  part1_evidence_ch02: true,
  part1_evidence_ch03: true,
  part1_evidence_ch04: true,
  part1_evidence_bundle_complete: true,
  part1_hidden_evidence_ch05: true,
  ch05_kim_ara_alive: true,
  rescued_writer: true,
  left_writer: false,
  baek_ledger_seized: true,
  p2_selection_prefix_clue: true,
  ch05_data_first: false
};

assert.equal(hasCompletePart1Evidence(completeFlags), true);
assert.equal(hasCompletePart1Evidence({ ...completeFlags, part1_evidence_ch03: false }), false);

const axes = derivePart1CampaignAxes({
  "route.truth": "truth",
  "route.truth_score": 11,
  "route.compassion": "rescue",
  "route.compassion_score": 5,
  "route.control": "bypass",
  "route.control_score": 0,
  "route.underworld": "forge",
  "route.strain": 77
}, completeFlags);

assert.deepEqual(axes, { record: 3, rescue: 3, order: 0, debt: 4 });
const axisStats = part1CampaignAxisStats(axes);
assert.deepEqual(Object.keys(axisStats), [...PART1_CAMPAIGN_AXIS_STAT_KEYS]);
assert.equal(axisStats["campaign.P1.axis.record"], 3);
assert.equal(axisStats["campaign.P1.axis.debt"], 4);

const orderedAxes = derivePart1CampaignAxes({
  "route.truth": "silence",
  "route.truth_score": 0,
  "route.compassion": "leave",
  "route.compassion_score": 0,
  "route.control": "lock",
  "route.control_score": 8,
  "route.underworld": "trade",
  "route.strain": 25
}, {
  ...completeFlags,
  rescued_writer: false,
  left_writer: true,
  baek_ledger_seized: false,
  p2_selection_prefix_clue: false,
  ch05_data_first: true
});
assert.deepEqual(orderedAxes, { record: 1, rescue: 1, order: 3, debt: 2 });

const lineage = createCampaignLineageSnapshot({
  previous: null,
  sourcePartId: "P1",
  endingId: "P1_END_MIRROR_WITNESS",
  carryoverKeys: [...PART1_CAMPAIGN_AXIS_STAT_KEYS],
  stats: axisStats,
  flags: completeFlags,
  createdAt: "2026-08-14T00:00:00.000Z"
});
for (const key of PART1_CAMPAIGN_AXIS_STAT_KEYS) assert.equal(lineage.stats[key], axisStats[key]);

const forwarded = createCampaignLineageSnapshot({
  previous: lineage,
  sourcePartId: "P2",
  endingId: "P2_END_WITNESS_FERRY",
  carryoverKeys: [],
  stats: {},
  flags: {},
  createdAt: "2026-08-14T01:00:00.000Z"
});
for (const key of PART1_CAMPAIGN_AXIS_STAT_KEYS) assert.equal(forwarded.stats[key], axisStats[key]);

console.log("[part1-campaign-axes] PASS evidence=4/4 axes=record/rescue/order/debt immutable-through-P2");
