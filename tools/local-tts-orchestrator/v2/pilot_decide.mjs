// Combine machine gates (b-metrics/b-sanity) with agy listening passes (judge-pass1/2) and pick, per line, the B take
// that beats the current production take, else keep current.
//   node pilot_decide.mjs <exp_dir>
// Gates calibrated 2026-10-14 against current production CH01 (C): max gap <= 1.3 s (single-sentence lines <= 0.8 s),
// >= 3.0 chars/s, spcer <= 0.15, speaker similarity >= current min - 0.05 per speaker, no clipped samples.
// agy pass is valid only when its decoy got voice <= 4 and a transcript unlike this line; a clip's transcript must have CER <= 0.15.
import fs from "node:fs";
const X = process.argv[2];
const read = (f) => (fs.existsSync(`${X}/${f}`) ? JSON.parse(fs.readFileSync(`${X}/${f}`, "utf8")) : []);
const lines = read("lines.json"), M = read("b-metrics.json"), S = read("b-sanity.json");
const MIN = { narrator: 0.7, npc_yoon_haein: 0.74, npc_oh_taesik: 0.57, npc_han_yeji: 0.81 };
const norm = (s) => String(s).replace(/[^가-힣0-9]/g, "");
const ed = (a, b) => { const d = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } } return d[b.length]; };
const cer = (h, r) => ed(norm(h), norm(r)) / Math.max(1, norm(r).length);
const passes = [read("judge-pass1.json"), read("judge-pass2.json")];
const rows = [];
let validPasses = 0, totalPasses = 0;
for (const l of lines) {
  const sp = l.kind === "dialogue" ? l.speaker : "narrator";
  const sentences = (l.text.match(/[.?!…]/g) || []).length;
  const agy = { C: [] }; for (let t = 1; t <= 6; t++) agy[`B${t}`] = [];
  for (const P of passes) {
    const rs = P.filter((r) => r.line === l.id);
    if (!rs.length) continue;
    totalPasses += 1;
    const d = rs.find((r) => r.variant === "DECOY");
    if (!d || d.voice > 4 || cer(d.transcript, l.text) <= 0.5) continue;
    validPasses += 1;
    for (const r of rs) if (agy[r.variant] && cer(r.transcript, l.text) <= 0.15) agy[r.variant].push(r);
  }
  const mean = (a, k) => (a.length ? a.reduce((s, r) => s + r[k], 0) / a.length : null);
  const takes = [1, 2, 3, 4, 5, 6].filter((t) => M.some((x) => x.id === `B|${l.id}|t${t}`)).map((t) => {
    const id = `B|${l.id}|t${t}`, m = M.find((x) => x.id === id), s = S.find((x) => x.id === id);
    if (!m || !s) return { t, ok: false, why: ["missing"] };
    const why = [];
    if ((m.spcer ?? m.cer) > 0.15) why.push(`pron ${m.spcer}`);
    if (s.spk_sim < MIN[sp]) why.push(`voice ${s.spk_sim}`);
    if (m.max_gap_s > 1.3 || (sentences <= 1 && m.max_gap_s > 0.8)) why.push(`gap ${m.max_gap_s}`);
    if (m.chars_per_sec < 3.0) why.push(`slow ${m.chars_per_sec}`);
    if (m.clip_frames > 0) why.push("clip");
    const a = agy[`B${t}`];
    return { t, ok: !why.length, why, mood: mean(a, "mood"), voice: mean(a, "voice"), natural: mean(a, "natural"), n: a.length, spcer: m.spcer, sim: s.spk_sim };
  });
  const c = { mood: mean(agy.C, "mood"), voice: mean(agy.C, "voice"), natural: mean(agy.C, "natural"), n: agy.C.length };
  const score = (x) => (x.mood ?? 0) + 0.5 * (x.natural ?? 0) + 0.5 * (x.voice ?? 0);
  const cand = takes.filter((x) => x.ok && x.n > 0).sort((p, q) => score(q) - score(p))[0];
  const pick = cand && c.n > 0 && score(cand) > score(c) ? `B${cand.t}` : cand && c.n === 0 ? `B${cand.t}?` : "C";
  rows.push({ id: l.id, tone: l.tone, speaker: sp, pick, c, takes });
}
const count = (p) => rows.filter((r) => r.pick === p || (p === "B" && r.pick.startsWith("B") && !r.pick.endsWith("?"))).length;
const out = { agy_valid_passes: `${validPasses}/${totalPasses}`, lines: rows.length, pick_B: count("B"), keep_C: count("C"), unjudged_B: rows.filter((r) => r.pick.endsWith("?")).length, machine_fail_both: rows.filter((r) => r.takes.every((x) => !x.ok)).length, rows };
fs.writeFileSync(`${X}/decision.json`, JSON.stringify(out, null, 1));
const avg = (k, sel) => { const v = rows.map(sel).filter((x) => x && x[k] != null).map((x) => x[k]); return v.length ? (v.reduce((a, b) => a + b, 0) / v.length).toFixed(2) : "-"; };
console.log(JSON.stringify({ ...out, rows: undefined }));
console.log("agy C   mood", avg("mood", (r) => r.c), "voice", avg("voice", (r) => r.c), "natural", avg("natural", (r) => r.c));
console.log("agy B*  mood", avg("mood", (r) => r.takes.find((t) => `B${t.t}` === r.pick.replace("?", "")) ?? null), "(chosen takes)");
console.log("agy Ball mood", avg("mood", (r) => r.takes[0]), "/", avg("mood", (r) => r.takes[1]), "natural", avg("natural", (r) => r.takes[0]), "/", avg("natural", (r) => r.takes[1]));
