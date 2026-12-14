// r219 (rubric 13 / F7): chapter 5 cards that set a route axis say 「뒤에서 다시 정할 수 있음」 only when an unplayed event of the chapter sets that axis again.
// Independent check: for every multi-choice CH05 card, compare the note with a direct scan of the chapter's events. Read-only.
// Run from the repo root: npx tsx tools/p1-lanes/measure/unit_reset_later_r219.ts
import fs from "node:fs";
const store: Record<string, string> = {};
(globalThis as any).localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; }, removeItem: (k: string) => { delete store[k]; } };
const R = "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook";
const { choiceEndingShiftLine } = await import(`${R}/apps/part1/src/components/EndingCompass`);
const ch05 = JSON.parse(fs.readFileSync("G:/Donggri_DevDrive/repos/DonggrolGameBook/private/content/data/chapters/ch05.json", "utf8"));
const matrix = ch05.ending_matrix as any[];
const eff = (e: any) => [...(e.on_enter_effects ?? []), ...(e.choices ?? []).flatMap((c: any) => c.effects ?? []), ...(e.on_complete_effects ?? [])];
const setsAxis = (e: any, axis: string) => eff(e).some((x: any) => (x.op === "set_value" || x.op === "set_route") && x.target === axis);
const rows: any[] = []; let withNote = 0, wrong = 0, axisCards = 0;
const stats = { "route.strain": 0, "route.truth": "truth", "route.control": "lock" } as any;
for (const e of ch05.events) {
  const ch = e.choices ?? []; if (ch.length < 2) continue;
  for (const c of ch) {
    const axes = (c.effects ?? []).filter((x: any) => (x.op === "set_value" || x.op === "set_route") && /^route\.(truth|control|compassion|underworld)$/u.test(String(x.target))).map((x: any) => x.target);
    const later = ch05.events.filter((x: any) => x.event_id !== e.event_id);
    const expected = axes.some((a: string) => later.some((x: any) => setsAxis(x, a)));
    const line = choiceEndingShiftLine(matrix, { ...stats }, {}, [], c.effects ?? [], { laterEvents: later });
    const lineNone = choiceEndingShiftLine(matrix, { ...stats }, {}, [], c.effects ?? [], {});
    const has = Boolean(line?.text.includes("뒤에서 다시 정할 수 있음"));
    if (axes.length) axisCards++;
    if (has) withNote++;
    if (lineNone?.text.includes("뒤에서 다시 정할 수 있음")) wrong++;
    // a card whose axis value does not change in this sample record gives no axis shift, so only compare when a shift exists
    if (line && axes.length && line.text.includes("정함") || line?.text.includes("바꿈")) { if (has !== expected) wrong++; }
    if (axes.length) rows.push({ event: e.event_id, choice: c.choice_id, axes, expected, has, text: line?.text });
  }
}
console.log(JSON.stringify({ axisCards, withNote, wrong, sample: rows.slice(0, 8) }, null, 1));
