// P1 must not print code identifiers at the player, and its label map must be
// current with the chapter data it was generated from.
//
//   node scripts/story/verify-p1-condition-text.mjs
//
// verify-voice-rules bans raw identifiers in the chapter data and passes green
// while apps/part1 renders `잠김: 앞선 단서 필요: ch02_sluice_diagnosed` into
// EventScreen, ChapterMapScreen and the receipt panel. The defect was never in the
// data - describeCondition() built the sentence in code, out of the gate's reach.
// That is the same data-versus-code layer as the two-op route enum blind spot, and
// this gate exists so the code half has a gate of its own.
//
// Two checks:
//
// 1. flagLabels.json matches the chapters. The names come from the labels of the
//    choices that set each flag, so editing ch01-ch05 can strand them. A stale map
//    silently degrades to the no-name fallback, which is safe but wrong.
//
// 2. describeCondition never interpolates a bare key. The rule is narrow on
//    purpose: the checked substrings are the identifier-carrying expressions this
//    file actually used (`${key}`, `${rawKey}`), so it fails on the exact mistake
//    rather than on any template literal.
//
// Read-only.

import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

const SRC = 'apps/part1/src/engine/conditions.ts';
let failures = 0;

// 1 - the map is current
const check = spawnSync(process.execPath, ['scripts/story/generate-flag-labels.mjs', '--check'], { encoding: 'utf8' });
const fresh = check.status === 0;
console.log(`flagLabels.json 신선도 : ${fresh ? 'ok' : 'STALE'}`);
if (!fresh) {
  failures += 1;
  console.log('    ' + String(check.stderr || check.stdout).trim().split('\n').join('\n    '));
}

// 2 - no identifier reaches a rendered sentence
const src = fs.readFileSync(SRC, 'utf8');
const leaks = [];
src.split(/\r?\n/).forEach((line, i) => {
  const trimmed = line.trim();
  if (!trimmed.startsWith('return') && !trimmed.includes('return `')) return;
  if (!trimmed.includes('`')) return;
  for (const token of ['${key}', '${rawKey}']) {
    if (trimmed.includes(token)) leaks.push(`${SRC}:${i + 1}  ${trimmed}`);
  }
});
console.log(`describeCondition 식별자 노출 : ${leaks.length}   (gate: must be 0)`);
leaks.forEach((l) => console.log('    ' + l));
failures += leaks.length;

// 3 - a condition phrase is a STATE, never a decision. A choice label ends in
// "-한다"; leaving that ending in place makes an unmet condition read as an order
// and a met one read in the wrong tense. The nominal forms are pinned in the
// generator, so a new one arriving unpinned shows up here rather than on screen.
//
// The predicate was first written as a list of endings - 한다·합니다·된다·간다·
// 온다·본다·는다 - and that list was an ALLOWLIST wearing a rule's clothes. Korean
// plain-form endings vary with the stem: 부른다, 빠진다, 갖춘다, 연다, 둔다 match
// none of the seven, so seven decision-form labels sailed through while the gate
// printed 0. One of them was the very sentence this file's own comment quotes as
// the problem. A gate that prints 0 was not thereby guaranteeing 0.
//
// `다` is the closed marker: a plain-form ending has it, a noun phrase does not.
// 배수문 점검 · 정전 복구 · 보트 경로 선택 all pass. If a noun ending in 다 ever
// turns up, exempting that one is better than growing the list again - a list that
// keeps growing is a sample, not a predicate. (canon §8-19 3)
const map0 = JSON.parse(fs.readFileSync('apps/part1/src/content/flagLabels.json', 'utf8'));
const decisive = Object.entries({ ...map0.labels, ...map0.stat_labels })
  .filter(([, v]) => /다$/u.test(String(v)));
console.log(`결정형 어미 잔존 : ${decisive.length}   (gate: must be 0)`);
decisive.forEach(([k, v]) => console.log(`    ${k}  「${v}」`));
failures += decisive.length;

// 4 - a flag written in more than one place must not be named after one of them.
// Taking the first setter put a false statement on screen: a player who took the
// detour read the other choice's label as their own action. Named-by-title is only
// sound when every setter sits in ONE event, so that is asserted, not trusted.
const namedByTitle = Object.entries(map0.label_sources).filter(([, v]) => String(v).includes('#title'));
const badTitle = namedByTitle.filter(([, v]) => !/\(세터 \d+\)$/.test(String(v)));
console.log(`이벤트 title 로 명명 : ${namedByTitle.length}   (한 이벤트 안 복수 세터)`);
console.log(`  세터 수를 밝히지 않은 것 : ${badTitle.length}   (gate: must be 0)`);
badTitle.forEach(([k, v]) => console.log(`    ${k}  ${v}`));
failures += badTitle.length;
console.log(`여러 이벤트가 세워 이름 없음 : ${map0.asked_count - Object.keys(map0.labels).length}   (범위 밖 - 공통의 뜻이 없어 이름을 주지 않음)`);

// informational: how much of the map is actually named
const map = JSON.parse(fs.readFileSync('apps/part1/src/content/flagLabels.json', 'utf8'));
console.log(`  플래그 ${Object.keys(map.labels).length}/${map.asked_count} · 스탯 ${Object.keys(map.stat_labels).length}/${map.stat_asked_count} 에 이름이 있음`);
const named = Object.entries(map.expired_chances).filter(([, v]) => v.grants.length > 0);
console.log(`  만기 소비 : ${named.length}/${Object.keys(map.expired_chances).length} 마감이 조건에 쓰이는 산출을 가짐`);

process.exit(failures === 0 ? 0 : 1);
