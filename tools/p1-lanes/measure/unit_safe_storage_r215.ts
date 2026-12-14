// r215 gap #2: a good save passes the shape check; broken copies are rejected and the last good copy is restored.
async function main() {
  const R = "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook";
  const { part1SaveShapeProblem, createPart1SafeStateStorage } = await import(`${R}/apps/part1/src/store/part1SafeStorage`);
  // r253 (regression repair): the original run walked real saves under F:/temp/eval-r214 and F:/temp/r215/saves, which no longer exist, and used one of them as the "good" copy.
  // Those files are not reproduced here and no real save is read: the good copy is built in this test from the current save contract (version-8 envelope, every core field the
  // engine reads without a guard, in the kind it reads), so the shape check, the broken-copy rejection and the restore are checked against the contract, not against a player's file.
  // What cannot be re-checked without those files: that every earlier real save the r215 lane could reach passes the shape check (reported as unverified, not as passed).
  const goodState = {
    currentChapterId: "CH05", currentNodeId: "CH05_N01", currentEventId: "EV_CH05_ENTRY", currentScreenId: "EVENT", timeBlock: "NIGHT",
    day: 9, elapsedHours: 188, restCount: 2,
    completedEvents: ["EV_CH01_AGENCY_OUTCOME_CH01_ARCHIVE_OPEN", "EV_CH05_ARC_RELAY_OUTCOME_CH05_RELAY_LOCK"],
    visitedNodes: ["CH01_N01", "CH05_N01"], failedQuestIds: [] as string[], missedQuestIds: [] as string[],
    inventory: [{ item_id: "ITEM_WATER", quantity: 2 }],
    stats: { injury: 10, infection: 5, contamination: 3, "route.strain": 4, "trust.npc_kim_ara": 3 },
    flags: { ch05_kim_ara_alive: true, part1_evidence_ch01: true },
  };
  const goodStr = JSON.stringify({ state: goodState, version: 8 });
  const failures: string[] = [];
  const problemOfGood = part1SaveShapeProblem(goodState);
  if (problemOfGood !== null) failures.push(`good_state_rejected:${problemOfGood}`);
  // a field that is absent is left alone (older saves, newer fields)
  for (const key of ["completedEvents", "inventory", "visitedNodes", "failedQuestIds", "missedQuestIds", "stats", "flags", "day", "elapsedHours", "restCount"]) {
    const without: Record<string, unknown> = { ...goodState }; delete without[key];
    if (part1SaveShapeProblem(without) !== null) failures.push(`absent_field_rejected:${key}`);
  }
  const files = 0, envelopes = 1, rejected: string[] = [], bare = 0, bareRejected: string[] = [];
  // broken copies and restore through the real storage wrapper
  const mem: Record<string, string> = {};
  const storage = { get length() { return Object.keys(mem).length; }, key: (i: number) => Object.keys(mem)[i] ?? null, getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => { mem[k] = v; }, removeItem: (k: string) => { delete mem[k]; }, clear: () => {} } as unknown as Storage;
  const results: any[] = [];
  const safe = createPart1SafeStateStorage(storage);
  for (const [label, mutate] of [["completedEvents string", (s: any) => { s.completedEvents = "BROKEN"; }], ["inventory object", (s: any) => { s.inventory = {}; }], ["stats null", (s: any) => { s.stats = null; }], ["flags array", (s: any) => { s.flags = []; }], ["elapsedHours string", (s: any) => { s.elapsedHours = "12"; }], ["day NaN-as-null", (s: any) => { s.day = null; }], ["visitedNodes number", (s: any) => { s.visitedNodes = 3; }]] as Array<[string, (s: any) => void]>) {
    for (const k of Object.keys(mem)) delete mem[k];
    mem["save"] = goodStr; mem["save:last-valid"] = goodStr;
    const broken = JSON.parse(goodStr); mutate(broken.state); mem["save"] = JSON.stringify(broken);
    const got = safe.getItem("save") as string | null;
    results.push({ label, restoredBackup: got === goodStr, returnedBroken: got === mem["save"] });
  }
  // the normal path: a good active save is returned as it is and no backup is touched
  for (const k of Object.keys(mem)) delete mem[k]; mem["save"] = goodStr;
  const normal = safe.getItem("save") === goodStr;
  for (const row of results) {
    if (!row.restoredBackup || row.returnedBroken) failures.push(`broken_copy_not_restored:${row.label}`);
  }
  if (results.length !== 7) failures.push(`broken_copy_cases:${results.length}`);
  if (!normal) failures.push("normal_path_touched");
  const brokenProblems = [["completedEvents", (st: any) => { st.completedEvents = "BROKEN"; }], ["inventory", (st: any) => { st.inventory = {}; }], ["stats", (st: any) => { st.stats = null; }], ["flags", (st: any) => { st.flags = []; }], ["elapsedHours", (st: any) => { st.elapsedHours = "12"; }], ["day", (st: any) => { st.day = null; }], ["visitedNodes", (st: any) => { st.visitedNodes = 3; }]] as Array<[string, (s: any) => void]>;
  for (const [field, mutate] of brokenProblems) { const st = structuredClone(goodState) as any; mutate(st); if (part1SaveShapeProblem(st) !== field) failures.push(`shape_problem_not_named:${field}`); }
  console.log(JSON.stringify({ files, envelopes, rejected, bare, bareRejected, results, normalPathUntouched: normal, fixture: "in-test version-8 contract fixture; no real save read", failures }, null, 1));
  if (failures.length) { console.error(`[safe-storage-r215] FAIL ${failures.join(",")}`); process.exitCode = 1; }
}
main();
