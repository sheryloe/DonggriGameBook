// Gamer review 100: wall-clock length of the current record, kept per browser so a finished run can report it.
const RUN_START_KEY = "donggri-part1-run-started-v1";
// r94: wall-clock time also counted a tab left open overnight. Active time only accrues while the page is visible and
// the player has touched it in the last two minutes; it is kept for the whole record and per chapter.
const ACTIVE_KEY = "donggri-part1-active-ms-v1";
const IDLE_CUTOFF_MS = 2 * 60 * 1000;
const TICK_MS = 15 * 1000;

type ActiveTotals = { run: number; chapters: Record<string, number> };

function readActive(): ActiveTotals {
  try {
    const parsed = JSON.parse(localStorage.getItem(ACTIVE_KEY) ?? "null");
    if (parsed && typeof parsed.run === "number" && parsed.chapters && typeof parsed.chapters === "object") return parsed as ActiveTotals;
  } catch { /* storage unavailable or corrupt */ }
  return { run: 0, chapters: {} };
}

function writeActive(totals: ActiveTotals): void {
  try { localStorage.setItem(ACTIVE_KEY, JSON.stringify(totals)); } catch { /* storage unavailable */ }
}

export function markRunStarted(restart = false): void {
  try {
    if (!restart && localStorage.getItem(RUN_START_KEY)) return;
    localStorage.setItem(RUN_START_KEY, String(Date.now()));
    writeActive({ run: 0, chapters: {} });
  } catch { /* storage unavailable */ }
  if (restart) writeRouteGoal(null);
}

// r270: the ending path the player aims at, kept per browser beside the save (the save format is unchanged). It counts only for the run start it was picked in; a new game clears it above,
// and importing a save clears it (App.tsx). A chapter restart, a reload and 「작전 계속」 keep both keys. When localStorage is blocked the pick lives in memory for this page.
const ROUTE_GOAL_KEY = "donggri-part1-route-goal-v1";
let routeGoalMemory: { run: string; id: string | null } | null = null;
const routeGoalListeners = new Set<() => void>();

export function currentRunKey(): string {
  try { return localStorage.getItem(RUN_START_KEY) ?? ""; } catch { return ""; }
}

export function readRouteGoal(): string | null {
  const run = currentRunKey();
  if (routeGoalMemory) return routeGoalMemory.run === run ? routeGoalMemory.id : null;
  try {
    const parsed = JSON.parse(localStorage.getItem(ROUTE_GOAL_KEY) ?? "null");
    return parsed && parsed.run === run && typeof parsed.id === "string" ? parsed.id : null;
  } catch {
    return null;
  }
}

export function writeRouteGoal(id: string | null): void {
  const record = { run: currentRunKey(), id };
  try {
    localStorage.setItem(ROUTE_GOAL_KEY, JSON.stringify(record));
    routeGoalMemory = null;
  } catch {
    routeGoalMemory = record;
  }
  for (const listener of routeGoalListeners) listener();
}

export function subscribeRouteGoal(listener: () => void): () => void {
  routeGoalListeners.add(listener);
  return () => { routeGoalListeners.delete(listener); };
}

/** Minutes since this record started, or null when the clock never started or the stored value is unusable. */
export function runMinutes(): number | null {
  try {
    const started = Number(localStorage.getItem(RUN_START_KEY) ?? "");
    if (!Number.isFinite(started) || started <= 0) return null;
    const minutes = Math.round((Date.now() - started) / 60000);
    return minutes >= 0 && minutes < 60 * 24 * 30 ? minutes : null;
  } catch {
    return null;
  }
}

/** Minutes the player actually spent on this record (or on one chapter of it); null before any active time accrued. */
export function activeMinutes(chapterId?: string | null): number | null {
  const totals = readActive();
  const ms = chapterId ? Number(totals.chapters[chapterId] ?? 0) : totals.run;
  return ms > 0 ? Math.max(1, Math.round(ms / 60000)) : null;
}

/** Accrue active time while the page is visible and recently touched. Returns the cleanup. */
export function startActiveClock(currentChapterId: () => string | null | undefined): () => void {
  if (typeof window === "undefined" || typeof document === "undefined") return () => undefined;
  let lastInput = Date.now();
  let lastTick = Date.now();
  const onInput = () => { lastInput = Date.now(); };
  const tick = () => {
    const now = Date.now();
    const span = Math.min(now - lastTick, TICK_MS * 2);
    lastTick = now;
    if (document.visibilityState !== "visible" || now - lastInput > IDLE_CUTOFF_MS) return;
    const totals = readActive();
    totals.run += span;
    const chapterId = currentChapterId();
    if (chapterId) totals.chapters[chapterId] = Number(totals.chapters[chapterId] ?? 0) + span;
    writeActive(totals);
  };
  const interval = window.setInterval(tick, TICK_MS);
  const onVisibility = () => { lastTick = Date.now(); };
  for (const type of ["pointerdown", "keydown", "wheel", "touchstart"]) window.addEventListener(type, onInput, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);
  return () => {
    window.clearInterval(interval);
    for (const type of ["pointerdown", "keydown", "wheel", "touchstart"]) window.removeEventListener(type, onInput);
    document.removeEventListener("visibilitychange", onVisibility);
  };
}

// r266 (review S10): the battle card's 「다시 도전」 line looked for eventRunner's 「조우 패배: <제목> —」 line in the last 30 lines of survivalLog, so it went away after
// 30 more log lines. Each lost key fight is now kept here, per browser like the run clock: the event id, the in-game hour of the loss and the hour its chapter was
// entered. A record counts only for the same run start (a new game restarts the clock above), the same chapter entry hour, and while the in-game clock has not
// gone back before the loss (a death restart from the chapter start rewinds it).
const KEY_FIGHT_DEFEATS_KEY = "donggri-part1-key-fight-defeats-v1";
type KeyFightDefeats = { run: string; defeats: Record<string, { at: number; entered: number | null }> };

function readKeyFightDefeats(): KeyFightDefeats {
  const run = localStorage.getItem(RUN_START_KEY) ?? "";
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY_FIGHT_DEFEATS_KEY) ?? "null");
    if (parsed && parsed.run === run && parsed.defeats && typeof parsed.defeats === "object") return parsed as KeyFightDefeats;
  } catch { /* corrupt: start over */ }
  return { run, defeats: {} };
}

export function recordKeyFightDefeat(eventId: string, at: number, entered: number | null): void {
  try {
    const record = readKeyFightDefeats();
    record.defeats[eventId] = { at, entered };
    localStorage.setItem(KEY_FIGHT_DEFEATS_KEY, JSON.stringify(record));
  } catch { /* storage unavailable: the survivalLog line still marks a recent loss */ }
}

/** True when this run lost the key fight of `eventId` in the same chapter visit, at or before the current in-game hour. */
export function keyFightLostBefore(eventId: string, now: number, entered: number | null): boolean {
  try {
    const defeat = readKeyFightDefeats().defeats[eventId];
    return Boolean(defeat) && defeat.entered === entered && Number(defeat.at) <= now;
  } catch {
    return false;
  }
}

export function formatMinutes(minutes: number): string {
  return minutes < 60 ? `${minutes}분` : `${Math.floor(minutes / 60)}시간 ${minutes % 60}분`;
}
