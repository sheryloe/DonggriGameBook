import assert from "node:assert/strict";
import {
  P1_HANDOFF_FLAG_KEYS,
  P1_RELATION_AXES,
  clampRelationshipValue,
  getCarryLedgerEntries,
  getRelationshipEntries,
  relationshipTier,
} from "../apps/part1/src/utils/relationshipLedger";

assert.equal(P1_RELATION_AXES.length, 13);
assert.equal(new Set(P1_RELATION_AXES.map((axis) => axis.key)).size, 13);
assert.equal(P1_RELATION_AXES.filter((axis) => axis.kind === "trust").length, 7);
assert.equal(P1_RELATION_AXES.filter((axis) => axis.kind === "reputation").length, 6);
assert.equal(P1_HANDOFF_FLAG_KEYS.length, 12);
assert.equal(new Set(P1_HANDOFF_FLAG_KEYS).size, 12);

assert.deepEqual(relationshipTier("trust", -3), { status: "파탄", tone: "hostile" });
assert.deepEqual(relationshipTier("trust", -2), { status: "경계", tone: "hostile" });
assert.deepEqual(relationshipTier("trust", -1), { status: "유보", tone: "hostile" });
assert.deepEqual(relationshipTier("trust", 0), { status: "중립", tone: "neutral" });
assert.deepEqual(relationshipTier("trust", 1), { status: "협력", tone: "forming" });
assert.deepEqual(relationshipTier("trust", 2), { status: "신뢰", tone: "cooperative" });
assert.deepEqual(relationshipTier("trust", 3), { status: "동맹", tone: "allied" });
assert.deepEqual(relationshipTier("reputation", -1), { status: "배척", tone: "hostile" });
assert.deepEqual(relationshipTier("reputation", 0), { status: "미확인", tone: "neutral" });
assert.deepEqual(relationshipTier("reputation", 2), { status: "인지", tone: "forming" });
assert.deepEqual(relationshipTier("reputation", 3), { status: "협조", tone: "cooperative" });
assert.deepEqual(relationshipTier("reputation", 6), { status: "신뢰", tone: "allied" });
assert.deepEqual(relationshipTier("reputation", 9), { status: "연대", tone: "allied" });
assert.equal(clampRelationshipValue("trust.npc_yoon_haein", 99), 3);
assert.equal(clampRelationshipValue("reputation.record_bureau", 99), 9);

assert.equal(getRelationshipEntries({}, "CH01").length, 3); // 2026-09-15 (A-21): 정노아 introduced in CH01 like the registry/data
assert.equal(getRelationshipEntries({}, "CH05").length, 13);
assert.equal(getRelationshipEntries({ "trust.npc_kim_ara": 1 }, "CH01").some((entry) => entry.key === "trust.npc_kim_ara"), false);

const flags: Record<string, boolean> = {
  rescued_writer: true,
  baek_dohyeong_network_disabled: true,
  baek_dohyeong_resolved_p1: true,
  baek_dohyeong_detained: true,
  baek_ledger_seized: true,
  p2_selection_prefix_clue: true,
  part1_evidence_ch01: true,
  part1_evidence_ch02: true,
  part1_evidence_ch03: true,
  part1_evidence_ch04: true,
  part1_hidden_evidence_ch05: true,
  ch05_kim_ara_alive: true,
};
const carry = getCarryLedgerEntries(flags, "CH05");
assert.equal(carry.length, 6);
assert.equal(carry.find((row) => row.id === "writer")?.status, "구조");
assert.equal(carry.find((row) => row.id === "baek")?.status, "구금");
assert.equal(carry.find((row) => row.id === "baek-evidence")?.status, "장부 압수");
assert.equal(carry.find((row) => row.id === "evidence-chain")?.status, "4/4");
assert.equal(carry.find((row) => row.id === "hidden-evidence")?.status, "확보");
assert.equal(carry.find((row) => row.id === "kim-ara")?.status, "생존 확인");

const unknown = getCarryLedgerEntries({}, "CH05");
assert.equal(unknown.find((row) => row.id === "kim-ara")?.status, "확인 전");
assert.match(unknown.find((row) => row.id === "hidden-evidence")?.detail ?? "", /추측하지 않습니다/u);

process.stdout.write("[part1-relation-ledger-contract] PASS axes=13 trust=7 reputation=6 carry=12 unknown=honest\n");
