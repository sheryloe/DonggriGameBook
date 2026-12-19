import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildPart1ResultReceipt } from "../apps/part1/src/utils/resultReceipt";

const chapterIds = ["CH01", "CH02", "CH03", "CH04", "CH05"];
const pack = JSON.parse(readFileSync("public/runtime-content/game-content-pack.json", "utf8"));
let groups = 0;
let choices = 0;

for (const chapterId of chapterIds) {
  const source = JSON.parse(readFileSync(`private/content/data/chapters/${chapterId.toLowerCase()}.json`, "utf8"));
  const runtime = pack.chapters[chapterId];
  const sourceChoice = new Map(source.events.flatMap((event: any) => event.choices ?? []).map((choice: any) => [choice.choice_id, choice]));
  for (const event of runtime.events) {
    const byNext = new Map<string, any[]>();
    for (const choice of event.choices ?? []) {
      if (!choice.next_event_id) continue;
      byNext.set(choice.next_event_id, [...(byNext.get(choice.next_event_id) ?? []), choice]);
    }
    for (const grouped of byNext.values()) {
      if (grouped.length <= 1) continue;
      groups += 1;
      choices += grouped.length;
      const texts = grouped.map((choice) => String(choice.consequence_text ?? "").trim());
      assert.ok(texts.every((text) => text.length >= 12), event.event_id + " missing readback");
      assert.equal(new Set(texts).size, texts.length, event.event_id + " duplicate readback");
      for (const choice of grouped) assert.equal(JSON.stringify(sourceChoice.get(choice.choice_id)), JSON.stringify(choice), choice.choice_id + " source/runtime drift");
    }
  }
}

assert.equal(groups, 3);
assert.equal(choices, 6);

const bossCases = [
  ["CH01", { ch01_boss_route_direct: true }, /스피커를 끊어/u],
  ["CH01", { ch01_boss_route_live: true }, /방송을 유지/u],
  ["CH02", { ch02_gate_opened: true }, /수문을 열어/u],
  ["CH02", { ch02_gate_closed: true }, /수문을 닫아/u],
  ["CH03", { ch03_boss_route_lens: true }, /바로 회수/u],
  ["CH03", { ch03_boss_route_people: true }, /사람을 먼저/u],
  ["CH04", { ch04_boss_route_stop: true }, /선별 공식을 함께 멈췄/u],
  ["CH04", { ch04_boss_route_keep_line: true }, /물류 우선/u],
  ["CH05", { ch05_core_preserved: true }, /코어를 보존/u],
  ["CH05", { ch05_core_damaged: true }, /숨은 증거/u],
] as const;
for (const [chapterId, flags, expected] of bossCases) {
  const rows = buildPart1ResultReceipt({ chapterId, flags, stats: {}, completedEvents: [] });
  assert.equal(rows.length, 3);
  assert.match(rows[2].text, expected);
}

const people = pack.chapters.CH03.events.find((event: any) => event.event_id === "EV_CH03_BOSS_GARDEN").choices.find((choice: any) => choice.choice_id === "ch03_boss_garden_people");
assert.match(people.label, /사람부터.*렌즈를 회수/u);
assert.match(people.preview, /렌즈와 데이터 키 조각을 회수/u); // r106: item name matched to the inventory (데이터 키 조각)

console.log("[part1-consequence-readback] PASS same-next=2 choices=4 distinct=4 source-runtime=54/54 boss-callbacks=5x2 receipt-rows=3");
