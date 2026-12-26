// r295: loudness of every approved voice file, BGM track and effect (ffmpeg ebur128), then the difference voice − BGM as the app plays them, per chapter.
// Volumes are read from the app source: BGM base volume (bgm.ts), voice volume and voice duck factor (audio.ts, EventScreen, prologueVoice). A changed app volume changes the table.
// Usage: npx tsx tools/p1-lanes/measure/loudness_r295.ts <outDir> [measure=again]
import { execFile } from "node:child_process";
import fs from "node:fs";
import { resolvePart1BgmCue, PART1_BGM_TRACKS, PART1_ENDING_CODA_TRACKS } from "../../../apps/part1/src/utils/bgm";

const [out, again] = process.argv.slice(2);
const read = (file: string) => fs.readFileSync(file, "utf8"), json = (file: string) => JSON.parse(read(file));
fs.mkdirSync(out, { recursive: true });
const cues = json("apps/part1/src/content/approvedVoiceManifest.json").cues as any[];
const sfx = fs.readdirSync("public/generated/audio/sfx/P1/CH01").filter((n) => n.endsWith(".mp3")).map((n) => `/generated/audio/sfx/P1/CH01/${n}`);
const music = [...Object.values(PART1_BGM_TRACKS), ...Object.values(PART1_ENDING_CODA_TRACKS)] as any[];
const all = [...new Set([...cues.map((c) => c.runtimePath), ...music.map((t) => t.src), ...sfx])] as string[];

type Level = { I: number; peak: number; mean: number; dur: number; low: number };
const cache = `${out}/levels.json`;
const levels: Record<string, Level> = fs.existsSync(cache) && !again ? json(cache) : {};
const measure = (src: string) => new Promise<void>((done) => execFile("ffmpeg", ["-hide_banner", "-nostats", "-i", `public${src}`, "-af", "ebur128=peak=true:framelog=verbose,volumedetect", "-f", "null", "-"], { maxBuffer: 1 << 26 }, (_error, _stdout, err) => {
  const tail = err.slice(err.lastIndexOf("Summary:")), num = (text: string, re: RegExp) => Number(re.exec(text)?.[1] ?? NaN);
  const d = /Duration: (\d+):(\d+):([\d.]+)/.exec(err);
  levels[src] = { I: num(tail, /I:\s+(-?[\d.]+) LUFS/), peak: num(tail, /Peak:\s+(-?[\d.]+) dBFS/), mean: num(err, /mean_volume: (-?[\d.]+)/), low: num(tail, /LRA low:\s+(-?[\d.]+)/), dur: d ? +d[1] * 3600 + +d[2] * 60 + +d[3] : NaN };
  done();
}));
const queue = all.filter((src) => !levels[src]);
await Promise.all(Array.from({ length: 8 }, async () => { for (let src = queue.shift(); src; src = queue.shift()) await measure(src); }));
fs.writeFileSync(cache, JSON.stringify(levels, null, 1));

const db = (v: number) => 20 * Math.log10(v), r = (v: number) => Math.round(v * 10) / 10;
const audio = read("apps/part1/src/utils/audio.ts");
const duck = Number(/setBgmDuck\("voice", ([\d.]+)\)/.exec(audio)![1]);
const lineVolume = Number(/playVoiceLine\(cue\.runtimePath, ([\d.]+)\)/.exec(read("apps/part1/src/screens/EventScreen.tsx"))![1]);
const prologueVolume = Number(/playVoiceLine\(cue\.runtimePath, ([\d.]+)\)/.exec(read("apps/part1/src/utils/prologueVoice.ts"))![1]);
const quantile = (list: number[], q: number) => { const s = [...list].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.round(q * (s.length - 1)))]; };
const lines: string[] = [], say = (text: string) => { lines.push(text); };

const events = new Map<string, any>();
for (let n = 1; n <= 5; n += 1) { const ch = json(`private/content/data/chapters/ch0${n}.json`); for (const e of ch.events) events.set(e.event_id, { ...e, chapter: ch.chapter_id }); }
const rows = cues.map((c) => {
  const event = c.eventId ? events.get(c.eventId) : null, lv = levels[c.runtimePath];
  const chapter = event?.chapter ?? "CH01";
  const bgm = event ? resolvePart1BgmCue({ chapterId: chapter, musicKey: event.presentation?.music_key, eventType: event.event_type, screen: "event" }) : resolvePart1BgmCue({ chapterId: "CH01", screen: "prologue" });
  // Files under the 0.4 s gate of ebur128 have no integrated value; the mean level stands in for it and is marked.
  const short = !(lv.I > -69), voice = (short ? lv.mean : lv.I) + db(c.prologueBeatId ? prologueVolume : lineVolume), music = levels[bgm.src].I + db(bgm.volume);
  return { src: c.runtimePath, chapter: c.prologueBeatId ? "프롤로그" : chapter, speaker: c.speakerId, event: c.eventId ?? c.prologueBeatId, known: Boolean(event || c.prologueBeatId), I: short ? lv.mean : lv.I, short, peak: lv.peak, dur: lv.dur, track: bgm.trackId, voice, music, gapDucked: voice - (music + db(duck)), gapOpen: voice - music };
});
say(`음성 파일 ${rows.length}, 이벤트를 못 찾은 것 ${rows.filter((x) => !x.known).length}, 0.4초 미만이라 평균 음량으로 본 것 ${rows.filter((x) => x.short).length}`);
const I = rows.map((x) => x.I);
say(`음성 LUFS: 최소 ${r(Math.min(...I))} · 5% ${r(quantile(I, .05))} · 중앙 ${r(quantile(I, .5))} · 95% ${r(quantile(I, .95))} · 최대 ${r(Math.max(...I))}; 트루피크 최대 ${r(Math.max(...rows.map((x) => x.peak)))} dBFS, 0 이상 ${rows.filter((x) => x.peak >= 0).length}, −1 초과 ${rows.filter((x) => x.peak > -1).length}`);
const mid = quantile(I, .5), odd = rows.filter((x) => Math.abs(x.I - mid) > 3).sort((a, b) => Math.abs(b.I - mid) - Math.abs(a.I - mid));
say(`중앙값에서 3 LU 넘게 벗어난 음성 ${odd.length}`);
odd.slice(0, 30).forEach((x) => say(`  ${r(x.I)} LUFS ${r(x.dur)}초 ${x.speaker} ${x.src.split("/").slice(-2).join("/")}`));
say(`\n곡 | LUFS | 트루피크 | 앱 음량 | 앱에서 LUFS | 음성 때 LUFS (duck ${duck})`);
music.forEach((t) => say(`${t.src.split("/").pop()} | ${r(levels[t.src].I)} | ${r(levels[t.src].peak)} | ${t.volume} | ${r(levels[t.src].I + db(t.volume))} | ${r(levels[t.src].I + db(t.volume * duck))}`));
say(`\n효과음 | LUFS | 평균 | 최고치 dBFS | 초`);
sfx.forEach((s) => say(`${s.split("/").pop()} | ${r(levels[s].I)} | ${r(levels[s].mean)} | ${r(levels[s].peak)} | ${r(levels[s].dur)}`));
say(`\n장 | 음성 수 | 음성−BGM 최소 | 중앙 | 최대 | 9 LU 미만 | (낮추지 않았을 때 최소)`);
for (const ch of ["프롤로그", "CH01", "CH02", "CH03", "CH04", "CH05"]) {
  const g = rows.filter((x) => x.chapter === ch), gaps = g.map((x) => x.gapDucked);
  say(`${ch} | ${g.length} | ${r(Math.min(...gaps))} | ${r(quantile(gaps, .5))} | ${r(Math.max(...gaps))} | ${gaps.filter((v) => v < 9).length} | ${r(Math.min(...g.map((x) => x.gapOpen)))}`);
}
rows.filter((x) => x.gapDucked < 9).sort((a, b) => a.gapDucked - b.gapDucked).slice(0, 40).forEach((x) => say(`  묻힘 ${r(x.gapDucked)} LU ${x.speaker} ${x.src.split("/").pop()} (${x.track})`));
say(`\n화자 | 음성 수 | 중앙 LUFS | 최소 | 최대`);
const speakers = [...new Set(rows.map((x) => x.speaker))].map((s) => { const g = rows.filter((x) => x.speaker === s).map((x) => x.I); return { s, n: g.length, m: quantile(g, .5), lo: Math.min(...g), hi: Math.max(...g) }; }).sort((a, b) => a.m - b.m);
speakers.forEach((s) => say(`${s.s} | ${s.n} | ${r(s.m)} | ${r(s.lo)} | ${r(s.hi)}`));
let pairs = 0;
speakers.forEach((a, i) => speakers.slice(i + 1).forEach((b) => { if (Math.abs(a.m - b.m) > 6) { pairs += 1; say(`  6 LU 넘게 다름: ${a.s} ${r(a.m)} ↔ ${b.s} ${r(b.m)}`); } }));
say(`화자 중앙값이 6 LU 넘게 다른 쌍 ${pairs}`);
const byEvent = new Map<string, typeof rows>(); rows.forEach((x) => byEvent.set(x.event, [...(byEvent.get(x.event) ?? []), x]));
const jumps = [...byEvent].map(([e, g]) => ({ e, d: Math.max(...g.map((x) => x.I)) - Math.min(...g.map((x) => x.I)) })).filter((x) => x.d > 6).sort((a, b) => b.d - a.d);
say(`한 사건 안에서 음성끼리 6 LU 넘게 다른 사건 ${jumps.length}`); jumps.slice(0, 20).forEach((x) => say(`  ${r(x.d)} LU ${x.e}`));
fs.writeFileSync(`${out}/loudness.txt`, lines.join("\n") + "\n"); fs.writeFileSync(`${out}/rows.json`, JSON.stringify(rows, null, 1));
console.log(lines.join("\n"));
