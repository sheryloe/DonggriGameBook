// WI-12 gate: does the receipt say anything the label did not?
//
//   node scripts/story/verify-receipt-quality.mjs
//   node scripts/story/verify-receipt-quality.mjs --list
//
// This game's whole proposition is that a choice leaves a receipt. 283 of 1586
// choices (17.8%) had a receipt that only repeated the choice back:
//
//   label       배수관 우회를 개방한다
//   cost_label  추적 지수 +1·침수 압력 +1
//   risk_label  추적 지수 +1: 배수관 우회를 개방한다      <- says nothing new
//
// and 60 more claimed 「실행: <label>」 as a GAIN on choices that had no effects at
// all - a receipt for work not done, which is the same lie false-receipt-manifest
// measures one layer down.
//
// THREE CHECKS, and the third is the one that needs explaining:
//
//   ECHO      risk_label ends with its own label, or gain/risk opens on one of the
//             filler prefixes 실행 / 기록 반영 / 결과 고정 / 후속 변화.
//   PHANTOM   a choice with no effects carrying a NUMERIC receipt. A number promises
//             a state change; if nothing changes, the number is false. Prose stakes
//             on a branch selector are fine - the branch itself is the consequence.
//   REUSED    a PROSE receipt (a sentence, not a figure) used on two different
//             choices. 「보급 수색 1회」 repeating is correct - same gain, same words.
//             A SENTENCE repeating is the assembled-narration disease one layer down:
//             it means the writer had nothing specific to say the second time.
//
// SELF-TEST: the first version of this file was written through a JS string array
// and every backslash was eaten - FIGURE became /[+-]s*d/ and the prose test became
// /s/, which matches no Korean string at all. It printed 0 / 0 / 0 and exit 0 while
// four injected violations sat in the data. A predicate that cannot fire reports a
// clean sheet, so --self-test asserts each predicate on a fixture before trusting it.
//
// Read-only.

import fs from 'node:fs';

const LIST = process.argv.includes('--list');
const FILLER = /^(실행|기록 반영|결과 고정|후속 변화)\s*:/;
const FIGURE = /[+\-]\s*\d/;
const RECEIPTS = ['gain_label', 'cost_label', 'risk_label'];

// A receipt is prose when it reads as a sentence rather than a ledger figure.
// The first cut used /[+-]\s*\d/ for "figure" and flagged 「진실 점수 3과 기록국 평판 3」
// as reused prose - it is a compound figure written in words, and repeating it on two
// choices that grant the same thing is CORRECT. Any digit at all means ledger.
// The 14-char floor keeps short standing option names (「공식선 선택권 유지」, present in
// four chapters as the same fallback) out of the hard gate; they surface as warnings.
const hasDigit = (s) => /\d/.test(s);
const isProse = (s) => !hasDigit(s) && /\s/.test(s) && s.length >= 14;
const isShortPhrase = (s) => !hasDigit(s) && /\s/.test(s) && s.length >= 8 && s.length < 14;

// The predicates must be able to fire. If this block ever prints, the checks below
// are decorative and the counts underneath them mean nothing.
const selfTest = [
  ['ECHO/filler', FILLER.test('실행: 현장 수색'), true],
  ['ECHO/filler-negative', FILLER.test('검문선이 서고 통과 기록이 남는다'), false],
  ['PHANTOM/figure', FIGURE.test('수용 압력 +1'), true],
  ['PHANTOM/figure-negative', FIGURE.test('사다리는 순서를 세지 않는다'), false],
  ['REUSED/prose', isProse('사다리는 순서를 세지 않는다'), true],
  ['REUSED/prose-negative', isProse('보급 수색 1회'), false],
  ['REUSED/compound-figure', isProse('진실 점수 3과 기록국 평판 3'), false],
  ['REUSED/short-phrase', isProse('공식선 선택권 유지'), false]
].filter(([, got, want]) => got !== want);
selfTest.forEach(([name]) => console.log(`  ! 술어 자체검사 실패: ${name}`));

const echoes = [];
const phantoms = [];
const proseAt = new Map();
const labelAt = new Map();
const shortAt = new Map();
let choices = 0;

for (let i = 1; i <= 20; i += 1) {
  const cid = 'ch' + String(i).padStart(2, '0');
  const doc = JSON.parse(fs.readFileSync(`private/content/data/chapters/${cid}.json`, 'utf8'));
  for (const ev of doc.events || []) {
    for (const c of ev.choices || []) {
      choices += 1;
      const at = `${cid}/${c.choice_id}`;
      const label = String(c.label || '');
      if (label) {
        if (!labelAt.has(label)) labelAt.set(label, new Set());
        labelAt.get(label).add(cid);
      }
      const risk = String(c.risk_label || '');
      if (risk && label && (risk === label || risk.endsWith(label))) {
        echoes.push({ at, why: 'risk_label repeats its own label', text: risk });
      }
      for (const k of ['gain_label', 'risk_label']) {
        const v = String(c[k] || '');
        if (v && FILLER.test(v)) echoes.push({ at, why: `${k} is a filler prefix + label`, text: v });
      }
      const hasEffects = (c.effects || []).length > 0;
      for (const k of RECEIPTS) {
        const v = String(c[k] || '');
        if (!v) continue;
        if (!hasEffects && FIGURE.test(v)) {
          phantoms.push({ at, why: `${k} states a figure but the choice has no effects`, text: v });
        }
        if (isProse(v)) {
          if (!proseAt.has(v)) proseAt.set(v, []);
          proseAt.get(v).push(at);
        } else if (isShortPhrase(v)) {
          if (!shortAt.has(v)) shortAt.set(v, []);
          shortAt.get(v).push(at);
        }
      }
    }
  }
}

const reused = [...proseAt].filter(([, v]) => v.length > 1).sort((a, b) => b[1].length - a[1].length);

// A choice label that turns up in THREE OR MORE chapters is a template, not a
// coincidence: 「현장 수색」 and 「최종 준비」 stood in all fifteen of ch06-ch20, and
// 「기준선을 먼저 고정한다」 in eleven. Two chapters sharing a phrase is usually two
// scenes that really do the same small thing, so the floor is three - and the
// continue affordance is exempt by name, because a button that always says the
// same thing is a button.
const CONTINUE_AFFORDANCE = new Set(['이어서 나아간다']);
const templatedLabels = [...labelAt]
  .filter(([t, chs]) => chs.size >= 3 && !CONTINUE_AFFORDANCE.has(t))
  .sort((a, b) => b[1].size - a[1].size);
// Warnings, never a failure: a short standing phrase repeating is usually the same
// option offered again, not thin writing. Worth a look, not worth blocking on.
const shortReused = [...shortAt].filter(([, v]) => v.length > 1).sort((a, b) => b[1].length - a[1].length);

if (LIST) {
  echoes.forEach((e) => console.log(`  ECHO    ${e.at}  ${e.why}  「${e.text.slice(0, 46)}」`));
  phantoms.forEach((e) => console.log(`  PHANTOM ${e.at}  ${e.why}  「${e.text}」`));
  reused.forEach(([t, v]) => console.log(`  REUSED  [${v.length}] 「${t.slice(0, 46)}」  ${v.join(' ')}`));
} else {
  echoes.slice(0, 5).forEach((e) => console.log(`  ECHO    ${e.at}  「${e.text.slice(0, 46)}」`));
  phantoms.slice(0, 5).forEach((e) => console.log(`  PHANTOM ${e.at}  「${e.text}」`));
  reused.slice(0, 5).forEach(([t, v]) => console.log(`  REUSED  [${v.length}] 「${t.slice(0, 46)}」  ${v.join(' ')}`));
}

console.log(`choices                          : ${choices}`);
console.log(`술어 자체검사 실패                : ${selfTest.length}   (gate: must be 0)`);
console.log(`영수증이 라벨을 되풀이만 함       : ${echoes.length}   (gate: must be 0)`);
console.log(`효과 없는데 수치를 적음           : ${phantoms.length}   (gate: must be 0)`);
console.log(`같은 문장을 두 선택지가 나눠 씀   : ${reused.length}   (gate: must be 0)`);
templatedLabels.slice(0, 6).forEach(([t, chs]) => console.log(`  TEMPLATE [${chs.size}장] 「${t}」  ${[...chs].join(' ')}`));
console.log(`한 라벨이 세 챕터 이상에 나옴      : ${templatedLabels.length}   (gate: must be 0)`);
console.log(`warnings - 짧은 문구 반복 (실패 아님) : ${shortReused.length}`);
if (LIST) shortReused.forEach(([t, v]) => console.log(`  warn  [${v.length}] 「${t}」  ${v.join(' ')}`));
process.exit(selfTest.length + echoes.length + phantoms.length + reused.length + templatedLabels.length > 0 ? 1 : 0);
