// Is agy usable right now?  node agy_probe.mjs [--force]
// Prints "ok" | "quota (resets <time>)" | "down <reason>". Exit 0 ok | 7 quota | 8 down. Result cached in
// F:/.../tts-orchestrator/agy-status.json: a quota answer is trusted for up to 20 minutes, an ok answer for 10 minutes,
// so the runner can ask often without spending requests (a quota answer: 20 min at most, see below). A probe is one tiny request.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
const S = "F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator/agy-status.json";
const now = Date.now();
const prev = (() => { try { return JSON.parse(fs.readFileSync(S, "utf8")); } catch { return null; } })();
const fmt = (ms) => new Date(ms).toLocaleString("ko-KR", { hour12: false });
if (!process.argv.includes("--force") && prev) {
  if (prev.state === "quota" && now < prev.until_ms) { console.log(`quota (resets ${fmt(prev.until_ms)})`); process.exit(7); }
  if (prev.state === "ok" && now - prev.checked_ms < 600_000) { console.log("ok"); process.exit(0); }
}
const r = spawnSync("agy", ["--model", (process.env.P1_JUDGE_MODEL || "gemini-3.8-flash-low"), "--mode", "plan", "--sandbox", "--print=Reply with the single word ok."], { cwd: "F:/temp", encoding: "utf8", timeout: 120_000 });
const text = `${r.stdout ?? ""}${r.stderr ?? ""}`;
const write = (o) => fs.writeFileSync(S, JSON.stringify({ checked_ms: now, checked: fmt(now), ...o }, null, 1));
if (/RESOURCE_EXHAUSTED|quota reached/i.test(text)) {
  const m = text.match(/Resets in (?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?/);
  const wait = m ? ((+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0)) * 1000 : 3_600_000;
  // The printed reset time proved unreliable (2026-10-15: "resets in 115h" at 23:07, working again at 23:09), so a quota answer is
  // only trusted for 20 minutes, never for the printed duration.
  const until = now + Math.min(wait + 120_000, 20 * 60_000);
  write({ state: "quota", until_ms: until, until: fmt(until), text: text.slice(0, 240) });
  console.log(`quota (resets ${fmt(until)})`); process.exit(7);
}
if (r.status === 0 && /\bok\b/i.test(text)) { write({ state: "ok" }); console.log("ok"); process.exit(0); }
write({ state: "down", text: text.slice(0, 240) });
console.log(`down ${text.slice(0, 120).replace(/\s+/g, " ")}`); process.exit(8);
