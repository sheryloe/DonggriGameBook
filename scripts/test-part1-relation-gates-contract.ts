import assert from "node:assert/strict";
import { checkConditions, describeCondition } from "../apps/part1/src/engine/conditions";
import {
  clampRelationshipValue,
  getRelationshipEntries,
  isRelationshipEffectOp,
  relationshipTier,
} from "../apps/part1/src/utils/relationshipLedger";

assert.equal(clampRelationshipValue("trust.npc_yoon_haein", 99), 3);
assert.equal(clampRelationshipValue("trust.npc_yoon_haein", -99), -3);
assert.equal(clampRelationshipValue("reputation.record_bureau", 99), 9);
assert.equal(clampRelationshipValue("reputation.record_bureau", -99), -3);
assert.equal(isRelationshipEffectOp("add_trust"), true);
assert.equal(isRelationshipEffectOp("add_reputation"), true);
assert.equal(isRelationshipEffectOp("add_stat"), false);
assert.deepEqual(relationshipTier("trust", 2), { status: "신뢰", tone: "cooperative" });
assert.deepEqual(relationshipTier("trust", 3), { status: "동맹", tone: "allied" });
assert.deepEqual(relationshipTier("reputation", 3), { status: "협조", tone: "cooperative" });
assert.deepEqual(relationshipTier("reputation", 9), { status: "연대", tone: "allied" });

assert.equal(getRelationshipEntries({ "trust.npc_han_somyeong": 3 }, "CH01").some((entry) => entry.key === "trust.npc_han_somyeong"), false);
assert.equal(getRelationshipEntries({ "trust.npc_han_somyeong": 3 }, "CH04").some((entry) => entry.key === "trust.npc_han_somyeong"), true);

const base = { flags: {}, inventory: [] as Array<{ item_id: string; quantity: number }> };
assert.equal(checkConditions(["trust.npc_yoon_haein>=2"], { ...base, stats: { "trust.npc_yoon_haein": 1 } }), false);
assert.equal(checkConditions(["trust.npc_yoon_haein>=2"], { ...base, stats: { "trust.npc_yoon_haein": 2 } }), true);
assert.equal(checkConditions(["infection<99", "trust.npc_kim_ara>=2", "reputation.record_bureau>=3"], { ...base, stats: { infection: 98, "trust.npc_kim_ara": 2, "reputation.record_bureau": 3 } }), true);
assert.equal(checkConditions(["infection<99", "trust.npc_kim_ara>=2", "reputation.record_bureau>=3"], { ...base, stats: { infection: 98, "trust.npc_kim_ara": 1, "reputation.record_bureau": 3 } }), false);
assert.equal(describeCondition("trust.npc_kim_ara>=2"), "김아라 신뢰 2 이상");
assert.equal(describeCondition("reputation.record_bureau>=3"), "기록국 평판 3 이상");

process.stdout.write("[part1-relation-gates-contract] PASS clamp=trust[-3,3]/rep[-3,9] preintro=hidden gates=thresholded copy=named\n");
