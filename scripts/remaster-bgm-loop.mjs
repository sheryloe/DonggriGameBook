// Turns a standalone music cue into a game loop, and says what it changed.
//
//   node scripts/remaster-bgm-loop.mjs --dry-run          # 무엇을 할지만 출력
//   node scripts/remaster-bgm-loop.mjs --file <path>      # 한 곡
//   node scripts/remaster-bgm-loop.mjs --apply            # 전 곡, 원본은 백업 후 교체
//
// WHY THIS EXISTS: the runtime loops BGM (apps/part1/src/utils/audio.ts:547) and
// eight of the nine delivered tracks end on a fade to silence while starting at up
// to -10 dBFS. Looping those makes the music die and slam back in every 74-118
// seconds. audit-part1-bgm-loop-fitness.mjs measures it; this fixes it.
//
// WHAT IT DOES, in order:
//   1. 머리 페이드인·꼬리 페이드아웃 구간을 찾아 잘라낸다. 기준은 200ms RMS 가
//      곡 중앙값 -6 dB 를 마지막으로 넘는 지점이다.
//   2. 남은 본체의 끝 4초를 처음 4초 위로 crossfade 한다. 결과는 어디서 이어 붙여도
//      단차가 없는 루프이며, 길이는 본체보다 4초 짧다.
//   3. 2-6 kHz 를 완만히 내린다. 한국어 대사와 TTS 가 그 대역에 있고, 침대는 그
//      아래에 앉아야 한다.
//   4. 완만한 압축으로 단기 다이내믹을 좁히고, -1 dBTP 로 리미팅한 뒤 makeup 으로
//      다른 트랙과 같은 체급에 맞춘다.
//
// WHAT IT DOES NOT DO: 곡을 다시 쓰지 않는다. CH01 트랙은 이 처리를 다 거쳐도
// 스펙트럼 중심이 2601 Hz 로 여전히 밝다 - 그건 마스터링이 아니라 작곡의 성질이고,
// 폐방송동에 맞는 어둡기인지는 사람이 듣고 정할 문제다. 이 스크립트는 그 판단을
// 대신하지 않으며, 통과했다고 해서 어울린다는 뜻이 아니다.
//
// 96 kbps 재인코드 문제도 고치지 않는다. 디스크의 파일은 SHA 와 바이트가 원장과
// 어긋나는 손실 재인코드본이라(PART1_BGM_TECHNICAL_PREFLIGHT 16건 실패) 진짜 해법은
// 원본 마스터를 찾아 다시 인코드하는 것이다. 이 스크립트는 있는 것으로 최선을 낸다.

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const req = createRequire(import.meta.url);
const argv = process.argv.slice(2);
const APPLY = argv.includes('--apply');
const ONE = argv.includes('--file') ? argv[argv.indexOf('--file') + 1] : null;
const OUT_DIR = argv.includes('--out') ? argv[argv.indexOf('--out') + 1] : null;
const SR = 44100;
const XFADE = 4;
const ROOT = 'public/generated/audio/bgm';
const BACKUP = 'private/generated/backups/bgm-remaster';

const ffmpeg = req('ffmpeg-static');
if (!fs.existsSync(ffmpeg)) { console.error('ffmpeg-static 없음'); process.exit(2); }

const run = (args) => execFileSync(ffmpeg, ['-v', 'error', ...args]);
const db = (v) => 20 * Math.log10(Math.max(v, 1e-12));

function bounds(file) {
  const tmp = path.join(os.tmpdir(), 'rm_' + process.pid + '.raw');
  run(['-i', file, '-ac', '1', '-ar', String(SR), '-f', 'f32le', tmp, '-y']);
  const buf = fs.readFileSync(tmp);
  fs.unlinkSync(tmp);
  const x = new Float32Array(buf.buffer, buf.byteOffset, Math.floor(buf.length / 4));
  const w = Math.floor(SR * 0.2);
  const lv = [];
  for (let i = 0; i + w <= x.length; i += w) {
    let s = 0;
    for (let k = i; k < i + w; k += 1) s += x[k] * x[k];
    lv.push(db(Math.sqrt(s / w)));
  }
  const sorted = [...lv].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  const thr = median - 6;
  let first = 0;
  let last = lv.length - 1;
  while (first < lv.length && lv[first] <= thr) first += 1;
  while (last > first && lv[last] <= thr) last -= 1;
  return { start: (first * w) / SR, end: ((last + 1) * w) / SR, total: x.length / SR, median };
}

function remaster(file, outFile) {
  const b = bounds(file);
  const body = b.end - b.start;
  if (body < XFADE * 3) return { file, skipped: '본체가 너무 짧아 4초 crossfade 를 걸 수 없다', bounds: b };
  const t = (n) => path.join(os.tmpdir(), `rm_${process.pid}_${n}.wav`);
  run(['-ss', String(b.start), '-to', String(b.end), '-i', file, '-c:a', 'pcm_f32le', '-ar', String(SR), '-ac', '2', t('body'), '-y']);
  run(['-i', t('body'), '-t', String(XFADE), '-c:a', 'pcm_f32le', t('head'), '-y']);
  run(['-i', t('body'), '-ss', String(XFADE), '-c:a', 'pcm_f32le', t('rest'), '-y']);
  run(['-i', t('rest'), '-i', t('head'), '-filter_complex',
    `[0][1]acrossfade=d=${XFADE}:c1=tri:c2=tri[a]`, '-map', '[a]', '-c:a', 'pcm_f32le', t('loop'), '-y']);
  run(['-i', t('loop'), '-af',
    'equalizer=f=3200:width_type=o:width=1.6:g=-3.5,'
    + 'acompressor=threshold=-24dB:ratio=2.5:attack=80:release=400:makeup=1,'
    + 'alimiter=limit=0.891:level=disabled,volume=3.5dB',
    '-c:a', 'pcm_f32le', t('fin'), '-y']);
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  run(['-i', t('fin'), '-c:a', 'libmp3lame', '-b:a', '192k', outFile, '-y']);
  for (const n of ['body', 'head', 'rest', 'loop', 'fin']) { try { fs.unlinkSync(t(n)); } catch { /* already gone */ } }
  return { file, out: outFile, bounds: b, body_s: Math.round(body * 10) / 10, loop_s: Math.round((body - XFADE) * 10) / 10 };
}

const walk = (dir) => {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.posix.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p));
    else if (/\.mp3$/i.test(e.name) && !/\.loopfix\.mp3$/i.test(e.name)) out.push(p);
  }
  return out;
};

const targets = ONE ? [ONE] : (fs.existsSync(ROOT) ? walk(ROOT) : []);
if (!targets.length) { console.error('대상 파일이 없다'); process.exit(2); }

const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const results = [];
for (const file of targets) {
  const rel = file.split(path.sep).join('/');
  const outFile = OUT_DIR
    ? path.posix.join(OUT_DIR, path.basename(rel))
    : APPLY ? rel : rel.replace(/\.mp3$/i, '.loopfix.mp3');
  if (!APPLY && !OUT_DIR) {
    const b = bounds(file);
    results.push({ file: rel, would_trim_head_s: Math.round(b.start * 100) / 100,
      would_trim_tail_s: Math.round((b.total - b.end) * 100) / 100,
      loop_length_s: Math.round((b.end - b.start - XFADE) * 10) / 10 });
    continue;
  }
  if (APPLY) {
    const dest = path.join(BACKUP, stamp, rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(file, dest);
  }
  results.push(remaster(file, outFile));
}

if (!APPLY && !OUT_DIR) {
  console.log('DRY RUN - 아무것도 쓰지 않았다. 각 곡에서 잘라낼 페이드와 남는 루프 길이:');
  for (const r of results) {
    console.log(`  ${path.basename(r.file).padEnd(40)} 머리 -${r.would_trim_head_s}s · 꼬리 -${r.would_trim_tail_s}s · 루프 ${r.loop_length_s}s`);
  }
  console.log('\n실행: --file <경로> 로 한 곡, --out <폴더> 로 안전하게, --apply 로 원본 교체(백업됨)');
} else {
  for (const r of results) {
    if (r.skipped) { console.log(`  건너뜀 ${path.basename(r.file)} - ${r.skipped}`); continue; }
    console.log(`  ${path.basename(r.file).padEnd(40)} -> ${r.out}  (루프 ${r.loop_s}s)`);
  }
  if (APPLY) console.log(`\n원본 백업: ${path.join(BACKUP, stamp)}`);
  console.log('\n확인: node scripts/audit-part1-bgm-loop-fitness.mjs');
}
