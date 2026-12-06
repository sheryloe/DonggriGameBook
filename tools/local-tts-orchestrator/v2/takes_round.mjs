// Phonetic take round (no in-process ASR): generate N takes per weak line in a watchdogged CosyVoice process, measure
// every take in separate processes (Whisper + G2P), keep the best take only if it beats the current file.
//   node takes_round.mjs <round> [threshold=0.10] [takes=6]
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const D = path.dirname(fileURLToPath(import.meta.url));
const [roundArg, thrArg, takesArg] = process.argv.slice(2);
const ROUND = Number(roundArg), THR = Number(thrArg ?? 0.10), TAKES = takesArg ?? "6";
const R = "F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator", S = `${R}/scorecard-r128`, T = `${R}/takes-r${ROUND}`;
const CP = "F:/DonggriPlatform_Asset/tools/voice/CosyVoice3-P1-v1/venv/Scripts/python.exe", SP = "F:/DonggriPlatform_Asset/tools/voice/Supertonic3-Audition-v1/.venv/Scripts/python.exe";
fs.mkdirSync(T, { recursive: true });
const metrics = JSON.parse(fs.readFileSync(`${S}/metrics.json`, "utf8"));
// P1_TAKE_IDS=<json {"ids":[...]}>: regenerate exactly these lines (e.g. a voice change); with P1_FORCE_REPLACE=1 the best
// take replaces the current file whenever its phonetic CER is within max(current, THR) (the voice itself is meant to change).
const forcedIds = process.env.P1_TAKE_IDS ? new Set(JSON.parse(fs.readFileSync(process.env.P1_TAKE_IDS, "utf8")).ids) : null;
const FORCE = process.env.P1_FORCE_REPLACE === "1";
const weak = metrics.filter((m) => (forcedIds ? forcedIds.has(m.id) : m.spcer > THR));
fs.writeFileSync(`${T}/ids.json`, JSON.stringify({ ids: weak.map((m) => m.id) }));
console.log(`[ROUND ${ROUND}] ${weak.length} lines with spcer > ${THR}`);
const STALL_MS = 6 * 60 * 1000;
const newest = () => Math.max(0, ...fs.readdirSync(T).map((f) => fs.statSync(`${T}/${f}`).mtimeMs));
const runOnce = () => new Promise((resolve) => {
  const child = spawn(CP, ["-u", path.join(D, "gen_takes.py"), `${T}/ids.json`, T, TAKES, String(990000 + ROUND * 1000)], { env: { ...process.env, PYTHONUTF8: "1" } });
  let out = ""; child.stdout.on("data", (b) => { out += b; }); child.stderr.on("data", (b) => { out += b; });
  let last = Date.now(), lastM = newest(), stalled = false;
  const t = setInterval(() => { const m = newest(); if (m > lastM) { lastM = m; last = Date.now(); } if (Date.now() - last > STALL_MS) { stalled = true; clearInterval(t); spawnSync("taskkill", ["/F", "/T", "/PID", String(child.pid)]); } }, 15000);
  child.on("close", (code) => { clearInterval(t); fs.appendFileSync(`${T}/gen.log`, `${out}\n[RUN] exit=${code}${stalled ? " (stalled, killed)" : ""}\n`); resolve(/\[DONE\]\s*$/u.test(out.trimEnd())); });
});
let done = false;
for (let i = 0; i < 15 && !done; i += 1) done = await runOnce();
const takes = fs.readdirSync(T).filter((f) => /\.t\d+\.wav$/u.test(f));
console.log(`[GEN] done=${done} takes=${takes.length}`);
const text = Object.fromEntries(JSON.parse(fs.readFileSync(`${S}/items.json`, "utf8")).map((i) => [i.id, i]));
const items = takes.map((f) => { const id = f.replace(/\.t\d+\.wav$/u, ""); return { id: f.replace(/\.wav$/u, ""), file: `${T}/${f}`, text: text[id].text }; });
fs.writeFileSync(`${T}/items.json`, JSON.stringify(items, null, 1));
spawnSync(CP, ["-u", path.join(D, "prosody_metrics.py"), `${T}/items.json`, `${T}/metrics.json`], { env: { ...process.env, PYTHONUTF8: "1" }, stdio: "ignore", timeout: 3 * 3600 * 1000 });
spawnSync(SP, [path.join(D, "phonetic_rescore.py"), `${T}/metrics.json`], { env: { ...process.env, PYTHONUTF8: "1" }, stdio: "ignore" });
const tm = JSON.parse(fs.readFileSync(`${T}/metrics.json`, "utf8"));
let replaced = 0;
const decisions = [];
for (const m of weak) {
  const cands = tm.filter((x) => x.id.startsWith(`${m.id}.t`)).sort((a, b) => a.spcer - b.spcer || a.cer - b.cer);
  const best = cands[0];
  const better = best && (FORCE ? best.spcer <= Math.max(m.spcer, THR) : (best.spcer < m.spcer || (best.spcer === m.spcer && best.cer < m.cer)));
  decisions.push({ id: m.id, before: { spcer: m.spcer, cer: m.cer }, best: best ? { take: best.id.split(".t").pop(), spcer: best.spcer, cer: best.cer } : null, replaced: Boolean(better) });
  if (!better) continue;
  const dest = text[m.id].file, dir = path.dirname(dest);
  const retired = path.join(path.dirname(dir), "retired"); fs.mkdirSync(retired, { recursive: true });
  fs.copyFileSync(dest, path.join(retired, `${m.id}.pre-phonetic-r${ROUND}.wav`));
  fs.copyFileSync(best.file, dest);
  const ledger = text[m.id].kind === "dialogue" ? "dialogue-results.jsonl" : "narration-cosyclone.jsonl";
  const lp = path.join(path.dirname(dir), ledger);
  const lines = fs.readFileSync(lp, "utf8").trim().split("\n").map((l) => JSON.parse(l)).filter((r) => r.id === m.id);
  if (lines.length) fs.appendFileSync(lp, JSON.stringify({ ...lines[lines.length - 1], cer: best.cer, asr: best.asr, take: `p${best.id.split(".t").pop()}`, round: ROUND, phonetic_cer: best.spcer, ...(text[m.id].kind === "dialogue" && process.env.P1_NPC_REFS ? { engine: `cosyvoice3-zeroshot-${path.basename(process.env.P1_NPC_REFS, ".json")}` } : {}) }) + "\n");
  const i = metrics.findIndex((x) => x.id === m.id);
  metrics[i] = { ...best, id: m.id, file: dest };
  replaced += 1;
}
fs.writeFileSync(`${S}/metrics.json`, JSON.stringify(metrics, null, 1));
fs.writeFileSync(`${T}/decisions.json`, JSON.stringify(decisions, null, 1));
const v = metrics.map((x) => x.spcer);
console.log(JSON.stringify({ round: ROUND, weak: weak.length, replaced, mean_spcer: +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(4), gt010: v.filter((x) => x > 0.10).length, gt015: v.filter((x) => x > 0.15).length }));
