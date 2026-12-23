// WI-50 order: 19 of 20 chapter bosses are never named in anything the player
// reads. The creature is fought and never appears.
//
//   node scripts/story/boss-presence-manifest.mjs
//
// The boss of a chapter is the enemy its boss FIGHT uses. Deriving it from the
// registry's introduced_in instead gives the wrong answer in P1, where a chapter
// introduces rank-and-file enemies too: CH01 would come back as erosion_basic
// (침식자) when the boss is editing_aberration (편집괴) - and 편집괴 is the one boss
// whose name IS in the prose, so the wrong derivation hides the single row that
// disproves "all twenty are absent". verify-boss-registry already reads
// combat.boss_id and guards the P1 case; this file matches it.
//
// Presence is counted only in text the player reads - titles, summaries, carry
// lines, scene block lines, emphasis, choice labels and previews. Counting the
// whole JSON would let a name in a machine field pass as an appearance.
//
// Writes docs/story/boss-presence-manifest.json. The sentences belong to the canon
// owner; this only says where the room is.

import fs from 'node:fs';

const OUT = 'docs/story/boss-presence-manifest.json';
const reg = JSON.parse(fs.readFileSync('private/content/data/enemy.registry.json', 'utf8'));
const byId = new Map((reg.enemies ?? []).map((e) => [e.enemy_id, e]));

const rows = [];
for (let i = 1; i <= 20; i += 1) {
  const cid = `ch${String(i).padStart(2, '0')}`;
  const doc = JSON.parse(fs.readFileSync(`private/content/data/chapters/${cid}.json`, 'utf8'));
  const fight = (doc.events ?? []).find((e) => e.combat?.boss_id || e.combat?.enemy_id);
  // CH14 has no boss FIGHT any more - canon §8-21 took the combat off the
  // switchyard - but it still has a creature, and the clause says so explicitly:
  // 「보스 노드가 아니다. 그러나 변압수를 지우지도 않는다」. Deriving only from
  // combat.boss_id made the chapter vanish from this manifest the moment the
  // combat was removed, which would have read as "no boss to name" when the
  // actual state is "named, and deliberately not fought". introduced_in is the
  // fallback and is unambiguous outside P1, where a chapter introduces only its
  // own boss.
  const CH = cid.toUpperCase();
  const fallback = fight ? null : (reg.enemies ?? []).find((e) => String(e.introduced_in ?? '').toUpperCase() === CH && /boss/i.test(String(e.archetype ?? e.role ?? e.tier ?? '')));
  const id = fight?.combat?.boss_id ?? fight?.combat?.enemy_id ?? fallback?.enemy_id;
  const entry = id ? byId.get(id) : null;
  const name = entry?.name_ko ?? '';

  const shown = [];
  for (const ev of doc.events ?? []) {
    const push = (k, t) => { if (typeof t === 'string' && t.trim()) shown.push({ event_id: ev.event_id, where: k, text: t }); };
    push('title', ev.title);
    push('summary', ev.text?.summary);
    push('carry_line', ev.text?.carry_line);
    (ev.text?.scene_blocks ?? []).forEach((b, bi) => {
      (b.lines ?? []).forEach((l, li) => push(`block[${bi}][${li}]`, l));
      push(`block[${bi}].emphasis`, b.emphasis);
    });
    for (const c of ev.choices ?? []) { push(`${c.choice_id}.label`, c.label); push(`${c.choice_id}.preview`, c.preview); }
  }
  const appearances = name ? shown.filter((s) => s.text.includes(name)) : [];

  // where a name could go: the fight event's own lines, which currently describe
  // the encounter without ever saying what is being fought
  const fightLines = (fight?.text?.scene_blocks ?? []).flatMap((b, bi) =>
    (b.lines ?? []).map((l, li) => ({ where: `block[${bi}][${li}]`, kind: b.kind, speaker_id: b.speaker_id ?? '', text: l })));

  rows.push({
    chapter: cid,
    boss_id: id ?? null,
    name_ko: name,
    name_en: entry?.name ?? '',
    registry_introduced_in: entry?.introduced_in ?? '',
    fight_event: fight?.event_id ?? null,
    no_fight_by_canon: !fight && Boolean(fallback),
    fight_event_type: fight?.event_type ?? '',
    appearances: appearances.length,
    appearance_sites: appearances.slice(0, 4).map((a) => `${a.event_id}.${a.where}`),
    fight_summary: fight?.text?.summary ?? '',
    fight_lines: fightLines
  });
}

const absent = rows.filter((r) => r.appearances === 0);

fs.writeFileSync(OUT, JSON.stringify({
  generated_by: 'scripts/story/boss-presence-manifest.mjs',
  note: '보스가 본문에 이름조차 없는 자리. 문장은 canon 소유이므로 발주만 한다. fight_lines 에 그 전투 이벤트가 지금 무엇을 말하고 있는지를 그대로 담았다 - 대부분 추상적인 결전 서술이라 무엇과 싸우는지가 없다.',
  derivation: '챕터의 보스는 그 챕터 전투 이벤트의 combat.boss_id 다. 레지스트리의 introduced_in 으로 유도하면 P1 에서 틀린다 - CH01 은 일반 적도 함께 도입하므로 erosion_baic 이 나오고, 실제 보스 editing_aberration 은 유일하게 본문에 이름이 있는 항목이다.',
  counted_surfaces: ['title', 'summary', 'carry_line', 'scene_blocks[].lines', 'scene_blocks[].emphasis', 'choices[].label', 'choices[].preview'],
  totals: { bosses: rows.length, named_in_prose: rows.length - absent.length, absent: absent.length },
  rows
}, null, 2) + '\n', 'utf8');

console.log(`보스 ${rows.length} · 본문에 이름 있음 ${rows.length - absent.length} · 없음 ${absent.length}`);
for (const r of rows) {
  const mark = r.appearances ? `등장 ${r.appearances}` : '없음';
  console.log(`  ${r.chapter}  ${String(r.name_ko).padEnd(16)} ${String(r.fight_event ?? '-').padEnd(22)} ${mark}`);
}
console.log(`\n-> ${OUT}`);
