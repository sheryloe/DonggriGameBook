// Leading / trailing silence of every cue in F:/temp/voice_metrics_all.json, decoded with Chromium's decodeAudioData (same decoder the game uses).
// Files come from public/generated/audio/tts/P1 (served by a throwaway localhost static server, killed at the end). id CH01.<block>.L<n> -> CH01/<block>_L<n+1>.mp3.
// Threshold: |sample| < 0.01 (-40 dBFS) counts as silence. Usage: node probe_voice_tail.mjs <outJson>
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
const outJson = process.argv[2] ?? "F:/temp/rescore-r153/voice_tail.json";
const ROOT = "G:/Donggri_DevDrive/repos/DonggrolGameBook/public/generated/audio/tts/P1";
const metrics = JSON.parse(fs.readFileSync("F:/temp/voice_metrics_all.json", "utf8"));
const server = http.createServer((req, res) => {
  const p = path.join(path.resolve(ROOT), decodeURIComponent(req.url.split("?")[0]));
  if (req.url === "/" ) { res.writeHead(200, { "content-type": "text/html" }); res.end("<html><body>x</body></html>"); return; }
  if (!p.startsWith(path.resolve(ROOT)) || !fs.existsSync(p)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "content-type": "audio/mpeg", "access-control-allow-origin": "*" }); fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const port = server.address().port;
const items = metrics.map((m) => { const mm = /^(CH\d\d)\.(.+)\.L(\d+)$/.exec(m.id); return { id: m.id, speaker: m.speaker, kind: m.kind, rel: mm ? `${mm[1]}/${mm[2]}_L${Number(mm[3]) + 1}.mp3` : null }; });
const browser = await chromium.launch({ headless: true });
const page = await (await browser.newContext()).newPage();
await page.goto(`http://127.0.0.1:${port}/`);
const results = [];
const BATCH = 40;
for (let i = 0; i < items.length; i += BATCH) {
  const part = items.slice(i, i + BATCH);
  const r = await page.evaluate(async (part) => {
    const ctx = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 44100, 44100);
    const out = [];
    for (const it of part) {
      if (!it.rel) { out.push({ id: it.id, err: "noid" }); continue; }
      try {
        const buf = await (await fetch("/" + it.rel)).arrayBuffer();
        const a = await ctx.decodeAudioData(buf);
        const d = a.getChannelData(0), sr = a.sampleRate, th = 0.01;
        let s = 0; while (s < d.length && Math.abs(d[s]) < th) s++;
        let e = d.length - 1; while (e > 0 && Math.abs(d[e]) < th) e--;
        out.push({ id: it.id, dur: +a.duration.toFixed(3), lead: +(s / sr).toFixed(3), tail: +((d.length - 1 - e) / sr).toFixed(3) });
      } catch (err) { out.push({ id: it.id, err: String(err).slice(0, 80) }); }
    }
    return out;
  }, part);
  for (const x of r) results.push({ ...items.find((q) => q.id === x.id), ...x });
}
fs.writeFileSync(outJson, JSON.stringify(results));
const ok = results.filter((x) => !x.err);
const over = (k, t) => ok.filter((x) => x[k] > t);
console.log(JSON.stringify({ total: results.length, ok: ok.length, err: results.length - ok.length, tailGt1: over("tail", 1.0).length, tailMax: Math.max(...ok.map((x) => x.tail)), leadGt1: over("lead", 1.0).length, leadMax: Math.max(...ok.map((x) => x.lead)), tailGt1ByKind: Object.fromEntries(["narration", "dialogue", "system", "prologue"].map((k) => [k, ok.filter((x) => x.kind === k && x.tail > 1.0).length])) }));
await browser.close(); server.close();
