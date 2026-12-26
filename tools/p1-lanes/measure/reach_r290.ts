// r290: reads the runs written by returning_r290.ts: how many runs showed each returning block, whether two of them stood on one screen, whether a block's facts disagree with the flags and the bag of that same screen,
// and the ending lines each run would get. Usage: npx tsx tools/p1-lanes/measure/reach_r290.ts <runs.json> [more.json ...]
import fs from "node:fs";
import { part1ReturningChoices } from "../../../apps/part1/src/content/part1EndingCoda";

const scenes = JSON.parse(fs.readFileSync("tools/p1-lanes/content/r286_returning_scenes.json", "utf8")).scenes as any[];
const known = new Map<string, any>();
for (const scene of scenes) for (const block of scene.blocks) known.set(block.block_id, { ...block, event: scene.event_id });
const runs = process.argv.slice(2).flatMap((file) => JSON.parse(fs.readFileSync(file, "utf8")) as any[]);

const reach = new Map<string, number>([...known.keys()].map((id) => [id, 0]));
const problems: string[] = [];
let screens = 0, withBlock = 0;
// Facts a new block states, against the flags and the bag of the same screen. Only flags the chapter files really write are used, so every rule can fail.
const RULES: { text: RegExp; ok: (flags: Set<string>, items: Record<string, number>) => boolean; why: string }[] = [
  { text: /강민재가 여의도에서|강민재의 마른기침/u, ok: (f) => f.has("rescued_writer") && !f.has("left_writer"), why: "강민재를 구하지 않은 판" },
  { text: /강민재의 대조 원고|강민재 이름 옆/u, ok: (f) => f.has("left_writer") && !f.has("rescued_writer"), why: "강민재를 구한 판" },
  { text: /강민재가 적어 준/u, ok: (f) => f.has("ch01_writer_testimony_shared"), why: "강민재에게 듣지 않은 판" },
  { text: /정노아가 식량바/u, ok: (f) => f.has("ch01_noah_escort"), why: "정노아와 함께 나오지 않은 판" },
  { text: /백도형 장부의 이름/u, ok: (f) => f.has("baek_ledger_seized") && f.has("baek_dohyeong_detained") && !f.has("baek_dohyeong_expelled"), why: "백도형 장부가 없거나 쫓겨난 판" },
  { text: /백도형의 손님 이름은 장부째/u, ok: (f) => f.has("baek_dohyeong_expelled") && !f.has("baek_ledger_seized") && !f.has("baek_dohyeong_detained"), why: "백도형 장부를 가진 판" },
  { text: /김아라를 적는다|김아라 이름을 적는다/u, ok: (f) => !f.has("ch05_kim_ara_alive") && !f.has("ch05_ara_delayed"), why: "김아라 일이 이미 정해진 판" },
  { text: /축전기/u, ok: (_, i) => i.itm_highcap_capacitor > 0, why: "축전기가 가방에 없음" },
  { text: /^렌즈의/u, ok: (_, i) => i.itm_relay_lens > 0, why: "중계 렌즈가 가방에 없음" },
  { text: /건진 방송 로그/u, ok: (_, i) => i.itm_broadcast_log > 0, why: "방송 로그가 가방에 없음" },
  { text: /보안 배지/u, ok: (_, i) => i.itm_security_badge > 0, why: "보안 배지가 가방에 없음" },
  { text: /수로 지도/u, ok: (_, i) => i.itm_waterway_map > 0, why: "수로 지도가 가방에 없음" },
];
/** A person named by a new block has to be known by then: named or speaking in an older line of the same run, or on the same screen. */
const PEOPLE = ["강민재", "정노아", "안보경", "김아라", "백도형", "류세온", "한소명", "한예지", "서진서", "오태식", "윤해인"];
const speakers = new Map<string, string>();
for (const n of [1, 2, 3, 4, 5]) for (const event of JSON.parse(fs.readFileSync(`private/content/data/chapters/ch0${n}.json`, "utf8")).events) for (const block of event.text?.scene_blocks ?? []) speakers.set(block.block_id, block.speaker_label ?? "");
const fired = new Map<string, number>();
for (const [index, run] of runs.entries()) {
  const seen = new Set<string>(); const met = new Set<string>();
  for (const shown of run.shown) {
    screens += 1;
    const mine = shown.blocks.filter((block: any) => known.has(block.id));
    if (mine.length) withBlock += 1;
    if (mine.length > 1) problems.push(`판 ${index} ${shown.event}: 새 블록 ${mine.length}개`);
    const flags = new Set<string>(shown.flags);
    const others = shown.blocks.filter((block: any) => !known.has(block.id)).map((block: any) => `${speakers.get(block.id) ?? ""} ${block.lines.join(" ")}`).join(" ");
    for (const person of PEOPLE) if (others.includes(person)) met.add(person);
    for (const block of mine) {
      seen.add(block.id);
      for (const condition of known.get(block.id).conditions ?? []) {
        const no = condition.startsWith("!"), flag = condition.replace(/^!?flag:/u, "");
        if (flags.has(flag) === no) problems.push(`판 ${index} ${block.id}: 조건 ${condition} 이 화면 상태와 다름`);
      }
      const text = block.lines.join(" ");
      for (const rule of RULES) if (rule.text.test(text)) { fired.set(rule.why, (fired.get(rule.why) ?? 0) + 1); if (!rule.ok(flags, shown.items)) problems.push(`판 ${index} ${block.id}: ${rule.why}`); }
      for (const person of PEOPLE) if (text.includes(person)) { fired.set(`처음 나오는 사람 ${person}`, (fired.get(`처음 나오는 사람 ${person}`) ?? 0) + 1); if (!met.has(person)) problems.push(`판 ${index} ${block.id}: ${person} 이 앞에 나온 적 없음`); }
    }
  }
  for (const id of seen) reach.set(id, reach.get(id)! + 1);
}
const none = [...reach].filter(([, count]) => count === 0).map(([id]) => id);
console.log(`판 ${runs.length} · 장면 화면 ${screens} · 새 블록이 나온 화면 ${withBlock}`);
for (const [id, count] of reach) console.log(`${String(count).padStart(4)}  ${id}`);
console.log(`한 번도 안 나온 블록 ${none.length}${none.length ? `: ${none.join(", ")}` : ""}`);
console.log(`규칙이 실제로 본 횟수: ${[...fired].map(([why, n]) => `${why} ${n}`).join(" · ")}`);
console.log(`어긋남 ${problems.length}`); for (const row of [...new Set(problems)].slice(0, 20)) console.log("  ", row);

const byEnding = new Map<string, { runs: number; min: number; texts: Map<string, number> }>();
for (const run of runs) {
  if (!run.ending) continue;
  const rows = part1ReturningChoices(run.ending, run.state.flags) as any[];
  const entry = byEnding.get(run.ending) ?? { runs: 0, min: 9, texts: new Map() };
  entry.runs += 1; entry.min = Math.min(entry.min, rows.length);
  for (const row of rows) { const text = row.text ?? row.line ?? JSON.stringify(row); entry.texts.set(text, (entry.texts.get(text) ?? 0) + 1); }
  byEnding.set(run.ending, entry);
}
for (const [ending, entry] of byEnding) {
  console.log(`\n${ending} 판 ${entry.runs} · 한 판에 가장 적은 줄 ${entry.min} · 서로 다른 줄 ${entry.texts.size}`);
  for (const [text, count] of [...entry.texts].sort((a, b) => b[1] - a[1])) console.log(`${String(count).padStart(4)}  ${text}`);
}
