import assert from "node:assert/strict";
import { PART1_REPLAY_DISCOVERY_STORAGE_KEY, readPart1ReplayDiscoveries, recordPart1ReplayDiscovery } from "../apps/part1/src/utils/replayDiscovery";

class MemoryStorage {
  value = new Map<string, string>();
  getItem(key: string) { return this.value.get(key) ?? null; }
  setItem(key: string, value: string) { this.value.set(key, value); }
}

const storage = new MemoryStorage();
assert.deepEqual(readPart1ReplayDiscoveries(storage), []);
assert.equal(recordPart1ReplayDiscovery({ endingId: "P1_END_MIRROR_WITNESS", title: "거울의 증언", clue: "누가 우회 회선의 값을 치를 것인가.", receiptFingerprint: "fnv1a32:mirror" }, storage), true);
assert.equal(recordPart1ReplayDiscovery({ endingId: "P1_END_MIRROR_WITNESS", title: "거울의 증언", clue: "바뀐 단서 한 줄만 남긴다.", receiptFingerprint: "fnv1a32:mirror2" }, storage), true);
assert.equal(recordPart1ReplayDiscovery({ endingId: "P1_END_SIGNAL_KEEPERS", title: "신호 수호자", clue: "선별 권한은 누구에게 남는가.", receiptFingerprint: "fnv1a32:signal" }, storage), true);
const rows = readPart1ReplayDiscoveries(storage);
assert.equal(rows.length, 2);
assert.deepEqual(rows.map((row) => row.endingId), ["P1_END_MIRROR_WITNESS", "P1_END_SIGNAL_KEEPERS"]);
assert.equal(rows[0].clue, "바뀐 단서 한 줄만 남긴다.");
assert.equal(Object.keys(rows[0]).some((key) => /condition|require|priority/iu.test(key)), false);
storage.setItem(PART1_REPLAY_DISCOVERY_STORAGE_KEY, "{broken");
assert.deepEqual(readPart1ReplayDiscoveries(storage), []);
assert.equal(recordPart1ReplayDiscovery({ endingId: "P1_END_UNKNOWN" as never, title: "숨김", clue: "숨김", receiptFingerprint: null }, storage), false);
console.log(JSON.stringify({ pass: true, discovered: 2, duplicate_idempotent: true, undiscovered_conditions_exposed: 0, malformed_fail_closed: true }));
