// Listening judge: asks Gemini (via agy CLI, audio-capable) to transcribe and rate Korean TTS clips for naturalness.
//   node gemini_judge.mjs <items.json> <out.json> [batch=6]
// items.json: [{id, file, text}] ; out.json: [{id, file, text, transcript, naturalness(1-10), issue}]
// Resumable: ids already in out.json are skipped. Batches several clips per call to save quota.
import { execFileSync } from "node:child_process";
import fs from "node:fs";

const [itemsPath, outPath, batchArg] = process.argv.slice(2);
const batch = Number(batchArg ?? 6);
const items = JSON.parse(fs.readFileSync(itemsPath, "utf8"));
const done = fs.existsSync(outPath) ? JSON.parse(fs.readFileSync(outPath, "utf8")) : [];
const doneIds = new Set(done.map((r) => r.id));
const todo = items.filter((i) => !doneIds.has(i.id));
console.log(`[JUDGE] ${todo.length} to judge of ${items.length}`);
for (let i = 0; i < todo.length; i += batch) {
  const group = todo.slice(i, i + batch);
  const list = group.map((g, k) => `${k + 1}. id=${g.id}\n   file: ${g.file}\n   script: ${g.text}`).join("\n");
  const prompt = `You are a native Korean listener judging text-to-speech clips for a serious post-apocalypse story game. Listen to EACH audio file below (they are local Korean speech wav/mp3 files; open and listen to every one). For each clip return: the Korean transcript you hear, a naturalness score 1-10 (10 = indistinguishable from a trained Korean voice actor; 5 = clearly synthetic but acceptable; 2 = robotic/foreign-accented/garbled), and one short Korean sentence naming the main problem (억양 평탄, 외국인 발음, 끊김, 단어 뭉개짐, 속도, 호흡 없음, 감정 불일치 등) or "없음". Judge pronunciation accuracy against the script too: deduct heavily if words are wrong or missing.
Reply with ONLY a JSON array, no prose, one object per clip in the given order: [{"id":"...","transcript":"...","naturalness":7,"issue":"..."}]
Clips:\n${list}`;
  const promptFile = `${outPath}.prompt.txt`;
  fs.writeFileSync(promptFile, prompt);
  let text = "";
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      text = execFileSync("agy", ["--model", "gemini-3.1-pro-high", "--mode", "plan", "--sandbox", `--print=${prompt}`], { encoding: "utf8", timeout: 600_000, maxBuffer: 8e6 });
      break;
    } catch (error) {
      text = String(error.stdout ?? "") + String(error.stderr ?? "");
      if (attempt === 2) console.log(`[JUDGE] call failed: ${text.slice(0, 200)}`);
    }
  }
  const m = text.match(/\[\s*\{[\s\S]*\}\s*\]/);
  if (!m) { console.log(`[JUDGE] no JSON for batch ${i / batch + 1}: ${text.slice(0, 160).replace(/\n/g, " ")}`); continue; }
  let parsed;
  try { parsed = JSON.parse(m[0]); } catch { console.log(`[JUDGE] bad JSON for batch ${i / batch + 1}`); continue; }
  for (const r of parsed) {
    const src = group.find((g) => g.id === r.id) ?? group[parsed.indexOf(r)];
    if (!src) continue;
    done.push({ id: src.id, file: src.file, text: src.text, transcript: r.transcript ?? "", naturalness: Number(r.naturalness), issue: r.issue ?? "" });
  }
  fs.writeFileSync(outPath, JSON.stringify(done, null, 1));
  console.log(`[JUDGE] ${Math.min(i + batch, todo.length)}/${todo.length} judged`);
}
console.log("[JUDGE-DONE]");
