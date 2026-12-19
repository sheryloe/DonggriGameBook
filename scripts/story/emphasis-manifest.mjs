// WI-19 order manifest.
//
//   node scripts/story/emphasis-manifest.mjs
//
// The audit said "P2-P4 has exactly one emphasis per event = a machine trace". I
// read that as a claim about the ratio, measured events, and reported it wrong -
// twice, first by looking at the wrong layer (emphasis is on text.scene_blocks,
// not on the event) and then by counting per-event when the shape is per-BLOCK:
// P2-P4 events have 1 or 3 blocks and nothing else, and 268 of the 270 three-block
// events carry an emphasis, 267 of them on block[1]. The audit was right and my
// denominator was wrong.
//
// The rows carry block_index and block_count, and reading them corrected the next
// claim as well - including mine. "The middle position is the machine trace" was
// the first conclusion, and splitting the AUTHORED rows by index kills it: they sit
// at index 1 too (49 of 53), and 0% of either set sits in the last block. The
// middle is this game's house style, and the well-written ones are there as well.
// I printed 308/320 and did not split the numerator from the denominator, which is
// the whole point of having both.
//
// The machine trace is UNIFORMITY OF PRESENCE, not position:
//
//   P2-P4   270 three-block events -> 268 emphasis     effectively 1:1
//   P1      43 three-block events  -> 48 emphasis      unrelated to block count
//
// In P2-P4 the shape decided, not the scene: three blocks means one emphasis. So
// what a rewrite changes is HOW MANY there are, and block_index is left alone.
//
// Five shapes, each detected structurally rather than from a list of remembered
// tails - the first cut of this file matched five hand-copied endings and put 208
// rows in the order when the real figure is 277:
//
//   slot_id         a SCREAMING_SNAKE slot name spliced in from the event id and
//                   shown to the player (ch09, ch10). verify-voice-rules fails on
//                   these now, so they do not wait on a rewrite
//   title_prefix    starts with the event's own title + ':' - it says again what
//                   the title just said
//   title_inserted  same splice, not in front. Looking only at the front is how
//                   the first cut missed 18 of them
//   reused_clause   a clause that also appears under another event. Comparing whole
//                   strings found ZERO, because the stock part is the clause and the
//                   varying part is the title
//   authored        everything else - 43, and 2 of those 43 are in P4
//
// Read-only apart from the manifest it writes.

import fs from 'node:fs';

const OUT = 'docs/story/emphasis-template-manifest.json';
const SLOT = /(?:^|[\s(·「'"])([A-Z][A-Z0-9]{2,}(?:_[A-Z0-9]+)*)(?=[\s).,·」'"]|$)/g;
const CHAPTER_REF = /^CH\d{2}$/;

// every name the NPC and enemy registries know - a title equal to one of these is
// naming a character or a creature, not a place slot
const PROPER_NOUNS = new Set();
for (const f of ['npc.registry.json', 'enemy.registry.json']) {
  try {
    const raw = JSON.parse(fs.readFileSync(`private/content/data/${f}`, 'utf8'));
    const list = Array.isArray(raw) ? raw : (raw.npcs ?? raw.enemies ?? Object.values(raw));
    for (const row of list) {
      const n = row?.name_ko ?? row?.name;
      if (typeof n === 'string' && n.trim()) PROPER_NOUNS.add(n.trim());
    }
  } catch { /* registry unreadable - the check simply does not fire */ }
}

const rows = [];
for (let i = 1; i <= 20; i += 1) {
  const cid = `ch${String(i).padStart(2, '0')}`;
  const doc = JSON.parse(fs.readFileSync(`private/content/data/chapters/${cid}.json`, 'utf8'));
  for (const ev of doc.events ?? []) {
    const blocks = ev.text?.scene_blocks ?? [];
    blocks.forEach((blk, index) => {
      if (!blk.emphasis) return;
      const text = String(blk.emphasis);
      const title = String(ev.title ?? '');
      SLOT.lastIndex = 0;
      const slots = [];
      let hit;
      while ((hit = SLOT.exec(text)) !== null) if (!CHAPTER_REF.test(hit[1])) slots.push(hit[1]);
      rows.push({
        chapter: cid,
        event_id: ev.event_id,
        event_title: title,
        event_type: ev.event_type ?? '',
        block_id: blk.block_id,
        block_index: index,
        block_count: blocks.length,
        current: text,
        title_prefix: title.length > 0 && text.startsWith(`${title}:`),
        slot_ids: slots,
        first_line: (blk.lines ?? [])[0] ?? ''
      });
    });
  }
}

// Reuse is not visible sentence-by-sentence, and looking for identical STRINGS
// found zero: the stock part is a clause and the varying part is the title spliced
// into it. 「유리벽은 망설인 얼굴을 먼저 돌려보냈다」 rides under three different
// ch03 events, each time behind a different opening. So reuse is measured per
// CLAUSE, across the whole set, after collection.
const clausesOf = (text) => String(text).split(/(?<=\.)\s+/).map((c) => c.trim()).filter((c) => c.length > 8);
const byClause = new Map();
for (const r of rows) {
  for (const c of clausesOf(r.current)) {
    if (!byClause.has(c)) byClause.set(c, new Set());
    byClause.get(c).add(`${r.chapter}/${r.event_id}`);
  }
}
for (const r of rows) {
  const here = `${r.chapter}/${r.event_id}`;
  r.reused_clauses = clausesOf(r.current)
    .filter((c) => byClause.get(c).size > 1)
    .map((c) => ({ clause: c, also_at: [...byClause.get(c)].filter((a) => a !== here) }));
  // the title can be spliced anywhere, not only in front
  // A title that IS a proper noun is not a template splice. 「편집괴」 and 「김아라」
  // are the boss and the character, and a sentence about them necessarily says
  // their name - that is writing, not assembly. Both remaining hits were this, and
  // the peer's classifier made the same mistake independently, which is what a
  // shared blind spot looks like.
  //
  // The test is whether the title names an entity the registries know. Deriving it
  // from the registries rather than listing names keeps it from falling behind.
  const isProperNoun = PROPER_NOUNS.has(r.event_title);
  r.title_inserted = !r.title_prefix && r.event_title.length > 2 && !isProperNoun && r.current.includes(r.event_title);
}

const shapeOf = (r) => {
  if (r.slot_ids.length) return 'slot_id';
  if (r.title_prefix) return 'title_prefix';
  if (r.title_inserted) return 'title_inserted';
  if (r.reused_clauses.length) return 'reused_clause';
  return 'authored';
};
for (const r of rows) r.shape = shapeOf(r);

const count = (pred) => rows.filter(pred).length;
const perChapter = {};
const perPart = { P1: [0, 0], P2: [0, 0], P3: [0, 0], P4: [0, 0] };
for (const r of rows) {
  perChapter[r.chapter] = perChapter[r.chapter] ?? { total: 0, authored: 0 };
  perChapter[r.chapter].total += 1;
  if (r.shape === 'authored') perChapter[r.chapter].authored += 1;
  const n = Number(r.chapter.slice(2));
  const part = n <= 5 ? 'P1' : n <= 10 ? 'P2' : n <= 15 ? 'P3' : 'P4';
  perPart[part][0] += 1;
  if (r.shape === 'authored') perPart[part][1] += 1;
}

fs.writeFileSync(OUT, JSON.stringify({
  generated_by: 'scripts/story/emphasis-manifest.mjs',
  note: 'emphasis 재작성 발주. 문장은 canon 소유이므로 지어내지 않는다. block_index 와 block_count 가 함께 있는 이유는 기계 흔적이 문자열만이 아니라 자리이기 때문 - P2-P4 는 3블록 이벤트의 한가운데에 예외 없이 붙어 있다. 자리가 기계적이면 문장을 고쳐도 강조가 되지 않는다(canon 8-20).',
  totals: {
    emphasis_blocks: rows.length,
    title_prefix: count((r) => r.shape === 'title_prefix'),
    title_inserted: count((r) => r.shape === 'title_inserted'),
    slot_id: count((r) => r.shape === 'slot_id'),
    reused_clause: count((r) => r.shape === 'reused_clause'),
    authored: count((r) => r.shape === 'authored')
  },
  per_part_authored: Object.fromEntries(Object.entries(perPart).map(([k, [t, a]]) => [k, `${a}/${t}`])),
  per_chapter: perChapter,
  rows
}, null, 2) + '\n', 'utf8');

console.log(`emphasis ${rows.length}`);
console.log(`  title_prefix ${count((r) => r.shape === 'title_prefix')} · title_inserted ${count((r) => r.shape === 'title_inserted')} · slot_id ${count((r) => r.shape === 'slot_id')} · reused_clause ${count((r) => r.shape === 'reused_clause')} · authored ${count((r) => r.shape === 'authored')}`);
console.log(`  파트별 집필: ${Object.entries(perPart).map(([k, [t, a]]) => `${k} ${a}/${t}`).join(' · ')}`);
console.log(`  3블록 이벤트의 block[1] 에 있는 것: ${count((r) => r.block_count === 3 && r.block_index === 1)}`);
console.log(`  -> ${OUT}`);
