// The game does not read private/content. It reads the exported pack, and nothing
// tells anyone when that pack has fallen behind.
//
//   node scripts/story/verify-runtime-pack-fresh.mjs
//   node scripts/story/verify-runtime-pack-fresh.mjs --list
//
// Found while wiring WI-71: game-content-pack.json was eight days older than the
// chapter data, so a whole session of edits was absent from the running game.
//
// Staleness here is the DEFAULT, not an accident, and three things make it so:
//
//   the pack is gitignored (.gitignore:16-17), so it is not "committed stale" -
//     it exists only on the machine that last exported. A fresh clone has none
//   `build` does not depend on `private:export` (build -> build:apps ->
//     typecheck + four vite builds), and vite copies public/ into dist, so a build
//     silently ships whatever pack happened to be lying there
//   nothing failed. Twenty-two gates were green while the game ran on old text
//
// So the fix is not to export once - that is true today and false tomorrow. It is
// to make the question get asked on every sweep. This gate asks it.
//
// Two checks, because one of them is weak on its own:
//
//   CURRENCY   pack mtime against the newest file under private/content. Weak - an
//              export producing an identical pack still bumps mtime - but it is
//              exactly the failure that happened, and a content comparison would
//              mean reimplementing the exporter, which is a second thing to keep
//              true.
//   INTEGRITY  content-index.json already records a sha256 for every runtime file
//              it points at, so a runtime file edited by hand, truncated, or half
//              written shows up without trusting any timestamp.
//
// CH01 is NOT a missing chapter file. It ships inside bootstrap.json, which
// content-index names as the bootstrap entry, and `chapters` lists CH02-CH05 only.
// The first version of this gate reported it as missing - a gate inventing a defect
// by assuming a shape instead of reading the index that describes it.
//
// Read-only. It never runs the export itself - that writes to public/ and is the
// user's call.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const LIST = process.argv.includes('--list');
const PACK = 'public/runtime-content/game-content-pack.json';
const P1_DIR = 'public/runtime-content/part1/chapters';
const SOURCES = ['private/content/data', 'private/content/ui'];

const newest = (dir) => {
  let best = null;
  const walk = (d) => {
    let entries;
    try { entries = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      const p = path.posix.join(d, e.name);
      if (e.isDirectory()) { walk(p); continue; }
      if (!e.name.endsWith('.json')) continue;
      const m = fs.statSync(p).mtimeMs;
      if (!best || m > best.mtimeMs) best = { path: p, mtimeMs: m };
    }
  };
  walk(dir);
  return best;
};

const when = (ms) => new Date(ms).toISOString().replace('T', ' ').slice(0, 19);
const problems = [];

let source = null;
for (const dir of SOURCES) {
  const n = newest(dir);
  if (n && (!source || n.mtimeMs > source.mtimeMs)) source = n;
}
if (!source) { console.error('소스를 찾을 수 없다'); process.exit(1); }

console.log('런타임 팩 신선도');
console.log(`  소스 최신 : ${when(source.mtimeMs)}  ${source.path}`);

if (!fs.existsSync(PACK)) {
  problems.push(`${PACK} 이 없다 - 이 체크아웃에서는 P2-P4 가 콘텐츠를 못 읽는다`);
  console.log('  팩       : (없음)');
} else {
  const packMs = fs.statSync(PACK).mtimeMs;
  const behind = Math.round((source.mtimeMs - packMs) / 86400000 * 10) / 10;
  console.log(`  팩       : ${when(packMs)}  ${PACK}`);
  if (packMs < source.mtimeMs) problems.push(`팩이 소스보다 ${behind}일 낡았다 - 게임은 이 팩을 읽는다`);
}

// P1 does not use the pack. It reads content-index, which names one bootstrap file
// (carrying CH01) and one file per remaining chapter - so the index is the
// authority on what should exist, not a guess about filenames.
const INDEX = 'public/runtime-content/part1/content-index.json';
let indexed = 0;
let verified = 0;
if (!fs.existsSync(INDEX)) {
  problems.push(`${INDEX} 이 없다 - P1 은 이 색인으로 챕터를 찾는다`);
} else {
  const index = JSON.parse(fs.readFileSync(INDEX, 'utf8'));
  const entries = [
    ...(index.bootstrap ? [index.bootstrap] : []),
    ...Object.values(index.chapters ?? {})
  ];
  for (const entry of entries) {
    indexed += 1;
    const local = `public${entry.url}`;
    if (!fs.existsSync(local)) { problems.push(`${entry.chapter_id}: ${local} 이 색인에 있는데 파일이 없다`); continue; }
    const buf = fs.readFileSync(local);
    if (entry.bytes !== undefined && buf.length !== entry.bytes) {
      problems.push(`${entry.chapter_id}: 크기가 색인과 다르다 (${buf.length} vs ${entry.bytes})`);
      continue;
    }
    if (entry.sha256) {
      const got = crypto.createHash('sha256').update(buf).digest('hex');
      if (got !== entry.sha256) { problems.push(`${entry.chapter_id}: sha256 이 색인과 다르다 - 손으로 고쳤거나 반쯤 쓰였다`); continue; }
    }
    verified += 1;
    const cid = String(entry.chapter_id ?? '').toLowerCase();
    const src = `private/content/data/chapters/${cid}.json`;
    if (fs.existsSync(src) && fs.statSync(local).mtimeMs < fs.statSync(src).mtimeMs) {
      problems.push(`${entry.chapter_id}: 런타임 파일이 소스보다 낡았다`);
    }
  }
  const order = index.chapter_order ?? [];
  const covered = new Set([index.bootstrap?.chapter_id, ...Object.keys(index.chapters ?? {})].filter(Boolean));
  for (const ch of order) if (!covered.has(ch)) problems.push(`${ch}: chapter_order 에 있는데 색인이 파일을 대지 않는다`);
}
console.log(`  P1 색인  : ${verified}/${indexed} 파일이 sha256 까지 일치`);

if (LIST) {
  for (const dir of SOURCES) {
    const n = newest(dir);
    if (n) console.log(`      ${dir} 최신: ${when(n.mtimeMs)}  ${n.path}`);
  }
}

console.log(`  문제     : ${problems.length}   (gate: must be 0)`);
problems.forEach((p) => console.log('    ' + p));
if (problems.length) {
  console.log('\n  고침: npm run private:export   (public/runtime-content 만 쓴다 - 둘 다 gitignore 되어 추적 파일은 안 바뀐다)');
  console.log('  ★ 한 번 돌리는 것은 고침이 아니다. build 가 private:export 에 의존하지 않으므로 내일 다시 낡는다.');
}
process.exit(problems.length === 0 ? 0 : 1);
