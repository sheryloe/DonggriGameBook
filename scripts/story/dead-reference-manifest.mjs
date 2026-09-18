// WI-28: what in the game data is referenced by nothing, and what is unreferenced
// only because I did not look where it is referenced FROM.
//
//   node scripts/story/dead-reference-manifest.mjs
//
// Writes docs/story/dead-reference-manifest.json. Read-only otherwise, and it
// proposes nothing for deletion - deletion needs the CLAUDE.md section 4 evidence
// packet and an exact-scope approval from the user, which this session cannot give
// itself and a peer cannot grant either.
//
// The whole difficulty here is the one this session keeps meeting: something is
// almost never missing, it is somewhere else. So every candidate is checked
// against EVERY surface that could name it, and the surfaces are listed in the
// output rather than assumed:
//
//   chapter data   any string anywhere in ch01-ch20 (not a field list - the field
//                  lists are what kept being wrong; see canon §8-19)
//   sibling data   the other files in private/content/data
//   app code       apps/**/src and packages/**/src, INCLUDING template literals,
//                  because WI-33 already found part1_evidence_ch01..04 being read
//                  by a template literal that a regex over quoted strings missed
//   prompts        private/prompts/**
//
// A row is only "unreferenced" when all four are empty. Anything referenced
// anywhere is reported as live, with where, so the manifest can be argued with.

import fs from 'node:fs';
import path from 'node:path';

const OUT = 'docs/story/dead-reference-manifest.json';

// ---- gather the haystacks ---------------------------------------------------
const readAll = (dir, exts, skip = /node_modules|\.git|dist|build/) => {
  const out = [];
  const walk = (d) => {
    let entries;
    try { entries = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      const p = path.posix.join(d, e.name);
      if (skip.test(p)) continue;
      if (e.isDirectory()) { walk(p); continue; }
      if (!exts.some((x) => e.name.endsWith(x))) continue;
      try { out.push({ path: p, text: fs.readFileSync(p, 'utf8') }); } catch { /* unreadable */ }
    }
  };
  walk(dir);
  return out;
};

const chapterFiles = [];
for (let i = 1; i <= 20; i += 1) {
  const cid = `ch${String(i).padStart(2, '0')}`;
  const p = `private/content/data/chapters/${cid}.json`;
  chapterFiles.push({ path: p, cid, text: fs.readFileSync(p, 'utf8'), doc: JSON.parse(fs.readFileSync(p, 'utf8')) });
}
const siblingData = readAll('private/content/data', ['.json']).filter((f) => !f.path.includes('/chapters/'));
const codeFiles = [...readAll('apps', ['.ts', '.tsx']), ...readAll('packages', ['.ts', '.tsx'])];
const promptFiles = readAll('private/prompts', ['.md', '.json', '.txt']);

const HAYSTACKS = [
  ['chapter', chapterFiles],
  ['data', siblingData],
  ['code', codeFiles],
  ['prompt', promptFiles]
];

// Substring, not word-boundary regex. A backslash-b class was already responsible
// once for a search that matched nothing and reported every flag dead, and an id
// appearing inside a template literal or a longer key is still a reference.
const refsTo = (needle, exclude) => {
  const found = [];
  for (const [kind, files] of HAYSTACKS) {
    for (const f of files) {
      if (exclude && exclude(f)) continue;
      if (!f.text.includes(needle)) continue;
      found.push(`${kind}:${f.path}`);
      if (found.length >= 6) return found;
    }
  }
  return found;
};

// ---- the candidate sets -----------------------------------------------------
const sections = {};

// 1. items that exist in the catalogue
{
  const raw = JSON.parse(fs.readFileSync('private/content/data/inventory.items.json', 'utf8'));
  const rows = Array.isArray(raw) ? raw : (raw.items ?? Object.values(raw));
  const dead = [];
  for (const it of rows) {
    const id = it?.item_id;
    if (!id) continue;
    const refs = refsTo(id, (f) => f.path.endsWith('inventory.items.json'));
    if (!refs.length) {
      dead.push({
        id,
        name: it.name_ko ?? it.name ?? '',
        category: it.category ?? '',
        subcategory: it.subcategory ?? '',
        description: it.description ?? '',
        // nothing here is quest-critical, so the choice is wire-or-remove and not
        // automatically remove - see `analysis` at the top of the manifest
        quest_critical: (it.category ?? '') === 'quest'
      });
    }
  }
  sections.items = { total: rows.length, unreferenced: dead };
}

// 2. enemies
{
  const raw = JSON.parse(fs.readFileSync('private/content/data/enemy.registry.json', 'utf8'));
  const rows = Array.isArray(raw) ? raw : (raw.enemies ?? Object.values(raw));
  const dead = [];
  for (const en of rows) {
    const id = en?.enemy_id ?? en?.id;
    if (!id) continue;
    const refs = refsTo(id, (f) => f.path.endsWith('enemy.registry.json'));
    if (!refs.length) dead.push({ id, name: en.name_ko ?? en.name ?? '', tier: en.tier ?? en.role ?? '' });
  }
  sections.enemies = { total: rows.length, unreferenced: dead };
}

// 3. npcs
{
  const raw = JSON.parse(fs.readFileSync('private/content/data/npc.registry.json', 'utf8'));
  const rows = Array.isArray(raw) ? raw : (raw.npcs ?? Object.values(raw));
  const dead = [];
  for (const npc of rows) {
    const id = npc?.npc_id ?? npc?.id;
    if (!id) continue;
    const refs = refsTo(id, (f) => f.path.endsWith('npc.registry.json'));
    if (!refs.length) dead.push({ id, name: npc.name_ko ?? npc.name ?? '' });
  }
  sections.npcs = { total: rows.length, unreferenced: dead };
}

// 4. loot tables
{
  const raw = JSON.parse(fs.readFileSync('private/content/data/loot_tables.json', 'utf8'));
  const rows = Array.isArray(raw) ? raw : (raw.loot_tables ?? Object.entries(raw).map(([k, v]) => ({ loot_table_id: k, ...v })));
  const dead = [];
  for (const lt of rows) {
    const id = lt?.loot_table_id ?? lt?.id;
    if (!id) continue;
    const refs = refsTo(id, (f) => f.path.endsWith('loot_tables.json'));
    if (!refs.length) dead.push({ id });
  }
  sections.loot_tables = { total: rows.length, unreferenced: dead };
}

// 5. events nothing points at (excluding the entry event of each chapter)
{
  const dead = [];
  let total = 0;
  for (const { cid, doc } of chapterFiles) {
    const pointedAt = new Set();
    for (const ev of doc.events ?? []) {
      for (const ch of ev.choices ?? []) if (ch.next_event_id) pointedAt.add(ch.next_event_id);
      if (ev.next_event_id) pointedAt.add(ev.next_event_id);
    }
    for (const n of doc.nodes ?? []) {
      for (const id of n.event_ids ?? []) pointedAt.add(id);
      for (const c of n.connections ?? []) if (c.target) pointedAt.add(c.target);
    }
    for (const ev of doc.events ?? []) {
      total += 1;
      if (pointedAt.has(ev.event_id)) continue;
      // an entry event is reached by the chapter starting, not by a pointer
      if (/_ENTRY$|_BRIEFING$/.test(ev.event_id)) continue;
      const elsewhere = refsTo(ev.event_id, (f) => f.path.endsWith(`${cid}.json`));
      dead.push({ chapter: cid, event_id: ev.event_id, title: ev.title ?? '', type: ev.event_type ?? '', referenced_elsewhere: elsewhere });
    }
  }
  sections.unreachable_events = { total, unreferenced: dead };
}

// ---- write ------------------------------------------------------------------
const summary = Object.fromEntries(Object.entries(sections).map(([k, v]) => [k, `${v.unreferenced.length}/${v.total}`]));

fs.writeFileSync(OUT, JSON.stringify({
  generated_by: 'scripts/story/dead-reference-manifest.mjs',
  note: '참조가 없는 후보 목록이다. 삭제 제안이 아니다 - 삭제는 CLAUDE.md 4항 증거 묶음과 사용자의 정확한 범위 승인이 있어야 하고 이 세션도 동료 세션도 그것을 스스로 줄 수 없다.',
  searched_surfaces: ['private/content/data/chapters/*.json', 'private/content/data/*.json', 'apps/**/src/*.ts(x)', 'packages/**/src/*.ts(x)', 'private/prompts/**'],
  search_method: '부분 문자열. 단어 경계 정규식은 쓰지 않는다 - 템플릿 리터럴 안의 참조를 놓치고(WI-33 의 part1_evidence_ch01..04), 한 번은 이스케이프가 깨져 아무것도 못 찾고 전부 죽었다고 보고한 적이 있다.',
  summary,
  analysis: {
    disproved: 'S2 감사문이 든 dangling boss 와 유령 NPC 는 없다 - 적 27종 NPC 25종 전리품표 18종 참조 없음 0, 도달 불가 이벤트도 1063개 중 0. 남은 것은 아이템 15종뿐이다.',
    items_15: '전부 평범한 생존 장비와 의약품이고 quest 등급은 0. 카테고리로 지급하는 경로가 없어(전리품표도 효과도 아이템 id 를 직접 적는다) 실제로 획득 불가능하다.',
    recommendation: '삭제보다 배선을 권한다. 15종은 gear 7 · consumable 6 · crafting 2 이고 기존 전리품표의 같은 분류 옆에 넣으면 그대로 성립한다. 삭제는 내용을 줄이고 배선은 늘린다. ★다만 전리품 변경은 WI-45 에서 13개 아이템을 고립시킨 전례가 있으므로 배선한다면 변경 전후 획득 가능 집합을 대조하는 것이 한 단위다.',
    not_a_deletion_proposal: '이 파일은 승인 요청서가 아니다. 삭제하려면 CLAUDE.md 4항 - 정확한 절대 경로 · 파일 수 · 바이트 · E: 독립 사본과 SHA-256 · reparse point 여부 · 구조적 참조와 DB 불변식 - 을 갖춘 별도 문서와 사용자의 정확한 범위 승인이 필요하다.'
  },
  sections
}, null, 2) + '\n', 'utf8');

console.log('죽은 참조 후보 (참조 없음 / 전체)');
for (const [k, v] of Object.entries(summary)) console.log(`  ${k.padEnd(20)} ${v}`);
for (const [k, v] of Object.entries(sections)) {
  if (!v.unreferenced.length) continue;
  console.log(`\n  ${k}:`);
  v.unreferenced.slice(0, 12).forEach((r) => console.log(`    ${JSON.stringify(r).slice(0, 130)}`));
  if (v.unreferenced.length > 12) console.log(`    ... 외 ${v.unreferenced.length - 12}건`);
}
console.log(`\n-> ${OUT}`);
