// WI-29: what is lying in the repo that is not the repo.
//
//   node scripts/story/repo-junk-manifest.mjs
//
// Writes docs/story/repo-junk-manifest.json. READ-ONLY. It deletes nothing and it
// is NOT an approval request - CLAUDE.md §4 requires exact absolute paths, file
// counts, bytes, an E: independent copy verified by SHA-256, and a reparse-point
// check before anything can be proposed for deletion, and the approval itself has
// to come from the user in an exact scope. This file produces the evidence; the
// request is a separate document.
//
// Candidates are found by SHAPE, not by a remembered list of names - the same
// reason the voice gate stopped listing stat keys:
//
//   env-var literals   a directory literally named $CODEX_HOME or %TASK_BACKUP%,
//                      which is what an unexpanded variable in a shell command
//                      creates
//   bare numerals      a directory named 1 or 18004 - a redirect that lost its
//                      operator, e.g. `... 2>18004`
//   temp logs          .tmp-*.log / .tmp-*.err and *.tmp at the root
//
// Every candidate is then checked for the things that make deletion unsafe, and
// each answer is recorded rather than assumed:
//
//   tracked by git?    a tracked file is recoverable from history; an untracked one
//                      is not, and that difference decides how the request reads
//   reparse point?     a junction or symlink deletes differently from a directory,
//                      and this repo's drive contract has real junctions in it
//   referenced?        does anything in the repo name this path

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';

const OUT = 'docs/story/repo-junk-manifest.json';
const ROOT = process.cwd();

const ENV_LITERAL = /^[$%][A-Za-z_][A-Za-z0-9_]*%?$/;
const BARE_NUMERAL = /^\d+$/;
const TEMP_FILE = /^\.tmp-.*\.(log|err)$|^\.codex-.*\.tmp$|\.tmp$/;

const tracked = new Set(
  execSync('git ls-files', { cwd: ROOT, maxBuffer: 1 << 28 }).toString().split(/\r?\n/).filter(Boolean)
);

const sizeOf = (p) => {
  let bytes = 0;
  let files = 0;
  const walk = (d) => {
    let entries;
    try { entries = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      const full = path.join(d, e.name);
      if (e.isDirectory()) { walk(full); continue; }
      try { bytes += fs.statSync(full).size; files += 1; } catch { /* unreadable */ }
    }
  };
  const st = fs.statSync(p);
  if (st.isDirectory()) walk(p); else { bytes = st.size; files = 1; }
  return { bytes, files };
};

const sha256Of = (p) => {
  const st = fs.statSync(p);
  if (!st.isFile()) return null;
  return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
};

// A junction and a directory look identical to readdir and delete differently.
const reparse = (() => {
  try {
    const out = execSync(
      'powershell -NoProfile -Command "Get-ChildItem -Force -Path . | Where-Object { $_.LinkType } | ForEach-Object { $_.Name + \'|\' + $_.LinkType }"',
      { cwd: ROOT, encoding: 'utf8' }
    );
    return new Map(out.split(/\r?\n/).filter(Boolean).map((l) => {
      const [name, kind] = l.split('|');
      return [name.trim(), kind.trim()];
    }));
  } catch {
    return null;
  }
})();

// "the name appears in a file" is not "something depends on it", and the first
// version of this check made both mistakes at once:
//
//   it counted THIS FILE, whose comments quote $CODEX_HOME and %TASK_BACKUP% as
//     examples of the shape it looks for
//   it counted a captured `git status` inside a release manifest, where every
//     temp log appears on a `?? ` line. That is a snapshot of what was untracked
//     that day, not a citation - deleting the file does not falsify it
//
// Both would have gone into an approval request as "referenced, do not delete",
// which is the same failure as a gate reporting a defect it invented.
// Its OWN OUTPUT counts too, and that was the second half of the same mistake:
// the manifest lists every candidate by name, so on the next run every candidate
// looks referenced - by the previous run. A tool that reads its own report is
// citing itself.
const SELF = ['scripts/story/repo-junk-manifest.mjs', OUT];
const SNAPSHOT_LINE = /^\s*(\?\?|[ MADRCU]{1,2})\s/;

// A name of one or two characters cannot be searched for as a substring - "1"
// occurs in almost every file that contains a number. Reporting "referenced by
// apply-apr028-audio-audits-v3.mjs" for a file called `1` is not a finding, it is
// the search failing and not saying so. Short names get "판정 불가" instead, which
// is a worse answer and a true one.
const TOO_SHORT_TO_SEARCH = 3;

const referencedBy = (name) => {
  if (name.length < TOO_SHORT_TO_SEARCH) return ['(이름이 너무 짧아 부분 문자열로는 참조를 판정할 수 없다)'];
  // An all-digit name cannot be searched either, whatever its length. `18004`
  // came back "referenced by three release documents" and every hit was a run of
  // digits inside a sha256. A byte count, a port, a timestamp and a hash all
  // contain it. Length was the wrong guard; the guard is that the name has no
  // non-numeric part to anchor on.
  if (/^\d+$/.test(name)) return ['(순수 숫자 이름 - 해시·바이트 수·포트와 충돌해 부분 문자열로 판정할 수 없다)'];
  const hits = [];
  const scan = (dir, depth) => {
    if (depth > 3 || hits.length >= 4) return;
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      const p = path.posix.join(dir, e.name);
      if (/node_modules|\.git$|dist$/.test(p)) continue;
      if (e.isDirectory()) { scan(p, depth + 1); continue; }
      if (!/\.(mjs|ts|tsx|json|md|bat|cmd|ps1)$/.test(e.name)) continue;
      if (SELF.some((self) => p.endsWith(self))) continue;
      let text;
      try { text = fs.readFileSync(p, 'utf8'); } catch { continue; }
      if (!text.includes(name)) continue;
      // keep only lines that are not a captured status listing
      const real = text.split(/\r?\n/).filter((l) => l.includes(name) && !SNAPSHOT_LINE.test(l.replace(/^\s*"/, '')));
      if (!real.length) { hits.push(`${p} (git status 스냅샷 - 의존 아님)`); continue; }
      hits.push(p);
      if (hits.length >= 4) return;
    }
  };
  scan('scripts', 0);
  scan('docs', 0);
  scan('.', 0);
  return hits;
};

const rows = [];
for (const e of fs.readdirSync(ROOT, { withFileTypes: true })) {
  const name = e.name;
  let kind = null;
  if (ENV_LITERAL.test(name)) kind = 'env_literal';
  else if (BARE_NUMERAL.test(name)) kind = 'bare_numeral';
  else if (!e.isDirectory() && TEMP_FILE.test(name)) kind = 'temp_file';
  if (!kind) continue;

  const abs = path.join(ROOT, name);
  const { bytes, files } = sizeOf(abs);
  const rel = name;
  rows.push({
    kind,
    name,
    absolute_path: abs,
    is_directory: e.isDirectory(),
    files,
    bytes,
    sha256: e.isDirectory() ? null : sha256Of(abs),
    git_tracked: tracked.has(rel),
    reparse_point: reparse ? (reparse.get(name) ?? null) : 'unknown (powershell 조회 실패)',
    referenced_by: referencedBy(name)
  });
}

rows.sort((a, b) => b.bytes - a.bytes);
const totals = rows.reduce((acc, r) => ({ files: acc.files + r.files, bytes: acc.bytes + r.bytes }), { files: 0, bytes: 0 });

fs.writeFileSync(OUT, JSON.stringify({
  generated_by: 'scripts/story/repo-junk-manifest.mjs',
  status: 'preflight',
  note: '삭제 후보의 증거다. 삭제 제안도 승인 요청서도 아니다. CLAUDE.md 4항은 E: 독립 사본과 SHA-256 검증까지 요구하고 승인은 사용자가 정확한 범위로 준다.',
  detection: '이름 목록이 아니라 모양으로 찾는다 - 환경변수 리터럴($CODEX_HOME %TASK_BACKUP%) · 맨 숫자 디렉터리(리다이렉트가 연산자를 잃은 흔적) · .tmp-*.log/.err',
  what_is_not_covered: 'private/ 안쪽, node_modules, dist, 그리고 리포 밖(F: E:) 은 이 파일의 대상이 아니다. 드라이브 감사는 WI-30 이다.',
  recovery: 'git_tracked 가 false 인 것은 히스토리에서 되살릴 수 없다. 되살릴 경로가 없다는 사실 자체가 승인 요청서에 들어가야 한다.',
  totals: { candidates: rows.length, files: totals.files, bytes: totals.bytes },
  rows
}, null, 2) + '\n', 'utf8');

console.log(`정리 후보 ${rows.length}종 · 파일 ${totals.files} · ${totals.bytes.toLocaleString()} 바이트`);
for (const r of rows) {
  console.log(`  ${r.kind.padEnd(13)} ${r.name.padEnd(34)} ${r.is_directory ? 'DIR ' : 'FILE'} ${String(r.files).padStart(4)}개 ${String(r.bytes).padStart(10)}B  추적=${r.git_tracked} reparse=${r.reparse_point ?? '아님'}${r.referenced_by.length ? '  ★참조됨: ' + r.referenced_by[0] : ''}`);
}
console.log(`\n-> ${OUT}`);
