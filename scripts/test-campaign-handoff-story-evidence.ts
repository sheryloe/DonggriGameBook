import assert from "node:assert/strict";

import {
  applyCampaignHandoffRecord,
  createCampaignLineageSnapshot
} from "../packages/app-runtime/src/services/campaignHandoff";
import { migrateLegacyCampaignSave } from "../packages/app-runtime/src/services/campaignSaveV2";

const flags = {
  p1_blockade_bureau_named: true,
  ch05_core_preserved: true,
  ch05_core_damaged: false
};
const lineage = createCampaignLineageSnapshot({
  sourcePartId: "P1",
  endingId: "P1_END_MIRROR_WITNESS",
  carryoverKeys: [],
  stats: {},
  flags,
  createdAt: "2026-09-05T00:00:00.000Z"
});

assert.equal(lineage.flags.p1_blockade_bureau_named, true);
assert.equal(lineage.flags.ch05_core_preserved, true);
assert.equal(lineage.flags.ch05_core_damaged, false);

const runtime = {
  stats: {},
  flags: {},
  inventory: { quantities: {}, equipped: {}, carry_weight_modifier: 0 }
} as any;
const record = {
  schema: "donggrol.campaign_handoff.v1",
  record_id: "story-evidence-fixture",
  source_part_id: "P1",
  source_chapter_id: "CH05",
  target_part_id: "P2",
  target_chapter_id: "CH06",
  ending_id: "P1_END_MIRROR_WITNESS",
  carryover_keys: [],
  stats: lineage.stats,
  flags: lineage.flags,
  inventory: { itm_counterfeit_quarantine_pass: 1 },
  part1_carry_flags: null,
  campaign_lineage: lineage,
  created_at: "2026-09-05T00:00:00.000Z"
} as any;

const applied = applyCampaignHandoffRecord(runtime, "P2", record);
assert.equal(applied.flags.p1_blockade_bureau_named, true);
assert.equal(applied.flags.ch05_core_preserved, true);
assert.equal(applied.flags.ch05_core_damaged, false);
assert.equal(applied.inventory.quantities.itm_counterfeit_quarantine_pass, 1);
assert.strictEqual(applyCampaignHandoffRecord(applied, "P2", record), applied);

const migrated = migrateLegacyCampaignSave({
  getItem(key: string) {
    return key === "donggrol:campaign-handoff:v1" ? JSON.stringify(record) : null;
  }
}, "2026-09-05T00:00:00.000Z");
assert.ok(migrated);
assert.equal(migrated.lineage.flags.p1_blockade_bureau_named, true);
assert.equal(migrated.lineage.flags.ch05_core_preserved, true);
assert.equal(migrated.lineage.flags.ch05_core_damaged, false);

console.log(JSON.stringify({
  pass: true,
  carried_flags: Object.keys(flags),
  carried_inventory: ["itm_counterfeit_quarantine_pass"],
  repeated_record_idempotent: true,
  campaign_save_v2_migration: true
}));
