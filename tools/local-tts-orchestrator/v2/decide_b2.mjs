// B2 decision per line: machine gates + agy blind-listening floors -> accepted take | retake | fallback | keep current.
//   node decide_b2.mjs <chapter_root | chapter_root/rN>
// Reads <root>/lines.json and, for root and r1..r3: b-metrics.json (Whisper + prosody + spcer), b-sanity.json (CAM++),
// judge-pass1..3.json (agy). Optional <root>/excluded.json ([{run,id,take,note}], written by flag_lines.mjs) and
// <root>/user-flags.json ({id: note}). Speaker thresholds come from F:/.../tts-orchestrator/speaker-baseline.json.
// Writes <root>/decision.json (per line), <root>/retake-lines.json (next round's lines.json) and <root>/summary.json.
// Env: P1_UNJUDGED_AS_RETAKE=1 turns lines whose takes never got a valid judgment into retakes (default: status "unjudged").
import fs from "node:fs";
import path from "node:path";

// ACCEPTANCE RULE "safety net" (user decision 2026-10-16, after the tier calibration showed the agy judge cannot rank near-identical
// takes: same-best-take agreement 9-36% vs ~33% by chance, clip-level kappa -0.04..0.17; it CAN catch big differences):
//   1. machine gates decide first (pronunciation, speaker similarity, pauses, speed, clipping, length);
//   2. agy only VETOES: a machine-OK take is thrown out when at least two valid judgment passes exist and every one of them calls it
//      bad (mood level 0-1, voice level 0-1, or a robotic / artifact / cutoff flag);
//   3. a take with no valid judgment yet, or whose single judgment says bad, is "pending" (needs another pass) - it is not used;
//   4. among surviving takes the best machine quality wins (pronunciation, pauses, speed, speaker similarity; agy mood only as a
//      small tie-breaker). The old 9.0/8.0 bar stays as a reference flag (meets_target) in the scorecard, not as a gate.
// Editable without code: F:/.../tts-orchestrator/b2-thresholds.json
//   target / fallback   reference flags only (agy 2-pass averages 9.0 / 8.0 on mood, voice and natural): picked_meets_target in the summary
//   margin          the current take is kept ("current_better") when it meets `fallback` and beats the pick's mood by this much (99 = off)
//   rubric          only judgments of this rubric version count (older rows stay on disk, ignored)
// Defaults below apply when the file is missing. Changing the file and re-running decide_b2.mjs re-decides from stored judgments.
const TH = { target: 9.0, fallback: 8.0, early_stop_rounds: 1, margin: 1.5, ...(() => { try { return JSON.parse(fs.readFileSync("F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator/b2-thresholds.json", "utf8")); } catch { return {}; } })() };
const RUBRIC = TH.rubric ?? "v2"; // judgments made under another rubric version are ignored (kept on disk)
const FLOOR = { mood: TH.target, voice: TH.target, natural: TH.target };
const FALLBACK = { mood: TH.fallback, voice: TH.fallback, natural: TH.fallback };
const BAD_FLAGS = ["robotic", "artifact", "cutoff"];
const MAX_ROUNDS = 3;                                   // retake rounds r1..r3 after the main run
const CURRENT_BETTER_MARGIN = Number(process.env.P1_CURRENT_BETTER_MARGIN ?? TH.margin); // 99 disables "current_better"
const GATES = { spcer: 0.15, gap: 1.3, gapSingle: 0.8, cps: 3.0, maxSec: 25, minSec: 0.4 };
const PROVISIONAL_SIM = 0.7;                            // only when speaker-baseline.json lacks the speaker
const R = "F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator";

let root = path.resolve(process.argv[2] ?? ".");
if (/^r[1-9]$/.test(path.basename(root))) root = path.dirname(root);
const read = (f, d = null) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : d);
const lines = read(path.join(root, "lines.json"));
if (!lines) throw new Error(`lines.json missing in ${root}`);
const baseline = read(path.join(R, "speaker-baseline.json"), {});
const excluded = new Set(read(path.join(root, "excluded.json"), []).map((e) => `${e.run}|${e.id}|t${e.take}`));
const flags = read(path.join(root, "user-flags.json"), {});
const unjudgedAsRetake = process.env.P1_UNJUDGED_AS_RETAKE === "1";

const norm = (s) => String(s ?? "").replace(/[^가-힣0-9]/g, "");
const ed = (a, b) => { const d = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } } return d[b.length]; };
const cer = (h, r) => ed(norm(h), norm(r)) / Math.max(1, norm(r).length);
const mean = (a, k) => (a.length ? a.reduce((s, x) => s + x[k], 0) / a.length : null);

// rounds = every r<N> dir under the root, numeric order (machine-only rounds made while agy was out count like any other)
const roundNames = fs.readdirSync(root).filter((f) => /^r\d+$/.test(f) && fs.statSync(path.join(root, f)).isDirectory()).sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
const runs = ["root", ...roundNames].map((name) => {
  const dir = name === "root" ? root : path.join(root, name);
  if (!fs.existsSync(dir)) return null;
  const takes = fs.existsSync(path.join(dir, "B")) ? fs.readdirSync(path.join(dir, "B")).filter((f) => f.endsWith(".wav")).length : 0;
  return { name, dir, takes, complete: fs.existsSync(path.join(dir, "b-sanity.json")), // machine checks done (agy judgments may still be pending)
    M: read(path.join(dir, "b-metrics.json"), []), S: read(path.join(dir, "b-sanity.json"), []), P: [1, 2, 3].map((p) => read(path.join(dir, `judge-pass${p}.json`), [])) };
}).filter(Boolean);
for (const r of runs) if (r.complete && r.takes && r.M.length < r.takes * 0.5) throw new Error(`metrics_incomplete:${r.name}:${r.M.length}/${r.takes}`);
const completedRounds = runs.filter((r) => r.name !== "root" && r.complete).length;
const nextRound = roundNames.length ? Number(roundNames.at(-1).slice(1)) + 1 : 1;
// per-line round budget: how many retake rounds already contained this line (independent of how many rounds the chapter had)
const roundsUsed = (id) => roundNames.filter((n) => (read(path.join(root, n, "lines.json"), []) ?? []).some((x) => x.id === id)).length;

const rows = [];
let validPasses = 0, totalPasses = 0;
for (const l of lines) {
  const sp = l.kind === "dialogue" ? l.speaker : "narrator";
  const sentences = (l.text.match(/[.?!…]/g) || []).length;
  const judgments = {}, cJ = [];
  for (const run of runs) for (const P of run.P) {
    const rs = P.filter((x) => x.line === l.id && (x.rubric ?? "v1") === RUBRIC);
    if (!rs.length) continue;
    totalPasses += 1;
    const d = rs.find((x) => x.variant === "DECOY");
    if (!d || d.voice > 4 || cer(d.transcript, l.text) <= 0.5) continue;
    validPasses += 1;
    for (const x of rs) {
      if (cer(x.transcript, l.text) > 0.15) continue;
      if (x.variant === "C") cJ.push(x);
      else if (/^B\d$/.test(x.variant)) (judgments[`${run.name}|${x.variant.slice(1)}`] ??= []).push(x);
    }
  }
  const thr = baseline[sp]?.threshold ?? PROVISIONAL_SIM;
  const takes = [];
  for (const run of runs) for (const m of run.M.filter((x) => x.id.startsWith(`B|${l.id}|t`))) {
    const t = Number(m.id.split("|")[2].slice(1)), s = run.S.find((x) => x.id === m.id), why = [];
    if (!s) why.push("no_sanity");
    const pron = m.spcer ?? m.pcer ?? m.cer;
    if (pron > GATES.spcer) why.push(`pron ${pron}`);
    if (s && s.spk_sim < thr) why.push(`voice ${s.spk_sim}<${thr}`);
    if (m.max_gap_s > GATES.gap || (sentences <= 1 && m.max_gap_s > GATES.gapSingle)) why.push(`gap ${m.max_gap_s}`);
    if (m.chars_per_sec < GATES.cps) why.push(`slow ${m.chars_per_sec}`);
    if (m.clip_frames > 0) why.push("clip");
    if (m.seconds > GATES.maxSec || m.seconds < GATES.minSec) why.push(`length ${m.seconds}`);
    if (excluded.has(`${run.name}|${l.id}|t${t}`)) why.push("user_excluded");
    const J = judgments[`${run.name}|${t}`] ?? [];
    const mood = mean(J, "mood"), voice = mean(J, "voice"), natural = mean(J, "natural");
    const machineOk = !why.length;
    const isBad = (x) => x.mood_level <= 1 || x.voice_level <= 1 || (x.flags ?? []).some((f) => BAD_FLAGS.includes(f));
    const nBad = J.filter(isBad).length;
    const vetoed = machineOk && J.length >= 2 && nBad === J.length;                       // bad in every valid pass (at least two)
    const pending = machineOk && (J.length === 0 || (J.length === 1 && nBad === 1));      // needs (another) pass before it can be used
    const survives = machineOk && !vetoed && !pending;
    // machine quality, lower is better: pronunciation, long pauses, slowness, speaker similarity; agy mood only as a small tie-breaker
    const pen = pron * 10 + (m.max_gap_s ?? 0) * 0.5 + Math.max(0, 4.5 - (m.chars_per_sec ?? 4.5)) * 0.2 - ((s?.spk_sim ?? thr) - thr) * 2 - (J.length ? mood / 20 : 0);
    const meetsTarget = J.length >= 2 && mood >= FLOOR.mood && voice >= FLOOR.voice && natural >= FLOOR.natural;
    takes.push({ run: run.name, take: t, file: m.file, machine_ok: machineOk, why, n: J.length, n_bad: nBad, mood, voice, natural, score: -pen, accepted: survives, vetoed, pending, meets_target: meetsTarget, issues: J.map((x) => x.issue).filter((x) => x && x !== "없음"), spcer: pron, cer: m.cer, asr: m.asr, sim: s?.spk_sim ?? null, seconds: m.seconds });
  }
  const c = { n: cJ.length, mood: mean(cJ, "mood"), voice: mean(cJ, "voice"), natural: mean(cJ, "natural") };
  const survivors = takes.filter((t) => t.accepted).sort((a, b) => b.score - a.score);
  const machineOkTakes = takes.filter((t) => t.machine_ok);
  let status, pick = null;
  if (survivors.length) {
    status = "accepted"; pick = survivors[0];
    // optional protection of a good current take (off by default: margin 99): current meets the fallback bar and beats the pick's mood by margin
    const currentOk = c.n > 0 && c.mood >= FALLBACK.mood && c.voice >= FALLBACK.voice && c.natural >= FALLBACK.natural;
    if (currentOk && pick.n > 0 && c.mood - pick.mood >= CURRENT_BETTER_MARGIN) { status = "current_better"; pick = null; }
  }
  else if (takes.some((t) => t.pending) && process.env.P1_UNJUDGED_OK === "1") {
    // stuck case only (the judge could not answer for this line after repeated sweeps, e.g. content-filter blocks): agy can only veto,
    // so a machine-OK take is used on machine quality alone and the row says so
    status = "accepted_unjudged"; pick = takes.filter((t) => t.machine_ok && t.n === 0).sort((a, b) => b.score - a.score)[0] ?? takes.filter((t) => t.pending).sort((a, b) => b.score - a.score)[0];
  }
  else if (takes.some((t) => t.pending) && !unjudgedAsRetake) status = "unjudged";
  else if (roundsUsed(l.id) < (flags[l.id] ? MAX_ROUNDS + 3 : MAX_ROUNDS)) status = "retake"; // user-flagged lines get 3 extra rounds
  else {
    // budget spent and no survivor: best machine-OK take that is not worse than the current one, else keep the current recording
    const best = machineOkTakes.sort((a, b) => b.score - a.score)[0];
    if (best && (c.mood == null || best.mood == null || best.mood >= c.mood)) { status = "fallback_not_worse"; pick = best; } else status = "keep_current";
  }
  rows.push({ id: l.id, speaker: sp, tone: l.tone, text: l.text, status, pick: pick ? { run: pick.run, take: pick.take, file: pick.file, mood: pick.mood, voice: pick.voice, natural: pick.natural, issues: pick.issues } : null, current: c, baseline_threshold: thr, baseline_provisional: baseline[sp] == null, takes, flag: flags[l.id] ?? null });
}
const counts = {};
for (const r of rows) counts[r.status] = (counts[r.status] ?? 0) + 1;
const bySpeaker = {};
for (const r of rows) { const b = (bySpeaker[r.speaker] ??= { lines: 0, accepted: 0, keep_current: 0 }); b.lines += 1; if (r.status === "accepted") b.accepted += 1; if (r.status === "keep_current") b.keep_current += 1; }
const avg = (sel, k) => { const v = rows.map(sel).filter((x) => x && x[k] != null).map((x) => x[k]); return v.length ? Number((v.reduce((a, b) => a + b, 0) / v.length).toFixed(2)) : null; };
const summary = { root, lines: rows.length, counts, completed_rounds: completedRounds, next_round: nextRound, agy_valid_passes: `${validPasses}/${totalPasses}`,
  picked_avg: { mood: avg((r) => r.pick, "mood"), voice: avg((r) => r.pick, "voice"), natural: avg((r) => r.pick, "natural") }, current_avg: { mood: avg((r) => r.current, "mood"), voice: avg((r) => r.current, "voice"), natural: avg((r) => r.current, "natural") },
  by_speaker: bySpeaker, provisional_baseline_speakers: [...new Set(rows.filter((r) => r.baseline_provisional).map((r) => r.speaker))], floors: FLOOR, fallback_floors: FALLBACK, thresholds: TH, gates: GATES, picked_meets_target: rows.filter((r) => r.pick && r.takes.find((t) => t.run === r.pick.run && t.take === r.pick.take)?.meets_target).length, vetoed_takes: rows.reduce((n, r) => n + r.takes.filter((t) => t.vetoed).length, 0), pending_takes: rows.reduce((n, r) => n + r.takes.filter((t) => t.pending).length, 0) };
fs.writeFileSync(path.join(root, "decision.json"), JSON.stringify({ summary, rows }, null, 1));
const machineOk = {};
for (const r of rows) for (const t of r.takes) if (t.machine_ok) (machineOk[`${t.run}|${r.id}`] ??= []).push(t.take);
fs.writeFileSync(path.join(root, "machine-ok.json"), JSON.stringify(machineOk));
fs.writeFileSync(path.join(root, "retake-lines.json"), JSON.stringify(lines.filter((l) => rows.find((r) => r.id === l.id)?.status === "retake"), null, 1));
fs.writeFileSync(path.join(root, "summary.json"), JSON.stringify(summary, null, 1));
console.log(JSON.stringify(summary));
