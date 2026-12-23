// canon §8-23 / §8-26: give the P2-P4 nodes their confirmed place names.
//
//   node scripts/story/apply-node-rename.mjs [--dry]
//
// Three things move as ONE unit, because separating them creates the very defect
// this fixes:
//
//   name         the confirmed place name from the V1_STORYLINE tables
//   slug         a machine key that does not age when the name does. P3/P4 slugs
//                come from the tables' fifth column; P2 has no such column and its
//                25 slugs come from P2_NODE_SLUG_V1.json. NOTHING is derived from
//                the name - a derived slug would make two sources of truth
//   description  the placeholder 「<이름> 구간이다」 repeats the old name, so a
//                rename without it leaves the description contradicting the node
//
// Renaming first and adding slugs later would leave 「which name is this slug for」
// as one more claim that ages (§8-26 5).
//
// The CH08 rows carry their confirmed name and a description in one cell, split by
// an em dash: 「**발전기 골목** — 청사 하역구를 시장 입구로 쓴다」. The name is what
// precedes it and the rest is a description canon already wrote - better than any
// placeholder, so it is kept rather than discarded.
//
// CH08_N05 is NOT a rename: its current and confirmed names are both 봉쇄 제어실,
// and the table says why - 「시장이 삼키지 못하고 잠긴 채 남은 유일한 방」. The name
// staying is the room's character. So the rename count is 70, not 71.
//
// Refuses the whole chapter on any mismatch: a table row whose 현행 no longer
// matches the data means the table was written against a different state, and
// applying the half that still matches is how a chapter ends up following two
// rulings at once.

import fs from 'node:fs';

const DRY = process.argv.includes('--dry');
const BIBLE = 'private/story/world/story-bible';
const P2_SLUGS = `${BIBLE}/P2_NODE_SLUG_V1.json`;

// Nodes whose table entry is the READING form, each citing the line that says so.
// Not a convenience list: a node without a citation still refuses.
const READING_FORM = new Map([
  ['CH10_N04', 'V1_STORYLINE_CH01_CH10.md:1221']
]);

// ---- read the tables --------------------------------------------------------
const table = new Map();
for (const f of fs.readdirSync(BIBLE)) {
  if (!/^V1_STORYLINE.*\.md$/.test(f)) continue;
  for (const line of fs.readFileSync(`${BIBLE}/${f}`, 'utf8').split(String.fromCharCode(10))) {
    if (!line.trim().startsWith('|')) continue;
    const cells = line.split('|').map((c) => c.trim());
    const id = (cells[1] ?? '').replace(/`/g, '').trim();
    if (!/^CH\d\d_N\d\d$/.test(id)) continue;
    const confirmedCell = (cells[3] ?? '').trim();
    // name is the bolded part; anything after an em dash is a description
    const bold = /\*\*([^*]+)\*\*/.exec(confirmedCell);
    if (!bold) continue;
    const name = bold[1].trim();
    const afterDash = confirmedCell.split(/—|–/).slice(1).join('—').trim();
    const slugCell = (cells[4] ?? '').replace(/`/g, '').trim();
    const slug = /^[a-z][a-z0-9_]*$/.test(slugCell) ? slugCell : '';
    table.set(id, { id, current: (cells[2] ?? '').replace(/\*/g, '').trim(), name, slug, description: afterDash, source: f });
  }
}

// ---- P2 slugs come from their own delivery ----------------------------------
if (fs.existsSync(P2_SLUGS)) {
  const doc = JSON.parse(fs.readFileSync(P2_SLUGS, 'utf8'));
  for (const row of doc.slugs ?? doc.nodes ?? []) {
    const entry = table.get(row.node_id);
    if (!entry) { console.error(`P2 slug: ${row.node_id} 가 개명표에 없다`); process.exit(1); }
    // CH10_N04 differs between the two by design, and canon says so on the line
    // below its own table: 「「D열」은 TTS가 읽지 못한다. 본문 낭독 표기는 「디열」,
    // 화면 표시는 「D열」」. node.name is what the player SEES, so the delivery's
    // 「컨테이너 야드 D열」 is right and the table's 「디열」 is the reading form.
    // Two spellings both correct for different surfaces - refusing on the
    // difference would have blocked the whole rename over a rule the document
    // states outright, one line below the table it contradicts.
    if (row.name && row.name !== entry.name) {
      const reason = READING_FORM.get(row.node_id);
      if (!reason) {
        console.error(`P2 slug: ${row.node_id} name differs
    delivery: ${row.name}
    table:    ${entry.name}`);
        process.exit(1);
      }
      console.log(`  ${row.node_id}: screen 「${row.name}」 / reading 「${entry.name}」  (${reason})`);
      entry.reading_name = entry.name;
      entry.name = row.name;
    }
    entry.slug = row.slug;
  }
}

// ---- apply ------------------------------------------------------------------
const PLACEHOLDER = /^(.+?)\s*구간이다\.?$/;
let renamed = 0;
let sameName = 0;
let slugged = 0;
let described = 0;
let refused = 0;

for (let i = 1; i <= 20; i += 1) {
  const cid = `ch${String(i).padStart(2, '0')}`;
  const path = `private/content/data/chapters/${cid}.json`;
  const raw = fs.readFileSync(path, 'utf8');
  if (JSON.stringify(JSON.parse(raw), null, 2) + '\n' !== raw) { console.error(`${cid}: round-trip mismatch`); refused += 1; continue; }
  const doc = JSON.parse(raw);
  const mine = [...table.values()].filter((r) => r.id.startsWith(cid.toUpperCase()));
  if (!mine.length) continue;

  const problems = [];
  const plan = [];
  for (const row of mine) {
    const node = (doc.nodes ?? []).find((n) => n.node_id === row.id);
    if (!node) { problems.push(`${row.id}: 데이터에 그런 노드가 없다`); continue; }
    const actual = String(node.name ?? '');
    if (actual !== row.current && actual !== row.name) {
      problems.push(`${row.id}: 현행이 표와 다르다\n        데이터 「${actual}」\n        표     「${row.current}」`);
      continue;
    }
    if (!row.slug) { problems.push(`${row.id}: slug 가 없다`); continue; }
    plan.push({ node, row, alreadyNamed: actual === row.name });
  }

  if (problems.length) {
    console.error(`${cid}: ${problems.length}건 때문에 이 챕터 전체를 적용하지 않는다`);
    problems.forEach((p) => console.error('    ' + p));
    refused += 1;
    continue;
  }

  for (const { node, row, alreadyNamed } of plan) {
    if (alreadyNamed) sameName += 1; else renamed += 1;
    if (!DRY) {
      node.name = row.name;
      node.slug = row.slug;
      if (row.reading_name) node.reading_name = row.reading_name;
    }
    slugged += 1;
    // When the table supplies a description it WINS, placeholder or not. The five
    // CH08 rows are the case: their current descriptions are authored, but they
    // describe 죽은 행정실 - the stage canon §1-1 discarded - so keeping them would
    // preserve a name canon dropped. An authored sentence about the wrong place is
    // not better than a placeholder, it is worse, because it reads as deliberate.
    const desc = String(node.description ?? '').trim();
    if (row.description) {
      if (!DRY) node.description = row.description.endsWith('.') ? row.description : `${row.description}.`;
      described += 1;
      if (desc) console.log(`    ${row.id} 설명 교체  「${desc.slice(0, 30)}」 -> 「${row.description.slice(0, 34)}」`);
    } else if (PLACEHOLDER.test(desc) && !DRY) {
      // no canon description for this node - the placeholder would now name the
      // OLD place, so it is cleared rather than left saying something false.
      // WI-81 fills these; an absent description is honest, a stale one is not.
      delete node.description;
    }
  }
  if (!DRY) fs.writeFileSync(path, JSON.stringify(doc, null, 2) + '\n', 'utf8');
  console.log(`${cid}${DRY ? ' (dry)' : ''}: ${plan.length}노드`);
}

console.log(`\n개명 ${renamed} · 이름이 원래 같음 ${sameName} · slug ${slugged} · canon 설명 ${described} · 거부된 챕터 ${refused}`);
process.exit(refused === 0 ? 0 : 1);
