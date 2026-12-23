// Per-line machine scorecard for a promotion candidate set (no listening model). Writes items for prosody_metrics.py
// (--items) or evaluates its output against the gates (--score) and lists failures.
//   node voice_scorecard.mjs --items <out_items.json>      (B narration/system from production-v4b + dialogue from production-v4)
//   node voice_scorecard.mjs --score <metrics.json> <scorecard_out.json>
import fs from "node:fs";
const R = "F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator";
const GATES = { cer_max: 0.15, cps_min: 2.5, cps_max: 8.0, f0_std_min: 0.8, max_gap_s: 1.5, clip_frames_max: 0, len_slack_s: 1.2, len_per_char_s: 0.36 };
const norm = (t) => t.replace(/[^0-9A-Za-z가-힣]/gu, "");
if (process.argv[2] === "--items") {
  const d = JSON.parse(fs.readFileSync(`${R}/directions-v2/directions-p1-754.json`, "utf8"));
  const ov = JSON.parse(fs.readFileSync(new URL("./tts-text-overrides.json", import.meta.url), "utf8")).overrides;
  const items = d.map((r) => ({ id: r.id, kind: r.kind, file: `${R}/${r.kind === "dialogue" ? "production-v4" : "production-v4b"}/${r.chapter}/lines/${r.id}.wav`, text: ov[r.id]?.tts ?? r.text }));
  const missing = items.filter((i) => !fs.existsSync(i.file));
  if (missing.length) throw new Error(`missing_files:${missing.length}:${missing.slice(0, 3).map((m) => m.id)}`);
  fs.writeFileSync(process.argv[3], JSON.stringify(items, null, 1)); console.log(`[ITEMS] ${items.length}`);
} else if (process.argv[2] === "--score") {
  const rows = JSON.parse(fs.readFileSync(process.argv[3], "utf8"));
  const out = rows.map((r) => {
    const chars = norm(r.text).length; const reasons = [];
    if (r.cer > GATES.cer_max) reasons.push(`cer ${r.cer}`);
    if (r.chars_per_sec < GATES.cps_min || r.chars_per_sec > GATES.cps_max) reasons.push(`cps ${r.chars_per_sec}`);
    if (r.seconds > GATES.len_slack_s + GATES.len_per_char_s * chars) reasons.push(`too_long ${r.seconds}s/${chars}c`);
    if (r.f0_std_st < GATES.f0_std_min) reasons.push(`monotone ${r.f0_std_st}st`);
    if ((r.max_gap_s ?? 0) > GATES.max_gap_s) reasons.push(`gap ${r.max_gap_s}s`);
    if ((r.clip_frames ?? 0) > GATES.clip_frames_max) reasons.push(`clip ${r.clip_frames}`);
    return { id: r.id, pass: reasons.length === 0, reasons, cer: r.cer, seconds: r.seconds, f0_std_st: r.f0_std_st, asr: r.asr, text: r.text };
  });
  const pass = out.filter((o) => o.pass).length; const fails = out.filter((o) => !o.pass);
  const byReason = {}; for (const f of fails) for (const rs of f.reasons) byReason[rs.split(" ")[0]] = (byReason[rs.split(" ")[0]] || 0) + 1;
  const mean = (k) => (rows.reduce((s, r) => s + (r[k] ?? 0), 0) / rows.length).toFixed(3);
  const summary = { schema: "donggrol.p1_voice_machine_scorecard.v1", generated_at: new Date().toISOString(), gates: GATES, lines: rows.length, pass, fail: fails.length, pass_rate: Number((pass / rows.length).toFixed(4)), fail_by_reason: byReason, mean_cer: Number(mean("cer")), mean_f0_std_st: Number(mean("f0_std_st")), mean_chars_per_sec: Number(mean("chars_per_sec")), failures: fails };
  fs.writeFileSync(process.argv[4], JSON.stringify(summary, null, 1));
  console.log(JSON.stringify({ lines: rows.length, pass, fail: fails.length, pass_rate: summary.pass_rate, fail_by_reason: byReason, mean_cer: summary.mean_cer, mean_f0_std_st: summary.mean_f0_std_st }));
}
