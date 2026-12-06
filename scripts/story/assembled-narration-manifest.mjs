// P1's opening narration is assembled from a small set of fragments, each filling
// in <장소> or <제목>. We never saw it because P1 was the baseline for every other
// templated defect - emphasis, node names, descriptions, shared lines, boss
// sentences were all P2-P4 with P1 clean. This one runs the other way.
import fs from 'node:fs';

const frag = new Map();
const rows = [];
for (let i = 1; i <= 20; i += 1) {
  const cid = `ch${String(i).padStart(2, '0')}`;
  const doc = JSON.parse(fs.readFileSync(`private/content/data/chapters/${cid}.json`, 'utf8'));
  const places = [String(doc.title ?? ''), ...(doc.nodes ?? []).map((n) => String(n.name ?? ''))].filter((p) => p.length >= 3);
  for (const ev of doc.events ?? []) {
    for (const [bi, b] of (ev.text?.scene_blocks ?? []).entries()) {
      for (const [li, l] of (b.lines ?? []).entries()) {
        let t = String(l);
        for (const p of places) t = t.split(p).join('<장소>');
        if (ev.title) t = t.split(String(ev.title)).join('<제목>');
        for (const s of t.split(/(?<=\.)\s+/)) {
          const k = s.trim();
          if (k.length < 10 || !/<장소>|<제목>/.test(k)) continue;
          if (!frag.has(k)) frag.set(k, []);
          frag.get(k).push({ chapter: cid, event_id: ev.event_id, block: bi, line: li, actual: String(l) });
        }
      }
    }
  }
}

const reused = [...frag].filter(([, v]) => v.length >= 2).sort((a, b) => b[1].length - a[1].length);
const uses = reused.reduce((a, [, v]) => a + v.length, 0);
const events = new Set(reused.flatMap(([, v]) => v.map((x) => `${x.chapter}/${x.event_id}`)));
const chapters = new Set([...events].map((e) => e.split('/')[0]));

fs.writeFileSync('docs/story/assembled-narration-manifest.json', JSON.stringify({
  generated_by: 'scripts/story/assembled-narration-manifest.mjs',
  note: '장소 이름만 갈아 끼우는 조각으로 조립된 내레이션. emphasis 와 같은 병이고 이번엔 P1 에만 있다 - 우리가 P1 을 기준선으로 삼아 온 자리라 아무도 안 봤다.',
  predicate: '문장에서 그 챕터의 장소 이름과 이벤트 제목을 자리표시자로 바꾼 뒤, 같은 골격이 두 번 이상 나오는 것',
  totals: { fragments: reused.length, uses, events: events.size, chapters: [...chapters].sort() },
  fragments: reused.map(([skeleton, at]) => ({ skeleton, uses: at.length, at }))
}, null, 2) + String.fromCharCode(10), 'utf8');

console.log(`조각 ${reused.length}종 · 총 ${uses}회 · 이벤트 ${events.size}개 · 챕터 ${[...chapters].sort().join(' ')}`);
reused.slice(0, 12).forEach(([k, v]) => console.log(`  ${String(v.length).padStart(3)}회  ${k.slice(0, 66)}`));

// 0 을 찍고 끝나면 내일 다시 조립된다. 게이트로 세운다. (WI-86)
console.log(`조립된 조각                      : ${reused.length}   (gate: must be 0)`);
if (reused.length > 0) process.exitCode = 1;
