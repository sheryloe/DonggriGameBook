// Does the music behave like game music, or like a standalone cue someone exported?
//
//   node scripts/audit-part1-bgm-loop-fitness.mjs
//   node scripts/audit-part1-bgm-loop-fitness.mjs --json
//
// The runtime loops BGM - apps/part1/src/utils/audio.ts:547 sets `loop = true` on
// the active element. Eight of the nine tracks on disk are mastered as pieces
// with a FADE-OUT: the last 250ms sits at -54 to -65 dBFS while the first 250ms is
// as loud as -10.4. Looping that means the player hears the music die and then slam
// back in, every 74 to 118 seconds. On BGM_08 the seam is a 52 dB jump.
//
// Nothing in the existing audio chain measures this. PART1_BGM_TECHNICAL_PREFLIGHT
// parses MP3 frames (bitrate, sample rate, sync coverage) and never decodes, so a
// clipped, fade-ended file passes its technical bar while being unusable as a loop.
//
// FOUR MEASURES, all tied to how this game actually plays the file:
//
//   CLIP      true peak at or above -0.3 dBFS. Five tracks are there, three of them
//             over 0 and one at +2.47, which is hard clipping before the 96 kbps
//             encode even runs.
//   SEAM      |head 250ms - tail 250ms| in dB. Above 12 dB the loop point is heard.
//   PRESENCE  share of spectrum in 2-6 kHz, where Korean speech and the TTS sit.
//             Above 20% the bed masks dialogue instead of sitting under it.
//   RANGE     short-term (400ms) loudness spread, p95 - p10. Above 18 dB the bed
//             swells against narration rather than holding a floor.
//
// Not measured here, deliberately: whether it SOUNDS right. A centroid figure can
// say a track is bright; it cannot say the brightness is wrong for a flooded market.
// That judgement stays with a person, and this file never claims to replace it.
//
// Needs ffmpeg (node_modules/ffmpeg-static) to decode. Read-only apart from its report.

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const req = createRequire(import.meta.url);
const JSON_OUT = process.argv.includes('--json');
const SR = 44100;
const ROOT = process.env.BGM_ROOT || 'public/generated/audio/bgm';
const LIMITS = { clip_dbfs: -0.3, seam_db: 12, presence_pct: 20, range_db: 18 };

// PRESENCE 규칙은 「대사가 그 대역에 있다」 는 이유로 존재한다. 대사가 없는 자리에서는
// 그 이유가 성립하지 않으므로 면제한다 - 다만 면제는 재생되는 자리를 근거로 대야 하고,
// 근거 없이 이름만 적으면 그건 규칙을 끄는 것이지 면제가 아니다.
const PRESENCE_EXEMPT = {
  P1_BGM_04_HYDRAULIC_STALKING: 'battle-threat / boss 큐 (apps/part1/src/utils/bgm.ts resolvePart1BgmCue). 전투 화면에는 발화 블록이 재생되지 않는다 - 대사는 교전 앞뒤에 있다'
};

let ffmpeg = null;
try { ffmpeg = req('ffmpeg-static'); } catch { ffmpeg = null; }
if (!ffmpeg || !fs.existsSync(ffmpeg)) {
  console.error('ffmpeg-static 이 없다. 디코딩 없이는 이 검사를 할 수 없다 - 프레임 헤더만 읽는 검사는 페이드로 끝난 파일을 통과시킨다.');
  process.exit(2);
}

const walk = (dir) => {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.posix.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p));
    else if (/\.(mp3|wav|ogg)$/i.test(e.name)) out.push(p);
  }
  return out;
};

const db = (v) => 20 * Math.log10(Math.max(v, 1e-12));

function measure(file) {
  const tmp = path.join(os.tmpdir(), 'bgmfit_' + process.pid + '.raw');
  execFileSync(ffmpeg, ['-v', 'error', '-i', file, '-ac', '2', '-ar', String(SR), '-f', 'f32le', tmp, '-y']);
  const buf = fs.readFileSync(tmp);
  fs.unlinkSync(tmp);
  const inter = new Float32Array(buf.buffer, buf.byteOffset, Math.floor(buf.length / 4));
  const n = Math.floor(inter.length / 2);
  if (n < SR) return null;

  // 피크는 채널별로, 나머지는 모노 합으로 잰다. 첫 판은 -ac 1 로 디코드해 피크를
  // 모노 다운믹스에서 읽었고 아홉 트랙 전부 클리핑이라고 보고했다. ffmpeg volumedetect
  // 로 대조하니 풀스케일에 닿는 것은 셋뿐이었다. 합쳐진 신호의 피크는 그 파일의 피크가 아니다.
  let peak = 0;
  let sum = 0;
  const x = new Float32Array(n);
  for (let s = 0; s < n; s += 1) {
    const L = inter[s * 2];
    const R = inter[(s * 2) + 1];
    const a = Math.max(Math.abs(L), Math.abs(R));
    if (a > peak) peak = a;
    const m = (L + R) * 0.5;
    x[s] = m;
    sum += m * m;
  }

  const rmsOf = (from, to) => {
    let s = 0;
    for (let i = from; i < to; i += 1) s += x[i] * x[i];
    return Math.sqrt(s / Math.max(1, to - from));
  };
  const edge = Math.floor(SR * 0.25);
  const head = db(rmsOf(0, edge));
  const tail = db(rmsOf(n - edge, n));

  const w = Math.floor(SR * 0.4);
  const levels = [];
  for (let i = 0; i + w <= n; i += w) levels.push(db(rmsOf(i, i + w)));
  levels.sort((a, b) => a - b);
  const pick = (q) => levels[Math.min(levels.length - 1, Math.floor(levels.length * q))];
  const range = levels.length ? pick(0.95) - pick(0.10) : 0;

  // Coarse band grid via Goertzel. A ratio does not need a full FFT.
  const N = 4096;
  const bins = 64;
  const acc = new Float64Array(bins);
  for (let start = 0; start + N <= n; start += N * 8) {
    for (let b = 0; b < bins; b += 1) {
      const f = (b + 0.5) * (SR / 2) / bins;
      const k = (2 * Math.PI * f) / SR;
      const c = 2 * Math.cos(k);
      let s0 = 0; let s1 = 0; let s2 = 0;
      for (let i = 0; i < N; i += 1) { s0 = x[start + i] + c * s1 - s2; s2 = s1; s1 = s0; }
      acc[b] += Math.sqrt(Math.max(0, (s1 * s1) + (s2 * s2) - (c * s1 * s2)));
    }
  }
  const total = acc.reduce((a, b) => a + b, 0) || 1;
  let presence = 0;
  let weighted = 0;
  for (let b = 0; b < bins; b += 1) {
    const f = (b + 0.5) * (SR / 2) / bins;
    if (f >= 2000 && f < 6000) presence += acc[b];
    weighted += f * acc[b];
  }

  return {
    file,
    duration_s: Math.round((n / SR) * 10) / 10,
    peak_dbfs: Math.round(db(peak) * 100) / 100,
    rms_dbfs: Math.round(db(Math.sqrt(sum / n)) * 10) / 10,
    range_db: Math.round(range * 10) / 10,
    head_dbfs: Math.round(head * 10) / 10,
    tail_dbfs: Math.round(tail * 10) / 10,
    seam_db: Math.round(Math.abs(head - tail) * 10) / 10,
    presence_pct: Math.round((presence / total) * 1000) / 10,
    centroid_hz: Math.round(weighted / total)
  };
}

const files = fs.existsSync(ROOT) ? walk(ROOT) : [];
const rows = [];
for (const f of files) {
  const m = measure(f);
  if (!m) continue;
  m.fails = [];
  if (m.peak_dbfs >= LIMITS.clip_dbfs) m.fails.push('CLIP');
  if (m.seam_db > LIMITS.seam_db) m.fails.push('SEAM');
  const stem = path.basename(m.file, path.extname(m.file));
  if (m.presence_pct > LIMITS.presence_pct) {
    if (PRESENCE_EXEMPT[stem]) m.presence_exempt = PRESENCE_EXEMPT[stem];
    else m.fails.push('PRESENCE');
  }
  if (m.range_db > LIMITS.range_db) m.fails.push('RANGE');
  rows.push(m);
}

const counts = { CLIP: 0, SEAM: 0, PRESENCE: 0, RANGE: 0 };
rows.forEach((r) => r.fails.forEach((k) => { counts[k] += 1; }));
const bad = rows.filter((r) => r.fails.length).length;

fs.mkdirSync('docs/ops', { recursive: true });
fs.writeFileSync('docs/ops/PART1_BGM_LOOP_FITNESS.json', JSON.stringify({
  generated_by: 'scripts/audit-part1-bgm-loop-fitness.mjs',
  note: '런타임이 loop=true 로 재생한다는 전제에서 잰다. 예술적 적합성은 재지 않는다 - 사람이 듣는다.',
  limits: LIMITS,
  track_count: rows.length,
  failing_tracks: bad,
  counts,
  tracks: rows
}, null, 2) + String.fromCharCode(10), 'utf8');

if (JSON_OUT) {
  console.log(JSON.stringify(rows, null, 2));
} else {
  console.log('트랙                                    길이   피크    RMS  다이내믹  중심Hz  존재역%  이음매  판정');
  for (const r of rows) {
    const name = path.basename(r.file, path.extname(r.file)).replace(/^P1_/, '');
    console.log(
      name.padEnd(38)
      + String(r.duration_s).padStart(6)
      + String(r.peak_dbfs).padStart(7)
      + String(r.rms_dbfs).padStart(7)
      + String(r.range_db).padStart(8)
      + String(r.centroid_hz).padStart(8)
      + String(r.presence_pct).padStart(8)
      + String(r.seam_db).padStart(8)
      + '  ' + (r.fails.join(' ') || (r.presence_exempt ? 'ok (존재역 면제)' : 'ok'))
    );
  }
}
console.log('');
console.log('트랙 ' + rows.length + ' · 문제 있는 트랙 ' + bad);
console.log('  클리핑(>= ' + LIMITS.clip_dbfs + ' dBFS)        : ' + counts.CLIP + '   (gate: must be 0)');
console.log('  루프 이음매(> ' + LIMITS.seam_db + ' dB)          : ' + counts.SEAM + '   (gate: must be 0 - 런타임이 loop=true 다)');
console.log('  존재역 과다(> ' + LIMITS.presence_pct + '%)          : ' + counts.PRESENCE + '   (gate: must be 0 - 한국어 대사가 그 대역에 있다)');
console.log('  다이내믹 과다(> ' + LIMITS.range_db + ' dB)       : ' + counts.RANGE + '   (gate: must be 0)');
console.log('-> docs/ops/PART1_BGM_LOOP_FITNESS.json');
process.exit(bad > 0 ? 1 : 0);
