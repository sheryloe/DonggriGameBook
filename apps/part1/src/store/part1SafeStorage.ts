import type { StateStorage } from "zustand/middleware";

export type Part1SaveStateDetail = {
  status: "ready" | "degraded" | "restored";
  code: "saved" | "quota" | "access-denied" | "malformed" | "unsupported-schema" | "readback" | "removed" | "other-tab";
  message: string;
};

const CURRENT_VERSION = 8;
// r295: with site data blocked, reading window.localStorage itself throws; the store then runs without any storage and never calls this adapter, so the badge kept saying 「저장됨」.
const storageRefused = (() => { try { return typeof window !== "undefined" && !window.localStorage; } catch { return true; } })();
let currentState: Part1SaveStateDetail = storageRefused
  ? { status: "degraded", code: "access-denied", message: "기기 저장 권한이 없어 현재 진행을 저장하지 못했습니다." }
  : { status: "ready", code: "saved", message: "진행 기록이 기기에 저장되었습니다." };

function emit(detail: Part1SaveStateDetail): void {
  currentState = detail;
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent<Part1SaveStateDetail>("part1-save-state", { detail }));
}

export function getPart1SaveState(): Part1SaveStateDetail {
  return currentState;
}

// r209: whether the most recent write of the run record failed (quota, permission, readback). Reading `currentState` is not enough: a later
// notice about an unreadable record on start-up is also "degraded", but nothing the player did since is lost. The error screens use this to
// stop promising that a reload resumes where the player is.
let lastSaveFailed = storageRefused;
export function getPart1LastSaveFailed(): boolean {
  return lastSaveFailed;
}

/** Keys this game writes in the browser (the save and its backup/quarantine copies, settings, seen-lists, run clock, audio mix). The campaign hand-off record
 *  (`donggrol:campaign-handoff:v1`) and every other part's keys are not ours to wipe. */
const PART1_STORAGE_KEY_PREFIXES = ["donggri-part1-", "part1-"] as const;

/** Removes only this game's keys; returns the keys it removed. Throws if one is still there afterwards. */
export function clearPart1BrowserRecords(storage: Storage): string[] {
  const keys: string[] = [];
  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index);
    if (key !== null && PART1_STORAGE_KEY_PREFIXES.some((prefix) => key.startsWith(prefix))) keys.push(key);
  }
  for (const key of keys) storage.removeItem(key);
  if (keys.some((key) => storage.getItem(key) !== null)) throw Object.assign(new Error("part1_clear_readback_mismatch"), { name: "ReadbackError" });
  lastSaveFailed = false;
  return keys;
}

// Two tabs on one record used to overwrite each other: the older tab's next click wrote its whole stale state back.
// Once another tab has saved, this tab stops writing until it reloads the newer record.
let staleBecauseOfOtherTab = false;
export function markPart1SaveOwnedByOtherTab(): void {
  staleBecauseOfOtherTab = true;
  emit({ status: "degraded", code: "other-tab", message: "다른 창에서 이 기록이 더 진행됐습니다. 이 창은 덮어쓰지 않도록 저장을 멈췄습니다." });
}

// r234 (rubric 42): the `storage` event fires in every other tab for ANY rewrite of the record, including the rewrite a newer build makes when it migrates an older record at start-up (same run, same place, only new fields).
// The first tab to load an old save used to be put in the 「다른 창에서…」 state by the second tab's migration write and then lost its own later moves. A rewrite that changes no progress is not another tab's progress.
const PROGRESS_STATE_KEYS = ["currentChapterId", "currentNodeId", "currentEventId", "currentScreenId", "timeBlock", "fieldActionBudget", "chapterProgress", "pendingTravel", "pendingDeadlineEvent", "interruptedFightEventId"] as const;
const PROGRESS_COUNTER_KEYS = ["day", "elapsedHours", "restCount", "lastChoiceSequence", "combatRewardSequence"] as const;
type ProgressPick = { fields: Record<string, string>; completed: number | null; visited: number | null; items: string | null; flags: string | null; stats: Record<string, string> };
function progressPick(raw: string | null): ProgressPick | null {
  if (raw === null) return null;
  try {
    const state = (JSON.parse(raw) as { state?: Record<string, unknown> })?.state;
    if (!state || typeof state !== "object") return null;
    const fields: Record<string, string> = {};
    for (const key of PROGRESS_STATE_KEYS) fields[key] = JSON.stringify(state[key] ?? null);
    // counters an older record does not have are 0 once migrated (lastChoiceSequence), not a change
    for (const key of PROGRESS_COUNTER_KEYS) fields[key] = String(Number(state[key] ?? 0) || 0);
    const items = Array.isArray(state.inventory)
      ? state.inventory.map((entry) => `${String((entry as { item_id?: unknown })?.item_id ?? "")}:${Number((entry as { quantity?: unknown })?.quantity ?? 0) || 0}`).sort().join("|")
      : null;
    const flags = state.flags && typeof state.flags === "object" ? Object.keys(state.flags as object).sort().map((key) => `${key}=${JSON.stringify((state.flags as Record<string, unknown>)[key])}`).join("|") : null;
    const stats: Record<string, string> = {};
    if (state.stats && typeof state.stats === "object") for (const [key, value] of Object.entries(state.stats as Record<string, unknown>)) stats[key] = JSON.stringify(value);
    return { fields, completed: Array.isArray(state.completedEvents) ? state.completedEvents.length : null, visited: Array.isArray(state.visitedNodes) ? state.visitedNodes.length : null, items, flags, stats };
  } catch {
    return null;
  }
}

/** True when both texts are readable records of the same run at the same place with the same numbers: a rewrite (migration, normalised items, new fields), not progress made in another tab.
 *  Stats are compared on the names both records have (a migration may add default relationship values). */
export function part1SaveSameProgress(before: string | null, after: string | null): boolean {
  const a = progressPick(before);
  const b = progressPick(after);
  if (a === null || b === null) return false;
  if (a.completed !== b.completed || a.visited !== b.visited || a.items !== b.items || a.flags !== b.flags) return false;
  for (const key of Object.keys(a.fields)) if (a.fields[key] !== b.fields[key]) return false;
  for (const key of Object.keys(a.stats)) if (key in b.stats && a.stats[key] !== b.stats[key]) return false;
  return true;
}

export function removePart1PersistedState(storage: Storage, name: string): boolean {
  const backupKey = `${name}:last-valid`;
  try {
    // Delete the recovery copy first. If that fails, the active save remains the
    // truthful authority and a deliberate reset must not continue.
    storage.removeItem(backupKey);
    if (storage.getItem(backupKey) !== null) throw Object.assign(new Error("part1_backup_remove_readback_mismatch"), { name: "ReadbackError" });
    storage.removeItem(name);
    if (storage.getItem(name) !== null || storage.getItem(backupKey) !== null) {
      throw Object.assign(new Error("part1_save_remove_readback_mismatch"), { name: "ReadbackError" });
    }
    lastSaveFailed = false;
    emit({ status: "ready", code: "removed", message: "기기 진행 기록과 복구 기록을 초기화했습니다." });
    return true;
  } catch (error) {
    emit(failure(error, "readback"));
    return false;
  }
}

// r215 (gap #2): the engine reads these fields without a guard (`completedEvents.includes`, `Object.keys(stats)`), so a record whose copy of one is the wrong kind of value (`completedEvents: "BROKEN"`)
// opened the game on a crash instead of the last good copy. A field that is absent is left alone (older saves and newer fields); one that is present must be the kind the engine reads.
const ARRAY_FIELDS = ["completedEvents", "inventory", "visitedNodes", "failedQuestIds", "missedQuestIds"] as const;
const OBJECT_FIELDS = ["stats", "flags"] as const;
const NUMBER_FIELDS = ["day", "elapsedHours", "restCount"] as const;
// r295: a gauge holding text ("abc") became NaN on the map and looped the render; null stays allowed (the store fills it).
const GAUGE_FIELDS = ["injury", "infection", "noise", "stamina", "contamination", "mental"] as const;

// r262: a chapter outside Part 1 (「CH99」) passed the check and left the player on the download-retry card with the good copy unused.
const CHAPTER_IDS: readonly unknown[] = ["CH01", "CH02", "CH03", "CH04", "CH05"];

/** The first core field of a saved state that holds the wrong kind of value (or a chapter this part does not have), or null when every core field present is usable. */
export function part1SaveShapeProblem(state: Record<string, unknown>): string | null {
  // r295: `{ state: {} }` opened a new game in silence, and its first write replaced the good copy.
  if (Object.keys(state).length === 0) return "state";
  if (state.currentChapterId !== undefined && state.currentChapterId !== null && !CHAPTER_IDS.includes(state.currentChapterId)) return "currentChapterId";
  for (const key of ARRAY_FIELDS) if (state[key] !== undefined && !Array.isArray(state[key])) return key;
  for (const key of OBJECT_FIELDS) if (state[key] !== undefined && !(state[key] !== null && typeof state[key] === "object" && !Array.isArray(state[key]))) return key;
  const stats = state.stats as Record<string, unknown> | undefined;
  for (const key of GAUGE_FIELDS) if (stats && stats[key] !== undefined && stats[key] !== null && typeof stats[key] !== "number") return key;
  for (const key of NUMBER_FIELDS) if (state[key] !== undefined && !(typeof state[key] === "number" && Number.isFinite(state[key]))) return key;
  return null;
}

function envelope(raw: string | null): { valid: boolean; unsupported: boolean } {
  if (raw === null) return { valid: false, unsupported: false };
  try {
    const value = JSON.parse(raw) as { state?: unknown; version?: unknown };
    const version = Number(value?.version);
    const objectState = Boolean(value?.state) && typeof value.state === "object" && !Array.isArray(value.state);
    const shapeOk = objectState && part1SaveShapeProblem(value.state as Record<string, unknown>) === null;
    return { valid: objectState && shapeOk && Number.isSafeInteger(version) && version >= 0 && version <= CURRENT_VERSION, unsupported: Number.isSafeInteger(version) && version > CURRENT_VERSION };
  } catch {
    return { valid: false, unsupported: false };
  }
}

// r262: an unreadable record can be the player's only copy of that run, so it is kept in a slot of its own before anything replaces it. A filled slot is never rewritten and
// the same text is kept once. When the slot cannot be written this throws, and the caller leaves the record where it is.
// r266 (review M1): there used to be only two slots (`:quarantine`, `:quarantine-2`). A third unreadable record found both full, so every later save and every import
// was refused until the player wiped the record, and that wipe removed the third record without keeping it. A record past the second slot now goes to the next empty
// numbered slot (`:quarantine-3`, `:quarantine-4`, …), so a new save is allowed and no unreadable record is dropped. The slot count is capped so a storage that
// reports every key as filled cannot loop forever; at the cap the save is refused as before, and the message names the way out.
const MAX_QUARANTINE_SLOTS = 32;
function quarantineKey(name: string, slot: number): string {
  return slot === 1 ? `${name}:quarantine` : `${name}:quarantine-${slot}`;
}
function keepUnreadable(storage: Storage, name: string, raw: string): void {
  for (let slot = 1; slot <= MAX_QUARANTINE_SLOTS; slot += 1) {
    const key = quarantineKey(name, slot);
    const held = storage.getItem(key);
    if (held === raw) return;
    if (held !== null) continue;
    storage.setItem(key, raw);
    if (storage.getItem(key) !== raw) break;
    return;
  }
  throw Object.assign(new Error("part1_quarantine_unavailable"), { name: "QuarantineError" });
}

// r266 (review M1): the way out when an unreadable record cannot be kept. The back button opens the leave dialog on the briefing, map, event, battle, safehouse and
// deadline screens (App.tsx `ACTIVE_RUN_SCREENS`); its 「처음부터 다시」 → 「기록 지우고 처음부터」 removes the record in use and its recovery copy
// (`removePart1PersistedState`), after which saving works again.
const QUARANTINE_WAY_OUT = "브리핑·지도·사건 화면에서 브라우저 뒤로가기를 누른 뒤 「처음부터 다시」 → 「기록 지우고 처음부터」를 고르면 그 기록을 지우고 새로 저장합니다.";

function failure(error: unknown, fallback: Part1SaveStateDetail["code"]): Part1SaveStateDetail {
  const name = error instanceof Error ? error.name : "";
  const code = name === "QuotaExceededError" ? "quota" : name === "SecurityError" || name === "NotAllowedError" ? "access-denied" : fallback;
  return {
    status: "degraded",
    code,
    message: code === "quota"
      ? "기기 저장 공간이 부족해 현재 진행을 저장하지 못했습니다."
      : code === "access-denied"
        ? "기기 저장 권한이 없어 현재 진행을 저장하지 못했습니다."
        : name === "QuarantineError"
          ? `열 수 없는 기존 기록을 따로 보관하지 못해, 덮어쓰지 않으려고 저장하지 않았습니다. ${QUARANTINE_WAY_OUT}`
          : "진행 기록 저장을 확인하지 못했습니다. 앱을 닫기 전에 다시 시도해 주세요.",
  };
}

// r219 (rubric 40): 「저장 내보내기 / 가져오기」 in 설정. The file is the saved record exactly as it is stored (no new field). A file brought back in must pass the same checks as a start-up read
// (readable JSON, an object state, the right kind of core fields, a version this build knows) plus the marks of a run record; the record in use is kept as the recovery copy first, and
// the running page stops writing, so nothing can put the old state back before the reload.
const MAX_IMPORT_BYTES = 2_000_000;

/** null when the text may be imported as this game's record, else the reason in the player's words. */
export function part1SaveFileProblem(raw: string): string | null {
  if (raw.length > MAX_IMPORT_BYTES) return "파일이 너무 큽니다. 이 게임에서 내려받은 저장 파일이 아닙니다.";
  const checked = envelope(raw);
  if (checked.unsupported) return "더 새로운 버전에서 만든 기록이라 이 버전에서는 열 수 없습니다.";
  if (!checked.valid) return "저장 기록 형식이 아닙니다. 이 게임에서 내려받은 파일을 고르세요.";
  const state = (JSON.parse(raw) as { state: Record<string, unknown> }).state;
  if (typeof state.currentScreenId !== "string" && !Array.isArray(state.completedEvents) && (state.stats === undefined || typeof state.stats !== "object")) return "진행 기록으로 보이지 않는 파일입니다.";
  return null;
}

/** The record in use, as stored, or null when there is none that this build could read back. */
export function exportPart1SaveText(storage: Storage, name: string): string | null {
  try {
    const active = storage.getItem(name);
    return active !== null && envelope(active).valid ? active : null;
  } catch {
    return null;
  }
}

export function importPart1SaveFile(storage: Storage, name: string, raw: string): { ok: true } | { ok: false; reason: string } {
  const problem = part1SaveFileProblem(raw);
  if (problem) return { ok: false, reason: problem };
  const backupKey = `${name}:last-valid`;
  let previous: string | null = null;
  try {
    previous = storage.getItem(name);
    // The usual 「last-valid」 copy is replaced by the first write after the reload, so the record in use is also kept under its own key (`:before-import`) until the next import.
    if (envelope(previous).valid) { storage.setItem(backupKey, previous!); storage.setItem(`${name}:before-import`, previous!); }
    else if (previous !== null) keepUnreadable(storage, name, previous);
    storage.setItem(name, raw);
    if (storage.getItem(name) !== raw) throw Object.assign(new Error("part1_import_readback_mismatch"), { name: "ReadbackError" });
    staleBecauseOfOtherTab = true;
    lastSaveFailed = false;
    emit({ status: "ready", code: "saved", message: "가져온 기록을 저장했습니다." });
    return { ok: true };
  } catch (error) {
    try { if (previous !== null) storage.setItem(name, previous); } catch { /* storage full: the record in use is whatever is there */ }
    lastSaveFailed = true;
    emit(failure(error, "readback"));
    return { ok: false, reason: failure(error, "readback").message };
  }
}

export function createPart1SafeStateStorage(storage: Storage): StateStorage {
  return {
    getItem(name) {
      const backupKey = `${name}:last-valid`;
      try {
        const active = storage.getItem(name);
        const activeEnvelope = envelope(active);
        if (active === null || activeEnvelope.valid) return active;
        const backup = storage.getItem(backupKey);
        if (envelope(backup).valid) {
          emit({ status: "restored", code: activeEnvelope.unsupported ? "unsupported-schema" : "malformed", message: "손상되거나 지원하지 않는 기록 대신 마지막 정상 기록을 복구했습니다." });
          return backup;
        }
        // Keep the unreadable record before the new run's first write replaces it (the message used to promise this).
        let kept = false;
        try {
          keepUnreadable(storage, name, active);
          kept = true;
        } catch { /* No free slot or storage refused: setItem will not replace the record either. */ }
        const reason = activeEnvelope.unsupported ? "이 화면 버전에서 저장 기록을 열 수 없습니다." : "저장 기록이 손상되어 열 수 없습니다.";
        emit({ status: "degraded", code: activeEnvelope.unsupported ? "unsupported-schema" : "malformed", message: `${reason} ${kept ? "기존 기록을 따로 보관했습니다." : `기존 기록을 따로 보관하지 못해 덮어쓰지 않습니다. ${QUARANTINE_WAY_OUT}`}` });
        return null;
      } catch (error) {
        emit(failure(error, "malformed"));
        return null;
      }
    },
    setItem(name, value) {
      const backupKey = `${name}:last-valid`;
      if (staleBecauseOfOtherTab) return;
      try {
        const previous = storage.getItem(name);
        if (envelope(previous).valid) storage.setItem(backupKey, previous!);
        else if (previous !== null) keepUnreadable(storage, name, previous);
        storage.setItem(name, value);
        if (storage.getItem(name) !== value) throw Object.assign(new Error("part1_save_readback_mismatch"), { name: "ReadbackError" });
        lastSaveFailed = false;
        emit({ status: "ready", code: "saved", message: "진행 기록이 기기에 저장되었습니다." });
      } catch (error) {
        lastSaveFailed = true;
        emit(failure(error, "readback"));
      }
    },
    removeItem(name) {
      removePart1PersistedState(storage, name);
    },
  };
}
