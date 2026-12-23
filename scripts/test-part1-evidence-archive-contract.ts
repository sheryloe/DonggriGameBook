import assert from "node:assert/strict";
import { EVIDENCE_ARCHIVE_AUTHORITY, markEvidenceArchiveRead, migrateHeldEvidenceArchive, normalizeEvidenceArchive, recordEvidenceAcquisition } from "../apps/part1/src/utils/evidenceArchive";

const source = EVIDENCE_ARCHIVE_AUTHORITY[0].sources[0];
let archive = recordEvidenceAcquisition({}, "itm_arkp_access_key", 1, source, 9);
assert.deepEqual(Object.keys(archive), ["itm_arkp_access_key"]);
assert.equal(archive.itm_arkp_access_key.read, false);
assert.equal(archive.itm_arkp_access_key.firstDiscoveredChapterId, "CH05");
archive = recordEvidenceAcquisition(archive, "itm_arkp_access_key", 1, source, 10);
assert.equal(archive.itm_arkp_access_key.quantityAcquired, 2);
assert.equal(archive.itm_arkp_access_key.sources.length, 1);
archive = markEvidenceArchiveRead(archive, "itm_arkp_access_key");
assert.equal(archive.itm_arkp_access_key.read, true);
assert.strictEqual(markEvidenceArchiveRead(archive, "undiscovered"), archive);
assert.strictEqual(recordEvidenceAcquisition(archive, "itm_not_archive", 1, source, 10), archive);
assert.strictEqual(recordEvidenceAcquisition(archive, "itm_arkp_access_key", 1, { ...source, choiceId: "wrong" }, 10), archive);
assert.strictEqual(recordEvidenceAcquisition(archive, "itm_arkp_access_key", Number.POSITIVE_INFINITY, source, 10), archive);

const migrated = migrateHeldEvidenceArchive([{ item_id: "itm_broadcast_log", quantity: 1 }, { item_id: "itm_ration_bar", quantity: 3 }], 4);
assert.deepEqual(Object.keys(migrated), ["itm_broadcast_log"]);
assert.equal(migrated.itm_broadcast_log.sources[0].effectPath, "legacy_inventory_migration");
assert.equal(migrated.itm_broadcast_log.read, false);

const normalized = normalizeEvidenceArchive({
  itm_broadcast_log: migrated.itm_broadcast_log,
  unknown: { itemId: "unknown", quantityAcquired: 1, sources: [source], read: false },
  itm_data_key_fragment: { itemId: "wrong", quantityAcquired: 1, sources: [], read: true },
  itm_arkp_access_key: { itemId: "itm_arkp_access_key", quantityAcquired: Number.POSITIVE_INFINITY, sources: [source], read: false },
});
assert.deepEqual(Object.keys(normalized), ["itm_broadcast_log"]);
assert.equal(EVIDENCE_ARCHIVE_AUTHORITY.length, 12);
assert.equal(EVIDENCE_ARCHIVE_AUTHORITY.reduce((sum, entry) => sum + entry.objectiveIds.length, 0), 9);
assert.deepEqual(EVIDENCE_ARCHIVE_AUTHORITY.filter((entry) => entry.objectiveIds.length === 0).map((entry) => entry.itemId).sort(), ["itm_counterfeit_quarantine_pass", "itm_data_key_fragment", "itm_news_opening_tape"]);
assert.deepEqual(EVIDENCE_ARCHIVE_AUTHORITY.find((entry) => entry.itemId === "itm_news_opening_tape")?.questTrackIds, ["qt_ch01_side_access"]);
assert.deepEqual(EVIDENCE_ARCHIVE_AUTHORITY.find((entry) => entry.itemId === "itm_counterfeit_quarantine_pass")?.questTrackIds, []);
assert.deepEqual(EVIDENCE_ARCHIVE_AUTHORITY.find((entry) => entry.itemId === "itm_data_key_fragment")?.questTrackIds, []);

console.log(JSON.stringify({ schema: "donggrol.p1_evidence_archive_contract.v1", pass: true, positive_cases: 9, negative_cases: 10, archive_count: EVIDENCE_ARCHIVE_AUTHORITY.length }, null, 2));
