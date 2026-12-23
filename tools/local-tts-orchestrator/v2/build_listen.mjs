// Listening page for one chapter of P1 voice v2: every spoken line in scene order with its audio, text and direction.
//   node build_listen.mjs <directions-p1-754.json> <out_dir> <chapter>
import fs from "node:fs";
import path from "node:path";

const [directionsPath, out, chapter] = process.argv.slice(2);
const rows = JSON.parse(fs.readFileSync(directionsPath, "utf8")).filter((r) => r.chapter === chapter);
const chapterJson = JSON.parse(fs.readFileSync(`G:/Donggri_DevDrive/repos/DonggrolGameBook/private/content/data/chapters/${chapter.toLowerCase()}.json`, "utf8"));
const titles = new Map(chapterJson.events.map((e) => [e.event_id, e.title]));
const readJsonl = (f) => (fs.existsSync(f) ? fs.readFileSync(f, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []);
const dialogue = new Map(readJsonl(path.join(out, "dialogue-results.jsonl")).map((r) => [r.id, r]));
const narr = fs.existsSync(path.join(out, "narration-selection.json")) ? JSON.parse(fs.readFileSync(path.join(out, "narration-selection.json"), "utf8")).picks : {};
const names = { npc_yoon_haein: "윤해인", npc_oh_taesik: "오태식", npc_han_yeji: "한예지", npc_jung_noah: "정노아", npc_seo_jinseo: "서진서", npc_baek_dohyeong: "백도형", npc_ahn_bogyeong: "안보경", npc_ryu_seon: "류세온", npc_han_somyeong: "한소명", npc_kim_ara: "김아라" };
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
let html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${chapter} 음성 청취</title>
<style>body{font:15px/1.6 system-ui,sans-serif;background:#101417;color:#dde;margin:0 auto;padding:16px;max-width:1000px}h2{margin:28px 0 6px;font-size:16px;color:#9cd}.r{display:grid;grid-template-columns:1fr;gap:4px;border-bottom:1px solid #223;padding:8px 0}.m{font-size:12px;color:#8aa}.t{font-size:16px}.d{font-size:12px;color:#998}.q{font-size:12px;color:#c99}audio{width:100%;height:32px}.miss{color:#e77}</style>
<h1>${chapter} 음성 청취 (v2 · 2026-10-03)</h1><p>내레이션·시스템 = 목소리 A(Qwen, 문장 통째 + 줄별 흐름 지시), 대사 = 인물 목소리(CosyVoice3, 문장 통째 + 어조). 어색한 줄은 번호로 알려 주시면 다시 뽑습니다. <button onclick="playAll()">처음부터 이어 듣기</button></p>`;
let lastEvent = null;
rows.forEach((r, i) => {
  if (r.event_id !== lastEvent) { lastEvent = r.event_id; html += `<h2>${esc(titles.get(r.event_id) ?? r.event_id)}</h2>`; }
  const file = path.join(out, "lines", `${r.id}.wav`);
  const qa = r.kind === "dialogue" ? dialogue.get(r.id) : narr[r.id];
  const who = r.kind === "dialogue" ? names[r.speaker] ?? r.speaker : r.kind === "system" ? "시스템" : "내레이션";
  html += `<div class="r"><div class="m">#${i + 1} · ${who} · ${esc(r.tone)} · ${esc(r.pace)}${qa ? ` · 받아쓰기 오차 ${qa.cer}${qa.sim != null ? ` · 목소리 유사도 ${qa.sim}` : ""}` : ""}</div><div class="t">${esc(r.text)}</div>${fs.existsSync(file) ? `<audio controls preload="none" src="lines/${encodeURIComponent(r.id)}.wav"></audio>` : `<div class="miss">아직 없음</div>`}<div class="d">${esc(r.direction)}</div>${qa?.asr ? `<div class="q">들린 말: ${esc(qa.asr)}</div>` : ""}</div>`;
});
html += `<script>function playAll(){const a=[...document.querySelectorAll('audio')];let i=0;const next=()=>{if(i>=a.length)return;const el=a[i++];el.scrollIntoView({block:'center'});el.onended=next;el.play().catch(next)};next()}</script>`;
fs.writeFileSync(path.join(out, `LISTEN_${chapter}.html`), html);
console.log(path.join(out, `LISTEN_${chapter}.html`), rows.length);
