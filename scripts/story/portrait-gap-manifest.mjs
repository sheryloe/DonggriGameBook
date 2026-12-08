// Which speaking characters have no face, and what to order for them.
//
//   node scripts/story/portrait-gap-manifest.mjs
//   node scripts/story/portrait-gap-manifest.mjs --prompts   # 발주 문안까지 출력
//
// The requirement set used to be "every npc_ids entry", which counted people who
// were stamped onto a chapter and never opened their mouth - WI-85 took seventeen
// such ghosts off the roster, and with them a chunk of a portrait order nobody
// needed. The honest requirement is SPEAKERS: a character with lines and no
// portrait is a voice with no face on screen, and that is the defect.
//
// Ranked by lines spoken, because that is how much screen time the hole gets.
// 차문식 carries 66 lines across CH19-CH20 as the campaign's final antagonist and
// has never been drawn - canon locks his face out of every asset until CH19
// (APR-P1-CANON-LOCK-002 §11), so the absence is correct up to that point and a
// defect after it.
//
// Appearance lines come from V1_CHARACTER_BIBLE §3-3, which exists precisely to be
// the sole basis for these orders. This script does not invent a description; if
// the bible has no row, it says so rather than filling the gap with something
// plausible.
//
// Read-only. Emits docs/story/portrait-gap-manifest.json.

import fs from 'node:fs';

const PROMPTS = process.argv.includes('--prompts');
const BIBLE = 'private/story/world/story-bible/V1_CHARACTER_BIBLE.md';
const IMAGES = 'public/generated/images';

const reg = JSON.parse(fs.readFileSync('private/content/data/npc.registry.json', 'utf8'));
const npcRows = reg.npcs ?? Object.values(reg);
const nameOf = Object.fromEntries(npcRows.map((n) => [n.npc_id ?? n.id, n.name_ko ?? n.name]));
const roleOf = Object.fromEntries(npcRows.map((n) => [n.npc_id ?? n.id, n.role ?? n.title ?? '']));

// §3-3 발주 시트: | 인물 | 얼굴 인상 | 나이대 | 의상 | 소품 | 액센트 |
// §3-3 발주 시트만 읽는다. 문서 뒤쪽에 인물 x 챕터 출현 격자가 있는데 그것도
// 파이프 표라서 구간을 안 자르면 마지막 표가 이긴다 - 첫 판에서 차문식의 외형이
// 「△★」 로 나왔고 스크립트는 「외형 근거 없는 인물 0」 이라고 보고했다.
// 통과했다고 말하는 검사기가 다른 표를 읽고 있었다.
const look = new Map();
{
  const src = fs.readFileSync(BIBLE, 'utf8').split(String.fromCharCode(10));
  const from = src.findIndex((l) => l.startsWith('### 3-3.'));
  if (from < 0) { console.error('V1_CHARACTER_BIBLE 에 3-3 절이 없다'); process.exit(2); }
  for (let i = from + 1; i < src.length; i += 1) {
    const line = src[i];
    if (line.startsWith('###')) break;
    if (!line.startsWith('|')) continue;
    const cells = line.split('|').slice(1, -1).map((c) => c.trim());
    if (cells.length < 6) continue;
    const who = cells[0].split('*').join('').trim();
    if (!who || who === '인물' || who.startsWith('-')) continue;
    look.set(who, { face: cells[1], age: cells[2], outfit: cells[3], prop: cells[4], accent: cells[5] });
  }
}

const files = fs.readdirSync(IMAGES);

// 파일이 없어도 오버라이드가 그 키를 다른 파일에 묶어 두면 화면에는 나온다.
// 차문식 CH20 이 그렇다 - 같은 인물이라 새 그림 대신 CH19 파일에 별칭을 걸었는데,
// 파일 유무만 세면 이미 해결된 것을 계속 발주 목록에 올린다. 해결되는 것과
// 파일이 있는 것은 다른 주장이다.
const bound = new Set();
for (const ov of ['packages/app-runtime/src/assets/runtimeArtOverrides.json',
                  'packages/app-runtime/src/assets/part1RuntimeArtOverrides.json']) {
  if (!fs.existsSync(ov)) continue;
  const doc = JSON.parse(fs.readFileSync(ov, 'utf8'));
  for (const m of doc.mappings ?? []) {
    const name = String(m.src ?? '').split('/').pop() ?? '';
    if (!name || name.endsWith('.svg')) continue;
    for (const k of m.runtime_art_keys ?? []) bound.add(`${String(m.chapter_id).toLowerCase()}:${k}`);
  }
}
const speaking = new Map();
for (let i = 1; i <= 20; i += 1) {
  const cid = 'ch' + String(i).padStart(2, '0');
  const doc = JSON.parse(fs.readFileSync(`private/content/data/chapters/${cid}.json`, 'utf8'));
  for (const ev of doc.events ?? []) {
    for (const b of ev.text?.scene_blocks ?? []) {
      if (!b.speaker_id) continue;
      const key = `${b.speaker_id}|${cid}`;
      speaking.set(key, (speaking.get(key) ?? 0) + (b.lines ?? []).length);
    }
  }
}

const rows = [];
let covered = 0;
for (const [key, lines] of [...speaking].sort((a, b) => b[1] - a[1])) {
  const [npc, cid] = key.split('|');
  const stem = `portrait_${npc}_${cid}`;
  if (files.some((f) => f.startsWith(stem)) || bound.has(`${cid}:${stem}_anchor`)) { covered += 1; continue; }
  const name = nameOf[npc] ?? npc;
  const l = look.get(name) ?? null;
  // 3-3 은 「아트 미보유 12명」 시트다. 다른 챕터에 이미 초상이 있는 인물은 거기 없고,
  // 그들에게 필요한 것은 새 설정이 아니라 기존 초상의 이 챕터 판이다. 그 참조를 근거로 센다.
  // 흉상(bust_)도 외형 근거다 - 3-2 「아트 보유」 인물들은 3-3 시트에 행이 없고,
  const priorArt = files.filter((x) => (x.startsWith(`portrait_${npc}_`) || x.startsWith(`bust_${npc}`)) && !x.startsWith(stem)).sort();
  rows.push({ npc, name, chapter: cid, lines, asset: `${stem}_anchor`, role: roleOf[npc] ?? '', appearance: l, prior_art: priorArt[0] ?? null });
}

fs.writeFileSync('docs/story/portrait-gap-manifest.json', JSON.stringify({
  generated_by: 'scripts/story/portrait-gap-manifest.mjs',
  note: '발화하는 (인물 x 챕터) 쌍 기준. 등재만 되고 말하지 않는 인물은 요구 집합이 아니다 - WI-85 참조.',
  appearance_source: 'V1_CHARACTER_BIBLE 3-3 신규 발주 시트',
  totals: { speaking_pairs: speaking.size, covered, missing: rows.length },
  rows
}, null, 2) + String.fromCharCode(10), 'utf8');

console.log(`발화하는 (인물 x 챕터) 쌍 ${speaking.size} · 초상 보유 ${covered} · 없음 ${rows.length}`);
console.log(`외형 근거 없는 인물 : ${rows.filter((r) => !r.appearance && !r.prior_art).length}   (바이블 3-3 행도 기존 초상도 없으면 지어내지 않는다)`);
for (const r of rows) console.log(`  ${r.chapter} ${r.name.padEnd(5)} ${String(r.lines).padStart(3)}줄  ${r.asset}${r.appearance ? '   [신규 설정]' : r.prior_art ? '   [기존 초상 변형]' : '   [외형 미정의]'}`);

if (PROMPTS) {
  console.log(String.fromCharCode(10) + '=== 발주 문안 ===');
  for (const r of rows) {
    if (!r.appearance && r.prior_art) { console.log(`
[${r.asset}]  ${r.name} · ${r.chapter.toUpperCase()} · ${r.lines}줄 발화`); console.log(`  기존 초상 ${r.prior_art} 의 이 챕터 판. 얼굴·의상·소품을 그대로 두고 조명과 배경만 ${r.chapter.toUpperCase()} 무대로 바꾼다.`); continue; }
    if (!r.appearance) { console.log(`
[${r.asset}] 외형 규정이 없고 기존 초상도 없다. V1_CHARACTER_BIBLE 3-3 에 ${r.name} 행을 먼저 쓴다.`); continue; }
    const a = r.appearance;
    console.log(`\n[${r.asset}]  ${r.name} · ${r.chapter.toUpperCase()} · ${r.lines}줄 발화`);
    console.log(`  ${r.name}, ${a.age}. ${a.face}`);
    console.log(`  의상: ${a.outfit}`);
    console.log(`  소품: ${a.prop}`);
    console.log(`  액센트: ${a.accent}`);
    console.log(`  구도: 반신 정면, 시선은 위 얼굴 인상 규정을 따른다. 배경은 해당 챕터 무대의 흐린 실내.`);
    console.log(`  세계관: 재난 이후 한국. 젖은 콘크리트와 재, 형광등과 비상등. 인물은 대부분 더럽고 지쳐 있다.`);
  }
}
