// Give P1's lock reasons a human name, and let a missed deadline say so.
//
//   node scripts/story/generate-flag-labels.mjs [--check]
//
// P1 prints its lock reason through describeCondition, which for a flag returned
// `앞선 단서 필요: ${key}` - the raw code identifier, shown to the player next to
// the authored condition_hint that already says the same thing in Korean. 37
// distinct keys reach that path. verify-voice-rules bans exactly this in the
// chapter data and never saw it, because this one is in code: the same
// data-versus-code layer as the two-op route enum blind spot.
//
// The label is not invented. Every one of these flags is set by a choice that
// already has an authored label ("배수문 제어실을 진단한다"), so the name the player
// sees is the name of the action that would have set it. Where only an event sets
// it, the event title is used. Anything neither has is left out and falls back to
// a generic phrase WITHOUT the identifier - no name is better than a code name.
//
// The second map is WI-55. PART1_DEADLINES.failFlag was written by survival.ts and
// read nowhere, so a chance that had expired was still described as "앞선 단서
// 필요" - the hint told the player to go get a thing that no longer exists. The
// consequence itself was never missing; it was implemented by absence (you simply
// do not hold ch02_sluice_diagnosed, so the safe route stays shut). What was
// missing is the difference between NOT YET and NO LONGER, and that difference is
// exactly what the fail flag knows.
//
// Regenerate after editing ch01-ch05 conditions or effects. --check fails if the
// committed file is stale, so the gate can hold it.

import fs from 'node:fs';

const CH = ['ch01', 'ch02', 'ch03', 'ch04', 'ch05'];
const OUT = 'apps/part1/src/content/flagLabels.json';
const CHECK = process.argv.includes('--check');

// deadline questId -> completion event, mirrored from apps/part1/src/utils/survival.ts
const DEADLINES = [
  ['qt_ch01_writer', 'ch01', 'EV_CH01_WRITER_RESCUE', 'deadline_ch01_writer_missed'],
  ['qt_ch02_scan', 'ch02', 'EV_CH02_TIDE_SCAN', 'deadline_ch02_scan_missed'],
  ['qt_ch02_sluice', 'ch02', 'EV_CH02_SLUICE_DIAGNOSTIC', 'deadline_ch02_sluice_missed'],
  ['qt_ch03_rescue', 'ch03', 'EV_CH03_RESCUE_DETOUR', 'deadline_ch03_rescue_missed'],
  ['qt_ch04_vendor', 'ch04', 'EV_CH04_VENDOR_BARTER', 'deadline_ch04_vendor_missed'],
  ['qt_ch05_relay', 'ch05', 'EV_CH05_ARC_RELAY', 'deadline_ch05_relay_missed']
];

const docs = new Map(CH.map((c) => [c, JSON.parse(fs.readFileSync(`private/content/data/chapters/${c}.json`, 'utf8'))]));

// 1. which flag keys are actually asked for
const asked = new Set();
const collect = (list) => {
  for (const raw of list ?? []) {
    for (const part of String(raw).split('|')) {
      let t = part.trim();
      if (t.startsWith('!')) t = t.slice(1).trim();
      const head = t.split(/[<>=]/)[0].trim();
      if (head.startsWith('flag:')) asked.add(head.slice(5));
    }
  }
};
for (const doc of docs.values()) {
  for (const ev of doc.events ?? []) {
    collect(ev.conditions);
    for (const ch of ev.choices ?? []) collect(ch.conditions);
  }
  for (const n of doc.nodes ?? []) for (const c of n.connections ?? []) collect(c.requires);
}

// 2. where each one is set, and under what authored name
//
// Taking the first setter found is WRONG, and it was wrong on the very key this
// file's header used as its example. ch02_sluice_diagnosed is set by two choices of
// EV_CH02_SLUICE_DIAGNOSTIC, and the map named it after only one of them - so a
// player who took the detour read "동행자의 위치를 잡는다", their own action
// replaced by one they did not take. That is worse than no name: no name is a gap,
// this was a false statement about the player. 11 of 37 keys were in that state.
//
// The rule follows from what a multi-setter flag MEANS. When every setter sits in
// one event, the flag does not record which choice was taken - it records that the
// decision was passed - so its name is the event's title, which is already a noun
// phrase. When setters span different events there is no shared meaning to name,
// so it gets no name and falls back to the identifier-free phrase.
//
// Endings matter too: a choice label is a DECISION ("방송을 유지해 구조선을
// 부른다") and a condition phrase is a STATE. Dropping "-한다" mechanically mangles
// the ones that end otherwise, so the nominal forms are PINNED below, authored from
// each label's own content rather than derived by pattern.
const NOMINAL = {
  ch01_relay_bypass: '송신기 릴레이 우회 통과',
  ch01_relay_repaired: '송신기 릴레이 복구',
  ch01_route_archive: '방송 원본 회수',
  ch02_boat_route: '보트 경로 선택',
  ch02_land_route: '육로 경로 선택',
  ch02_pier_signal: '부두 신호 확인',
  ch02_route_blackmarket: '젖은 천막 우선 수색',
  ch02_route_cold: '냉동창고 우선 수색',
  ch02_sluice_rushed: '배수문 통제실 돌파',
  ch04_delivery_badge_converted_to_clearance: '복구 조건 거래',
  ch04_delivery_route: '판교 배송 터널 우회',
  ch04_rail_route: '수서 철로 경유',
  ch05_core_prep_rushed: '코어 방호 돌파',
  chapter_02_completed: '배터리·수로 지도 봉인',
  chapter_04_completed: '배지·판교 진입권 봉인',
  rescued_writer: '강민재 동반 탈출',
  // found only after the ending predicate was fixed from a list to `다$`
  ch01_broadcast_kept: '방송 유지 구조 요청',
  ch01_route_writer: '흔적 제거 이탈',
  ch02_sluice_prepared: '배수문 채비',
  ch03_elevator_powered: '승강기 전력 확보',
  // a pair, so the two names are built the same way and read against each other
  ch04_tunnel_cache: '배송 터널 보관함 개방',
  ch04_tunnel_skip: '배송 터널 보관함 보존',
  ch05_core_prep_done: '코어 진입 채비'
};

const clean = (s) => String(s ?? '').replace(/\s*\[[^\]]*\]\s*/g, ' ').replace(/\s+/g, ' ').trim();

const labels = {};
const sources = {};
const setsOf = (effects) => (effects ?? []).filter((f) => f.op === 'set_flag').map((f) => String(f.target).replace(/^flag:/, ''));

// every bucket that can write a flag. victory_effects is here because leaving it
// out is the mistake this repo keeps making: three of these flags are set only by
// winning a fight, and a scan of the two obvious buckets reported them nameless.
const eventFlags = (ev) => {
  const keys = [];
  for (const bucket of ['on_enter_effects', 'on_complete_effects']) keys.push(...setsOf(ev[bucket]));
  keys.push(...setsOf(ev.combat?.victory_effects));
  return keys;
};

// collect EVERY setter first - deciding a name before knowing how many there are
// is exactly the mistake above
const setters = new Map();
const addSetter = (key, row) => {
  if (!asked.has(key)) return;
  if (!setters.has(key)) setters.set(key, []);
  setters.get(key).push(row);
};
for (const [cid, doc] of docs) {
  for (const ev of doc.events ?? []) {
    for (const ch of ev.choices ?? []) for (const key of setsOf(ch.effects)) addSetter(key, { cid, event: ev.event_id, title: clean(ev.title), label: clean(ch.label) });
    for (const key of eventFlags(ev)) addSetter(key, { cid, event: ev.event_id, title: clean(ev.title), label: '' });
  }
}

const multiEvent = [];
for (const [key, rows] of setters) {
  const events = new Set(rows.map((r) => r.event));
  if (rows.length > 1) {
    if (events.size > 1) { multiEvent.push(`${key}  <- ${[...events].join(' ')}`); continue; }
    const title = rows[0].title;
    if (!title) continue;
    labels[key] = title;
    sources[key] = `${rows[0].cid}/${rows[0].event}#title (세터 ${rows.length})`;
    continue;
  }
  const only = rows[0];
  // `||`, not `??`: an event-level setter carries an EMPTY label, and `??` lets an
  // empty string through as a name. That silently un-named the three flags set by
  // victory_effects - the same three this file already had to be widened for once.
  const name = NOMINAL[key] || only.label || only.title;
  if (!name) continue;
  labels[key] = name;
  sources[key] = NOMINAL[key]
    ? `${only.cid}/${only.event}/명사형 고정`
    : `${only.cid}/${only.event}`;
}

// 3. deadline fail flag -> the flags that chance would have produced
const expired = {};
for (const [questId, cid, evid, failFlag] of DEADLINES) {
  const ev = (docs.get(cid).events ?? []).find((e) => e.event_id === evid);
  if (!ev) { console.error(`missing ${evid}`); process.exit(1); }
  const keys = new Set(eventFlags(ev));
  for (const ch of ev.choices ?? []) for (const k of setsOf(ch.effects)) keys.add(k);
  const relevant = [...keys].filter((k) => asked.has(k));
  expired[failFlag] = { quest_id: questId, chapter: cid.toUpperCase(), event_id: evid, grants: relevant.sort() };
}

// 4. stat keys asked for in P1 conditions, named from the registry
const askedStats = new Set();
const collectStats = (list) => {
  for (const raw of list ?? []) {
    for (const part of String(raw).split('|')) {
      let t = part.trim();
      if (t.startsWith('!')) t = t.slice(1).trim();
      const head = t.split(/[<>=]/)[0].trim();
      if (!head || head.startsWith('flag:') || head.startsWith('item:') || head.startsWith('loot:')) continue;
      askedStats.add(head.replace(/^stat:/, ''));
    }
  }
};
for (const doc of docs.values()) {
  for (const ev of doc.events ?? []) {
    collectStats(ev.conditions);
    for (const ch of ev.choices ?? []) collectStats(ch.conditions);
  }
  for (const n of doc.nodes ?? []) for (const c of n.connections ?? []) collectStats(c.requires);
}
const registry = JSON.parse(fs.readFileSync('private/content/data/stats.registry.json', 'utf8'));
const regRows = Array.isArray(registry) ? registry : (registry.stats ?? []);
const statLabels = {};
for (const row of Array.isArray(regRows) ? regRows : Object.values(regRows)) {
  const key = row.key ?? row.id;
  if (key && askedStats.has(key) && row.label_ko) statLabels[key] = row.label_ko;
}

const payload = {
  generated_by: 'scripts/story/generate-flag-labels.mjs',
  note: '플래그 조건의 사람 이름. 그 플래그를 세우는 선택지의 label 에서 뽑았으므로 지어낸 이름이 아니다. 없는 것은 넣지 않는다 - 코드 이름을 보여 주느니 이름이 없는 편이 낫다.',
  asked_count: asked.size,
  labeled_count: Object.keys(labels).length,
  labels: Object.fromEntries(Object.keys(labels).sort().map((k) => [k, labels[k]])),
  label_sources: Object.fromEntries(Object.keys(sources).sort().map((k) => [k, sources[k]])),
  expired_chances: expired,
  stat_asked_count: askedStats.size,
  stat_labels: Object.fromEntries(Object.keys(statLabels).sort().map((k) => [k, statLabels[k]]))
};
const text = JSON.stringify(payload, null, 2) + '\n';

if (CHECK) {
  const current = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  if (current !== text) {
    console.error(`${OUT} 이(가) 챕터 데이터와 어긋납니다. generate-flag-labels.mjs 를 다시 돌리십시오.`);
    process.exit(1);
  }
  console.log(`flag labels up to date  ${payload.labeled_count}/${payload.asked_count}`);
  process.exit(0);
}

fs.writeFileSync(OUT, text, 'utf8');
console.log(`${OUT}`);
console.log(`  조건에 쓰인 플래그 ${asked.size} / 이름을 붙인 것 ${payload.labeled_count}`);
const unnamed = [...asked].filter((k) => !labels[k]).sort();
console.log(`  이름 없음 ${unnamed.length}: ${unnamed.join(' ') || '-'}`);
console.log(`  여러 이벤트가 세워 이름을 주지 않음 ${multiEvent.length}: ${multiEvent.join(' / ') || '-'}`);
console.log(`  명사형 고정 ${Object.keys(NOMINAL).length}종`);
const unnamedStats = [...askedStats].filter((k) => !statLabels[k]).sort();
console.log(`  조건에 쓰인 스탯 ${askedStats.size} / 이름을 붙인 것 ${Object.keys(statLabels).length}`);
console.log(`  스탯 이름 없음 ${unnamedStats.length}: ${unnamedStats.join(' ') || '-'}`);
for (const [f, v] of Object.entries(expired)) console.log(`  ${f.padEnd(30)} -> ${v.grants.join(' ') || '(조건에 쓰이는 산출 없음)'}`);
