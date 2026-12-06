// A receipt that names what the player did not choose.
//
// This is NOT the repetition count. Three branches sharing one closing sentence is
// a thin scene; a closing sentence that names the OTHER branch's object is a
// receipt claiming an action that did not happen (§4-2). ch11 tells every branch
// that a reserve-line marker was left behind, including the two that did not
// choose the reserve line.
//
// The predicate: take the distinguishing noun from each branch's own name, then
// look for it in the other branches' result text.
import fs from 'node:fs';

// words that appear in every branch name and so distinguish nothing
const COMMON = new Set(['유지', '확정', '공개', '고정', '복원', '재배치', '기록', '선택', '전환', '명시', '분배', '개방', '점검', '정리']);

const rows = [];
for (let i = 1; i <= 20; i += 1) {
  const cid = `ch${String(i).padStart(2, '0')}`;
  const doc = JSON.parse(fs.readFileSync(`private/content/data/chapters/${cid}.json`, 'utf8'));
  const byId = new Map((doc.events ?? []).map((e) => [e.event_id, e]));

  // the branch set: RESULT_X events that come from one ROUTE decision
  const results = (doc.events ?? []).filter((e) => /_RESULT_[A-Z]+$/.test(e.event_id));
  if (results.length < 2) continue;

  // each branch's own name comes from the matching ROUTE event's title, or its own
  const named = results.map((ev) => {
    const suffix = /_RESULT_([A-Z]+)$/.exec(ev.event_id)[1];
    const route = byId.get(ev.event_id.replace(`_RESULT_${suffix}`, `_ROUTE_${suffix}`));
    const title = String(route?.title ?? ev.title ?? '');
    const nouns = title.split(/[\s·]+/).map((w) => w.replace(/[^가-힣A-Za-z0-9]/g, '')).filter((w) => w.length >= 2 && !COMMON.has(w));
    const text = (ev.text?.scene_blocks ?? []).flatMap((b) => b.lines ?? []).join(' ');
    return { ev: ev.event_id, suffix, title, nouns, text };
  });

  // A noun is DISTINGUISHING only if it belongs to one branch. Two things
  // disqualify it:
  //   it is in the chapter's own title - 「차선」 in 「천 개의 차선」 is the setting,
  //     and every branch stands in it
  //   it appears in every branch's text - then it is what the chapter is about,
  //     not what the player chose
  // Without this the count was 43 and most of them were the chapter's own subject.
  // Only the chapter title disqualifies a noun. The first cut also dropped nouns
  // that appear in EVERY branch - which deleted the ch11 and ch12 cases, because
  // appearing in every branch IS the defect, not a reason to look away.
  const chapterTitle = String(doc.title ?? '');
  for (const n of named) n.nouns = n.nouns.filter((w) => !chapterTitle.includes(w));

  for (const mine of named) {
    for (const other of named) {
      if (other.ev === mine.ev) continue;
      for (const noun of mine.nouns) {
        if (!other.text.includes(noun)) continue;
        // WHICH slot it lands in decides whether it is a defect. A receipt has a
        // cost line and a kept line, and the other branch's object belongs in the
        // cost line: 「지워진 흔적: 폐기된 위조 패스」 in the official branch is
        // correct - it names what choosing this route destroyed. The same noun in
        // 「기록으로 남은 것」 claims the player still has it, and that is the false
        // receipt (§4-2): the receipt reports an action that did not happen.
        const sentence = (other.text.match(new RegExp(`[^.]*${noun}[^.]*\.`)) ?? [''])[0];
        const isCostSlot = /지워진|사라진|잃은|폐기|끊긴|밀려난|남겨진 사람/.test(sentence);
        if (isCostSlot) continue;
        rows.push({
          chapter: cid,
          claimed_in: other.ev.replace(/^EV_CH\d+_/, ''),
          belongs_to: mine.ev.replace(/^EV_CH\d+_/, ''),
          noun,
          branch_title: mine.title,
          line: (other.text.match(new RegExp(`[^.]*${noun}[^.]*\\.`)) ?? [other.text.slice(0, 60)])[0].trim()
        });
      }
    }
  }
}

// one row per (chapter, noun, claimed_in) - the same noun in the same place twice
// is one defect, not two
const seen = new Set();
const unique = rows.filter((r) => {
  const k = `${r.chapter}|${r.noun}|${r.claimed_in}`;
  if (seen.has(k)) return false;
  seen.add(k);
  return true;
});

fs.writeFileSync('docs/story/false-receipt-manifest.json', JSON.stringify({
  generated_by: 'scripts/story/false-receipt-manifest.mjs',
  note: '고르지 않은 갈래의 물건이 「기록으로 남은 것」에 적히는 자리. 문장 반복과 다른 결함이고 4-2 위반이다 - 영수증이 하지 않은 일을 적는다.',
  predicate: '갈래 이름의 변별 명사(챕터 제목에 없는 것)가 다른 갈래의 결산 본문에 나오되, 그 문장이 비용 슬롯(지워진·사라진·폐기·끊긴·남겨진 사람)이 아닌 경우. 비용 슬롯은 포기한 것을 적는 자리이므로 다른 갈래의 물건이 나오는 것이 정상이다.',
  count: unique.length,
  rows: unique
}, null, 2) + String.fromCharCode(10), 'utf8');
console.log(`고르지 않은 갈래의 명사가 결산에 나타나는 곳: ${unique.length}`);
const byCh = new Map();
for (const r of unique) byCh.set(r.chapter, [...(byCh.get(r.chapter) ?? []), r]);
for (const [cid, list] of [...byCh].sort()) {
  console.log(`\n  ${cid}  ${list.length}건`);
  for (const r of list.slice(0, 4)) {
    console.log(`    「${r.noun}」는 ${r.belongs_to}(${r.branch_title})의 것인데 ${r.claimed_in} 결산에 나옴`);
    console.log(`        「${r.line.slice(0, 66)}」`);
  }
  if (list.length > 4) console.log(`    ... 외 ${list.length - 4}건`);
}
