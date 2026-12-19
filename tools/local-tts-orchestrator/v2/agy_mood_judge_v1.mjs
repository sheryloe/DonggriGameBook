// Isolated blind listening judge via agy Gemini 3.8 Flash. Scores only: the model never sees scripts, file origins or other
// files, and it cannot write anything (plan mode, sandbox, cwd = a throwaway folder).
//   node agy_mood_judge.mjs <run_dir> <pass 1|2|3>
// run_dir holds lines.json and B/<id>.t<N>.wav. Per line, a fresh folder under F:/temp/agy-iso gets ref.wav plus randomly
// named copies of every B take (t1..t9), the current production take (C) and one decoy (current take of another speaker's
// line, drawn from the 754-line pool so single-speaker retake runs still get one). Output: <run_dir>/judge-pass<N>.json, one
// row per clip; validity (decoy rejected, transcript matches) is decided later by decide_b2.mjs.
// Resumable: lines already in the output are skipped. Quota / rate-limit reply: exit 7 at once (the runner decides when to retry).
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
const [X, passArg] = process.argv.slice(2);
const pass = Number(passArg ?? 1);
const R = "F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator";
const ISO = "F:/temp/agy-iso";
const MODEL = process.env.P1_JUDGE_MODEL || "gemini-3.8-flash-low"; // user decision 2026-10-16: low tier (rows judged before that used high; every row now records its model)
const lines = JSON.parse(fs.readFileSync(`${X}/lines.json`, "utf8"));
const pool = JSON.parse(fs.readFileSync(`${R}/directions-v2/directions-p1-754.json`, "utf8"));
const refs = JSON.parse(fs.readFileSync(`${R}/refs-v6/reference-manifest-v6.json`, "utf8")).references;
const spk = (l) => (l.kind === "dialogue" ? l.speaker : "narrator");
const anchor = (sp) => (sp === "narrator" ? `${R}/narrator-v1/design/A_archivist_male.take1.wav` : refs[sp].slice);
const cur = (l) => `${R}/${l.kind === "dialogue" ? "production-v4" : "production-v4b"}/${l.chapter}/lines/${l.id}.wav`;
const out = `${X}/judge-pass${pass}.json`;
const runName = /^r\d+$/.test(path.basename(X)) ? path.basename(X) : "root";
const rootDir = runName === "root" ? X : path.dirname(X);
const mok = (() => { try { return JSON.parse(fs.readFileSync(`${rootDir}/machine-ok.json`, "utf8")); } catch { return null; } })();
const done = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, "utf8")) : [];
const shuffle = (a) => a.map((v) => [randomBytes(4).readUInt32LE(), v]).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failStreak = 0;
for (const [li, line] of lines.entries()) {
  if (done.some((d) => d.line === line.id)) continue;
  const sp = spk(line);
  const others = pool.filter((l) => spk(l) !== sp && l.id !== line.id && fs.existsSync(cur(l)));
  const decoy = others[(hash(line.id) + pass * 13) % others.length];
  const cands = [];
  const allowed = mok ? (mok[`${runName}|${line.id}`] ?? []) : null; // takes that passed the machine gates; null = no filter file yet
  for (let t = 1; t <= 9; t++) { const f = `${X}/B/${line.id}.t${t}.wav`; if (fs.existsSync(f) && (!allowed || allowed.includes(t))) cands.push({ variant: `B${t}`, file: f }); }
  if (!cands.length) { console.log(`[P${pass}] ${li + 1}/${lines.length} no takes`); continue; }
  if (fs.existsSync(cur(line))) cands.push({ variant: "C", file: cur(line) });
  cands.push({ variant: "DECOY", file: cur(decoy), decoy_line: decoy.id });
  const entries = shuffle(cands);
  const dir = path.join(ISO, `${path.basename(X)}-p${pass}-${randomBytes(3).toString("hex")}`);
  fs.mkdirSync(dir, { recursive: true });
  fs.copyFileSync(anchor(sp), path.join(dir, "ref.wav"));
  for (const e of entries) { e.name = `${randomBytes(3).toString("hex")}.wav`; fs.copyFileSync(e.file, path.join(dir, e.name)); }
  const prompt = `You are a native Korean drama voice director. The current folder holds ref.wav and candidate wav files. Open each file with your file viewing tool and listen to it. Do not run shell commands and do not look for other files.
ref.wav = the character's established voice.
ACTING DIRECTION for the line: ${line.direction} (tone: ${line.tone}, pace: ${line.pace})
Candidates (some may not even be the same character or the same line):
${entries.map((e, i) => `${i + 1}. ${e.name}`).join("\n")}
For EACH candidate: write exactly the Korean words you hear (no script is given), then integers 1-10: mood = how clearly the acting direction is performed (10 = a skilled actor plainly playing it; 3 = flat read ignoring it); voice = same person as ref.wav (10 = clearly same speaker; 2 = different person); natural = human-like Korean delivery (pronunciation, rhythm, no odd pauses or breaths). Plus one short Korean note on the main issue or "없음".
Keep your thinking short (under 150 words). Your final message must start with [ and be ONLY a JSON array in the given order: [{"file":"name.wav","transcript":"...","mood":5,"voice":5,"natural":5,"issue":"..."}]`;
  let text = "", arr = null;
  for (let a = 1; a <= 3 && !arr; a += 1) {
    try { text = execFileSync("agy", ["--model", MODEL, "--mode", "plan", "--sandbox", `--print=${prompt}`], { cwd: dir, encoding: "utf8", timeout: 600_000, maxBuffer: 8e6, stdio: ["ignore", "pipe", "pipe"] }); }
    catch (e) { text = String(e.stdout ?? "") + String(e.stderr ?? ""); }
    if (/quota|rate limit|resource.?exhausted|429|too many requests/i.test(text) && !/"file"\s*:/.test(text)) {
      // Quota is intermittent; do not sit and wait here. Exit 7 so the runner does local work and asks agy_probe.mjs later.
      console.log(`[P${pass}] QUOTA: ${text.slice(0, 100).replace(/\s+/g, " ")} - exit 7`);
      fs.rmSync(dir, { recursive: true, force: true }); process.exit(7);
    }
    const m = text.match(/\[\s*\{[\s\S]*\}\s*\]/);
    try { arr = m && JSON.parse(m[0]); } catch { arr = null; }
  }
  fs.rmSync(dir, { recursive: true, force: true });
  if (!arr) {
    console.log(`[P${pass}] ${li + 1}/${lines.length} no JSON: ${text.slice(0, 120).replace(/\s+/g, " ")}`);
    // six lines in a row without any result = agy is down or logged out, not a hard line: stop instead of burning retakes
    if (++failStreak >= 6) { console.log(`[P${pass}] AGY-DOWN: 6 consecutive failures (login / network / model?) - exit 8`); process.exit(8); }
    continue;
  }
  failStreak = 0;
  for (const r of arr) {
    const e = entries.find((x) => x.name === r.file);
    if (e) done.push({ line: line.id, tone: line.tone, speaker: sp, variant: e.variant, decoy_line: e.decoy_line ?? null, model: MODEL, transcript: r.transcript ?? "", mood: Number(r.mood), voice: Number(r.voice), natural: Number(r.natural), issue: r.issue ?? "" });
  }
  fs.writeFileSync(out, JSON.stringify(done, null, 1));
  console.log(`[P${pass}] ${li + 1}/${lines.length} ok`);
}
console.log(`[P${pass}-DONE]`);
