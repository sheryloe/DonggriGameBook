// r215 gap #2: a good save passes the shape check; broken copies are rejected and the last good copy is restored.
async function main() {
  const R = "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook";
  const { part1SaveShapeProblem, createPart1SafeStateStorage, part1SaveFileProblem, importPart1SaveFile, getPart1SaveState, getPart1LastSaveFailed } = await import(`${R}/apps/part1/src/store/part1SafeStorage`);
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
  // r262: a chapter outside Part 1 is a broken record; no chapter (null or absent) and CH01~CH05 are not.
  for (const id of [null, undefined, "CH01", "CH02", "CH03", "CH04", "CH05"]) if (part1SaveShapeProblem({ ...goodState, currentChapterId: id }) !== null) failures.push(`chapter_rejected:${id}`);
  for (const id of ["CH99", "CH00", "CH06", "ch01", "", 2]) {
    const bad = JSON.stringify({ state: { ...goodState, currentChapterId: id }, version: 8 });
    for (const k of Object.keys(mem)) delete mem[k]; mem["save"] = bad; mem["save:last-valid"] = goodStr;
    if (part1SaveShapeProblem(JSON.parse(bad).state) !== "currentChapterId") failures.push(`chapter_accepted:${id}`);
    if (safe.getItem("save") !== goodStr) failures.push(`chapter_backup_not_restored:${id}`);
    if (part1SaveFileProblem(bad) === null) failures.push(`chapter_import_accepted:${id}`);
    safe.setItem("save", goodStr);
    if (mem["save:quarantine"] !== bad || mem["save:last-valid"] !== goodStr) failures.push(`chapter_original_lost:${id}`);
  }
  // r262: an unreadable record is never replaced unless a quarantine slot holds it (r266: numbered slots after the first two, up to 32).
  const older = "{older-broken", newer = JSON.stringify({ state: goodState, version: 9 }), third = "{third-broken";
  const reset = (entries: Record<string, string>) => { for (const k of Object.keys(mem)) delete mem[k]; Object.assign(mem, entries); };
  const slots = () => Object.keys(mem).filter((k) => k.includes("quarantine")).sort().join(",");
  // slot 1 already full, no backup: start-up keeps both, and the new run's writes add no more copies
  reset({ save: newer, "save:quarantine": older });
  safe.getItem("save"); safe.getItem("save"); safe.setItem("save", goodStr); safe.setItem("save", goodStr);
  if (mem["save:quarantine"] !== older || mem["save:quarantine-2"] !== newer || mem["save"] !== goodStr || slots() !== "save:quarantine,save:quarantine-2") failures.push("second_original_not_kept");
  // the same, restored from a backup: the first write keeps the unreadable record
  reset({ save: newer, "save:quarantine": older, "save:last-valid": goodStr });
  safe.getItem("save"); safe.setItem("save", goodStr);
  if (mem["save:quarantine"] !== older || mem["save:quarantine-2"] !== newer) failures.push("second_original_not_kept_with_backup");
  // already kept: no duplicate
  reset({ save: older, "save:quarantine": older });
  safe.getItem("save"); safe.setItem("save", goodStr);
  if (slots() !== "save:quarantine" || mem["save"] !== goodStr) failures.push("duplicate_quarantine");
  // r266 (review M1): both fixed slots full used to refuse every later save and import. The third unreadable record now goes to the next numbered slot
  // (`:quarantine-3`) and the save goes through; nothing kept before is touched.
  reset({ save: third, "save:quarantine": older, "save:quarantine-2": newer });
  safe.getItem("save");
  const bootMessage = getPart1SaveState().message;
  safe.setItem("save", goodStr); safe.setItem("save", goodStr);
  if (mem["save"] !== goodStr || mem["save:quarantine"] !== older || mem["save:quarantine-2"] !== newer || mem["save:quarantine-3"] !== third || slots() !== "save:quarantine,save:quarantine-2,save:quarantine-3") failures.push("third_unreadable_not_kept");
  if (getPart1SaveState().code !== "saved" || getPart1LastSaveFailed() || !bootMessage.includes("따로 보관했습니다")) failures.push("third_unreadable_save_refused");
  // every slot up to the cap (32) full: nothing is written, the player is told the way out, and it stays that way on retry
  const fullSlots: Record<string, string> = Object.fromEntries(Array.from({ length: 32 }, (_, i) => [i === 0 ? "save:quarantine" : `save:quarantine-${i + 1}`, `{kept-${i + 1}`]));
  reset({ save: third, ...fullSlots });
  safe.getItem("save");
  const capMessage = getPart1SaveState().message;
  safe.setItem("save", goodStr); safe.setItem("save", goodStr);
  if (mem["save"] !== third || Object.keys(mem).length !== 33 || Object.entries(fullSlots).some(([k, v]) => mem[k] !== v)) failures.push("full_slots_overwritten");
  if (getPart1SaveState().status !== "degraded" || getPart1SaveState().code !== "readback" || !getPart1LastSaveFailed() || !capMessage.includes("보관하지 못해") || !capMessage.includes("「기록 지우고 처음부터」") || !getPart1SaveState().message.includes("「기록 지우고 처음부터」")) failures.push("full_slots_silent");
  // import goes through the same rule (a refused import does not stop this page's writes, so the checks below still run)
  const capImport = importPart1SaveFile(storage, "save", goodStr);
  if (capImport.ok || mem["save"] !== third || !capImport.reason.includes("「기록 지우고 처음부터」")) failures.push("import_overwrote_unkept");
  // storage refuses the copy (quota) or drops it silently: the record stays
  for (const mode of ["quota", "ignored"]) {
    reset({ save: third });
    const refusing = { getItem: (k: string) => mem[k] ?? null, removeItem: (k: string) => { delete mem[k]; }, setItem: (k: string, v: string) => { if (!k.includes("quarantine")) mem[k] = v; else if (mode === "quota") throw Object.assign(new Error("full"), { name: "QuotaExceededError" }); } } as unknown as Storage;
    const limited = createPart1SafeStateStorage(refusing);
    limited.getItem("save"); limited.setItem("save", goodStr);
    if (mem["save"] !== third || getPart1SaveState().status !== "degraded" || (mode === "quota" && getPart1SaveState().code !== "quota")) failures.push(`refused_copy_overwritten:${mode}`);
  }
  // import with a free slot keeps the unreadable record first (last: a successful import stops this page's writes)
  reset({ save: third, "save:quarantine": older });
  if (!importPart1SaveFile(storage, "save", goodStr).ok || mem["save:quarantine-2"] !== third || mem["save"] !== goodStr) failures.push("import_lost_unreadable");
  console.log(JSON.stringify({ files, envelopes, rejected, bare, bareRejected, results, normalPathUntouched: normal, fixture: "in-test version-8 contract fixture; no real save read", failures }, null, 1));
  if (failures.length) { console.error(`[safe-storage-r215] FAIL ${failures.join(",")}`); process.exitCode = 1; }
}
main();
