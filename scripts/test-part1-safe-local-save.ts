import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createPart1SafeStateStorage, getPart1SaveState, removePart1PersistedState } from "../apps/part1/src/store/part1SafeStorage";

class FakeStorage implements Storage {
  private values = new Map<string, string>();
  failGet: Error | null = null;
  failSet: Error | null = null;
  failRemoveKey: string | null = null;
  ignoreSet = false;
  ignoreRemove = false;
  get length() { return this.values.size; }
  clear() { this.values.clear(); }
  key(index: number) { return [...this.values.keys()][index] ?? null; }
  getItem(key: string) { if (this.failGet) throw this.failGet; return this.values.get(key) ?? null; }
  removeItem(key: string) { if (key === this.failRemoveKey) throw new Error("remove-denied"); if (!this.ignoreRemove) this.values.delete(key); }
  setItem(key: string, value: string) { if (this.failSet) throw this.failSet; if (!this.ignoreSet) this.values.set(key, value); }
}

const valid = (version: number, marker: string) => JSON.stringify({ state: { marker }, version });
const key = "part1";

{
  const raw = new FakeStorage();
  const safe = createPart1SafeStateStorage(raw);
  safe.setItem(key, valid(6, "one"));
  safe.setItem(key, valid(6, "two"));
  assert.equal(raw.getItem(`${key}:last-valid`), valid(6, "one"));
  assert.equal(getPart1SaveState().status, "ready");
}
{
  const raw = new FakeStorage();
  raw.setItem(key, valid(6, "previous"));
  raw.failSet = Object.assign(new Error("quota"), { name: "QuotaExceededError" });
  createPart1SafeStateStorage(raw).setItem(key, valid(6, "next"));
  raw.failSet = null;
  assert.equal(raw.getItem(key), valid(6, "previous"));
  assert.equal(getPart1SaveState().code, "quota");
}
for (const [broken, code] of [["{", "malformed"], [valid(99, "future"), "unsupported-schema"]] as const) {
  const raw = new FakeStorage();
  raw.setItem(key, broken);
  raw.setItem(`${key}:last-valid`, valid(6, "backup"));
  assert.equal(createPart1SafeStateStorage(raw).getItem(key), valid(6, "backup"));
  assert.equal(getPart1SaveState().code, code);
}
{
  const raw = new FakeStorage();
  raw.failGet = Object.assign(new Error("denied"), { name: "SecurityError" });
  assert.equal(createPart1SafeStateStorage(raw).getItem(key), null);
  assert.equal(getPart1SaveState().code, "access-denied");
}
{
  const raw = new FakeStorage();
  raw.setItem(key, valid(6, "previous"));
  raw.ignoreSet = true;
  createPart1SafeStateStorage(raw).setItem(key, valid(6, "next"));
  assert.equal(raw.getItem(key), valid(6, "previous"));
  assert.equal(getPart1SaveState().code, "readback");
}
{
  const raw = new FakeStorage();
  raw.setItem(key, valid(6, "active"));
  raw.setItem(`${key}:last-valid`, valid(6, "old-backup"));
  assert.equal(removePart1PersistedState(raw, key), true);
  assert.equal(raw.getItem(key), null);
  assert.equal(raw.getItem(`${key}:last-valid`), null);
  assert.equal(createPart1SafeStateStorage(raw).getItem(key), null, "hard_reset_must_not_resurrect_backup");
  assert.equal(getPart1SaveState().code, "removed");
}
{
  const raw = new FakeStorage();
  raw.setItem(key, valid(6, "active"));
  raw.setItem(`${key}:last-valid`, valid(6, "old-backup"));
  raw.failRemoveKey = `${key}:last-valid`;
  assert.equal(removePart1PersistedState(raw, key), false);
  assert.equal(raw.getItem(key), valid(6, "active"), "failed_backup_delete_must_preserve_active_authority");
  assert.equal(raw.getItem(`${key}:last-valid`), valid(6, "old-backup"));
  assert.equal(getPart1SaveState().code, "readback");
}
{
  const raw = new FakeStorage();
  raw.setItem(key, valid(6, "active"));
  raw.setItem(`${key}:last-valid`, valid(6, "old-backup"));
  raw.ignoreRemove = true;
  assert.equal(removePart1PersistedState(raw, key), false);
  assert.equal(raw.getItem(key), valid(6, "active"));
  assert.equal(raw.getItem(`${key}:last-valid`), valid(6, "old-backup"));
  assert.equal(getPart1SaveState().code, "readback");
}

const appSource = readFileSync("apps/part1/src/App.tsx", "utf8");
const failureSource = readFileSync("apps/part1/src/screens/FailureScreen.tsx", "utf8");
const resultSource = readFileSync("apps/part1/src/screens/ResultScreen.tsx", "utf8");
assert.match(appSource, /data-part1-save-status=\{saveNotice\.code\}/u);
assert.match(appSource, /앱을 닫으면 잃을 수 있습니다/u);
assert.match(appSource, /저장 다시 시도/u);
assert.doesNotMatch(appSource, /localStorage\.removeItem\("donggri-part1-survival-save-v1"\)/u);
assert.match(appSource, /if \(!hardResetPart1Run\(\)\) throw/u);
assert.match(appSource, /if \(!hardResetPart1Run\(\)\) return/u);
assert.match(failureSource, /if \(hardResetPart1Run\(\)\)/u);
assert.match(resultSource, /if \(!hardResetPart1Run\(\)\) return/u);

console.log(JSON.stringify({ pass: true, denied: true, quota: true, malformed: true, unsupported_schema: true, interrupted_write: true, last_valid_preserved: true, hard_reset_removes_active_and_backup: true, hard_reset_no_resurrection: true, hard_reset_failure_is_fail_closed: true, hard_reset_readback_verified: true, reset_entrypoints_bound: 4, truthful_ui_event: true }, null, 2));
