// Two choices of the same decision may not land on the same scene.
//
//   node scripts/story/verify-outcome-ownership.mjs
//   node scripts/story/verify-outcome-ownership.mjs --list-travel
//
// WI-57 gave each choice its own scene event and repointed the choice at it. That
// changed what `choices[0].next_event_id` MEANS: before, it was a handle on "where
// this event goes"; after, it is the first choice's private scene. Every choice
// added later copied that field to find the shared destination and quietly
// inherited someone else's narration.
//
// The defect is invisible to every other gate: the graph is connected, the JSON is
// valid, the scene exists and reads well. It is only wrong about WHO.
//
// ── this gate took three tries, and the first two failed in opposite ways ──
//
// 1. BY NAME. It matched `_OUTCOME_` and certified everything green while
//    ch20_result_seal_broken still played EV_CH20_RESULT_ORDER - a scene event that
//    simply is not called _OUTCOME_. In the LAST chapter's result event, "뜯긴
//    봉인을 결과 기록에 남긴다" printed the order-selection narration. The gate had
//    the same shape as the bug it hunts: it inspected one of two doors and
//    certified the half it looked at as the whole.
//
// 2. BY REACHABILITY. "a destination carrying scene_blocks, reached twice" - 164
//    failures, nearly all of them EV_CHNN_FIELD_HUB. Every outcome scene in a
//    chapter converges back on its hub, and that is exactly right. Convergence is
//    not co-ownership.
//
// What actually distinguishes the defect is SIBLINGHOOD. A result scene belongs to
// one choice OF ONE DECISION. Two siblings of the same event landing on the same
// scene means one of them narrates the other's action - the defect stated exactly,
// with no claim about anything further downstream.
//
// ── which destinations count, and why it is a type and not a list ──
//
// Siblinghood alone still over-fires: EV_CH03_STAIR_AMBUSH's two choices both reach
// EV_CH03_SHOWROOM_SWEEP, and that is right - it is a PLACE. Its scene narrates the
// room you walked into, not the choosing of a way in. Two ways through a corridor
// arriving at the same corridor is convergence, not co-ownership.
//
// The data already carries the distinction in event_type. A result is narrated by
// story / outcome / result / scene; a destination you TRAVEL to is exploration /
// combat / danger / boss / choice / briefing / extraction / dialogue. So the rule
// reads off the schema instead of naming exceptions - EV_CH20_RESULT_ORDER is
// `result` and is caught, EV_CH03_SHOWROOM_SWEEP is `exploration` and is not.
//
// `dialogue` sits on the travel side, and that is a judgement worth stating rather
// than burying. It is what EV_CHNN_ROUTE's entry points are typed, and a route
// entry narrates the road, not the choosing - which is why an earlier draft had to
// carve those ten out by hand. Reading the type instead removes that exemption.
// The cost is a real blind spot: a per-choice result scene typed `dialogue` would
// pass unseen. None exists today (the WI-62 branch events are `story`), and if one
// is ever authored, this gate will not be the thing that catches it.
//
// Read-only.

import fs from 'node:fs';

const LIST = process.argv.includes('--list-travel');

// destinations that NARRATE a result - these belong to one choice
const NARRATES = new Set(['story', 'outcome', 'result', 'scene']);

const shared = [];
const travelled = [];
let decisions = 0;
let scenes = 0;

for (let i = 1; i <= 20; i += 1) {
  const cid = `ch${String(i).padStart(2, '0')}`;
  const doc = JSON.parse(fs.readFileSync(`private/content/data/chapters/${cid}.json`, 'utf8'));
  const byId = new Map((doc.events ?? []).map((e) => [e.event_id, e]));
  const hasScene = (id) => ((byId.get(id)?.text ?? {}).scene_blocks ?? []).length > 0;

  for (const ev of doc.events ?? []) {
    const list = (ev.choices ?? []).filter((c) => c.next_event_id);
    if (list.length < 2) continue;
    decisions += 1;

    const byDest = new Map();
    for (const ch of list) {
      if (!hasScene(ch.next_event_id)) continue;
      if (!byDest.has(ch.next_event_id)) byDest.set(ch.next_event_id, []);
      byDest.get(ch.next_event_id).push(ch.choice_id);
    }
    scenes += byDest.size;

    for (const [dest, owners] of byDest) {
      if (owners.length < 2) continue;
      const type = byId.get(dest)?.event_type ?? '';
      if (!NARRATES.has(type)) { travelled.push(`${cid}  ${ev.event_id} -> ${dest}  [${type}]  ${owners.join(' ')}`); continue; }
      shared.push(`${cid}  ${ev.event_id} -> ${dest}  [${type}]\n        ${owners.join('\n        ')}`);
    }
  }
}

console.log('scene ownership  (형제 판정 - 같은 결정의 선택지 둘이 같은 장면에 닿는가)');
console.log(`  decisions scanned         : ${decisions}`);
console.log(`  scene destinations        : ${scenes}`);
// A count, not only a comment. N=0 because nothing does it and N=0 because the
// gate never looks must not read the same in the output - otherwise the moment
// someone authors a per-choice result scene typed `dialogue`, this prints "all
// clear" and means "I did not check".
const byType = new Map();
for (const row of travelled) {
  const type = /\[([a-z_]+)\]/.exec(row)?.[1] ?? '?';
  byType.set(type, (byType.get(type) ?? 0) + 1);
}
const breakdown = [...byType].sort((a, b) => b[1] - a[1]).map(([t, n]) => `${t} ${n}`).join(' · ') || '없음';
console.log(`  shared travel targets     : ${travelled.length}   (장소로 합류 - 게이트 범위 밖)`);
console.log(`      범위 밖 내역           : ${breakdown}`);
console.log(`      그중 dialogue 형제 공유 : ${byType.get('dialogue') ?? 0}건 - 게이트 범위 밖 (canon 8-19)`);
if (LIST) travelled.forEach((e) => console.log('      ' + e));
console.log(`  scenes shared by siblings : ${shared.length}   (gate: must be 0)`);
shared.forEach((s) => console.log('    ' + s));
process.exit(shared.length === 0 ? 0 : 1);
