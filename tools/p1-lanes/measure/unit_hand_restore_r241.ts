// r241 (USER-20261205-P1-R241-PRERELEASE, rubric 43): the hand a reopened fight shows is the hand that was written when it was last drawn.
// Checks encodeEncounterHand / restoreEncounterHand (apps/part1/src/utils/encounterResolver.ts) over real draws of pickEncounterPatterns:
//   1. a hand written and read back with the same mark gives the same card ids in the same order (every chapter, read / unread, boss second half, several used-card states);
//   2. a mark that differs in any one field (fight, round, read, boss half, cards used) gives null, so the screen draws a new hand;
//   3. a save from before r241 (nothing stored), broken text, another version, an unknown card id, a repeated id, 0 or 5 cards and an oversized record give null;
//   4. the cards that come back are the registry's own objects (same odds and prices as a drawn card), never data from storage.
//   cd <repo> && npx tsx tools/p1-lanes/measure/unit_hand_restore_r241.ts [seeds=40]
const R = await import("../../../apps/part1/src/utils/encounterResolver");
const P = await import("../../../apps/part1/src/utils/encounterPatterns");
const seeds = Number(process.argv[2] ?? 40);
let bad = 0; let hands = 0; let mismatchChecks = 0; let junkChecks = 0;
const fail = (msg: string) => { bad += 1; if (bad <= 12) console.log("FAIL", msg); };
// A small deterministic generator so a failure can be reproduced.
let state = 1;
const rand = () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 4294967296; };
const realRandom = Math.random;
const loadout = { weaponChance: 0, armorReduction: 0, utilityChance: 0, medicalChance: 0 } as never;
const fights = [
  { chapter: "CH01", key: "ch01 yd-01 ev_ch01_first default_enemy" },
  { chapter: "CH02", key: "ch02 nd-03 ev_ch02_boss boss_ch02" },
  { chapter: "CH03", key: "ch03 jm-04 ev_ch03_boss boss_ch03" },
  { chapter: "CH04", key: "ch04 mj-02 ev_ch04_boss boss_ch04" },
  { chapter: "CH05", key: "ch05 pg-05 ev_ch05_boss boss_ch05" },
];
for (let seed = 1; seed <= seeds; seed += 1) {
  state = seed * 7919;
  Math.random = rand;
  for (const fight of fights) {
    for (const observed of [false, true]) {
      for (const secondPhase of [false, true]) {
        const drawn = R.orderOfferedPatterns(R.ensureAffordableEncounterPatterns(R.pickEncounterPatterns(fight.chapter, "ash", observed, loadout, fight.key, 10, 5, secondPhase), 60), {});
        if (drawn.length < 1 || drawn.length > 4) { fail(`draw size ${drawn.length} ${fight.key}`); continue; }
        const used: Record<string, number> = seed % 3 === 0 ? {} : { [drawn[0].id]: 1 + (seed % 2), ...(seed % 4 === 1 ? { [drawn[drawn.length - 1].id]: 1 } : {}) };
        const mark = { fight: fight.key, rounds: seed % 9, observed, secondPhase, used };
        const text = R.encodeEncounterHand(mark, drawn.map((card: { id: string }) => card.id));
        hands += 1;
        const back = R.restoreEncounterHand(text, { ...mark, used: { ...used } });
        if (!back) { fail(`same mark gave null ${fight.key} seed ${seed}`); continue; }
        if (back.map((card: { id: string }) => card.id).join("|") !== drawn.map((card: { id: string }) => card.id).join("|")) fail(`order or cards differ ${fight.key} seed ${seed}`);
        for (const card of back) if (card !== P.ENCOUNTER_PATTERNS.find((entry: { id: string }) => entry.id === card.id)) fail(`card is not the registry object ${card.id}`);
        // A used count of 0 is the same state as no entry.
        if (!R.restoreEncounterHand(text, { ...mark, used: { ...used, never_pressed_card: 0 } })) fail(`zero count changed the mark ${fight.key}`);
        const others = [
          { ...mark, fight: `${fight.key} x` },
          { ...mark, rounds: mark.rounds + 1 },
          { ...mark, observed: !observed },
          { ...mark, secondPhase: !secondPhase },
          { ...mark, used: { ...used, [drawn[0].id]: (used[drawn[0].id] ?? 0) + 1 } },
          { ...mark, used: { ...used, extra_card: 1 } },
        ];
        for (const other of others) { mismatchChecks += 1; if (R.restoreEncounterHand(text, other) !== null) fail(`mismatch accepted ${JSON.stringify(other).slice(0, 120)}`); }
      }
    }
  }
}
Math.random = realRandom;
const mark = { fight: "ch01 yd-01 ev default_enemy", rounds: 2, observed: false, secondPhase: false, used: { watch_cycle: 1 } };
const ids = P.ENCOUNTER_PATTERNS.slice(0, 4).map((card: { id: string }) => card.id);
const good = R.encodeEncounterHand(mark, ids);
if (!R.restoreEncounterHand(good, mark)) fail("control record not read");
const parsed = JSON.parse(good);
const junk: Array<[string, unknown]> = [
  ["nothing stored (save from before r241)", null],
  ["undefined", undefined],
  ["empty text", ""],
  ["broken text", good.slice(0, 30)],
  ["a number", "7"],
  ["null text", "null"],
  ["an array", "[]"],
  ["another version", JSON.stringify({ ...parsed, v: 2 })],
  ["no version", JSON.stringify({ ...parsed, v: undefined })],
  ["unknown card id", JSON.stringify({ ...parsed, ids: [ids[0], ids[1], ids[2], "no_such_card_r241"] })],
  ["repeated card id", JSON.stringify({ ...parsed, ids: [ids[0], ids[0], ids[2], ids[3]] })],
  ["no cards", JSON.stringify({ ...parsed, ids: [] })],
  ["five cards", JSON.stringify({ ...parsed, ids: P.ENCOUNTER_PATTERNS.slice(0, 5).map((card: { id: string }) => card.id) })],
  ["ids not a list", JSON.stringify({ ...parsed, ids: "watch_cycle" })],
  ["id not text", JSON.stringify({ ...parsed, ids: [1, 2, 3, 4] })],
  ["rounds as text", JSON.stringify({ ...parsed, rounds: "2" })],
  ["oversized", JSON.stringify({ ...parsed, pad: "x".repeat(2100) })],
];
for (const [name, raw] of junk) { junkChecks += 1; if (R.restoreEncounterHand(raw as string, mark) !== null) fail(`junk accepted: ${name}`); }
console.log(`${bad === 0 ? "PASS" : "FAIL"} hand restore: hands=${hands} same-mark round trips identical, mismatch marks rejected=${mismatchChecks}, junk records rejected=${junkChecks}, bad=${bad}, storage key=${R.ENCOUNTER_HAND_STORAGE_KEY}`);
process.exit(bad === 0 ? 0 : 1);
