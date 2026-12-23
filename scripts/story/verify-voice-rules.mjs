// Voice-rule gate: does a character say something canon forbids them to say?
//
//   node scripts/story/verify-voice-rules.mjs
//   node scripts/story/verify-voice-rules.mjs --list
//
// NEGATIVE TESTS ONLY, and that is deliberate. The canon owner also supplies
// positive tests ("if the subject keeps turning into 문/절차/서식, it is Baek"),
// but those only run one way: "this means it is them" holds, while "the absence
// of this means it is not them" does not. Turning a positive test into a gate
// produces false accusations against perfectly good lines.
//
// A prohibition is different - it is decidable. If An Bogyeong uses polite
// endings, that is a violation no matter what else the line does.
//
// Source: V1_KOREAN_VOICE_RULES / V1_CHARACTER_BIBLE section 2, relayed with the
// WI-14 rewrite delivery (SHARED_LINE_REWRITE_V1.json). Pinned here rather than
// read from that file: the delivery is a one-off work order, the rules are standing.
//
// Read-only.

import fs from 'node:fs';

const LIST = process.argv.includes('--list');

const FORBIDDEN = {
  npc_cha_munsik: [
    { re: /하지만|대신에|그러나/, why: 'no concessive - he never softens' },
    { re: /우리/, why: 'never says "we" - he does not include himself in the group' },
    { re: /…|\.\.\./, why: 'no ellipsis - no hesitation' },
    { re: /\?/, why: 'does not ask; he states' }
  ],
  npc_ahn_bogyeong: [
    { re: /…|\.\.\./, why: 'no ellipsis' },
    { re: /습니다|해요|하세요/, why: 'does not use polite endings' }
  ],
  npc_han_somyeong: [
    { re: /해요|습니다|합니다/, why: 'does not use polite endings' }
  ],
  npc_nam_suryeon: [
    { re: /옳|그르|악하|나쁜/, why: 'does not moralise - she reports' }
  ],
  npc_yoon_haein: [
    { re: /무섭|두렵|슬프/, why: 'never names the feeling directly' }
  ]
};

// A prohibition catches "said something they must not". It cannot catch the
// mirror case: "did not say what they must". Ryu Seon was in violation for
// eight lines by speaking casually where canon fixes him as formal - and the
// prohibition list saw nothing, because he broke no ban.
//
// So EXPECTED endings are checked too, but reported as WARNINGS and never fail
// the gate. This tier genuinely does produce false positives: a line ending in
// a quotation, a proper noun, or a formal set phrase can look wrong while being
// right. A warning invites a look; a failure would train people to ignore it.
const EXPECTED = {
  npc_ryu_seon: { re: /(다|요|오)[.!?]?$/, why: 'canon fixes him as formal' },
  npc_ahn_bogyeong: { re: /(어|야|지|고|아|래|데)[.!?]?$/, why: 'canon fixes her as casual' },
  npc_cha_munsik: { re: /(다|까)[.!?]?$/, why: 'every sentence of his is completed form' }
};

// canon section 7-4: no line may open on a contrastive conjunction.
const CONTRAST_OPEN = /^\s*(하지만|그러나|대신|그런데)\b/;

// Raw code identifiers must never reach the screen. This is decidable - a stat
// key or a flag name in prose is always wrong - so it fails rather than warns.
// One slipped in during WI-51: a preview quoted canon verbatim and shipped the
// literal "capacity_slot" to the player. Writing prose straight from a canon
// sentence is exactly when it happens, because canon talks in identifiers.
//
// This was a list of 25 stat keys, and it reported 0 for days while five
// condition_hints said "itm_relay_core_seal 을 소지해야 합니다." on screen. Item
// ids were not on the list, so they were not looked for. That is the allowlist
// failure canon §8-19 3 names: a list catches what someone remembered, the output
// says 0, and 0 does not mean none.
//
// The predicate is structural instead. A code identifier inside Korean prose is an
// ASCII token joined by _ or . - snake_case or dotted - and Korean player text has
// no other reason to contain one. It needs no list, so it cannot fall behind the
// data. Bare ASCII words (a brand, a call sign) do not match; only the joined form
// does, which is what an identifier always is.
const RAW_ID = /(?:^|[\s(「'"])([a-z][a-z0-9]*(?:[._][a-z0-9]+)+)(?=[\s).,」'"]|$)/;
// A predicate that matches nothing also prints 0. Since that is the exact failure
// being fixed here, the predicate is tested against known-bad and known-good lines
// on every run - if an edit ever breaks it, the gate says so instead of passing.
const RAW_ID_CASES = [
  ['itm_relay_core_seal 을 소지해야 합니다.', true],
  ['김아라가 capacity_slot 을 개조하려면', true],
  ['route.strain 이 오른다', true],
  ['목격 음성 캡슐을 소지해야 합니다.', false],
  ['ARC-P 중계 기록이 봉인된다', false],
  ['B2 주차장으로 내려간다', false]
];
const selfTest = RAW_ID_CASES.filter(([text, want]) => RAW_ID.test(text) !== want);

// A slot identifier is the OTHER shape a code name takes here: SCREAMING_SNAKE,
// spliced in from the event id (ENTRY, ROUTE_BROKER, RESULT_OFFICIAL). It is not
// lower-case and not dotted, so RAW_ID never sees it. Korean player text has no
// reason to carry a run of ASCII capitals joined by underscores; two-letter tags
// that do appear in prose (B2, ARC-P) do not match.
const SLOT_ID = /(?:^|[\s(·「'"])([A-Z][A-Z0-9]{2,}(?:_[A-Z0-9]+)*)(?=[\s).,·」'"]|$)/g;

// One exemption, one class: CH01..CH20 is how the prose refers to a chapter to the
// player ("CH02 검문 회선으로 이어진다"), 87 times across the game. It is a
// reference, not a leaked slot name. The premise is checked rather than trusted -
// only the exact CH + two digits form is spared, so CH_ROUTE or CHAPTER would
// still fail.
const CHAPTER_REF = /^CH\d{2}$/;

// The machine side of the data, by shape plus the schema's closed enums. Anything
// not matching here is treated as prose and scanned.
const MACHINE_ENUM = new Set([
  'op', 'target', 'value', 'kind', 'event_type', 'node_type', 'layout', 'travel_type', 'revisit_rule',
  'reveal_cap', 'beat', 'outcome', 'theme', 'demo_route', 'result_variant', 'version', 'failure_policy',
  'primary_tag', 'reason', 'resolution_mode', 'to', 'from', 'conditions', 'requires', 'if', 'effects',
  'meta', 'tags', 'arena_tags', 'intent_tags', 'widget_overrides', 'special_widgets', 'complete_when',
  'unlock_when', 'carryover_keys', 'payoff_witness_refs', 'repeatable_scavenging_events', 'tension_axis',
  // `slug` arrived with the node rename (§8-26) and this gate caught all 76 of them
  // the moment they landed, because the inverted surface treats an unknown key as
  // the player's until it is declared otherwise. That is the direction that fails
  // safe: a new prose field is scanned by default and a new machine field costs one
  // line here. canon §8-18 puts slug on the machine side explicitly - 「slug 는
  // 화면에 나가지 않는다. 기계용이 slug, 플레이어용이 name」.
  //
  // `reading_name` is NOT here. It is the TTS spelling of a place - 컨테이너 야드
  // 디열 - and it reaches a listener, so it stays scanned.
  'slug'
]);
const MACHINE_KEY = (k) => MACHINE_ENUM.has(k) || /(^|_)ids?$|_key$|^key$/.test(String(k));
const SLOT_ID_CASES = [
  ['이소란 현장 호흡 · ROUTE_BROKER', true],
  ['영수증 음향 회수 · RESULT_OFFICIAL', true],
  ['ARC-P 중계 기록이 봉인된다', false],
  ['B2 주차장으로 내려간다', false],
  ['이소란 현장 호흡 · ENTRY', true],
  ['CH02 검문 회선으로 이어진다', false],
  ['CH18 청문 절차와 판결 씨앗을 대조한다', false]
];
const slotSelfTest = SLOT_ID_CASES.filter(([text, want]) => {
  SLOT_ID.lastIndex = 0;
  let found = false;
  let hit;
  while ((hit = SLOT_ID.exec(text)) !== null) if (!CHAPTER_REF.test(hit[1])) { found = true; break; }
  return found !== want;
});
const slotIds = [];

// A part number is the AUTHOR's coordinate system, not the world's. When a line
// says "Part 3의 첫 검역 차선" the speaker knows the game is divided into parts,
// which no one in the story does. CHnn is exempted elsewhere as a reference the
// prose deliberately uses; this is the neighbouring case fa asked for, and it is
// the opposite call - the chapter tag is a label, the part number is a character
// knowing the shape of the book they are in.
const META_REF = /Part\s*[1-4]|파트\s*[1-4]|제\s*[1-4]\s*부/;
const metaRefs = [];

// The same call, one step wider. META_REF wanted a DIGIT next to the word, so a
// bare 「파트가 바뀌었는데」 and 「P3 인계서」 walked past it, and so did 「보스 뒤에서」 -
// a character calling the thing in front of them 'the boss' is reading the game's
// menu, not the room. 슬롯 번호 is NOT here: a cold-storage archive really does
// number its slots, and that one is the world's word, not ours.
// Canon locks that are about WHEN someone may speak, not how. 강민재 is silent for
// the whole of P1 by 잠금 D3 (철회 불가) and speaks for the first time at the CH18
// hearing - the entire payoff of that scene is mortgaged on the silence before it,
// so a well-meaning line added anywhere earlier spends it. Cheap to check, and the
// kind of thing that gets undone by someone being helpful.
const SILENCE_LOCKS = [
  { npc: 'npc_support_writer', name: '강민재', silentUntil: 18, why: '잠금 D3 - P1 무언, CH18 첫 발화' }
];
const silenceBreaks = [];

const SYSTEM_WORD = /P[1-4]|파트|보스|플래그|스탯|퀘스트|루팅/;
const systemWords = [];
const placeholderLeaks = [];

// One line said twice inside one event. Narration and a speaker carrying the same
// sentence erases the difference between them - the narrator says it, then the
// character says it again as if it were their own thought. All four instances are
// EV_CHNN_PREP, which is what assembly rather than writing looks like.
const dupeLines = [];

const rawIds = [];

let lines = 0;
const violations = [];
const warnings = [];

for (let i = 1; i <= 20; i += 1) {
  const cid = 'ch' + String(i).padStart(2, '0');
  const c = JSON.parse(fs.readFileSync(`private/content/data/chapters/${cid}.json`, 'utf8'));

  // Everything OUTSIDE events is player-facing too - node names and descriptions,
  // objective text, quest track prose. The per-event walk below would never reach
  // them, which is the same "where to look" gap one level up.
  {
    const outside = [];
    const grab = (node, key) => {
      if (typeof node === 'string') { if (!MACHINE_KEY(key) && node.trim()) outside.push(node); return; }
      if (Array.isArray(node)) { for (const v of node) grab(v, key); return; }
      if (node && typeof node === 'object') for (const [k, v] of Object.entries(node)) grab(v, k);
    };
    for (const [k, v] of Object.entries(c)) { if (k === 'events') continue; grab(v, k); }
    for (const text of outside) {
      if (RAW_ID.test(text)) rawIds.push({ at: `${cid}/(이벤트 밖)`, line: text });
      SLOT_ID.lastIndex = 0;
      let h;
      while ((h = SLOT_ID.exec(text)) !== null) {
        if (CHAPTER_REF.test(h[1])) continue;
        slotIds.push({ at: `${cid}/(이벤트 밖)`, token: h[1], line: text });
      }
    }
  }

  for (const e of c.events || []) {
    // WHERE to look is a predicate too, and listing the fields by hand made it an
    // allowlist just like the key list was. The first version named six choice
    // fields; 22 emphasis lines were showing ROUTE_BROKER on screen and the gate
    // could not see the field, so the field looked clean. Widening the list by hand
    // only moves the same failure one edit further out.
    //
    // Inverted: EVERY string in the chapter is player-facing unless its key is
    // machine data. That side is closed and recognisable by shape - *_id, *_ids,
    // *_key, plus the schema's enum fields - so it cannot silently fall behind new
    // prose fields the way a list of prose fields falls behind new prose fields.
    // Running it turned up eight surfaces the old list never opened, among them
    // consequence_text, payoff_text, hint and human_cost.
    // Each string is kept with the key it came from, so a finding says WHERE. That
    // matters most for `text.body`: both engines use it only as a fallback when
    // scene_blocks is empty (App.tsx:1195, EventScreen.tsx:187), so with blocks
    // present it does not render as narration - except on P1 outcome events, whose
    // copy receipt and accessibility status read it directly. It is still scanned,
    // because a line that renders the moment blocks are removed is not clean, but a
    // report that cannot tell body from a spoken line sends the wrong order.
    const shown = [];
    const collect = (node, key) => {
      if (typeof node === 'string') { if (!MACHINE_KEY(key) && node.trim()) shown.push({ key, text: node }); return; }
      if (Array.isArray(node)) { for (const v of node) collect(v, key); return; }
      if (node && typeof node === 'object') for (const [k, v] of Object.entries(node)) collect(v, k);
    };
    collect(e, 'event');
    const hasBlocks = (e.text?.scene_blocks ?? []).length > 0;

    for (const entry of shown) {
      const text = String(entry.text);
      const fallbackOnly = entry.key === 'body' && hasBlocks;
      if (RAW_ID.test(text)) rawIds.push({ at: `${cid}/${e.event_id}`, line: text });
      SLOT_ID.lastIndex = 0;
      let hit;
      while ((hit = SLOT_ID.exec(text)) !== null) {
        if (CHAPTER_REF.test(hit[1])) continue;
        slotIds.push({ at: `${cid}/${e.event_id}`, token: hit[1], line: text });
      }
      // The assembler's fallback. Where it could not resolve a place it wrote 「그곳」
      // and shipped it - one line kept the template colon, 「그곳: …」, which is what
      // proves the slot was 「<장소>: …」 rather than someone writing 그곳 on purpose.
      // A demonstrative used deliberately reads as 「그곳에서」 inside a sentence that
      // already named the place; these are all sentence-initial or colon-prefixed.
      if (/^\s*그곳\s*[:：]/.test(text) || /^\s*그곳(?:에|을|의|\s)/.test(text)) {
        placeholderLeaks.push({ at: `${cid}/${e.event_id}`, key: entry.key, line: text });
      }
      if (META_REF.test(text)) metaRefs.push({ at: `${cid}/${e.event_id}`, key: entry.key, fallbackOnly, line: text });
      if (SYSTEM_WORD.test(text)) systemWords.push({ at: `${cid}/${e.event_id}`, key: entry.key, fallbackOnly, line: text });
    }
    {
      const seen = new Map();
      (e.text?.scene_blocks ?? []).forEach((b, bi) => {
        (b.lines ?? []).forEach((l) => {
          const key = String(l).trim();
          if (key.length < 8) return;
          if (!seen.has(key)) seen.set(key, []);
          seen.get(key).push(`block[${bi}] ${b.kind}`);
        });
      });
      for (const [line, at] of seen) {
        if (at.length < 2) continue;
        dupeLines.push({ at: `${cid}/${e.event_id}`, line, blocks: at });
      }
    }

    for (const b of (e.text || {}).scene_blocks || []) {
      if (b.kind !== 'dialogue') continue;
      if (!b.speaker_id) {
        violations.push({ at: `${cid}/${e.event_id}/${b.block_id}`, who: 'missing_speaker', why: 'dialogue block has no speaker_id', line: String((b.lines || [])[0] ?? '') });
        continue;
      }
      for (const raw of b.lines || []) {
        const line = String(raw);
        lines += 1;
        if (CONTRAST_OPEN.test(line)) {
          violations.push({ at: `${cid}/${e.event_id}/${b.block_id}`, who: b.speaker_id, why: 'opens on a contrastive conjunction (canon 7-4)', line });
        }
        const expect = EXPECTED[b.speaker_id];
        if (expect) {
          const last = line.trim().split(/(?<=[.!?])\s+/).pop() ?? line;
          if (last.trim() && !expect.re.test(last.trim())) {
            warnings.push({ at: `${cid}/${e.event_id}/${b.block_id}`, who: b.speaker_id, why: expect.why, line });
          }
        }
        for (const rule of FORBIDDEN[b.speaker_id] ?? []) {
          if (rule.re.test(line)) {
            violations.push({ at: `${cid}/${e.event_id}/${b.block_id}`, who: b.speaker_id, why: rule.why, line });
          }
        }
      }
    }
  }
}

const byWho = new Map();
for (const v of violations) byWho.set(v.who, (byWho.get(v.who) ?? 0) + 1);

console.log(`dialogue lines      : ${lines}`);
console.log(`characters with rules: ${Object.keys(FORBIDDEN).length}`);
console.log(`VIOLATIONS          : ${violations.length}   (gate: must be 0)`);
for (const [who, n] of [...byWho.entries()].sort((a, b) => b[1] - a[1])) {
  console.log(`  ${who.replace(/^npc_/, '').padEnd(18)}${n}`);
}
console.log(`RAW_ID 자체검사 실패              : ${selfTest.length}   (gate: must be 0 - 술어가 아무것도 안 잡으면 0 은 거짓말이다)`);
selfTest.forEach(([text, want]) => console.log(`    기대 ${want}  「${text}」`));
console.log(`raw code identifiers in shown text: ${rawIds.length}   (gate: must be 0)`);
rawIds.slice(0, 6).forEach((r) => console.log(`    ${r.at}  「${r.line.slice(0, 70)}」`));
console.log(`SLOT_ID 자체검사 실패             : ${slotSelfTest.length}   (gate: must be 0)`);
console.log(`slot identifiers in shown text    : ${slotIds.length}   (gate: must be 0)`);
slotIds.slice(0, 8).forEach((r) => console.log(`    ${r.at}  ${r.token}  「${r.line.slice(0, 62)}」`));
if (slotIds.length > 8) console.log(`    ... 외 ${slotIds.length - 8}건`);
console.log(`자리표시자 그곳 이 남은 것     : ${placeholderLeaks.length}   (gate: must be 0 - 조립기 폴백이 출시됨)`);
placeholderLeaks.slice(0, 6).forEach((r) => console.log(`    ${r.at}.${r.key}  「${r.line.slice(0, 54)}」`));
console.log(`파트 번호가 문장에 드러난 것     : ${metaRefs.length}   (gate: must be 0 - 인물은 자신이 몇 부에 사는지 모른다)`);
metaRefs.forEach((r) => console.log(`    ${r.at}.${r.key}${r.fallbackOnly ? ' (대체 경로 - 지금은 렌더 안 됨)' : ''}
        「${r.line.slice(0, 62)}」`));
for (const lock of SILENCE_LOCKS) {
  for (let i = 1; i < lock.silentUntil; i += 1) {
    const cid = 'ch' + String(i).padStart(2, '0');
    const doc = JSON.parse(fs.readFileSync(`private/content/data/chapters/${cid}.json`, 'utf8'));
    for (const e of doc.events || []) {
      for (const b of (e.text || {}).scene_blocks || []) {
        if (b.speaker_id !== lock.npc) continue;
        silenceBreaks.push(`${cid}/${e.event_id} ${lock.name} 이 CH${String(lock.silentUntil).padStart(2, '0')} 전에 말한다 (${lock.why})`);
      }
    }
  }
}
console.log(`침묵 잠금 위반                  : ${silenceBreaks.length}   (gate: must be 0)`);
silenceBreaks.forEach((r) => console.log(`    ${r}`));
console.log(`시스템 낱말이 문장에 드러난 것 : ${systemWords.length}   (gate: must be 0 - 인물은 앞의 것을 보스라 부르지 않는다)`);
systemWords.forEach((r) => console.log(`    ${r.at}.${r.key} 「${String(r.line).slice(0, 60)}」`));
console.log(`한 이벤트에서 같은 줄을 두 번   : ${dupeLines.length}   (gate: must be 0)`);
dupeLines.forEach((r) => console.log(`    ${r.at}  ${r.blocks.join(' / ')}  「${r.line.slice(0, 50)}」`));
rawIds.forEach((r) => console.log(`  ${r.at}  "${r.line.slice(0, 60)}"`));
console.log(`warnings (expected ending, not a failure): ${warnings.length}`);
if (LIST) {
  warnings.forEach((w) => console.log(`  ! ${w.at}  ${w.who.replace(/^npc_/, '')}  ${w.why}`));
}
if (LIST) {
  console.log('');
  violations.forEach((v) => {
    console.log(`  ${v.at}  ${v.who.replace(/^npc_/, '')}`);
    console.log(`      ${v.why}`);
    console.log(`      "${v.line.slice(0, 60)}"`);
  });
}

process.exit(violations.length + rawIds.length + selfTest.length + slotIds.length + slotSelfTest.length + metaRefs.length + systemWords.length + silenceBreaks.length + dupeLines.length + placeholderLeaks.length > 0 ? 1 : 0);
