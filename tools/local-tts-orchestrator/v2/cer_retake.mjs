// Machine-only retake gate: lines whose latest Whisper CER exceeds the threshold are regenerated (3 takes, generator keeps
// its lowest-CER take); the new take replaces the old one only if its CER is lower, otherwise the old file is restored.
//   node cer_retake.mjs <out_root> <CHxx> <narration|dialogue> <round> [threshold=0.1] [generator.py]
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const D = path.dirname(fileURLToPath(import.meta.url));
const [outRoot, CH, KIND, roundArg, thrArg, genArg] = process.argv.slice(2);
const ROUND = Number(roundArg), THR = Number(thrArg ?? 0.1);
const OUT = `${outRoot}/${CH}`;
const DIR = "F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator/directions-v2/directions-p1-754.json";
const CPY = "F:/DonggriPlatform_Asset/tools/voice/CosyVoice3-P1-v1/venv/Scripts/python.exe";
const GEN = genArg ?? (KIND === "dialogue" ? "dialogue_whole_cosy_zeroshot.py" : "narration_whole_cosy_clone.py");
const ledgerPath = `${OUT}/${KIND === "dialogue" ? "dialogue-results.jsonl" : "narration-cosyclone.jsonl"}`;
const latest = () => { const m = new Map(); for (const l of fs.readFileSync(ledgerPath, "utf8").trim().split("\n")) { const r = JSON.parse(l); m.set(r.id, r); } return m; };
const before = latest();
// P1_RETAKE_IDS=<json file with {"ids":[...]}>: retake exactly these lines (e.g. chosen by the phonetic scorer) instead of the CER threshold.
const forced = process.env.P1_RETAKE_IDS ? new Set(JSON.parse(fs.readFileSync(process.env.P1_RETAKE_IDS, "utf8")).ids) : null;
const ids = [...before.values()].filter((r) => (forced ? forced.has(r.id) : r.cer > THR)).map((r) => r.id);
console.log(`[CER-RETAKE] ${CH} ${KIND} r${ROUND}: ${ids.length} lines with cer > ${THR}`);
if (!ids.length) { console.log("[CER-RETAKE-DONE] nothing"); process.exit(0); }
const retakeFile = `${OUT}/cer-retake-${KIND}-r${ROUND}.json`;
fs.writeFileSync(retakeFile, JSON.stringify({ ids, round: ROUND }));
// Watchdog: CosyVoice occasionally hangs inside one synthesis (CH04 2026-10-10: 70 min on one line). If no file under
// lines/ changes for STALL_MS the generator is killed; after 2 stalls the still-missing lines are given up (old take restored).
const STALL_MS = 8 * 60 * 1000;
const newestMtime = () => Math.max(0, ...fs.readdirSync(`${OUT}/lines`).map((f) => fs.statSync(`${OUT}/lines/${f}`).mtimeMs));
function runOnce() {
  return new Promise((resolve) => {
    const child = spawn(CPY, ["-u", path.join(D, GEN), DIR, OUT, CH, process.env.P1_RETAKE_TAKES ?? "3", retakeFile], { env: { ...process.env, PYTHONUTF8: "1" } });
    let out = ""; child.stdout.on("data", (b) => { out += b; }); child.stderr.on("data", (b) => { out += b; });
    let last = Date.now(), lastM = newestMtime(), stalled = false;
    const t = setInterval(() => { const m = newestMtime(); if (m > lastM) { lastM = m; last = Date.now(); } if (Date.now() - last > STALL_MS) { stalled = true; clearInterval(t); spawnSync("taskkill", ["/F", "/T", "/PID", String(child.pid)]); } }, 15000);
    child.on("close", (code) => { clearInterval(t); fs.appendFileSync(`${OUT}/cer-retake-${KIND}.log`, `${out}
[RUN] exit=${code}${stalled ? " (stalled, killed)" : ""}
`); resolve({ ok: /\[DONE\]\s*$/u.test(out.trimEnd()), stalled }); });
  });
}
let ok = false, stalls = 0;
for (let i = 0; i < 6 && !ok; i += 1) { const r = await runOnce(); ok = r.ok; if (r.stalled) stalls += 1; if (stalls >= 2) break; }
if (!ok) {
  // give up on whatever is still missing: restore the retired take so the set stays complete
  let gaveUp = 0;
  for (const id of ids) { const cur = `${OUT}/lines/${id}.wav`, old = `${OUT}/retired/${id}.r${ROUND}.wav`; if (!fs.existsSync(cur) && fs.existsSync(old)) { fs.renameSync(old, cur); gaveUp += 1; } }
  console.log(`[CER-RETAKE] generator did not finish (stalls ${stalls}); restored ${gaveUp} untouched lines`);
}

const after = latest();
let improved = 0, restored = 0;
for (const id of ids) {
  const o = before.get(id), n = after.get(id);
  const old = `${OUT}/retired/${id}.r${ROUND}.wav`;
  if (n && n.round === ROUND && (forced ? n.cer <= o.cer : n.cer < o.cer)) { improved += 1; continue; }
  if (fs.existsSync(old)) { if (fs.existsSync(`${OUT}/lines/${id}.wav`)) fs.renameSync(`${OUT}/lines/${id}.wav`, `${OUT}/retired/${id}.r${ROUND}.lost.wav`); fs.renameSync(old, `${OUT}/lines/${id}.wav`); restored += 1;
    fs.appendFileSync(ledgerPath, JSON.stringify({ ...o, restored_after_round: ROUND }) + "\n"); }
}
const fin = latest(); const v = [...fin.values()];
console.log(`[CER-RETAKE-DONE] ${CH} ${KIND} r${ROUND}: improved ${improved}, restored ${restored}, still > ${THR}: ${v.filter((r) => r.cer > THR).length}, mean cer ${(v.reduce((s, r) => s + r.cer, 0) / v.length).toFixed(3)}`);
