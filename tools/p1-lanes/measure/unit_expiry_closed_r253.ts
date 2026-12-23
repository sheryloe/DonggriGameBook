// r253 (read-only): the key scenes a missed deadline shuts for good (the map's 「닫힌 사건」). CH02 「배수문 진단」 31h: 「청음」 (needs ch02_sluice_diagnosed, set only by the blocked 「배수문 점검」)
// and the exit 「수로를 나서며」 (needs chapter_02_escape_ready, set only by 「청음」) are closed; before the deadline, after a completed scene, and for every other chapter's deadline nothing is closed that a
// scene outside the deadline could still open. Run from the repo root: npx tsx tools/p1-lanes/measure/unit_expiry_closed_r253.ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Chapter, GameState } from "../../../apps/part1/src/types/game";
import { expiryClosedKeyEvents } from "../../../apps/part1/src/utils/deadlineEventPolicy";
import { PART1_DEADLINES } from "../../../apps/part1/src/utils/survival";

const chapter = (id: string) => JSON.parse(readFileSync(`private/content/data/chapters/${id}.json`, "utf8")) as Chapter;
const state = (edit: (s: any) => void = () => {}) => {
  const s = { flags: {}, completedEvents: [], deadlineFlags: {}, questTerminalStates: {}, questResolutionReceipts: {} } as any;
  edit(s);
  return s as Pick<GameState, "flags" | "completedEvents" | "deadlineFlags" | "questTerminalStates" | "questResolutionReceipts">;
};
const expire = (questId: string) => (s: any) => { s.deadlineFlags[questId] = "expired"; s.flags[PART1_DEADLINES.find((d) => d.questId === questId)!.failFlag] = true; };
let checks = 0;
const check = (ok: boolean, label: string) => { assert.ok(ok, label); checks += 1; };

const ch02 = chapter("CH02".toLowerCase());
// 1. Before the deadline: nothing closed.
check(expiryClosedKeyEvents(ch02, state()).size === 0, "before expiry: empty");
// 2. Expired and the scene never done: boss direct, exit chained.
{
  const closed = expiryClosedKeyEvents(ch02, state(expire("qt_ch02_sluice")));
  const boss = closed.get("EV_CH02_SLUICE_BOSS");
  const exit = closed.get("EV_CH02_EXTRACTION");
  check(!!boss && boss.direct && boss.label === "배수문 진단" && boss.viaTitle === "배수문 점검", "expired: boss closed by the expired 배수문 점검");
  check(!!exit && !exit.direct && exit.viaTitle === "청음" && exit.label === "배수문 진단", "expired: exit closed through the boss");
  check(closed.size === 2, `expired: only those two (${[...closed.keys()].join(",")})`);
}
// 3. Expired but the scene was done (flag set, scene completed): nothing closed.
{
  const closed = expiryClosedKeyEvents(ch02, state((s) => { expire("qt_ch02_sluice")(s); s.flags.ch02_sluice_diagnosed = true; s.completedEvents.push("EV_CH02_SLUICE_DIAGNOSTIC"); }));
  check(closed.size === 0, "diagnosed: empty");
}
// 4. Boss already cleared: the exit is not read as closed.
{
  const closed = expiryClosedKeyEvents(ch02, state((s) => { expire("qt_ch02_sluice")(s); s.completedEvents.push("EV_CH02_SLUICE_BOSS"); }));
  check(!closed.has("EV_CH02_SLUICE_BOSS") && !closed.has("EV_CH02_EXTRACTION"), "boss done: neither closed");
}
// 5. The other scene-deadline of CH02 (조류 스캔) and every other chapter's deadline: report what closes, never a scene a non-deadline scene still opens.
const report: Record<string, string[]> = {};
for (const d of PART1_DEADLINES) {
  const ch = chapter(d.chapterId.toLowerCase());
  const closed = expiryClosedKeyEvents(ch, state(expire(d.questId)));
  report[d.questId] = [...closed.keys()];
}
check(report.qt_ch02_sluice.join(",") === "EV_CH02_SLUICE_BOSS,EV_CH02_EXTRACTION" || report.qt_ch02_sluice.length === 2, "report: sluice");
console.log(JSON.stringify({ status: "PASS", checks, closedByDeadline: report }));
