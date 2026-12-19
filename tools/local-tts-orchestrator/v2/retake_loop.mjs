// P1 voice v4 retake loop: lines Gemini rated below the threshold are regenerated with fresh seeds, re-judged, and the
// better take is kept (loser goes to <out>/retired). Scores persist in <out>/scores-<kind>.json.
//   node retake_loop.mjs <CHxx> <narration|dialogue> <round> [threshold=7] [initial-judge-results.json]
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const D = path.dirname(fileURLToPath(import.meta.url));
const [CH, KIND, roundArg, thrArg, initial] = process.argv.slice(2);
const ROUND = Number(roundArg), THR = Number(thrArg ?? 7);
const ROOT = "F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator";
const OUT = `${ROOT}/${process.env.P1_VOICE_OUT_ROOT ?? "production-v4"}/${CH}`;
const DIR = `${ROOT}/directions-v2/directions-p1-754.json`;
const CPY = "F:/DonggriPlatform_Asset/tools/voice/CosyVoice3-P1-v1/venv/Scripts/python.exe";
const GEN = KIND === "dialogue" ? "dialogue_whole_cosy_zeroshot.py" : "narration_whole_cosy_clone.py";
const scoresPath = `${OUT}/scores-${KIND}.json`;
const scores = fs.existsSync(scoresPath) ? JSON.parse(fs.readFileSync(scoresPath, "utf8")) : {};
if (initial) for (const r of JSON.parse(fs.readFileSync(initial, "utf8"))) {
  const id = r.id.replace(/^v4\|/u, ""); if (/^old\|/u.test(r.id)) continue;
  if (!scores[id] || scores[id].round === undefined) scores[id] = { naturalness: r.naturalness, issue: r.issue, round: 0 };
}
fs.writeFileSync(scoresPath, JSON.stringify(scores, null, 1));
const ids = Object.entries(scores).filter(([, s]) => s.naturalness < THR).map(([id]) => id);
console.log(`[RETAKE] ${CH} ${KIND} round ${ROUND}: ${ids.length} lines below ${THR}`);
if (!ids.length) { console.log("[RETAKE-DONE] nothing to do"); process.exit(0); }
const retakeFile = `${OUT}/retake-${KIND}-r${ROUND}.json`;
fs.writeFileSync(retakeFile, JSON.stringify({ ids, round: ROUND }));
let ok = false;
for (let i = 0; i < 6 && !ok; i += 1) {
  const r = spawnSync(CPY, ["-u", path.join(D, GEN), DIR, OUT, CH, "3", retakeFile], { env: { ...process.env, PYTHONUTF8: "1" }, encoding: "utf8", maxBuffer: 64e6 });
  fs.appendFileSync(`${OUT}/retake-${KIND}.log`, `${r.stdout ?? ""}${r.stderr ?? ""}\n[RUN] exit=${r.status}\n`);
  ok = /\[DONE\]\s*$/u.test((r.stdout ?? "").trimEnd());
}
if (!ok) { console.log("[RETAKE] generator failed repeatedly"); process.exit(1); }
const texts = Object.fromEntries(JSON.parse(fs.readFileSync(DIR, "utf8")).map((r) => [r.id, r.text]));
const ov = JSON.parse(fs.readFileSync(path.join(D, "tts-text-overrides.json"), "utf8")).overrides;
const items = ids.filter((id) => fs.existsSync(`${OUT}/lines/${id}.wav`)).map((id) => ({ id, file: `${OUT}/lines/${id}.wav`, text: ov[id]?.tts ?? texts[id] }));
const itemsFile = `${OUT}/retake-${KIND}-r${ROUND}-items.json`, resFile = `${OUT}/retake-${KIND}-r${ROUND}-results.json`;
fs.writeFileSync(itemsFile, JSON.stringify(items, null, 1));
execFileSync(process.execPath, [path.join(D, "gemini_judge.mjs"), itemsFile, resFile, "6"], { stdio: "inherit" });
const judged = JSON.parse(fs.readFileSync(resFile, "utf8"));
let kept = 0, restored = 0;
fs.mkdirSync(`${OUT}/retired`, { recursive: true });
for (const r of judged) {
  const prev = scores[r.id];
  if (r.naturalness > prev.naturalness) { scores[r.id] = { naturalness: r.naturalness, issue: r.issue, round: ROUND, prev: prev.naturalness }; kept += 1; }
  else {
    const old = `${OUT}/retired/${r.id}.r${ROUND}.wav`;
    if (fs.existsSync(old)) { fs.renameSync(`${OUT}/lines/${r.id}.wav`, `${OUT}/retired/${r.id}.r${ROUND}.lost.wav`); fs.renameSync(old, `${OUT}/lines/${r.id}.wav`); restored += 1; }
    scores[r.id] = { ...prev, retried: ROUND, retryScore: r.naturalness };
  }
}
fs.writeFileSync(scoresPath, JSON.stringify(scores, null, 1));
const all = Object.values(scores).map((s) => s.naturalness);
console.log(`[RETAKE-DONE] round ${ROUND}: improved ${kept}, restored ${restored}, still below ${THR}: ${all.filter((v) => v < THR).length}, mean ${(all.reduce((a, b) => a + b, 0) / all.length).toFixed(2)}`);
