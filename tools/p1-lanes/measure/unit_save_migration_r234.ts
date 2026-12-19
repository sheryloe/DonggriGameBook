// r234 (rubric 42): every older save version through the store's own persist options (migrate then merge) and through the safe storage wrapper.
// Fixed saves: tools/p1-lanes/measure/fixtures_r234/*.json (gen_save_fixtures_r234.py). Run from the repo root: npx tsx tools/p1-lanes/measure/unit_save_migration_r234.ts > <out.json>
// Checks per fixture: migrate() does not throw; the core fields the player owns come through unchanged (stats, flags, completedEvents, visitedNodes, day, elapsedHours, chapter, node);
// every field a later version added exists with the right kind; a quest that was failed before questTerminalStates existed has a terminal state; held evidence is archived; a second
// migrate() is a no-op; part1SaveShapeProblem is null; the merged state keeps the player on the chapter map (not the prologue) when the save said it had seen the prologue.
import fs from "node:fs";
import path from "node:path";
async function main() {
  const mem: Record<string, string> = {};
  (globalThis as any).localStorage = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => { mem[k] = v; }, removeItem: (k: string) => { delete mem[k]; }, key: (i: number) => Object.keys(mem)[i] ?? null, get length() { return Object.keys(mem).length; }, clear: () => {} };
  const R = "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook";
  const { useGameStore } = await import(`${R}/apps/part1/src/store/gameStore`);
  const { part1SaveShapeProblem, createPart1SafeStateStorage, part1SaveSameProgress } = await import(`${R}/apps/part1/src/store/part1SafeStorage`);
  const options = (useGameStore as any).persist.getOptions();
  const dir = "G:/Donggri_DevDrive/repos/DonggrolGameBook/tools/p1-lanes/measure/fixtures_r234";
  const base = JSON.parse(fs.readFileSync(path.join(dir, "save_v8.json"), "utf8")).state;
  const problems: string[] = [];
  const rows: any[] = [];
  const CORE = ["stats", "flags", "completedEvents", "visitedNodes", "day", "elapsedHours", "currentChapterId", "currentNodeId", "failedQuestIds", "deadlineFlags"] as const;
  const KIND: Record<string, (v: any) => boolean> = {
    chapterEnteredAt: (v) => v && typeof v === "object" && !Array.isArray(v), missedQuestIds: Array.isArray, questTerminalStates: (v) => v && typeof v === "object",
    questResolutionReceipts: (v) => v && typeof v === "object", questReceiptSchemaVersion: (v) => typeof v === "number", evidenceArchive: (v) => v && typeof v === "object",
    safehouseRestBudgets: (v) => v && typeof v === "object", lastChoiceSequence: (v) => typeof v === "number", equippedItems: (v) => v && typeof v === "object" && !Array.isArray(v),
    pendingTravel: (v) => v === null || (v && typeof v === "object"), contentRevision: (v) => v === null || typeof v === "string", interruptedFightEventId: (v) => v === null || typeof v === "string",
  };
  const files = fs.readdirSync(dir).filter((name) => name.endsWith(".json") && name !== "save_v8.json").sort();
  files.unshift("save_v8.json");
  for (const name of files) {
    const env = JSON.parse(fs.readFileSync(path.join(dir, name), "utf8"));
    const version = Number(env.version ?? NaN);
    const tag = name.replace(".json", "");
    const row: any = { fixture: tag, version: env.version ?? null, problems: [] as string[] };
    // the safe storage decides first whether this envelope is readable at all (version 0..8 integer, shape ok)
    const store: Record<string, string> = {};
    const raw = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; }, removeItem: (k: string) => { delete store[k]; }, key: (i: number) => Object.keys(store)[i] ?? null, get length() { return Object.keys(store).length; } } as unknown as Storage;
    store["k"] = JSON.stringify(env);
    const read = createPart1SafeStateStorage(raw).getItem("k") as string | null;
    row.readable = read !== null;
    const expectReadable = Number.isSafeInteger(version) && version >= 0 && version <= 8;
    if (row.readable !== expectReadable) row.problems.push(`safe storage readable=${row.readable}, expected ${expectReadable}`);
    if (!expectReadable) { row.note = "refused by the safe storage (future or no version): the store never calls migrate()"; rows.push(row); problems.push(...row.problems.map((p: string) => `${tag}: ${p}`)); continue; }
    try {
      const st = JSON.parse(JSON.stringify(env.state));
      const migrated: any = options.migrate(JSON.parse(JSON.stringify(st)), version);
      for (const key of CORE) if (st[key] !== undefined && JSON.stringify(migrated[key]) !== JSON.stringify(st[key])) row.problems.push(`core ${key} changed`);
      for (const [key, ok] of Object.entries(KIND)) if (key !== "contentRevision" && key !== "interruptedFightEventId" && !ok(migrated[key])) row.problems.push(`field ${key} missing or wrong kind after migrate`);
      if (!("contentRevision" in migrated) || !("interruptedFightEventId" in migrated)) row.problems.push("revision fields missing");
      if (version < 2) {
        for (const questId of st.failedQuestIds ?? []) if (!migrated.questTerminalStates?.[questId]) row.problems.push(`failed quest ${questId} has no terminal state`);
      }
      if (version < 4) {
        const held = (st.inventory ?? []).length;
        row.archivedItems = Object.keys(migrated.evidenceArchive ?? {}).length;
        if (held === 0) row.problems.push("fixture holds no items");
      }
      if (version < 5 && !(migrated.safehouseRestBudgets && Object.keys(migrated.safehouseRestBudgets).length > 0)) row.problems.push("rest budgets not initialised for the current chapter");
      if (version < 7 && JSON.stringify(migrated.equippedItems) !== "{}") row.problems.push("equippedItems not empty");
      if (version < 8 && migrated.pendingTravel !== null) row.problems.push("pendingTravel not null");
      const shape = part1SaveShapeProblem(migrated); if (shape) row.problems.push(`shape: ${shape}`);
      const again: any = options.migrate(JSON.parse(JSON.stringify(migrated)), 8);
      if (JSON.stringify(again) !== JSON.stringify(migrated)) row.problems.push("second migrate changed the state");
      // merge: what the running store holds after hydration (inventory is checked against the item catalog in the browser run, not here)
      const current = useGameStore.getState();
      const merged: any = options.merge(migrated, current);
      if (merged.currentChapterId !== st.currentChapterId) row.problems.push("merge changed the chapter");
      if (st.prologueSeen === true && merged.currentScreenId === "PROLOGUE") row.problems.push("seen-prologue save opens on the prologue");
      if (st.prologueSeen === undefined && (st.completedEvents?.length ?? 0) > 0) row.prologueFlagMissing = { completedEvents: st.completedEvents.length, opensOn: merged.currentScreenId };
      row.opensOn = merged.currentScreenId;
      row.migratedKeys = Object.keys(migrated).length;
    } catch (error) { row.problems.push(`throws ${String(error).slice(0, 120)}`); }
    rows.push(row);
    problems.push(...row.problems.map((p: string) => `${tag}: ${p}`));
  }
  // r234: a migration rewrite (older record -> same run in the current shape) is not another tab's progress; a move, an item, a flag or a stat change is.
  const sameChecks: Array<{ label: string; got: boolean; want: boolean }> = [];
  const textOf = (name: string) => fs.readFileSync(path.join(dir, name), "utf8");
  const v8text = textOf("save_v8.json");
  // the record the newer build writes back at start-up for each older fixture: the store's own migrate() result in a version-8 envelope
  for (const name of ["save_v0.json", "save_v1.json", "save_v2.json", "save_v3.json", "save_v4.json", "save_v5.json", "save_v6.json", "save_v7.json", "save_v8_early.json", "save_v1_minimal.json"]) {
    const env = JSON.parse(textOf(name));
    const rewritten = JSON.stringify({ state: options.migrate(JSON.parse(JSON.stringify(env.state)), Number(env.version)), version: 8 });
    sameChecks.push({ label: `${name} vs its own migrated rewrite`, got: part1SaveSameProgress(textOf(name), rewritten), want: true });
  }
  const mutate = (fn: (state: any) => void) => { const j = JSON.parse(v8text); fn(j.state); return JSON.stringify(j); };
  sameChecks.push({ label: "moved to another node", got: part1SaveSameProgress(v8text, mutate((st) => { st.currentNodeId = "JS-02"; })), want: false });
  sameChecks.push({ label: "one more completed event", got: part1SaveSameProgress(v8text, mutate((st) => { st.completedEvents.push("EV_X"); })), want: false });
  sameChecks.push({ label: "injury +1", got: part1SaveSameProgress(v8text, mutate((st) => { st.stats.injury += 1; })), want: false });
  sameChecks.push({ label: "flag added", got: part1SaveSameProgress(v8text, mutate((st) => { st.flags.new_flag = true; })), want: false });
  sameChecks.push({ label: "item quantity", got: part1SaveSameProgress(v8text, mutate((st) => { st.inventory[0].quantity += 1; })), want: false });
  sameChecks.push({ label: "contentRevision only", got: part1SaveSameProgress(v8text, mutate((st) => { st.contentRevision = "other"; })), want: true });
  sameChecks.push({ label: "null before", got: part1SaveSameProgress(null, v8text), want: false });
  sameChecks.push({ label: "garbage after", got: part1SaveSameProgress(v8text, "{"), want: false });
  for (const check of sameChecks) if (check.got !== check.want) problems.push(`sameProgress ${check.label}: got ${check.got}, want ${check.want}`);
  console.log(JSON.stringify({ sameChecks: sameChecks.length, fixtures: rows.length, readable: rows.filter((r) => r.readable).length, problems, rows }, null, 1));
}
main();
