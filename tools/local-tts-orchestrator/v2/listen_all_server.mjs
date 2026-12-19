// Local listening page for every voice cue that is live in the game right now (approvedVoiceManifest.json, 755 cues = prologue + 754 lines).
// The listener flags the lines to redo; the selection is saved to <out>/selection.json on every change so the next step can read it.
//   node listen_all_server.mjs [port=5190] [out_dir=output/b2-listen-all]
// Open http://localhost:<port>/ in Chrome. Nothing is generated or changed here; the server only reads mp3 files and writes selection.json.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";

const ROOT = "G:/Donggri_DevDrive/repos/DonggrolGameBook";
const R = "F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator";
const port = Number(process.argv[2] ?? 5190);
const out = path.resolve(process.argv[3] ?? `${ROOT}/output/b2-listen-all`);
fs.mkdirSync(out, { recursive: true });
const SEL = path.join(out, "selection.json");

const dirs = JSON.parse(fs.readFileSync(`${R}/directions-v2/directions-p1-754.json`, "utf8"));
const byId = new Map(dirs.map((l) => [l.id, l]));
const cues = JSON.parse(fs.readFileSync(`${ROOT}/apps/part1/src/content/approvedVoiceManifest.json`, "utf8")).cues;
const names = { npc_yoon_haein: "윤해인", npc_oh_taesik: "오태식", npc_han_yeji: "한예지", npc_jung_noah: "정노아", npc_seo_jinseo: "서진서", npc_baek_dohyeong: "백도형", npc_ahn_bogyeong: "안보경", npc_ryu_seon: "류세온", npc_han_somyeong: "한소명", npc_kim_ara: "김아라" };
const titles = new Map();
for (const ch of ["ch01", "ch02", "ch03", "ch04", "ch05"]) {
  const j = JSON.parse(fs.readFileSync(`${ROOT}/private/content/data/chapters/${ch}.json`, "utf8"));
  for (const e of j.events) titles.set(e.event_id, e.title);
}

let shaBad = 0, missing = 0;
const rows = [];
let n = 0;
for (const c of cues) {
  const file = path.join(ROOT, "public", c.runtimePath);
  if (!fs.existsSync(file)) { missing++; continue; }
  if (createHash("sha256").update(fs.readFileSync(file)).digest("hex") !== c.sha256) shaBad++;
  const chapter = /\/(CH0\d)\//.exec(c.runtimePath)?.[1] ?? "";
  if (c.function === "prologue") {
    rows.push({ n: 0, id: "PROLOGUE", chapter, kind: "prologue", who: `프롤로그 · ${names[c.speakerId] ?? c.speakerId}`, event: "프롤로그", text: c.transcript, src: c.runtimePath, dur: c.durationSeconds });
    continue;
  }
  const id = `${chapter}.${c.blockId}.L${c.lineIndex}`;
  const d = byId.get(id);
  n += 1;
  const kind = d?.kind ?? (c.function === "dialogue_line" ? "dialogue" : c.function === "system_line" ? "system" : "narration");
  const who = kind === "dialogue" ? names[c.speakerId] ?? c.speakerId : kind === "system" ? "시스템" : "내레이션";
  rows.push({ n, id, chapter, kind, who, event: titles.get(c.eventId) ?? c.eventId, eventId: c.eventId, text: c.transcript, src: c.runtimePath, dur: c.durationSeconds, tone: d?.tone ?? "", pace: d?.pace ?? "" });
}
console.log(`rows ${rows.length} (missing mp3 ${missing}, sha mismatch ${shaBad})`);
// Listening sample (2026-10-21, user choice 「비교 2페이지 + 표본 20줄」): prologue, all six 오태식 lines, 2 narration lines per chapter, one median-length line of
// each other speaker (서진서·한예지 have their own comparison pages), 2 system lines. Deterministic, so the same lines come up on every start.
const SAMPLE = (() => {
  const picks = new Set([0]);
  for (const r of rows) if (r.who === "오태식") picks.add(r.n);
  for (const ch of ["CH01", "CH02", "CH03", "CH04", "CH05"]) {
    const nar = rows.filter((r) => r.chapter === ch && r.kind === "narration" && r.text.length >= 25 && r.text.length <= 90);
    for (const f of [1 / 3, 2 / 3]) if (nar.length) picks.add(nar[Math.floor(nar.length * f)].n);
  }
  const bySpeaker = new Map();
  for (const r of rows) if (r.kind === "dialogue" && !["오태식", "서진서", "한예지"].includes(r.who)) (bySpeaker.get(r.who) ?? bySpeaker.set(r.who, []).get(r.who)).push(r);
  for (const list of bySpeaker.values()) { const sorted = [...list].sort((a, b) => a.text.length - b.text.length); picks.add(sorted[Math.floor(sorted.length / 2)].n); }
  for (const ch of ["CH01", "CH04"]) { const sys = rows.filter((r) => r.chapter === ch && r.kind === "system"); if (sys.length) picks.add(sys[Math.floor(sys.length / 2)].n); }
  return [...picks].sort((a, b) => a - b);
})();
console.log(`sample ${SAMPLE.length} lines: ${SAMPLE.join(",")}`);

const loadSel = () => { try { return JSON.parse(fs.readFileSync(SEL, "utf8")); } catch { return { items: [] }; } };
const saveSel = (body) => {
  const items = (Array.isArray(body.items) ? body.items : []).map((it) => {
    const r = rows.find((x) => x.n === Number(it.n));
    return r ? { n: r.n, id: r.id, chapter: r.chapter, kind: r.kind, who: r.who, text: r.text, src: r.src, reason: String(it.reason ?? ""), memo: String(it.memo ?? "") } : null;
  }).filter(Boolean).sort((a, b) => a.n - b.n);
  const doc = { saved_at: new Date().toISOString(), count: items.length, items };
  fs.writeFileSync(`${SEL}.tmp`, JSON.stringify(doc, null, 1));
  fs.renameSync(`${SEL}.tmp`, SEL);
  const md = [`# 다시 만들 줄 (${items.length}줄)`, "", ...items.map((i) => `- #${i.n} ${i.chapter} ${i.who} · ${i.reason || "이유 미표시"}${i.memo ? ` · ${i.memo}` : ""} — ${i.text}`)].join("\n");
  fs.writeFileSync(path.join(out, "selection.md"), md + "\n");
  return doc;
};

const REASONS = ["분위기·감정이 안 맞음", "목소리가 안 맞음", "발음·글자가 틀림", "너무 느림·끊김·긴 무음", "소리가 작거나 큼", "잡음·깨짐", "기타"];
const html = `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>음성 전체 청취</title>
<style>
:root{color-scheme:dark}
body{font:15px/1.55 system-ui,"Malgun Gothic",sans-serif;background:#0f1316;color:#dfe6ea;margin:0}
header{position:sticky;top:0;z-index:5;background:#151b20;border-bottom:1px solid #2a343c;padding:10px 16px}
header .row{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center}
header h1{font-size:16px;margin:0 8px 0 0}
select,input[type=search],input[type=text],button{background:#1d262d;color:#dfe6ea;border:1px solid #33414b;border-radius:6px;padding:5px 9px;font:inherit}
button{cursor:pointer}button:hover{background:#26323a}
#state{font-size:13px;color:#8fb6a0}
#help{font-size:12.5px;color:#93a4ae;margin-top:6px}
main{max-width:1060px;margin:0 auto;padding:6px 16px 120px}
h2{margin:26px 0 4px;font-size:14px;color:#8ec5e6;border-bottom:1px solid #243038;padding-bottom:3px}
.l{display:grid;grid-template-columns:64px 1fr;gap:2px 12px;padding:9px 6px;border-bottom:1px solid #1d262c;border-radius:6px}
.l.playing{background:#1b2b36;outline:1px solid #3d7aa1}
.l.flag{background:#33231f}
.l.flag.playing{background:#3b2a2a}
.num{grid-row:span 3;text-align:center}
.num b{display:block;font-size:17px}
.num label{display:inline-block;margin-top:4px;cursor:pointer;font-size:12px;color:#e9a98f}
.num input{width:20px;height:20px;vertical-align:middle}
.meta{font-size:12px;color:#7f929d}
.txt{font-size:16.5px}
.ctl{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.ctl audio{height:34px;flex:1 1 260px;min-width:220px}
.why{display:none;gap:6px;flex-wrap:wrap;align-items:center}
.l.flag .why{display:flex}
.why input[type=text]{flex:1 1 220px}
.k-dialogue .who{color:#f0c987}.k-system .who{color:#9fd0a4}.k-narration .who{color:#9fb6e6}
.hide{display:none!important}
.warn{background:#4a2f12;color:#ffd9a0;padding:8px 12px;border-radius:6px;margin:10px 0}
kbd{background:#26323a;border:1px solid #3a4852;border-bottom-width:2px;border-radius:4px;padding:0 5px;font-size:12px}
</style>
<header>
 <div class="row">
  <h1>음성 전체 청취 · ${rows.length - 1}줄</h1>
  <select id="fCh"><option value="">전체 장</option>${["CH01", "CH02", "CH03", "CH04", "CH05"].map((c) => `<option>${c}</option>`).join("")}</select>
  <select id="fKind"><option value="">전체 종류</option><option value="narration">내레이션</option><option value="system">시스템</option><option value="dialogue">대사</option></select>
  <input id="fQ" type="search" placeholder="글자 검색" size="14">
  <label><input id="fSample" type="checkbox" checked> 표본 ${SAMPLE.length}줄만</label>
  <label><input id="fFlag" type="checkbox"> 체크한 줄만</label>
  <select id="rate"><option>0.9</option><option selected>1</option><option>1.15</option><option>1.3</option><option>1.5</option></select>배속
  <button id="btnAll">처음부터 이어 듣기</button>
  <button id="btnStop">정지</button>
  <span id="count">체크 0줄</span>
  <span id="state"></span>
 </div>
 <div id="help">줄 왼쪽 네모를 체크하면 다시 만들 줄로 저장됩니다(자동 저장). 이어 듣는 중에는 <kbd>X</kbd> 지금 줄 체크/해제 · <kbd>Space</kbd> 일시정지 · <kbd>J</kbd> 다음 줄 · <kbd>K</kbd> 이전 줄. 체크하면 이유와 메모 칸이 열립니다.</div>
</header>
<main id="main">${shaBad || missing ? `<div class="warn">주의: mp3 ${missing}개 없음, ${shaBad}개는 매니페스트 해시와 다릅니다.</div>` : ""}</main>
<script>
const ROWS=${JSON.stringify(rows)};
const SAMPLE=new Set(${JSON.stringify(SAMPLE)});
const REASONS=${JSON.stringify(REASONS)};
const sel=new Map(); // n -> {reason, memo}
const BYN=new Map(ROWS.map(r=>[r.n,r]));
const $=(s)=>document.querySelector(s);
const main=$("#main");
let lastEvent=null, html="";
for(const r of ROWS){
  if(r.event!==lastEvent){lastEvent=r.event;html+='<h2 data-ch="'+r.chapter+'">'+r.chapter+' · '+esc(r.event)+'</h2>';}
  html+='<div class="l k-'+r.kind+'" id="r'+r.n+'" data-n="'+r.n+'" data-ch="'+r.chapter+'" data-kind="'+r.kind+'">'
   +'<div class="num"><b>#'+r.n+'</b><label><input type="checkbox" data-flag="'+r.n+'"> 다시</label></div>'
   +'<div class="meta"><span class="who">'+esc(r.who)+'</span> · '+r.dur.toFixed(1)+'초'+(r.tone?' · '+esc(r.tone)+'/'+esc(r.pace):'')+'</div>'
   +'<div class="txt">'+esc(r.text)+'</div>'
   +'<div class="ctl"><audio controls preload="none" src="'+encodeURI(r.src)+'"></audio><button data-from="'+r.n+'">여기부터 이어 듣기</button></div>'
   +'<div class="why"><select data-reason="'+r.n+'"><option value="">이유 선택(선택사항)</option>'+REASONS.map(x=>'<option>'+x+'</option>').join("")+'</select><input type="text" data-memo="'+r.n+'" placeholder="메모(선택사항)"></div>'
   +'</div>';
}
function esc(s){return String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))}
main.insertAdjacentHTML("beforeend",html);
const rowEl=(n)=>document.getElementById("r"+n);
let saveTimer=null;
function paintCount(){ $("#count").textContent="체크 "+sel.size+"줄"; }
function setFlag(n,on,reason,memo){
  const el=rowEl(n); if(!el) return;
  if(on) sel.set(n,{reason:reason??sel.get(n)?.reason??"",memo:memo??sel.get(n)?.memo??""}); else sel.delete(n);
  el.classList.toggle("flag",on);
  el.querySelector("[data-flag]").checked=on;
  if(reason!==undefined) el.querySelector("[data-reason]").value=reason;
  if(memo!==undefined) el.querySelector("[data-memo]").value=memo;
  paintCount();
}
function scheduleSave(){
  $("#state").textContent="저장 중…";
  clearTimeout(saveTimer);
  saveTimer=setTimeout(async()=>{
    const items=[...sel].map(([n,v])=>({n,reason:v.reason,memo:v.memo}));
    try{
      const res=await fetch("/api/state",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({items})});
      const d=await res.json();
      $("#state").textContent="저장됨 "+new Date().toLocaleTimeString("ko-KR")+" · "+d.count+"줄";
    }catch(e){ $("#state").textContent="저장 실패: 서버가 꺼졌는지 확인"; }
    try{localStorage.setItem("listen-all-sel",JSON.stringify(items))}catch{}
  },250);
}
main.addEventListener("change",(e)=>{
  const t=e.target;
  if(t.dataset.flag){ setFlag(Number(t.dataset.flag),t.checked); scheduleSave(); }
  else if(t.dataset.reason){ const n=Number(t.dataset.reason); if(sel.has(n)){sel.get(n).reason=t.value; scheduleSave();} }
});
main.addEventListener("input",(e)=>{
  const t=e.target;
  if(t.dataset.memo){ const n=Number(t.dataset.memo); if(sel.has(n)){sel.get(n).memo=t.value; scheduleSave();} }
});
// playback
let cur=null, chain=false;
const audios=()=>[...main.querySelectorAll(".l:not(.hide) audio")];
function rowOf(a){return a.closest(".l")}
function playAudio(a){
  audios().forEach(x=>{ if(x!==a){x.pause();} });
  cur=a; a.playbackRate=Number($("#rate").value);
  document.querySelectorAll(".l.playing").forEach(x=>x.classList.remove("playing"));
  rowOf(a).classList.add("playing");
  rowOf(a).scrollIntoView({block:"center",behavior:"smooth"});
  a.play().catch(()=>{});
}
main.addEventListener("play",(e)=>{ if(e.target.tagName==="AUDIO"){ audios().forEach(x=>{if(x!==e.target)x.pause()}); cur=e.target; e.target.playbackRate=Number($("#rate").value); document.querySelectorAll(".l.playing").forEach(x=>x.classList.remove("playing")); rowOf(e.target).classList.add("playing"); } },true);
main.addEventListener("ended",(e)=>{ if(chain&&e.target.tagName==="AUDIO"){ const list=audios(); const i=list.indexOf(e.target); if(i>=0&&i<list.length-1) playAudio(list[i+1]); else chain=false; } },true);
main.addEventListener("click",(e)=>{
  const b=e.target.closest("[data-from]"); if(!b) return;
  chain=true; playAudio(rowEl(b.dataset.from).querySelector("audio"));
});
$("#btnAll").onclick=()=>{ const l=audios(); if(l.length){chain=true; playAudio(l[0]);} };
$("#btnStop").onclick=()=>{ chain=false; audios().forEach(a=>a.pause()); };
$("#rate").onchange=()=>{ if(cur) cur.playbackRate=Number($("#rate").value); };
function step(d){ const l=audios(); const i=cur?l.indexOf(cur):-1; const t=l[Math.max(0,Math.min(l.length-1,i+d))]; if(t){ chain=true; playAudio(t);} }
document.addEventListener("keydown",(e)=>{
  if(/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)&&document.activeElement.type!=="checkbox") return;
  const k=e.key.toLowerCase();
  if(k==="x"&&cur){ const n=Number(rowOf(cur).dataset.n); setFlag(n,!sel.has(n)); scheduleSave(); e.preventDefault(); }
  else if(k===" "&&cur){ cur.paused?cur.play():cur.pause(); e.preventDefault(); }
  else if(k==="j"){ step(1); e.preventDefault(); }
  else if(k==="k"){ step(-1); e.preventDefault(); }
});
// filters
function applyFilter(){
  const ch=$("#fCh").value, kind=$("#fKind").value, q=$("#fQ").value.trim(), fl=$("#fFlag").checked, sm=$("#fSample").checked;
  main.querySelectorAll(".l").forEach(el=>{
    const r=BYN.get(Number(el.dataset.n));
    const ok=(!ch||el.dataset.ch===ch)&&(!kind||el.dataset.kind===kind)&&(!q||r.text.includes(q)||r.who.includes(q)||("#"+r.n)===q)&&(!fl||sel.has(r.n))&&(!sm||SAMPLE.has(r.n));
    el.classList.toggle("hide",!ok);
  });
  main.querySelectorAll("h2").forEach(h=>{ let n=h.nextElementSibling,any=false; while(n&&n.tagName!=="H2"){ if(!n.classList.contains("hide")) any=true; n=n.nextElementSibling; } h.classList.toggle("hide",!any); });
}
["#fCh","#fKind","#fQ","#fFlag","#fSample"].forEach(s=>$(s).addEventListener("input",applyFilter));
applyFilter();
// restore
fetch("/api/state").then(r=>r.json()).then(d=>{
  for(const it of d.items||[]) setFlag(it.n,true,it.reason,it.memo);
  $("#state").textContent=d.items&&d.items.length?"이전 선택 "+d.items.length+"줄 불러옴":"";
}).catch(()=>{});
</script></html>`;

const MIME = { ".mp3": "audio/mpeg", ".html": "text/html; charset=utf-8", ".json": "application/json; charset=utf-8" };
http.createServer((req, res) => {
  const u = new URL(req.url, "http://x");
  if (u.pathname === "/" || u.pathname === "/index.html") { res.writeHead(200, { "content-type": MIME[".html"], "cache-control": "no-store" }); return res.end(html); }
  if (u.pathname === "/api/state" && req.method === "GET") { res.writeHead(200, { "content-type": MIME[".json"], "cache-control": "no-store" }); return res.end(JSON.stringify(loadSel())); }
  if (u.pathname === "/api/state" && req.method === "POST") {
    let b = "";
    req.on("data", (d) => { b += d; if (b.length > 4e6) req.destroy(); });
    req.on("end", () => {
      try { const doc = saveSel(JSON.parse(b)); res.writeHead(200, { "content-type": MIME[".json"] }); res.end(JSON.stringify({ count: doc.count })); }
      catch (e) { res.writeHead(400); res.end(JSON.stringify({ error: String(e.message) })); }
    });
    return;
  }
  if (u.pathname.startsWith("/generated/audio/tts/P1/") && u.pathname.endsWith(".mp3")) {
    const file = path.join(ROOT, "public", decodeURIComponent(u.pathname));
    if (!file.startsWith(path.join(ROOT, "public")) || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
    const size = fs.statSync(file).size, range = /bytes=(\d*)-(\d*)/.exec(req.headers.range ?? "");
    if (range) {
      const s = range[1] ? Number(range[1]) : 0, e = range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
      res.writeHead(206, { "content-type": MIME[".mp3"], "accept-ranges": "bytes", "content-range": `bytes ${s}-${e}/${size}`, "content-length": e - s + 1 });
      return fs.createReadStream(file, { start: s, end: e }).pipe(res);
    }
    res.writeHead(200, { "content-type": MIME[".mp3"], "accept-ranges": "bytes", "content-length": size });
    return fs.createReadStream(file).pipe(res);
  }
  res.writeHead(404); res.end("not found");
}).listen(port, "127.0.0.1", () => console.log(`listening page: http://localhost:${port}/  (selection -> ${SEL})`));
