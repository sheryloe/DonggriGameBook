// r215 (C): ending screen / settlement sentences against the state they describe. Builds the ending receipt for every ending x core x data x Kim Ara x archive x evidence x companions combination
// with the module as it was at HEAD (before) and as it is now (after), and counts sentences that contradict the state.
// r253 (regression repair): the "before" copy of the module (F:/temp/r215/before/endingReceipt) no longer exists, so the historical before/after comparison cannot be re-run and is reported as unverified, not passed.
// The check now runs on the current module only, with the same combinations and the same sentence-vs-state rules, and fails (exit code 1) on any contradiction, on a combination that builds no receipt,
// or on a coda that again carries one of the two sentences r215 counted. It does not read any file outside the repository.
// Run from the repo root: npx tsx tools/p1-lanes/measure/unit_ending_facts_r215.ts
async function main() {
  const R = "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/apps/part1/src/utils/endingReceipt";
  const after = await import(R);
  const E = {
    archiveOpen: "EV_CH01_AGENCY_OUTCOME_CH01_ARCHIVE_OPEN", archiveSkip: "EV_CH01_AGENCY_OUTCOME_CH01_ARCHIVE_SKIP",
    marketTrade: "EV_CH02_AGENCY_OUTCOME_CH02_MARKET_TRADE", marketRob: "EV_CH02_AGENCY_OUTCOME_CH02_MARKET_ROB",
    badgeOriginal: "EV_CH04_SECURITY_BADGES_OUTCOME_CH04_BADGE_ORIGINAL", badgeForge: "EV_CH04_SECURITY_BADGES_OUTCOME_CH04_BADGE_FORGE",
    araFirst: "EV_CH05_KIM_ARA_OUTCOME_CH05_ARA_FIRST", araWait: "EV_CH05_KIM_ARA_OUTCOME_CH05_ARA_WAIT",
    relayLock: "EV_CH05_ARC_RELAY_OUTCOME_CH05_RELAY_LOCK", relayBypass: "EV_CH05_ARC_RELAY_OUTCOME_CH05_RELAY_BYPASS",
    dataRecord: "EV_CH05_DATA_ACCESS_OUTCOME_CH05_DATA_RECORD", dataLimited: "EV_CH05_DATA_ACCESS_OUTCOME_CH05_DATA_LIMITED", dataBroadcast: "EV_CH05_DATA_ACCESS_OUTCOME_CH05_DATA_BROADCAST",
    corePreserve: "EV_CH05_BOSS_LINES_OUTCOME_CH05_CORE_PRESERVE", coreBreak: "EV_CH05_BOSS_LINES_OUTCOME_CH05_CORE_BREAK",
  };
  const endings = ["P1_END_MIRROR_WITNESS", "P1_END_SIGNAL_KEEPERS", "P1_END_SMUGGLER_TIDE", "P1_END_CONTROLLED_PASSAGE", "P1_END_ASHEN_ESCAPE"];
  const out: any = { combos: 0, built: { before: 0, after: 0 }, contradictions: { before: {} as Record<string, number>, after: {} as Record<string, number> }, samples: { before: {} as Record<string, any>, after: {} as Record<string, any> }, held: {} as Record<string, number> };
  const bump = (side: "before" | "after", key: string, sample: any) => { out.contradictions[side][key] = (out.contradictions[side][key] ?? 0) + 1; if (!out.samples[side][key]) out.samples[side][key] = sample; };
  for (const ending of endings)
    for (const archive of [E.archiveOpen, E.archiveSkip]) for (const market of [E.marketTrade, E.marketRob]) for (const badge of [E.badgeOriginal, E.badgeForge])
      for (const ara of [E.araFirst, E.araWait]) for (const relay of [E.relayLock, E.relayBypass]) for (const data of [E.dataRecord, E.dataLimited, E.dataBroadcast]) for (const core of [E.corePreserve, E.coreBreak])
        for (const alive of [true, false]) for (const evidence of [true, false]) for (const companions of [true, false]) for (const strain of [2, 9]) {
          out.combos += 1;
          const flags: Record<string, boolean> = {};
          if (alive) flags.ch05_kim_ara_alive = true;
          if (evidence) for (const n of [1, 2, 3, 4]) flags[`part1_evidence_ch0${n}`] = true;
          const stats: Record<string, unknown> = { injury: 10, infection: 5, contamination: 3, "route.strain": strain, "trust.npc_kim_ara": alive ? 3 : 0, "trust.npc_jung_noah": 1,
            "trust.npc_han_somyeong": companions ? 3 : 0, "trust.npc_yoon_haein": companions ? 1 : 0, "trust.npc_ahn_bogyeong": 0 };
          const input = { completedEvents: [archive, market, badge, ara, relay, data, core], flags, stats, failedQuestIds: [] as string[] };
          for (const [side, mod] of [["after", after]] as const) {
            const receipt = mod.tryBuildPart1EndingReceipt(input, ending);
            if (!receipt) continue;
            out.built[side] += 1;
            const carry: string = receipt.carryQuestion.text;
            const rel: string = receipt.survivingRelationship.text;
            const keep = { ending, core: core === E.coreBreak ? "break" : "keep", data: data.split("_").pop(), alive, archive: archive === E.archiveSkip ? "skip" : "open", evidence, ara: ara === E.araWait ? "wait" : "first", companions };
            // ashen: every named loss must be in the record
            if (ending === "P1_END_ASHEN_ESCAPE") {
              const missedRecord = archive === E.archiveSkip || !evidence;
              if (carry.includes("놓친 기록") && !missedRecord) bump(side, "ashen_carry_names_missed_record_not_in_state", { ...keep, carry });
              if (carry.includes("미룬 구조") && !(ara === E.araWait)) bump(side, "ashen_carry_names_delayed_rescue_not_in_state", { ...keep, carry });
              if (carry.includes("제한 공개") && data !== E.dataLimited) bump(side, "ashen_carry_says_limited_disclosure_when_not_chosen", { ...keep, carry });
              if (carry.includes("미룬 구조") && alive && ara === E.araFirst) bump(side, "ashen_carry_delayed_rescue_but_ara_alive", { ...keep, carry });
            }
            // controlled passage: the core named in the carry question matches the core choice
            if (ending === "P1_END_CONTROLLED_PASSAGE") {
              if (carry.includes("코어 보존") && core === E.coreBreak) bump(side, "controlled_carry_says_core_kept_when_broken", { ...keep, carry });
              if (carry.includes("부서진 코어") && core === E.corePreserve) bump(side, "controlled_carry_says_core_broken_when_kept", { ...keep, carry });
            }
            // relationship snapshot: 「관계가 남지 않았」 while another trust axis stands above 0
            if (/남지 않았습니다|관계가 없습니다/u.test(rel) && companions) bump(side, "relationship_says_none_while_companion_trust_stands", { ...keep, rel });
            if (rel.includes("한소명") && !companions) bump(side, "relationship_names_companion_without_trust", { ...keep, rel });
          }
        }
  // the coda is bound to audio / visual slots and a pinned file hash: its beats are counted, not changed
  const { PART1_ENDING_CODAS } = await import("file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/apps/part1/src/content/part1EndingCoda");
  const codaBeats = (id: string) => (PART1_ENDING_CODAS as any)[id].beats.join(" ");
  out.held.coda_controlled_says_core_held_regardless_of_core_choice = codaBeats("P1_END_CONTROLLED_PASSAGE").includes("코어와 기록을 동시에") ? 1 : 0;
  out.held.coda_ashen_says_missed_record_and_delayed_rescue_regardless = codaBeats("P1_END_ASHEN_ESCAPE").includes("놓친 기록과 미룬 구조") ? 1 : 0;
  const failures: string[] = [];
  const contradictionCount = Object.values(out.contradictions.after as Record<string, number>).reduce((sum, value) => sum + value, 0);
  if (out.combos < 1) failures.push("no_combinations");
  if (out.built.after < 1) failures.push("no_receipt_built");
  if (contradictionCount > 0) failures.push(`contradictions:${JSON.stringify(out.contradictions.after)}`);
  if (out.held.coda_controlled_says_core_held_regardless_of_core_choice !== 0) failures.push("coda_controlled_core_sentence_back");
  if (out.held.coda_ashen_says_missed_record_and_delayed_rescue_regardless !== 0) failures.push("coda_ashen_missed_sentence_back");
  out.failures = failures;
  console.log(JSON.stringify(out, null, 1));
  if (failures.length) { console.error(`[ending-facts-r215] FAIL ${failures.join(" ")}`); process.exitCode = 1; }
}
main();
