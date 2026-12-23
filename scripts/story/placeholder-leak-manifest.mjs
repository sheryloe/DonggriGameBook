// The assembler's fallback shipped. Where a place could not be resolved it wrote
// 「그곳」, and one line kept the colon from the template - 「그곳: …」 - which is the
// proof that the slot was 「<장소>: …」.
//
// Enumerated by block kind, because narration is the peer's current job and system
// is WI-87, and by whether the line still carries template punctuation.
import fs from 'node:fs';

const rows = [];
for (let i = 1; i <= 20; i += 1) {
  const cid = `ch${String(i).padStart(2, '0')}`;
  const doc = JSON.parse(fs.readFileSync(`private/content/data/chapters/${cid}.json`, 'utf8'));
  const nodeNames = (doc.nodes ?? []).map((n) => String(n.name ?? ''));
  for (const ev of doc.events ?? []) {
    const walk = (lines, where, kind) => {
      (lines ?? []).forEach((l, i) => {
        const t = String(l);
        if (!t.includes('그곳')) return;
        rows.push({
          chapter: cid, event_id: ev.event_id, where: `${where}[${i}]`, kind,
          colon: /그곳\s*:/.test(t),
          text: t,
          node_names: nodeNames
        });
      });
    };
    (ev.text?.scene_blocks ?? []).forEach((b, bi) => walk(b.lines, `scene_blocks[${bi}].lines`, b.kind));
    walk(ev.text?.body, 'text.body', 'body');
    if (ev.text?.summary && String(ev.text.summary).includes('그곳')) rows.push({ chapter: cid, event_id: ev.event_id, where: 'text.summary', kind: 'summary', colon: false, text: String(ev.text.summary), node_names: nodeNames });
    if (ev.text?.carry_line && String(ev.text.carry_line).includes('그곳')) rows.push({ chapter: cid, event_id: ev.event_id, where: 'text.carry_line', kind: 'carry_line', colon: false, text: String(ev.text.carry_line), node_names: nodeNames });
    for (const c of ev.choices ?? []) {
      for (const f of ['label', 'preview', 'risk_label', 'gain_label', 'cost_label', 'condition_hint']) {
        const v = c[f];
        if (typeof v === 'string' && v.includes('그곳')) rows.push({ chapter: cid, event_id: ev.event_id, where: `${c.choice_id}.${f}`, kind: 'choice', colon: false, text: v, node_names: nodeNames });
      }
    }
  }
}

const byKind = new Map();
const byCh = new Map();
for (const r of rows) {
  byKind.set(r.kind, (byKind.get(r.kind) ?? 0) + 1);
  byCh.set(r.chapter, (byCh.get(r.chapter) ?? 0) + 1);
}
console.log(`「그곳」 이 남은 문자열 ${rows.length}`);
console.log('  블록 종류별: ' + [...byKind].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(' · '));
console.log('  챕터별: ' + [...byCh].sort().map(([k, v]) => `${k} ${v}`).join(' · '));
console.log(`  템플릿 콜론이 남은 것: ${rows.filter((r) => r.colon).length}`);

fs.writeFileSync('docs/story/placeholder-leak-manifest.json', JSON.stringify({
  generated_by: 'scripts/story/placeholder-leak-manifest.mjs',
  note: '조립기가 장소를 못 찾았을 때 쓴 폴백 「그곳」 이 렌더 문자열에 그대로 남은 자리. 한 줄은 템플릿 콜론까지 남아 원래 슬롯이 「<장소>: …」 였음을 보여 준다.',
  totals: { lines: rows.length, by_kind: Object.fromEntries(byKind), by_chapter: Object.fromEntries([...byCh].sort()) },
  rows: rows.map(({ node_names, ...r }) => r)
}, null, 2) + String.fromCharCode(10), 'utf8');

for (const r of rows) console.log(`  ${r.chapter}/${r.event_id.replace(/^EV_CH\d+_/, '')} ${r.where} [${r.kind}]${r.colon ? ' ★콜론' : ''}\n      「${r.text.slice(0, 62)}」`);
