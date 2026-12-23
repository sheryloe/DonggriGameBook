// WI-00: does the data say what canon says?
//
//   node scripts/story/verify-canon-data-agreement.mjs
//   node scripts/story/verify-canon-data-agreement.mjs --list
//
// Writes docs/story/canon-data-agreement.json.
//
// Every mismatch is sorted into one of three bins, and the middle one is the
// reason this exists at all:
//
//   A  canon and data disagree, and a register item already owns it
//      -> work in progress. Its count is an independent measure of how much is
//         left, arrived at by a different route than the register's own count
//   B  canon and data disagree, and NOTHING owns it
//      -> the actual finding. B = 0 is the only evidence that the order list is
//         complete. We believe we have caught everything worth catching; this is
//         the check of that belief
//   C  canon contradicts itself, or a clause cites a number that is no longer true
//      -> the canon owner's debt
//
// The temptation was to exclude what is already ordered, or to wait until the
// rewrites finish. Both hide B, and an exclusion list is the shape that has been
// wrong all day. A being large is expected, and expected is progress, not red.
//
// C carries a second check the peer asked for: clauses that cite a MEASUREMENT
// (「DEAD 191종」, 「recall 24종」) are re-counted against today's data. §8-20 is why
// - it asserted a position was mechanical, that assertion went into canon, and it
// produced orders for hours before the number behind it was checked. A clause that
// is wrong makes everything built from it wrong.
//
// Read-only.

import fs from 'node:fs';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';


// 단 「니다」 만으로는 부족하다: 「아니다」·「이다」 는 하다체인데 니다 로 끝난다.
// 차문식은 완료형 -다 가 화법이라 그의 부정형이 전부 존댓말로 잡히고 있었다.
// 존대의 니다 는 언제나 앞 음절 종성이 ㅂ 이다 (합니다·갑니다·옵니다·습니다).
const TAIL = /[ …」.?!"']*$/;
const politeNida = (t) => {
    const i = t.lastIndexOf('니다');
    if (i < 1 || t.length - (i + 2) > 1) return false;   // 습니다 / 습니다만 처럼 조사 한 글자까지
  const prev = t.charCodeAt(i - 1) - 0xac00;
  if (prev < 0 || prev > 11171) return false;
  return prev % 28 === 17;
};
const isPolite = (raw) => {
  const t = String(raw).replace(TAIL, '');
    if (/(니까|시오|요|죠)$/.test(t)) return true;
  return politeNida(t);
};
const politeSelfTest = [
  ['합니다', true], ['적습니다', true], ['갑니다', true], ['하십시오', true], ['그래요', true],
    ['아니다', false], ['그런 거죠', true], ['정해 두는 게 낫지 않아요', true], ['결정이 아니다', false], ['남는다', false], ['적혀', false], ['싶었습니다만', true],
].filter(([w, want]) => isPolite(w) !== want);
politeSelfTest.forEach(([w]) => console.log(`  ! 8-22 존대 판정 자체검사 실패: ${w}`));

const CANON = 'private/story/world/story-bible/V1_CANON_MASTER.md';
const REGISTER = 'docs/story/DEFECT_REGISTER.csv';
const OUT = 'docs/story/canon-data-agreement.json';
const CHECKABILITY = 'private/story/world/story-bible/CLAUSE_CHECKABILITY_V1.json';
const LIST = process.argv.includes('--list');

const canon = fs.readFileSync(CANON, 'utf8');
const canonLines = canon.split(/\r?\n/);
const registerText = fs.readFileSync(REGISTER, 'utf8');

function splitCsvLine(line) {
  const out = [];
  let current = '';
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (quoted) {
      if (char === '"' && line[i + 1] === '"') { current += '"'; i += 1; }
      else if (char === '"') quoted = false;
      else current += char;
    } else if (char === '"') quoted = true;
    else if (char === ',') { out.push(current); current = ''; }
    else current += char;
  }
  out.push(current);
  return out;
}

const registerLines = registerText.split(/\r?\n/).filter((line) => line.trim());
const registerHeader = splitCsvLine(registerLines[0]);
const registerAt = Object.fromEntries(registerHeader.map((name, index) => [name, index]));
const registerRows = registerLines.slice(1).map(splitCsvLine).filter((row) => row.length === registerHeader.length);

const chapters = new Map();
for (let i = 1; i <= 20; i += 1) {
  const cid = `ch${String(i).padStart(2, '0')}`;
  chapters.set(cid, JSON.parse(fs.readFileSync(`private/content/data/chapters/${cid}.json`, 'utf8')));
}

const NPC_RAW = JSON.parse(fs.readFileSync('private/content/data/npc.registry.json', 'utf8'));
const NPC_ROWS = Array.isArray(NPC_RAW) ? NPC_RAW : (NPC_RAW.npcs ?? Object.values(NPC_RAW));
const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));

const findings = [];
// An owner is an ACTIVE register item that names this subject. Closed rows are
// history, not permission to hide a recurrence as already owned. WI-00 is the
// identification lane itself and cannot own the implementation defects it finds.
const ownerFor = (...needles) => {
  const owners = new Set();
  for (const row of registerRows) {
    const id = row[registerAt.item_id];
    const state = row[registerAt.state];
    if (!/^WI-\d+$/.test(id) || state === 'Closed' || id === 'WI-00') continue;
    const searchable = [
      row[registerAt.title], row[registerAt.area], row[registerAt.target_paths],
      row[registerAt.decision_ref], row[registerAt.verification], row[registerAt.note]
    ].join(' ');
    const owns = needles.some((needle) => {
      if (!needle) return false;
      if (/^WI-\d+$/.test(needle)) return id === needle;
      return searchable.includes(needle);
    });
    if (owns) owners.add(id);
  }
  return [...owners];
};
// Which clauses were actually EXAMINED, as opposed to which produced a finding.
// The first version derived coverage from the findings list, so a clause that
// passed looked identical to a clause nobody wrote a check for - the denominator
// itself was the "0 that means did not look".
const examined = new Set();

const record = (subject, clause, expected, actual, ...needles) => {
  examined.add(clause);
  if (expected === actual) return;
  const owners = ownerFor(...needles);
  findings.push({
    bin: owners.length ? 'A' : 'B',
    clause,
    subject,
    expected: String(expected),
    actual: String(actual),
    owned_by: owners
  });
};

// ---- §1-1 chapter titles ---------------------------------------------------
{
  const start = canonLines.findIndex((l) => l.startsWith('### 1-1.'));
  const names = [];
  for (let i = start; i < start + 20 && i < canonLines.length; i += 1) {
    const m = /^\|\s*\*{0,2}(CH\d\d)(?:~(CH\d\d))?\*{0,2}\s*\|\s*\*{0,2}([^|]+?)\*{0,2}\s*\|/.exec(canonLines[i]);
    if (!m) continue;
    const titles = m[3].split('/').map((s) => s.replace(/\*/g, '').trim()).filter(Boolean);
    const from = Number(m[1].slice(2));
    const to = m[2] ? Number(m[2].slice(2)) : from;
    for (let n = from; n <= to; n += 1) names.push({ n, title: titles[n - from] ?? titles[0] });
  }
  for (const { n, title } of names) {
    const cid = `ch${String(n).padStart(2, '0')}`;
    const doc = chapters.get(cid);
    const actual = doc?.title ?? doc?.chapter_title ?? doc?.name ?? '(제목 필드 없음)';
    record(`${cid} 챕터명`, '1-1', title, actual, `${cid.toUpperCase()} 제목`, title, actual);
  }
}

// ---- §8-1 P4 endings -------------------------------------------------------
//
// The clause names its own basis - 「ch20.json·runtimeEndings.ts」 - so the count
// is taken from there rather than from a guess about id shape. The first version
// filtered END_* tokens for /P4|CH20/ and got zero, because none of the five are
// named that way (END_MIRROR_WITNESS, END_SIGNAL_KEEPERS, …). A filter that
// matches nothing reports 0 and looks like a finding.
{
  const m = /### 8-1\..*?엔딩\s*\*{0,2}(\d+)종/.exec(canon);
  if (m) {
    const want = Number(m[1]);
    const ch20 = chapters.get('ch20');
    const matrix = ch20?.ending_matrix ?? [];
    const ids = new Set();
    for (const row of Array.isArray(matrix) ? matrix : Object.values(matrix)) {
      const id = row?.ending_id ?? row?.id ?? row?.ending;
      if (typeof id === 'string') ids.add(id);
    }
    record('P4 엔딩 수 (ch20.ending_matrix)', '8-1', want, ids.size, 'P4 엔딩', '엔딩 5종');
  }
}

// ---- §8-2 persistent axes --------------------------------------------------
{
  const m = /### 8-2\..*?`campaign\.P1\.axis\.\*`\s*(\d+)축/.exec(canon);
  if (m) {
    const want = Number(m[1]);
    const axes = new Set();
    const all = [...chapters.values()].map((d) => JSON.stringify(d)).join('');
    for (const hit of all.match(/campaign\.P1\.axis\.[a-z_]+/g) ?? []) axes.add(hit);
    record('영속 축 수', '8-2', want, axes.size, 'campaign.P1.axis', '영속 축');
  }
}

// ---- §5-3 boss naming ------------------------------------------------------
{
  const reg = readJson('private/content/data/enemy.registry.json');
  const byId = new Map((reg.enemies ?? []).map((e) => [e.enemy_id, e]));
  let named = 0;
  let total = 0;
  for (const [cid, doc] of chapters) {
    const fight = (doc.events ?? []).find((e) => e.combat?.boss_id);
    // Same derivation as boss-presence-manifest: a chapter can have a boss and no
    // fight. CH14's combat was removed by canon §8-21 and this check went on
    // skipping the chapter entirely, so 변압수 being named in the approach prose
    // did not register. The fix in one file has to be the fix in both, or the two
    // numbers disagree and neither says why.
    const CH = cid.toUpperCase();
    const fallback = fight ? null : (reg.enemies ?? []).find((e) => String(e.introduced_in ?? '').toUpperCase() === CH && /boss/i.test(String(e.archetype ?? e.role ?? e.tier ?? '')));
    if (!fight && !fallback) continue;
    total += 1;
    const name = byId.get(fight?.combat?.boss_id ?? fallback.enemy_id)?.name_ko;
    if (!name) continue;
    const shown = (doc.events ?? []).some((ev) => {
      const t = [ev.title, ev.text?.summary, ...(ev.text?.scene_blocks ?? []).flatMap((b) => b.lines ?? [])];
      return t.some((x) => typeof x === 'string' && x.includes(name));
    });
    if (shown) named += 1;
  }
  record('보스 이름이 본문에 있는 챕터', '5-3', total, named, '보스', 'WI-50');
}

// ---- §7-3 speech register ---------------------------------------------------
//
// The clause instructs 「ch03.json 17줄을 수정한다」 - 안보경 to plain, 류세온 to
// polite - and the data already does it. An instruction whose premise has stopped
// being true still reads as outstanding work, which is the same object as an
// exemption that has lapsed and a blocker that has cleared.
//
// The polite morpheme set here is (니다|니까|시오|요). 시오 was the fourth miss on
// this same predicate: 「기억해 두십시오」 is 하십시오체, the MOST formal form there
// is, and a list without it called 류세온's line plain.
{
  const POLITE = /(니다|니까|시오|요)[.?!…]*\s*$/;
  const countFor = (cid, speaker) => {
    let lines = 0;
    let polite = 0;
    for (const ev of chapters.get(cid)?.events ?? []) {
      for (const b of ev.text?.scene_blocks ?? []) {
        if (b.speaker_id !== speaker) continue;
        for (const l of b.lines ?? []) {
          lines += 1;
          if (POLITE.test(String(l).replace(/[」"'\s]+$/, ''))) polite += 1;
        }
      }
    }
    return { lines, polite };
  };
  const ahn = countFor('ch03', 'npc_ahn_bogyeong');
  const ryu = countFor('ch03', 'npc_ryu_seon');
  // canon: 안보경 = plain, 류세온 = polite
  record('ch03 안보경 존댓말 줄수', '7-3', 0, ahn.polite, '안보경', '말투');
  record('ch03 류세온 반말 줄수', '7-3', 0, ryu.lines - ryu.polite, '류세온', '말투');
  // canon 이 스스로 정정한 조항은 더 이상 틀린 조항이 아니다. §7-3 은 260826 에
  // 취소선과 「이행 완료」 로 고쳐졌는데, 이 검사기는 취소된 지시를 살아 있는 주장으로
  // 읽고 C 를 올리고 있었다 - 조항이 늙는다는 §7-3 자신의 교훈을 검사기가 못 읽은 것.
  const masterRaw = fs.existsSync(`private/story/world/story-bible/V1_CANON_MASTER.md`) ? fs.readFileSync(`private/story/world/story-bible/V1_CANON_MASTER.md`, 'utf8') : '';
  const head73 = masterRaw.split(String.fromCharCode(10)).find((l) => l.startsWith('### 7-3.')) ?? '';
  const retracted73 = ['이행 완료', '철회', '만료'].some((w) => head73.includes(w));
  if (!retracted73 && ahn.polite === 0 && ryu.lines === ryu.polite) {
    findings.push({
      bin: 'C',
      clause: '7-3',
      subject: '조항이 지시하는 수정이 이미 되어 있음',
      expected: 'ch03.json 17줄을 수정한다 (전제: ch03 만 정반대)',
      actual: `안보경 ${ahn.lines}줄 존대 0 · 류세온 ${ryu.lines}줄 전부 존대 — 전제가 참이 아님`,
      owned_by: []
    });
  }
}

// ---- clauses the peer's checkability spec marks K ---------------------------
//
// The spec splits all 40 into K (machine-checkable) / D (an instruction, so
// fulfilled-or-not rather than true-or-false) / J (needs a person) / M (about the
// gates themselves). Only K is checked here.
//
// D is deliberately NOT checked, and that is the §7-3 lesson made into a rule: an
// instruction whose premise has been carried out reads to a K-style check as
// "canon disagrees with the data", when what actually happened is that the work
// got done. Checking D as K reports finished work as a defect.
const spec = fs.existsSync(CHECKABILITY) ? JSON.parse(fs.readFileSync(CHECKABILITY, 'utf8')) : null;
const kinds = new Map((spec?.clauses ?? []).map((c) => [c.id, c.kind]));
const isK = (id) => kinds.get(id) === 'K';

// §4-1 outcome events carry no label and no effects
if (isK('4-1')) {
  const offenders = [];
  for (const [cid, doc] of chapters) {
    for (const ev of doc.events ?? []) {
      // BOTH definitions. 596 events are named _OUTCOME_ and only 211 are typed
      // `outcome`; checking the type alone looked at a third of them and reported 0
      // while 418 violations stood. Same split that hid the ch20 ownership defect.
      if (ev.event_type !== 'outcome' && !/_OUTCOME_/.test(ev.event_id)) continue;
      for (const ch of ev.choices ?? []) {
        const hasLabel = ['gain_label', 'cost_label', 'risk_label'].some((k) => String(ch[k] ?? '').trim());
        const hasEffects = (ch.effects ?? []).length > 0;
        if (hasLabel || hasEffects) offenders.push(`${cid}/${ev.event_id}/${ch.choice_id}${hasLabel ? ' 라벨' : ''}${hasEffects ? ' 효과' : ''}`);
      }
    }
  }
  record('outcome 이벤트의 라벨·효과', '4-1', 0, offenders.length, 'outcome 라벨', 'WI-57');
  if (offenders.length) findings[findings.length - 1].sample = offenders.slice(0, 5);
}

// §7-4 no line is spoken by more than one character
if (isK('7-4')) {
  const byLine = new Map();
  for (const [cid, doc] of chapters) {
    for (const ev of doc.events ?? []) {
      for (const b of ev.text?.scene_blocks ?? []) {
        if (b.kind !== 'dialogue' || !b.speaker_id) continue;
        for (const l of b.lines ?? []) {
          const k = String(l).trim();
          if (k.length < 6) continue;
          if (!byLine.has(k)) byLine.set(k, new Set());
          byLine.get(k).add(b.speaker_id);
        }
      }
    }
  }
  const shared = [...byLine].filter(([, v]) => v.size > 1);
  record('두 인물이 나눠 쓰는 대사', '7-4', 0, shared.length, '공유 대사', 'WI-14', 'WI-74');
}

// §8-15 record + consume + allowlist move as ONE unit
if (isK('8-15')) {
  const ALLOWLIST = 'packages/app-runtime/src/services/campaignHandoff.ts';
  const allow = fs.existsSync(ALLOWLIST) ? fs.readFileSync(ALLOWLIST, 'utf8') : '';
  // The allowlist and the DERIVATION live in different files with the same name:
  // packages/app-runtime/.../campaignHandoff.ts holds the list, apps/part1/.../
  // campaignHandoff.ts and survival.ts compute the values. Reading only the first
  // reported part1_evidence_bundle_complete as unwritten, which is the exact case
  // the peer once misread as UNIMPLEMENTED.
  const CODE_WRITERS = ['apps/part1/src/utils/campaignHandoff.ts', 'apps/part1/src/utils/survival.ts'];
  const codeText = CODE_WRITERS.filter((f) => fs.existsSync(f)).map((f) => fs.readFileSync(f, 'utf8')).join(String.fromCharCode(10));
  const all = [...chapters.values()].map((d) => JSON.stringify(d)).join('');
  // The ALLOWLIST defines the set - that is what the clause says: 「allowlist 등재가
  // 곧 구현이다」. Deriving the set from a name pattern instead swept in the 13
  // pN.handoff_* posture flags, which are WI-17's subject and are read by a
  // different mechanism, and reported all of them as 등재X. The clause governs the
  // flags on the list; asking whether each is written and read is the check.
  const listBody = /CAMPAIGN_LINEAGE_FLAG_KEYS\s*=\s*\[([\s\S]*?)\]\s*as const/u.exec(allow)?.[1] ?? '';
  const boundary = new Set((listBody.match(/"([a-z0-9_.]+)"/g) ?? []).map((q) => q.slice(1, -1)));
  const incomplete = [];
  for (const flag of boundary) {
    const written = new RegExp(`"target":"flag:${flag}"`).test(all);
    const read = (all.split(`flag:${flag}`).length - 1) > (written ? 1 : 0);
    // A flag can be written by CODE rather than by chapter data.
    // part1_evidence_bundle_complete is derived by hasCompletePart1Evidence() and
    // no chapter sets it - which is correct, and is the same case the peer once
    // read as UNIMPLEMENTED. §8-11's rule is 「declared and nobody sets it」, not
    // 「no chapter sets it」, so the code layer counts as a writer.
    const writtenByCode = new RegExp(`${flag}\s*[:=]`).test(codeText);
    if (!((written || writtenByCode) && read)) incomplete.push(`${flag} 기록${written ? 'O(데이터)' : writtenByCode ? 'O(코드)' : 'X'}·소비${read ? 'O' : 'X'}·등재O`);
  }
  record('경계 환전 플래그의 셋 중 빠진 것', '8-15', 0, incomplete.length, '경계 환전', 'WI-52', 'WI-17');
  if (incomplete.length) findings[findings.length - 1].sample = incomplete.slice(0, 6);
}

// §5-4 · §5-5 renamed organisations leave no old name behind
for (const [clause, oldNames, newName] of [
  ['5-4', ['봉쇄국', '봉쇄 관리국', 'blockade_bureau'], '봉쇄 행정국'],
  ['5-5', ['낙원회', 'paradise_society', '낙원 협회'], '(흡수됨)']
]) {
  if (!isK(clause)) continue;
  // Player-facing strings only. Searching the whole JSON found blockade_bureau 5
  // times and every hit was inside flag:p1_blockade_bureau_named - a flag key, not
  // the organisation's name on screen. The clause is about what the player reads;
  // a machine key that still carries the old word is a different question, and a
  // riskier one, since renaming a flag moves its readers with it.
  const hits = [];
  for (const [cid, doc] of chapters) {
    const shown = [];
    for (const ev of doc.events ?? []) {
      shown.push(ev.title, ev.text?.summary, ev.text?.carry_line, ...(ev.text?.body ?? []));
      for (const b2 of ev.text?.scene_blocks ?? []) shown.push(...(b2.lines ?? []), b2.emphasis);
      for (const c2 of ev.choices ?? []) shown.push(c2.label, c2.preview, c2.condition_hint, c2.gain_label, c2.cost_label, c2.risk_label);
    }
    for (const old of oldNames) {
      const n = shown.filter((t) => typeof t === 'string' && t.includes(old)).length;
      if (n) hits.push(`${cid} ${old} ${n}회`);
    }
  }
  record(`구 명칭 잔존 (${newName})`, clause, 0, hits.length, newName, ...oldNames);
  if (hits.length) findings[findings.length - 1].sample = hits.slice(0, 6);
}

// §8-17 the testimony scale stays inside 0..3
if (isK('8-17')) {
  const KEY = 'p4.ch18_writer_testimony';
  let maxSum = 0;
  const outOfRange = [];
  for (const [cid, doc] of chapters) {
    for (const ev of doc.events ?? []) {
      for (const ch of ev.choices ?? []) {
        for (const f of ch.effects ?? []) {
          if (f.target !== KEY) continue;
          const v = Number(f.value);
          if (!Number.isFinite(v) || v < 0 || v > 3) outOfRange.push(`${cid}/${ch.choice_id} = ${f.value}`);
          maxSum = Math.max(maxSum, v);
        }
      }
    }
  }
  record('writer_testimony 단일 증가치가 0~3 밖', '8-17', 0, outOfRange.length, 'writer_testimony', 'WI-60');
}

// §8-22 lines that break their speaker's declared register
if (isK('8-22')) {
  const regRaw = JSON.parse(fs.readFileSync('private/content/data/npc.registry.json', 'utf8'));
  const npcRows = Array.isArray(regRaw) ? regRaw : (regRaw.npcs ?? Object.values(regRaw));
  const declared = new Map();
  for (const n of npcRows) {
    const id = n.npc_id ?? n.id;
    // A speaker with no declaration is NOT checked. Absent and "declared as
    // nothing" have to read differently, or an undeclared speaker silently counts
    // as compliant - the same 0 that means "did not look".
    if (id && n.speech_register?.declared) declared.set(id, n.speech_register);
  }
  // 존대 종결은 형태소로 드러난다 - 니다/니까/시오/요. 열거를 쓰지 않는다.
  const POLITE = /(니다|니까|시오|요)[.?!\u2026\u300d"']*\s*$/;
  const deviations = [];
  for (const [cid, doc] of chapters) {
    for (const ev of doc.events ?? []) {
      for (const b of ev.text?.scene_blocks ?? []) {
        if (b.kind !== 'dialogue' || !b.speaker_id) continue;
        const spec2 = declared.get(b.speaker_id);
        if (!spec2) continue;
        // a speaker whose declaration carries a situational rule is exempt from the
        // flat comparison - the rule is the declaration, and it needs a person
        if (spec2.rule || String(spec2.confidence ?? '').includes('의도')) continue;
        const wantPolite = String(spec2.declared).includes('존댓말');
        for (const l of b.lines ?? []) {
          if (isPolite(l) !== wantPolite) deviations.push(`${cid}/${ev.event_id} ${b.speaker_id.replace('npc_', '')} 「${String(l).slice(0, 34)}」`);
        }
      }
    }
  }
  record('선언된 화법에서 벗어난 줄', '8-22', 0, deviations.length + politeSelfTest.length, '화법', 'WI-77');
  if (deviations.length) findings[findings.length - 1].sample = deviations.slice(0, 8);
}

// §5-1 류세온 is onstage once in CH15
if (isK('5-1')) {
  let lines = 0;
  for (const ev of chapters.get('ch15')?.events ?? []) {
    for (const b of ev.text?.scene_blocks ?? []) {
      if (b.speaker_id === 'npc_ryu_seon') lines += (b.lines ?? []).length;
    }
  }
  record('류세온 CH15 발화 줄수 (>0 이어야 함)', '5-1', true, lines > 0, '류세온', 'WI-62');
}

// ---- the OTHER canon documents ---------------------------------------------
//
// There are seven canon documents and this file read one. The clause denominator
// (8 of 40) and the document denominator (1 of 7) are the same failure on
// different axes, and the second one is worse: a clause nobody checked is a gap,
// a document nobody opens is a whole body of rules that cannot produce a finding.
//
// The node rename tables are the proof. They live in V1_STORYLINE_*.md and specify
// a confirmed place name for all 71 P2-P4 nodes; the data matches none of them and
// matches the tables' OTHER column - 현행 - on all 71. So the table is a rename
// plan that was never carried out, not a divergence. That distinction only exists
// because the table was read; reading MASTER alone, this is invisible.
const deferredMeasured = [];
const CANON_DOCS = [
  'V1_CANON_MASTER.md',
  'V1_STORYLINE_CH01_CH10.md',
  'V1_STORYLINE_CH11_CH20.md',
  'V1_WORLD_BIBLE.md',
  'V1_CHARACTER_BIBLE.md',
  'V1_QUEST_ITEM_BIBLE.md',
  'V1_KOREAN_VOICE_RULES.md'
];
const BIBLE = 'private/story/world/story-bible';
const docsRead = new Set(['V1_CANON_MASTER.md']);

// §8-23 node renames, from the STORYLINE tables
{
  const wanted = new Map();
  for (const f of CANON_DOCS) {
    if (!/^V1_STORYLINE/.test(f)) continue;
    const full = `${BIBLE}/${f}`;
    if (!fs.existsSync(full)) continue;
    docsRead.add(f);
    // node id in backticks, current name in column 2, CONFIRMED name bolded in
    // column 3. Taking column 2 would report canon as agreeing everywhere.
    const ROW = /^\|\s*`([A-Z0-9_]+)`\s*\|\s*([^|]*?)\s*\|\s*\*\*([^|*]+?)\*\*\s*\|/;
    for (const line of fs.readFileSync(full, 'utf8').split(String.fromCharCode(10))) {
      const m = ROW.exec(line);
      if (m) wanted.set(m[1], { current: m[2].replace(/\*/g, '').trim(), name: m[3].trim(), source: f });
    }
  }
  let renamed = 0;
  let pending = 0;
  let drifted = 0;
  for (const [nodeId, want] of wanted) {
    const cid = `ch${/CH(\d\d)/.exec(nodeId)?.[1] ?? ''}`;
    const node = (chapters.get(cid)?.nodes ?? []).find((n) => n.node_id === nodeId);
    if (!node) continue;
    const actual = String(node.name ?? '');
    // 개명표의 확정 이름이 reading_name 에 들어간 경우가 있다 - CH10_N04 은 화면에
    // 「컨테이너 야드 D열」 로 쓰고 낭독은 「디열」 로 한다. 표기와 낭독을 나눈 것이지
    // 개명을 안 한 것이 아니다. 그 분리를 만든 것이 WI-80/WI-81 이므로 여기서 읽어 준다.
    const reading = String(node.reading_name ?? '');
    if (actual === want.name || reading === want.name) renamed += 1;
    else if (actual === want.current) pending += 1;
    else drifted += 1;
  }
  // Two different findings. "still the old name" is an unexecuted plan; "neither
  // name" would be data that wandered off on its own, and only that one is drift.
  record('개명이 실행되지 않은 노드', '8-23', 0, pending, '실장소', 'WI-80');
  record('개명표의 어느 이름과도 다른 노드', '8-23', 0, drifted, '실장소', 'WI-80');
  deferredMeasured.push({ clause: '8-23', what: '노드 개명 진행', asserted: wanted.size, now: renamed, agrees: renamed === wanted.size });
}

// ---- §8 clauses that cite a measurement ------------------------------------
const measured = [...deferredMeasured];
{
  // count what the data says now, for the numbers the clauses assert
  const flagsDoc = fs.existsSync('docs/story/dead-flags.json') ? readJson('docs/story/dead-flags.json') : null;
  const counts = {
    'DEAD': Array.isArray(flagsDoc?.dead) ? flagsDoc.dead.length : (flagsDoc?.counts?.DEAD ?? null),
    'recall': (() => {
      const all = [...chapters.values()].map((d) => JSON.stringify(d)).join('');
      return new Set(all.match(/p4\.recall_[a-z0-9_]+/g) ?? []).size;
    })(),
    // The clause says 「WI-51이 만든 CH18 2×2 산출」, so the set is the flags that
    // EV_CH18_HEARING's own choices write - not every flag whose name starts with
    // p4.hearing_. Counting the prefix gave 17 and reported canon wrong; the
    // clause was right and the count was measuring a different thing.
    // NOT machine-decidable, and saying so is the answer. The clause's 「5종」 is a
    // NAMED set - the 2x2 quadrant plus hidden - and no rule over shape reproduces
    // it. Counting the p4.hearing_ prefix gives 17; counting flags written by
    // EV_CH18_HEARING's choices gives 10, because that event also carries the
    // procedure and floor mechanisms, which are a different thing that happens to
    // share a prefix. Two different wrong answers, each of which would have been
    // reported as canon being wrong when canon is right.
    'hearing': null,
    'lineage': (() => {
      const all = [...chapters.values()].map((d) => JSON.stringify(d)).join('');
      return new Set(all.match(/flag:p[1-4]\.[a-z0-9_]*(?:carried|handoff|matched|held|slip)[a-z0-9_]*/g) ?? []).size;
    })()
  };

  const CLAUSES = [
    { clause: '8-12', re: /### 8-12\..*?`DEAD`\s*(\d+)종/, key: 'DEAD', what: 'DEAD 플래그 수' },
    { clause: '8-13', re: /### 8-13\..*?`p4\.recall_\*`\s*(\d+)종/, key: 'recall', what: 'p4.recall_* 종수' },
    { clause: '8-14', re: /### 8-14\..*?`p4\.hearing_\*`\s*(\d+)종/, key: 'hearing', what: 'p4.hearing_* 종수 (이름 붙은 집합)' }
  ];
  for (const c of CLAUSES) {
    const m = c.re.exec(canon);
    if (!m) { measured.push({ clause: c.clause, what: c.what, status: '조항에서 수치를 찾지 못함' }); continue; }
    const asserted = Number(m[1]);
    const now = counts[c.key];
    if (now === null || now === undefined) { measured.push({ clause: c.clause, what: c.what, asserted, status: '지금 셀 방법이 없음' }); continue; }
    measured.push({ clause: c.clause, what: c.what, asserted, now, agrees: asserted === now });
    if (asserted !== now) {
      findings.push({
        bin: 'C',
        clause: c.clause,
        subject: `${c.what} — 조항이 인용한 수치`,
        expected: String(asserted),
        actual: String(now),
        owned_by: []
      });
    }
  }
}

// ---- how much of canon is actually checked ---------------------------------
//
// B = 0 was reported as "the order list is complete". It is not - it is "complete
// among the clauses this file happens to check", and that is the allowlist failure
// again, inside the very gate built to test completeness. Seven clauses of
// forty-two. §7-3 is the proof: it instructs 「ch03.json 17줄을 수정한다」 and the
// data already satisfies it - a standing instruction whose premise stopped being
// true - and nothing here looked.
//
// So the coverage is printed next to the result. A zero whose denominator is
// hidden is the same lie as a gate that never opened the file.
const allClauses = canonLines
  .filter((l) => /^### \d/.test(l))
  .map((l) => /^### ([\d-]+)\./.exec(l)?.[1])
  .filter(Boolean);

// §8-3 P1→P4 인계 플래그가 양쪽에서 기록·소비된다
if (isK('8-3')) {
  const written = new Map();
  const conditionReads = new Set();
  const metadataReads = new Set();
  const noteKeys = (text, target) => {
    for (const match of String(text ?? '').matchAll(/(p[1-4]\.[a-z0-9_.]+)/g)) target.add(match[1]);
  };
  for (const [cid, doc] of chapters) {
    const blob = JSON.stringify(doc);
    for (const m of blob.matchAll(/"(p[1-4]\.[a-z0-9_.]+)"/g)) {
      // 기록은 effects 의 target 자리, 소비는 conditions 문자열 안이다. 둘을 따로 센다.
      if (!written.has(m[1])) written.set(m[1], cid);
    }
    for (const ev of doc.events ?? []) {
      const conds = [JSON.stringify(ev.conditions ?? [])];
      for (const c of ev.choices ?? []) conds.push(JSON.stringify(c.conditions ?? []));
      for (const text of conds) noteKeys(text, conditionReads);
      const effects = [
        ...(ev.on_enter_effects ?? []),
        ...(ev.on_complete_effects ?? []),
        ...(ev.choices ?? []).flatMap((choice) => choice.effects ?? [])
      ];
      for (const effect of effects) noteKeys(effect.meta?.if, metadataReads);
    }
    if (doc.ending_matrix) {
      noteKeys(JSON.stringify(doc.ending_matrix), conditionReads);
    }
  }
  const runtimeConsumerFiles = [
    'packages/app-runtime/src/narrative/atmosphere.ts',
    'packages/app-runtime/src/audio/runtimeAudioManifest.ts',
    'packages/app-runtime/src/engine/soundManager.ts'
  ];
  const runtimeConsumers = new Map();
  for (const file of runtimeConsumerFiles) {
    const source = fs.readFileSync(file, 'utf8');
    for (const key of written.keys()) {
      if (!source.includes(`"${key}"`) && !source.includes(`'${key}'`) && !source.includes(`\`${key}\``)) continue;
      if (!runtimeConsumers.has(key)) runtimeConsumers.set(key, []);
      runtimeConsumers.get(key).push(file);
    }
  }
  // set_value 로 값을 남기고, 그 값에서 파생된 readback 플래그를 조건이 읽는 형태가 있다
  // (p4.successor_mandate -> p4.successor_mandate_readback_order). 값 자체를 안 읽는다고
  // 고아라고 세면 WI-53 이 배선해 둔 것을 다시 결함으로 신고한다.
  const conditionConsumed = (key) => conditionReads.has(key) || [...conditionReads].some((read) => read.startsWith(key + '_'));
  const metadataConsumed = (key) => metadataReads.has(key) || [...metadataReads].some((read) => read.startsWith(key + '_'));
  const historicallyWriteOnly = [...written.keys()].filter((key) => !conditionConsumed(key));
  const consumed = (key) => conditionConsumed(key) || metadataConsumed(key) || runtimeConsumers.has(key);
  const orphan = [...written.keys()].filter((k) => !consumed(k));
  const scannerOmissions = historicallyWriteOnly.filter((key) => consumed(key));
  record('파트 경계 인계 키 중 소비처가 없는 것', '8-3', 0, orphan.length, 'WI-96');
  if (orphan.length) findings[findings.length - 1].sample = {
    historical_write_only: historicallyWriteOnly,
    scanner_omission_consumed: scannerOmissions,
    genuine_orphan: orphan,
    runtime_consumer_files: Object.fromEntries(runtimeConsumers)
  };
}

// §8-4 죽은 플래그 목록이 지금도 죽었는가
if (isK('8-4')) {
  const DEAD = 'docs/story/dead-flags.json';
  if (fs.existsSync(DEAD)) {
    const dead = JSON.parse(fs.readFileSync(DEAD, 'utf8'));
    const listed = new Set((dead.rows ?? dead.flags ?? []).map((r) => (typeof r === 'string' ? r : r.flag ?? r.name)).filter(Boolean));
    // 목록에 있는데 지금은 읽히는 것 - 목록이 낡았다는 뜻이지 데이터가 틀린 것이 아니다.
    const readNow = new Set();
    for (const [, doc] of chapters) {
      for (const ev of doc.events ?? []) {
        const conds = [JSON.stringify(ev.conditions ?? [])];
        for (const c of ev.choices ?? []) conds.push(JSON.stringify(c.conditions ?? []));
        for (const s of conds) for (const m of s.matchAll(/flag:([a-zA-Z0-9_.]+)/g)) readNow.add(m[1]);
      }
    }
    const revived = [...listed].filter((f) => readNow.has(String(f).replace(/^flag:/, '')));
    record('죽었다고 등재됐는데 지금은 읽히는 플래그', '8-4', 0, revived.length, 'dead flag', 'WI-16');
    if (revived.length) findings[findings.length - 1].sample = revived.slice(0, 8);
  }
}

// §5-2 인물 명부와 V1_CHARACTER_BIBLE 이 서로를 안다
// 이 검사가 있기 전까지 CHARACTER_BIBLE 은 이 검사기가 한 번도 열지 않은 문서였다.
// 이번 세션 내내 화법·외형의 근거로 쓴 문서인데 그 문서와 데이터가 어긋나도 아무도
// 몰랐다는 뜻이다 - 「안 연 문서의 조항은 위반해도 잡히지 않는다」 의 실례.
if (isK('5-2')) {
  const CB = `private/story/world/story-bible/V1_CHARACTER_BIBLE.md`;
  if (fs.existsSync(CB)) {
    docsRead.add('V1_CHARACTER_BIBLE.md');
    const text = fs.readFileSync(CB, 'utf8');
    const inBible = new Set();
    // 백틱 안의 npc_ 가 전부 인물은 아니다. `npc_ids` 는 필드 이름이고,
    // `npc_seo_jihoon` 은 플레이어 캐릭터라 NPC 명부에 없는 것이 맞다.
    const NOT_A_CHARACTER = new Set(['npc_ids', 'npc_seo_jihoon']);
    for (const m of text.matchAll(/`(npc_[a-z0-9_]+)`/g)) {
      if (!NOT_A_CHARACTER.has(m[1])) inBible.add(m[1]);
    }
    const regRows = NPC_ROWS;
    const missing = regRows.map((n) => n.npc_id ?? n.id).filter((id) => id && !inBible.has(id));
    const ghosts = [...inBible].filter((id) => !regRows.some((n) => (n.npc_id ?? n.id) === id));

    // 발화하는데 화법 선언이 없는 사람. 선언이 없으면 8-22 가 그를 건너뛴다.
    const speakers = new Set();
    for (const [, doc] of chapters) {
      for (const ev of doc.events ?? []) {
        for (const b of ev.text?.scene_blocks ?? []) if (b.speaker_id) speakers.add(b.speaker_id);
      }
    }
    const undeclared = [...speakers].filter((id) => {
      const row = regRows.find((n) => (n.npc_id ?? n.id) === id);
      return !row?.speech_register?.declared;
    });

    record('명부에 있는데 CHARACTER_BIBLE 에 없는 인물', '5-2', 0, missing.length, '인물', 'WI-77');
    if (missing.length) findings[findings.length - 1].sample = missing;
    record('CHARACTER_BIBLE 에 있는데 명부에 없는 인물', '5-2', 0, ghosts.length, '인물', 'WI-77');
    if (ghosts.length) findings[findings.length - 1].sample = ghosts;
    record('발화하는데 화법 선언이 없는 인물', '5-2', 0, undeclared.length, '화법', 'WI-77');
    if (undeclared.length) findings[findings.length - 1].sample = undeclared;
  }
}

// ---- remaining three V1 documents + remaining eleven K clauses ------------
//
// This child gate is read-only and emits JSON even when a contract is false.
// A non-zero exit therefore means "findings exist", not "the output is absent".
// Only a parsed report with the exact eleven-clause denominator may add the three
// documents to docsRead or the clauses to examined.
let documentContracts = null;
const directiveStatuses = [];
{
  const run = spawnSync(process.execPath, ['scripts/story/verify-v001-document-contracts.mjs'], { encoding: 'utf8' });
  try {
    documentContracts = JSON.parse(String(run.stdout ?? ''));
  } catch (error) {
    findings.push({
      bin: 'C',
      clause: 'WI-00-DOC-GATE',
      subject: '남은 V1 문서 게이트 출력 파싱 실패',
      expected: 'JSON report',
      actual: `${error.message}; exit=${run.status}; stderr=${String(run.stderr ?? '').slice(0, 240)}`,
      owned_by: []
    });
  }

  if (documentContracts) {
    const expectedK = new Set(['1-2', '4-2', '8-5', '8-6', '8-7', '8-8', '8-11', '8-16', '8-18', '8-20', '9-4']);
    const returnedK = new Set((documentContracts.master_k_checks ?? []).map((check) => check.id));
    const missingK = [...expectedK].filter((id) => !returnedK.has(id));
    const extraK = [...returnedK].filter((id) => !expectedK.has(id));
    if ((documentContracts.master_k_checks ?? []).length !== expectedK.size || missingK.length || extraK.length) {
      findings.push({
        bin: 'C',
        clause: 'WI-00-K-DENOMINATOR',
        subject: '남은 K 게이트 분모가 11개와 다름',
        expected: [...expectedK].join(' '),
        actual: [...returnedK].join(' '),
        owned_by: [],
        sample: { missingK, extraK }
      });
    } else {
      for (const doc of documentContracts.documents_read ?? []) docsRead.add(doc);
      for (const check of documentContracts.master_k_checks) {
        examined.add(check.id);
        if (check.pass) continue;
        const owners = ownerFor(...(check.owner_terms ?? []));
        findings.push({
          bin: owners.length ? 'A' : 'B',
          clause: check.id,
          subject: check.subject,
          expected: check.expected,
          actual: check.actual,
          owned_by: owners,
          sample: check.evidence
        });
      }
    }

    for (const check of documentContracts.supplemental_document_checks ?? []) {
      if (check.pass) continue;
      const owners = ownerFor(...(check.owner_terms ?? []));
      findings.push({
        bin: owners.length ? 'A' : 'B',
        clause: check.id,
        subject: check.subject,
        expected: check.expected,
        actual: check.actual,
        owned_by: owners,
        sample: check.evidence
      });
    }
    for (const directive of documentContracts.directives ?? []) {
      directiveStatuses.push({
        ...directive,
        owned_by: ownerFor(...(directive.owner_terms ?? []))
      });
    }
  }
}

const checkedClauses = new Set([...examined, ...measured.map((m) => m.clause)]);
const unchecked = allClauses.filter((c) => !checkedClauses.has(c));
const classified = new Set((spec?.clauses ?? []).map((clause) => clause.id));
const unclassified = allClauses.filter((clause) => !classified.has(clause));
const duplicateClassifications = (spec?.clauses ?? []).map((clause) => clause.id).filter((id, index, ids) => ids.indexOf(id) !== index);
const actualKindCounts = Object.fromEntries(['K', 'D', 'J', 'M'].map((kind) => [kind, (spec?.clauses ?? []).filter((clause) => clause.kind === kind).length]));
const declaredKindCounts = spec?.summary ?? {};
const expectedKindCounts = { K: 28, D: 12, J: 2, M: 5 };
const classificationExact = unclassified.length === 0 && duplicateClassifications.length === 0 &&
  allClauses.length === 47 && (spec?.clauses ?? []).length === 47 &&
  ['K', 'D', 'J', 'M'].every((kind) => actualKindCounts[kind] === expectedKindCounts[kind] && actualKindCounts[kind] === declaredKindCounts[kind]);
if (!classificationExact) {
  findings.push({
    bin: 'C',
    clause: 'WI-00-CLASSIFICATION',
    subject: 'MASTER 조항 K/D/J/M 분류 무결성',
    expected: `47 unique · ${JSON.stringify(actualKindCounts)}`,
    actual: `${(spec?.clauses ?? []).length} rows · declared ${JSON.stringify(declaredKindCounts)}`,
    owned_by: [],
    sample: { unclassified, duplicateClassifications }
  });
}

// ---- report ----------------------------------------------------------------
const bin = (b) => findings.filter((f) => f.bin === b);
const kChecked = [...checkedClauses].filter((c) => kinds.get(c) === 'K').length;
const totalK = (spec?.clauses ?? []).filter((c) => c.kind === 'K').length;
const uncheckedK = (spec?.clauses ?? []).filter((c) => c.kind === 'K' && !checkedClauses.has(c.id)).map((c) => c.id);
const expectedAOwners = new Map([
  ['8-3', 'WI-96'], ['8-18', 'WI-100'], ['8-20', 'WI-103'], ['9-4', 'WI-101'],
  ['WORLD-3-2', 'WI-104'], ['VOICE-2-1', 'WI-105'], ['VOICE-4', 'WI-106'],
  ['VOICE-2-SPEAKER', 'WI-107'], ['VOICE-4-SYSTEM', 'WI-108']
]);
const aOwnerProblems = bin('A').filter((finding) => finding.owned_by.length !== 1 || (expectedAOwners.has(finding.clause) && finding.owned_by[0] !== expectedAOwners.get(finding.clause))).map((finding) => ({ clause: finding.clause, owners: finding.owned_by, expected: expectedAOwners.get(finding.clause) ?? 'one active WI' }));
const expectedDirectiveOwners = new Map([['WORLD-D-ORG', 'WI-109'], ['WORLD-D-REPUTATION', 'WI-109'], ['QUEST-D-ROUTE', 'WI-110']]);
const directiveOwnerProblems = directiveStatuses.filter((directive) => directive.status === 'unfulfilled' && (directive.owned_by.length !== 1 || directive.owned_by[0] !== expectedDirectiveOwners.get(directive.id))).map((directive) => ({ id: directive.id, owners: directive.owned_by, expected: expectedDirectiveOwners.get(directive.id) }));
const exactIds = (actual, expected) => actual.length === expected.length && [...actual].sort().join('|') === [...expected].sort().join('|');
const expectedMasterChecks = ['1-2', '4-2', '8-5', '8-6', '8-7', '8-8', '8-11', '8-16', '8-18', '8-20', '9-4'];
const expectedSupplementalChecks = ['WORLD-2-2', 'WORLD-3-2', 'QUEST-3', 'VOICE-2-1', 'VOICE-4', 'VOICE-2-SPEAKER', 'VOICE-4-SELECTOR', 'WORLD-5-3-ORG', 'WORLD-9-3-REPUTATION', 'QUEST-4-6-ROUTE'];
const expectedDirectiveChecks = [...expectedDirectiveOwners.keys()];
const documentContractShape = documentContracts?.totals?.master_checked === 11 &&
  documentContracts?.totals?.supplemental_checked === 10 &&
  exactIds((documentContracts?.master_k_checks ?? []).map((check) => check.id), expectedMasterChecks) &&
  exactIds((documentContracts?.supplemental_document_checks ?? []).map((check) => check.id), expectedSupplementalChecks) &&
  exactIds(directiveStatuses.map((directive) => directive.id), expectedDirectiveChecks);
const documentSetExact = docsRead.size === CANON_DOCS.length && CANON_DOCS.every((doc) => docsRead.has(doc));
const terminalIssues = [];
if (!documentSetExact) terminalIssues.push(`documents ${docsRead.size}/${CANON_DOCS.length}`);
if (kChecked !== 28 || totalK !== 28 || uncheckedK.length) terminalIssues.push(`K ${kChecked}/${totalK} unchecked=${uncheckedK.join('|') || 'none'}`);
if (!classificationExact) terminalIssues.push(`classification ${classified.size}/${allClauses.length}`);
if (!documentContractShape) terminalIssues.push('document contract denominator mismatch');
if (bin('B').length) terminalIssues.push(`B=${bin('B').length}`);
if (bin('C').length) terminalIssues.push(`C=${bin('C').length}`);
if (aOwnerProblems.length) terminalIssues.push(`A owner cardinality=${aOwnerProblems.length}`);
if (directiveOwnerProblems.length) terminalIssues.push(`directive owner cardinality=${directiveOwnerProblems.length}`);
const wi00TerminalReady = terminalIssues.length === 0;
const runtimeSourceFiles = [];
const collectRuntimeSourceFiles = (dir) => {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules') continue;
    const child = `${dir}/${entry.name}`;
    if (entry.isDirectory()) collectRuntimeSourceFiles(child);
    else if (/\.(?:ts|tsx)$/.test(entry.name)) runtimeSourceFiles.push(child);
  }
};
collectRuntimeSourceFiles('apps');
collectRuntimeSourceFiles('packages');
const fingerprintPaths = [
  ...CANON_DOCS.map((name) => `${BIBLE}/${name}`),
  ...[...chapters.keys()].map((cid) => `private/content/data/chapters/${cid}.json`),
  ...runtimeSourceFiles,
  CHECKABILITY,
  REGISTER,
  'private/content/data/npc.registry.json',
  'private/content/data/enemy.registry.json',
  'private/content/data/stats.registry.json',
  'private/content/data/inventory.items.json',
  'private/content/data/loot_tables.json',
  'docs/story/dead-flags.json',
  'scripts/story/verify-choice-receipts.mjs',
  'scripts/story/verify-lineage-consumption.mjs',
  'scripts/story/verify-theme-item-chains.mjs',
  'scripts/story/verify-v001-document-contracts.mjs',
  'scripts/story/verify-canon-data-agreement.mjs'
];
const inputFingerprints = Object.fromEntries([...new Set(fingerprintPaths)].filter((path) => fs.existsSync(path)).map((path) => [
  path,
  crypto.createHash('sha256').update(fs.readFileSync(path)).digest('hex')
]));
fs.writeFileSync(OUT, JSON.stringify({
  generated_by: 'scripts/story/verify-canon-data-agreement.mjs',
  generated_at_utc: new Date().toISOString(),
  input_sha256: inputFingerprints,
  note: 'A = 불일치이고 발주가 있음(진행 중) · B = 불일치인데 발주가 없음(진짜 발견) · C = canon 이 자기와 어긋나거나 인용한 수치가 더는 참이 아님',
  totals: { A: bin('A').length, B: bin('B').length, C: bin('C').length },
  document_coverage: { read: [...docsRead], total: CANON_DOCS.length, unread: CANON_DOCS.filter((d) => !docsRead.has(d)) },
  clause_coverage: { checked_K: kChecked, total_K: totalK, classified: classified.size, total_master: allClauses.length, kinds: actualKindCounts, unchecked, unchecked_K: uncheckedK, unclassified },
  terminal: { wi00_ready: wi00TerminalReady, issues: terminalIssues, A_owner_problems: aOwnerProblems, directive_owner_problems: directiveOwnerProblems },
  measured_clauses: measured,
  document_contracts: documentContracts,
  directive_statuses: directiveStatuses,
  findings
}, null, 2) + '\n', 'utf8');

console.log('canon ↔ 데이터 대조');
const kindCount = (k) => (spec?.clauses ?? []).filter((c) => c.kind === k).length;
console.log(`  읽은 canon 문서 : ${docsRead.size}/${CANON_DOCS.length}   (안 읽은 문서의 조항은 위반해도 잡히지 않는다)`);
console.log(`  조항 분류   : K ${kindCount("K")} · D ${kindCount("D")} · J ${kindCount("J")} · M ${kindCount("M")}   (D 는 지시라 참/거짓이 아니고 J 는 사람 판정)`);
console.log(`  K 중 검사함 : ${kChecked}/${kindCount("K")}   (★ B=0 은 이 분모 안에서만 참이다. 나머지는 통과가 아니라 안 본 것)`);
if (LIST) console.log(`      K 미검사: ${uncheckedK.join(' ') || '없음'} · D/J/M 별도 라우팅: ${unchecked.filter((id) => kinds.get(id) !== 'K').length}`);
console.log(`  A 불일치 · 발주 있음 : ${bin('A').length}   (진행 중 - 남은 작업량의 독립 측정치)`);
console.log(`  B 불일치 · 발주 없음 : ${bin('B').length}   (gate: must be 0 - 발주 목록이 완전하다는 유일한 증거)`);
console.log(`  C canon 자체가 틀림  : ${bin('C').length}   (gate: must be 0)`);
console.log(`  WI-00 terminal gate   : ${wi00TerminalReady ? 'PASS' : 'HOLD'}${terminalIssues.length ? ` (${terminalIssues.join(' · ')})` : ''}`);
console.log('\n  조항이 인용한 수치 재계수:');
for (const m of measured) {
  const verdict = m.agrees === undefined ? m.status : (m.agrees ? '일치' : `★ 조항 ${m.asserted} vs 지금 ${m.now}`);
  console.log(`    §${m.clause}  ${m.what.padEnd(24)} ${verdict}`);
}
for (const b of ['B', 'C', 'A']) {
  const list = bin(b);
  if (!list.length) continue;
  console.log(`\n  [${b}] ${list.length}건`);
  for (const f of (LIST ? list : list.slice(0, 8))) {
    console.log(`    §${f.clause} ${f.subject}`);
    console.log(`        canon 「${f.expected.slice(0, 44)}」  데이터 「${f.actual.slice(0, 44)}」${f.owned_by.length ? '  <- ' + f.owned_by.join(' ') : ''}`);
  }
  if (!LIST && list.length > 8) console.log(`    ... 외 ${list.length - 8}건 (--list)`);
}
console.log(`\n-> ${OUT}`);
process.exit(wi00TerminalReady ? 0 : 1);
