// Isolated blind listening judge via agy Gemini 3.8 Flash (any tier). Rubric v2: questions and scoring live in voice_rubric.mjs. Scores only: the model never sees scripts, file origins or other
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
import { buildPrompt, scoreRaw } from "./voice_rubric.mjs";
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
const out = `${X}/${process.env.P1_JUDGE_OUT || `judge-pass${pass}.json`}`; // P1_JUDGE_OUT only for calibration runs
const runName = /^r\d+$/.test(path.basename(X)) ? path.basename(X) : "root";
const rootDir = runName === "root" ? X : path.dirname(X);
const mok = (() => { try { return JSON.parse(fs.readFileSync(`${rootDir}/machine-ok.json`, "utf8")); } catch { return null; } })();
let done = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, "utf8")) : [];
// rows of another rubric version (the 2026-10-14/15 v1 judgments have no `rubric` field) must not count as "already judged":
// 2026-10-16 they made this script skip every line, and the pipeline then turned the empty result into 89 pointless retakes.
// They are copied to a side file (kept on disk) and this run starts clean.
if (done.some((d) => d.rubric !== "v2")) {
  fs.writeFileSync(out.replace(/\.json$/, "") + `.old-rubric-${new Date().toISOString().replace(/[:.]/g, "-")}.json`, JSON.stringify(done.filter((d) => d.rubric !== "v2"), null, 1));
  done = done.filter((d) => d.rubric === "v2");
}
const shuffle = (a) => a.map((v) => [randomBytes(4).readUInt32LE(), v]).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// best-effort removal of the throwaway folder: a timed-out agy child can still hold it open (EPERM crashed the whole pass on 10/17 01:50)
const cleanup = (d) => { try { fs.rmSync(d, { recursive: true, force: true }); } catch (e) { console.log(`[cleanup] ${path.basename(d)} not removed (${e.code}); left for later`); } };
// Lines the judge cannot answer (content-filter blocks, requests that never return) were retried in every sweep and cost ~20 minutes each.
// A line that failed twice in this pass is skipped from then on; the runner treats it as "stuck" and accepts it on machine quality.
const failFile = `${X}/judge-fail-pass${pass}.json`;
const fails = (() => { try { return JSON.parse(fs.readFileSync(failFile, "utf8")); } catch { return {}; } })();
let failStreak = 0;
const norm = (t) => String(t ?? "").replace(/[^가-힣0-9]/g, "");
const ed = (a, b) => { const d = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } } return d[b.length]; };
const cerOf = (h, r) => ed(norm(h), norm(r)) / Math.max(1, norm(r).length);
// a stored pass whose decoy was not rejected (or whose decoy words match this line) is invalid: judge that line again instead of keeping it
for (const l of lines) {
  const rs = done.filter((d) => d.line === l.id); if (!rs.length) continue;
  const dec = rs.find((d) => d.variant === "DECOY");
  if (!dec || dec.voice_level > 1 || cerOf(dec.transcript, l.text) <= 0.5) { for (let i = done.length - 1; i >= 0; i--) if (done[i].line === l.id) done.splice(i, 1); }
}
// P1_JUDGE_PASS2_ONLY_FLAGGED=1: a veto needs the take to be bad in every valid pass, so pass 2+ only revisits lines where pass 1 called some take bad
const BAD_FLAGS = ["robotic", "artifact", "cutoff"];
const isBad = (x) => x.mood_level <= 1 || x.voice_level <= 1 || (x.flags ?? []).some((f) => BAD_FLAGS.includes(f));
let onlyLines = null;
if (pass >= 2 && process.env.P1_JUDGE_PASS2_ONLY_FLAGGED === "1") {
  try { onlyLines = new Set(JSON.parse(fs.readFileSync(`${X}/judge-pass1.json`, "utf8")).filter((x) => /^B\d$/.test(x.variant) && isBad(x)).map((x) => x.line)); } catch { onlyLines = new Set(); }
}
for (const [li, line] of lines.entries()) {
  if (done.some((d) => d.line === line.id)) continue;
  if (onlyLines && !onlyLines.has(line.id)) continue;
  if ((fails[line.id] ?? 0) >= 2) continue;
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
  const prompt = buildPrompt(line, entries);
  let text = "", arr = null;
  for (let a = 1; a <= 2 && !arr; a += 1) {
    try { text = execFileSync("agy", ["--model", MODEL, "--mode", "plan", "--sandbox", `--print=${prompt}`], { cwd: dir, encoding: "utf8", timeout: 150_000, maxBuffer: 8e6, stdio: ["ignore", "pipe", "pipe"] }); }
    catch (e) { text = String(e.stdout ?? "") + String(e.stderr ?? ""); }
    if (/quota|rate limit|resource.?exhausted|429|too many requests/i.test(text) && !/"file"\s*:/.test(text)) {
      // Quota is intermittent; do not sit and wait here. Exit 7 so the runner does local work and asks agy_probe.mjs later.
      console.log(`[P${pass}] QUOTA: ${text.slice(0, 100).replace(/\s+/g, " ")} - exit 7`);
      cleanup(dir); process.exit(7);
    }
    const m = text.match(/\[\s*\{[\s\S]*\}\s*\]/);
    try { arr = m && JSON.parse(m[0]); } catch { arr = null; }
  }
  cleanup(dir);
  if (!arr) {
    console.log(`[P${pass}] ${li + 1}/${lines.length} no JSON: ${text.slice(0, 120).replace(/\s+/g, " ")}`);
    fails[line.id] = (fails[line.id] ?? 0) + 1; fs.writeFileSync(failFile, JSON.stringify(fails));
    // six lines in a row without any result = agy is down or logged out, not a hard line: stop instead of burning retakes
    if (++failStreak >= 6) { console.log(`[P${pass}] AGY-DOWN: 6 consecutive failures (login / network / model?) - exit 8`); process.exit(8); }
    continue;
  }
  failStreak = 0;
  for (const r of arr) {
    const e = entries.find((x) => x.name === r.file);
    const sc = e && scoreRaw(r);
    if (e && sc) done.push({ line: line.id, tone: line.tone, speaker: sp, variant: e.variant, decoy_line: e.decoy_line ?? null, model: MODEL, ...sc });
  }
  fs.writeFileSync(out, JSON.stringify(done, null, 1));
  console.log(`[P${pass}] ${li + 1}/${lines.length} ok`);
}
console.log(`[P${pass}-DONE]`);
