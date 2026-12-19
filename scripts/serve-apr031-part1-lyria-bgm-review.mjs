import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";

const root = process.cwd();
const manifestPath = path.join(root, "Music Making", "P1", "manifest.json");
const ttsAuthorityPath = path.join(root, "docs", "ops", "PART1_TTS_20LINE_AUDIO_READINESS.json");
const sessionPath = path.join(root, "docs", "ops", "APR031_PART1_LYRIA_BGM_REVIEW_SESSION.json");
const statusJsonPath = path.join(root, "docs", "ops", "APR031_PART1_LYRIA_BGM_REVIEW_SURFACE.json");
const statusMdPath = path.join(root, "docs", "ops", "APR031_PART1_LYRIA_BGM_REVIEW_SURFACE.md");
const HOST = "127.0.0.1";
const REVIEW_SCHEMA = "donggrol.apr031.part1_lyria_bgm_human_review.v2";
const SESSION_SCHEMA = "donggrol.apr031.part1_lyria_bgm_review_session.v1";

function sha256(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function parseArgs(argv) {
  const args = { port: 43191, audit: false, selfTest: null };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--audit") args.audit = true;
    else if (token === "--port") args.port = Number(argv[++index]);
    else if (token === "--self-test") args.selfTest = argv[++index];
    else throw new Error(`Unknown argument: ${token}`);
  }
  if (!Number.isInteger(args.port) || args.port < 1024 || args.port > 65535) throw new Error("port must be 1024..65535");
  return args;
}

function within(parent, candidate) {
  const relative = path.relative(path.resolve(parent), path.resolve(candidate));
  return relative !== "" && relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

function resolveBaseline(manifest, slotId) {
  const slot = manifest.slots.find((item) => item.runtime_id === slotId);
  if (!slot) throw new Error("unknown slot");
  const baselineRoot = path.resolve(root, "public", "generated", "audio", "bgm", "P1", "system");
  const candidate = path.resolve(root, ...slot.baseline.file.split("/"));
  if (!within(baselineRoot, candidate) || !fs.existsSync(candidate) || !fs.statSync(candidate).isFile()) throw new Error("baseline path rejected");
  const bytes = fs.readFileSync(candidate);
  if (bytes.length !== slot.baseline.bytes || sha256(bytes) !== slot.baseline.sha256) throw new Error("baseline bytes/hash drifted");
  return candidate;
}

function resolveCandidate(manifest, slotId, variantId) {
  const slot = manifest.slots.find((item) => item.runtime_id === slotId);
  if (!slot || !["A", "B"].includes(variantId)) throw new Error("unknown candidate");
  const variant = slot.variants.find((item) => item.variant_id === variantId);
  if (!variant?.generated || variant.technical?.status !== "passed" || typeof variant.technical?.source_file !== "string") throw new Error("candidate not technically passed");
  const rawRoot = path.resolve(manifest.storage.raw_root);
  const candidate = path.resolve(variant.technical.source_file);
  if (!within(rawRoot, candidate) || !fs.existsSync(candidate) || !fs.statSync(candidate).isFile()) throw new Error("candidate path rejected");
  const bytes = fs.readFileSync(candidate);
  if (bytes.length !== variant.technical.bytes || sha256(bytes) !== variant.technical.sha256) throw new Error("candidate bytes/hash drifted");
  return candidate;
}

function loadTtsAuthority() {
  const bytes = fs.readFileSync(ttsAuthorityPath);
  const authority = JSON.parse(bytes.toString("utf8").replace(/^\uFEFF/u, ""));
  if (authority.schema !== "donggrol.part1.tts_20line_audio_readiness.v1" || authority.pass !== true || authority.items?.length !== 20) throw new Error("P1 TTS masking authority is incomplete");
  const publicRoot = path.resolve(root, "public");
  const rows = authority.items.map((item, index) => {
    const file = path.resolve(root, ...String(item.relative_path ?? "").split("/"));
    if (!within(publicRoot, file) || !fs.existsSync(file) || !fs.statSync(file).isFile()) throw new Error(`TTS path rejected:${item.runtime_event_id}`);
    const fileBytes = fs.readFileSync(file);
    if (fileBytes.length !== item.size_bytes || sha256(fileBytes) !== item.sha256) throw new Error(`TTS bytes/hash drifted:${item.runtime_event_id}`);
    return {
      index, anchor_id: item.runtime_event_id, chapter_id: item.chapter_id,
      label: item.label, duration_seconds: item.duration_seconds, bytes: item.size_bytes,
      sha256: item.sha256, audio_url: `/audio/tts/${index}`, file,
    };
  });
  return { bytes, sha256: sha256(bytes), rows };
}

function publicManifest(manifest, manifestHash, ttsAuthority) {
  return {
    schema: manifest.schema, part_id: manifest.part_id, manifest_sha256: manifestHash,
    source_fingerprint_sha256: manifest.source_fingerprint_sha256,
    quality_contract: manifest.quality_contract, tts_authority_sha256: ttsAuthority.sha256,
    release_go_allowed: false,
    tts_rows: ttsAuthority.rows.map(({ file, ...row }) => row),
    slots: manifest.slots.map((slot) => ({
      runtime_id: slot.runtime_id, title: slot.title, primary_use: slot.primary_use,
      baseline: {
        role: "baseline", file: slot.baseline.file, sha256: slot.baseline.sha256, bytes: slot.baseline.bytes,
        technical_status: slot.baseline.technical_status, selectable: slot.baseline.technical_status === "passed" && slot.baseline.rights_review_status === "reviewed",
        audio_url: `/audio/baseline/${slot.runtime_id}`,
      },
      variants: slot.variants.map((variant) => ({
        role: variant.variant_id, file: variant.technical.source_file, variant_id: variant.variant_id,
        generated: variant.generated, technical_status: variant.technical.status,
        bytes: variant.technical.bytes, sha256: variant.technical.sha256,
        selectable: variant.generated === true && variant.technical.status === "passed",
        audio_url: variant.generated && variant.technical.status === "passed" ? `/audio/candidate/${slot.runtime_id}/${variant.variant_id}` : null,
      })),
      decision: slot.decision,
    })),
  };
}

function renderHtml() {
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>APR-031 P1 BGM 사람 청취</title><style>body{margin:0;background:#091018;color:#edf5ff;font:15px/1.5 system-ui,"Noto Sans KR",sans-serif}main{max-width:1100px;margin:auto;padding:24px 16px 100px}.guard,.identity,.rights,.slot,.track{border:1px solid #33475c;border-radius:14px;background:#111b26;padding:15px;margin:14px 0}.guard{border-color:#d5963b;background:#2b2114}.tracks,.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px}.track{margin:0;background:#0c151f}label{display:grid;gap:5px;margin:8px 0}input,textarea,select,button{box-sizing:border-box;width:100%;padding:9px;border-radius:8px;border:1px solid #415c75;background:#07111b;color:#edf5ff}audio{width:100%}.status{font:12px/1.4 ui-monospace,monospace;color:#ffd078}.ok{color:#63e39a}.bad{color:#ff8a8a}.sticky{position:sticky;bottom:8px;background:#08121fee;padding:12px;border:1px solid #36506a;border-radius:12px}button{cursor:pointer;background:#225b96;font-weight:800}button:disabled{opacity:.4;cursor:not-allowed}</style></head>
<body><main><h1>P1 BGM baseline / A / B 전곡 비교</h1><p class="guard">각 트랙을 처음부터 끝까지 1회 재생한 뒤, 같은 트랙을 끊김 없이 3회 loop하고 실제 P1 TTS를 음악 위에서 끝까지 재생해야 합니다. 탐색·배속·수기 집계는 무효입니다. 이 화면의 export만으로 출시 GO가 되지 않습니다.</p>
<section class="identity grid"><label>검수자 고유 ID<input id="reviewer" placeholder="RVW-8F31A2C4"></label><label>세션 ID<input id="session-id" placeholder="P1-BGM01-SESSION-8F31A2C4"></label><label>증거 ID<input id="evidence" placeholder="P1-BGM01-LISTEN-8F31A2C4"></label><label>실제 청취 기기·출력 경로<input id="device" placeholder="Galaxy S24 built-in speaker"></label><label>실제 사람 직접 청취 확인<input id="attest" type="checkbox"></label></section>
<section class="rights"><h2>권리 검토</h2><label>공식 근거 URL<select id="rights-url"><option>https://support.google.com/gemini/answer/16901237</option><option>https://ai.google.dev/gemini-api/docs/music-generation</option></select></label><label>약관/근거 화면 이미지 또는 PDF<input id="rights-file" type="file" accept="image/png,image/jpeg,image/webp,application/pdf"></label><p id="rights-hash" class="status">snapshot pending</p><label>상업 이용 조건 확인<input id="commercial" type="checkbox"></label><label>인앱 배포 조건 확인<input id="inapp" type="checkbox"></label></section>
<label>검수 slot<select id="slot"></select></label><div id="slot-root"></div><div class="sticky"><p id="global">기술 통과 A/B가 있는 slot을 선택하세요.</p><button id="export" disabled>책임 있는 사람 검수 JSON 내보내기</button></div><pre id="message"></pre>
<script>
let AUTH=null,SESSION=null,rightsFile=null,sessionStartedAt=null;const states=new Map();const byId=id=>document.getElementById(id);const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function digestBytes(bytes){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(v=>v.toString(16).padStart(2,'0')).join('')}async function digestFile(file){return digestBytes(await file.arrayBuffer())}
function bgmEvent(s,type){if(s.invalid)return;const e={sequence:s.events.length+1,role:s.track.role,type,wall_time_ms:Date.now(),media_time_seconds:Number(s.audio.currentTime.toFixed(3)),playback_rate:s.audio.playbackRate};s.events.push(e);if(!sessionStartedAt)sessionStartedAt=new Date(e.wall_time_ms).toISOString()}
function ttsEvent(s,type){if(s.invalid||!s.ttsRow)return;const e={sequence:s.ttsEvents.length+1,role:s.track.role,anchor_id:s.ttsRow.anchor_id,tts_sha256:s.ttsRow.sha256,type,wall_time_ms:Date.now(),media_time_seconds:Number(s.tts.currentTime.toFixed(3)),playback_rate:s.tts.playbackRate,bgm_media_time_seconds:Number(s.audio.currentTime.toFixed(3)),bgm_playing:!s.audio.paused};s.ttsEvents.push(e);if(!sessionStartedAt)sessionStartedAt=new Date(e.wall_time_ms).toISOString()}
function initialCoverage(s){let total=0,active=false,ended=false,prev=null;for(const e of s.events){if(prev&&active&&!ended&&['timeupdate','pause','ended'].includes(e.type))total+=Math.max(0,e.media_time_seconds-prev.media_time_seconds);if(e.type==='play')active=true;if(e.type==='pause')active=false;if(e.type==='ended'){ended=true;active=false}prev=e}return Number(total.toFixed(3))}
function loopStats(s){const start=s.events.find(e=>e.type==='loop_start'),stop=[...s.events].reverse().find(e=>e.type==='loop_stop');return{cycles:s.events.filter(e=>e.type==='loop_wrap').length,seconds:start&&stop?Number(((stop.wall_time_ms-start.wall_time_ms)/1000).toFixed(3)):0}}
function ttsComplete(s){if(!s.ttsRow)return false;let active=false,ended=false,total=0,prev=null;for(const e of s.ttsEvents){if(prev&&active)total+=Math.max(0,e.media_time_seconds-prev.media_time_seconds);if(e.type==='play')active=true;if(e.type==='pause')active=false;if(e.type==='ended'){ended=true;active=false}prev=e}return ended&&total>=s.ttsRow.duration_seconds-.75&&s.ttsEvents.every(e=>e.bgm_playing)}
function fullDone(s){return s.ended&&initialCoverage(s)>=s.track.duration-1}function loopDone(s){const x=loopStats(s);return x.cycles>=3&&x.seconds>=s.track.duration*3-3}
function notesOk(v,n){return String(v||'').trim().length>=n}
function assessed(s){const c=s.card;return !s.invalid&&fullDone(s)&&loopDone(s)&&ttsComplete(s)&&c.querySelector('.scene-score').value>=4&&c.querySelector('.scene-pass').checked&&c.querySelector('.tts-pass').checked&&Number(c.querySelector('.defects').value)===0&&notesOk(c.querySelector('.scene-note').value,30)&&notesOk(c.querySelector('.tts-note').value,20)&&notesOk(c.querySelector('.defect-note').value,10)&&notesOk(c.querySelector('.notes').value,20)}
function refresh(){for(const s of states.values()){const loops=loopStats(s);const text=s.invalid?'INVALID '+s.invalid:'full '+initialCoverage(s).toFixed(1)+'/'+s.track.duration.toFixed(1)+' | loop '+loops.cycles+'/3 '+loops.seconds.toFixed(1)+'s | TTS '+(ttsComplete(s)?'done':'pending');s.card.querySelector('.status').textContent=text;s.card.querySelector('.status').className='status '+(assessed(s)?'ok':s.invalid?'bad':'')}const slot=AUTH?.slots.find(x=>x.runtime_id===byId('slot').value),tracks=slot?[slot.baseline,...slot.variants]:[];const allReady=tracks.length===3&&[...states.values()].every(assessed),decision=byId('decision')?.value||'',selected=decision==='keep_baseline'?'baseline':decision==='promote_a'?'A':decision==='promote_b'?'B':null,selectedReady=decision==='regen'||tracks.some(t=>t.role===selected&&t.selectable);const ready=allReady&&selectedReady&&notesOk(byId('decision-note')?.value,30)&&rightsFile&&byId('commercial').checked&&byId('inapp').checked&&byId('attest').checked&&notesOk(byId('reviewer').value,12)&&notesOk(byId('session-id').value,12)&&notesOk(byId('evidence').value,12)&&notesOk(byId('device').value,12);byId('export').disabled=!ready;byId('global').textContent=ready?'전곡·3회 loop·실제 TTS masking·판정이 모두 준비됐습니다. export는 아직 GO가 아닙니다.':'전곡 재생, 3회 loop, 실제 TTS masking, 고유 메모와 권리 근거를 완료하세요.'}
function trackHtml(track){if(!track.audio_url)return '<section class="track"><h3>'+track.role+'</h3><p class="bad">기술 통과 파일 없음</p></section>';return '<section class="track" data-role="'+track.role+'"><h3>'+track.role+'</h3><p class="status">대기</p><audio class="bgm" controls preload="metadata" src="'+track.audio_url+'"></audio><div class="grid"><button class="loop-start" disabled>3회 loop 시작</button><button class="loop-stop" disabled>loop 종료</button></div><label>TTS masking anchor<select class="tts-select">'+AUTH.tts_rows.map(r=>'<option value="'+r.anchor_id+'">'+esc(r.chapter_id+' '+r.anchor_id)+'</option>').join('')+'</select></label><button class="tts-play" disabled>현재 BGM 위에서 TTS 끝까지 재생</button><audio class="tts" preload="metadata"></audio><label>장면 적합 점수<select class="scene-score"><option></option><option>5</option><option>4</option><option>3</option><option>2</option><option>1</option></select></label><label>장면 적합 통과<input class="scene-pass" type="checkbox"></label><label>장면 적합 근거<textarea class="scene-note"></textarea></label><label>TTS masking 통과<input class="tts-pass" type="checkbox"></label><label>TTS masking 메모<textarea class="tts-note"></textarea></label><label>critical defect 수<input class="defects" type="number" min="0" value="0"></label><label>결함 근거<textarea class="defect-note"></textarea></label><label>트랙 고유 메모<textarea class="notes"></textarea></label></section>'}
function bindTrack(card,track){const a=card.querySelector('.bgm'),t=card.querySelector('.tts'),s={track:{...track,duration:0},card,audio:a,tts:t,ttsRow:null,events:[],ttsEvents:[],ended:false,lastTime:0,loopMode:false,programmatic:false,invalid:null};states.set(track.role,s);a.onloadedmetadata=()=>{s.track.duration=a.duration;refresh()};a.onplay=()=>{if(a.playbackRate!==1){s.invalid='playback_rate';a.pause();return}document.querySelectorAll('audio.bgm').forEach(other=>{if(other!==a)other.pause()});bgmEvent(s,'play');refresh()};a.ontimeupdate=()=>{if(s.loopMode&&a.currentTime+0.5<s.lastTime)bgmEvent(s,'loop_wrap');s.lastTime=a.currentTime;bgmEvent(s,'timeupdate');refresh()};a.onpause=()=>{if(!a.ended)bgmEvent(s,'pause');refresh()};a.onended=()=>{a.currentTime=a.duration;s.ended=true;bgmEvent(s,'ended');refresh()};a.onseeking=()=>{if(s.programmatic){s.programmatic=false;return}if(s.loopMode&&s.lastTime>=s.track.duration-2&&a.currentTime<=.75)return;s.invalid='seek_detected';a.pause();refresh()};a.onratechange=()=>{if(a.playbackRate!==1){s.invalid='rate_change_detected';a.pause()}refresh()};card.querySelector('.loop-start').onclick=()=>{if(!fullDone(s))return;s.programmatic=true;s.loopMode=true;s.lastTime=0;a.loop=true;a.currentTime=0;bgmEvent(s,'loop_start');void a.play();card.querySelector('.loop-stop').disabled=false};card.querySelector('.loop-stop').onclick=()=>{a.loop=false;s.loopMode=false;bgmEvent(s,'loop_stop');a.pause();refresh()};card.querySelector('.tts-play').onclick=()=>{if(a.paused)return;s.ttsRow=AUTH.tts_rows.find(r=>r.anchor_id===card.querySelector('.tts-select').value);s.ttsEvents=[];t.src=s.ttsRow.audio_url;t.playbackRate=1;t.currentTime=0;a.volume=.28;void t.play()};t.onplay=()=>{if(t.playbackRate!==1||a.paused){s.invalid='tts_without_active_bgm';t.pause();return}ttsEvent(s,'play');refresh()};t.ontimeupdate=()=>{ttsEvent(s,'timeupdate');refresh()};t.onpause=()=>{if(!t.ended)ttsEvent(s,'pause');refresh()};t.onended=()=>{t.currentTime=t.duration;ttsEvent(s,'ended');a.volume=1;refresh()};t.onseeking=()=>{if(t.currentTime>.2){s.invalid='tts_seek_detected';t.pause();refresh()}};t.onratechange=()=>{if(t.playbackRate!==1){s.invalid='tts_rate_change_detected';t.pause();refresh()}};const enable=()=>{card.querySelector('.loop-start').disabled=!fullDone(s);card.querySelector('.tts-play').disabled=a.paused};a.addEventListener('timeupdate',enable);a.addEventListener('play',enable);a.addEventListener('pause',enable);card.querySelectorAll('select,textarea,input').forEach(el=>{el.oninput=refresh;el.onchange=refresh});refresh()}
function render(){states.clear();sessionStartedAt=null;const slot=AUTH.slots.find(r=>r.runtime_id===byId('slot').value),tracks=[slot.baseline,...slot.variants];byId('slot-root').innerHTML='<article class="slot"><h2>'+esc(slot.runtime_id+' · '+slot.title)+'</h2><p>'+esc(slot.primary_use)+'</p><div class="tracks">'+tracks.map(trackHtml).join('')+'</div><label>결정<select id="decision"><option></option><option value="promote_a">A 승격</option><option value="promote_b">B 승격</option><option value="regen">A/B 재생성</option>'+(slot.baseline.selectable?'<option value="keep_baseline">baseline 유지</option>':'')+'</select></label><label>최종 결정 근거<textarea id="decision-note"></textarea></label></article>';byId('slot-root').querySelectorAll('.track[data-role]').forEach(card=>bindTrack(card,tracks.find(t=>t.role===card.dataset.role)));byId('decision').onchange=refresh;byId('decision-note').oninput=refresh;refresh()}
function proof(s){const c=s.card,x=loopStats(s);return{role:s.track.role,file:s.track.file,bytes:s.track.bytes,sha256:s.track.sha256,actual_duration_seconds:Number(s.track.duration.toFixed(3)),covered_playback_seconds:initialCoverage(s),ended_observed:s.ended,full_length_completed:fullDone(s),loop_cycles_observed:x.cycles,continuous_loop_seconds:x.seconds,playback_events:s.events,scene_fit_score:Number(c.querySelector('.scene-score').value),scene_fit_pass:c.querySelector('.scene-pass').checked,scene_fit_rationale:c.querySelector('.scene-note').value.trim(),tts_anchor_ids:[...new Set(s.ttsEvents.map(e=>e.anchor_id))],tts_playback_events:s.ttsEvents,tts_masking_pass:c.querySelector('.tts-pass').checked,tts_masking_note:c.querySelector('.tts-note').value.trim(),critical_defect_count:Number(c.querySelector('.defects').value),critical_defect_notes:c.querySelector('.defect-note').value.trim(),notes:c.querySelector('.notes').value.trim()}}
byId('rights-file').onchange=async e=>{const f=e.target.files[0];if(!f)return;rightsFile={name:f.name,bytes:f.size,sha256:await digestFile(f)};byId('rights-hash').textContent=rightsFile.sha256+' · '+rightsFile.bytes+' bytes';refresh()};['reviewer','session-id','evidence','device','attest','commercial','inapp'].forEach(id=>{byId(id).oninput=refresh;byId(id).onchange=refresh});
byId('export').onclick=async()=>{try{refresh();if(byId('export').disabled)throw new Error('필수 실제 청취 조건이 아직 닫히지 않았습니다.');const slot=AUTH.slots.find(r=>r.runtime_id===byId('slot').value),tracks=[slot.baseline,...slot.variants],proofs=tracks.map(t=>proof(states.get(t.role))),decision=byId('decision').value,selectedRole=decision==='promote_a'?'A':decision==='promote_b'?'B':decision==='keep_baseline'?'baseline':null,selected=tracks.find(t=>t.role===selectedRole),completed=new Date().toISOString(),events=proofs.flatMap(p=>[...p.playback_events,...p.tts_playback_events]);const reviewer=byId('reviewer').value.trim(),payload={schema:'${REVIEW_SCHEMA}',export_id:byId('evidence').value.trim()+'-EXPORT',session_id:byId('session-id').value.trim(),evidence_id:byId('evidence').value.trim(),reviewer_id:reviewer,source_manifest_sha256:AUTH.manifest_sha256,source_fingerprint_sha256:AUTH.source_fingerprint_sha256,tts_authority_sha256:AUTH.tts_authority_sha256,capture_session_id:SESSION.capture_session_id,challenge_nonce:SESSION.challenge_nonce,playback_session_authority_sha256:SESSION.authority_sha256,slot_id:slot.runtime_id,session_started_at:sessionStartedAt,session_completed_at:completed,listening_device:byId('device').value.trim(),actual_human_session_attested:byId('attest').checked,rights_review:{authority_url:byId('rights-url').value,terms_snapshot_filename:rightsFile.name,terms_snapshot_bytes:rightsFile.bytes,terms_snapshot_sha256:rightsFile.sha256,terms_retrieved_at:completed,commercial_use_reviewed:byId('commercial').checked,in_app_distribution_reviewed:byId('inapp').checked,decision:byId('commercial').checked&&byId('inapp').checked?'approved':'rejected',reviewer_id:reviewer,reviewed_at:completed},track_proofs:proofs,playback_event_log_sha256:await digestBytes(new TextEncoder().encode(JSON.stringify(events))),decision,decision_rationale:byId('decision-note').value.trim(),selected_source:selectedRole,selected_file:selected?.file??null,selected_bytes:selected?.bytes??null,selected_sha256:selected?.sha256??null,release_go_allowed:false};const blob=new Blob([JSON.stringify(payload,null,2)+'\n'],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='APR031_'+slot.runtime_id+'_BGM_HUMAN_REVIEW.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);byId('message').textContent='export 완료. importer가 세션·원본·raw playback·권리 snapshot을 다시 검증합니다.'}catch(e){byId('message').textContent='차단: '+e.message}};
Promise.all([fetch('/api/manifest',{cache:'no-store'}).then(r=>r.json()),fetch('/api/session',{cache:'no-store'}).then(r=>r.json())]).then(([a,s])=>{AUTH=a;SESSION=s;for(const slot of a.slots){const o=document.createElement('option');o.value=slot.runtime_id;o.textContent=slot.runtime_id+' · '+slot.title;byId('slot').appendChild(o)}byId('slot').onchange=render;render()}).catch(e=>{byId('message').textContent='초기화 실패: '+e.message});
</script></main></body></html>`;
}

function createSession(manifestHash, manifest, ttsAuthority, port) {
  const issued = Date.now();
  return {
    schema: SESSION_SCHEMA,
    capture_session_id: `P1-BGM-${new Date(issued).toISOString().replace(/[-:.]/gu, "")}-${crypto.randomBytes(6).toString("hex")}`,
    challenge_nonce: crypto.randomBytes(16).toString("hex"),
    issued_at: new Date(issued).toISOString(), expires_at: new Date(issued + 8 * 60 * 60 * 1000).toISOString(),
    host: HOST, port, source_manifest_sha256: manifestHash,
    source_fingerprint_sha256: manifest.source_fingerprint_sha256,
    tts_authority_sha256: ttsAuthority.sha256,
    human_listening_approved: false, release_go_allowed: false,
  };
}

function writeSession(manifestHash, manifest, ttsAuthority, port) {
  const session = createSession(manifestHash, manifest, ttsAuthority, port);
  const bytes = Buffer.from(`${JSON.stringify(session, null, 2)}\n`, "utf8");
  const attemptRoot = path.join(root, "docs", "ops", "attempts", "p1-lyria-review-sessions", session.capture_session_id);
  if (fs.existsSync(attemptRoot)) throw new Error("review session collision");
  fs.mkdirSync(attemptRoot, { recursive: true });
  fs.writeFileSync(path.join(attemptRoot, "session-authority.json"), bytes, { flag: "wx" });
  fs.writeFileSync(sessionPath, bytes, "utf8");
  return { session, bytes, sha256: sha256(bytes), attemptRoot };
}

function surfaceAudit(manifest, manifestHash, ttsAuthority, html, port) {
  const tokens = ["playback_events", "tts_playback_events", "seek_detected", "rate_change_detected", "challenge_nonce", "playback_session_authority_sha256", "actual_human_session_attested", "release_go_allowed:false"];
  const missing = tokens.filter((token) => !html.includes(token));
  const candidateRoutes = manifest.slots.flatMap((slot) => slot.variants).filter((row) => row.generated && row.technical.status === "passed").length;
  return {
    schema: "donggrol.apr031.part1_lyria_bgm_review_surface.v3", generated_at: new Date().toISOString(),
    pass: manifest.slots.length === 8 && ttsAuthority.rows.length === 20 && missing.length === 0,
    host: HOST, port, manifest_sha256: manifestHash, tts_authority_sha256: ttsAuthority.sha256,
    slot_count: manifest.slots.length, baseline_audio_routes: manifest.slots.length,
    candidate_audio_routes_ready: candidateRoutes, tts_audio_routes: ttsAuthority.rows.length,
    missing_guard_tokens: missing, raw_playback_evidence_required: true,
    browser_telemetry_is_human_approval: false, release_go_allowed: false,
  };
}

function writeStatus(report) {
  fs.writeFileSync(statusJsonPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  fs.writeFileSync(statusMdPath, `# APR-031 P1 Lyria BGM Review Surface\n\n- result: ${report.pass ? "PASS" : "FAIL"}\n- bind: http://${HOST}:${report.port}\n- baseline routes: ${report.baseline_audio_routes}/8\n- candidate routes: ${report.candidate_audio_routes_ready}/16\n- TTS routes: ${report.tts_audio_routes}/20\n- raw playback evidence required: yes\n- release GO: false\n`, "utf8");
}

const args = parseArgs(process.argv.slice(2));
const manifestBytes = fs.readFileSync(manifestPath);
const manifestHash = sha256(manifestBytes);
const manifest = JSON.parse(manifestBytes.toString("utf8").replace(/^\uFEFF/u, ""));
const ttsAuthority = loadTtsAuthority();
const html = renderHtml();
const report = surfaceAudit(manifest, manifestHash, ttsAuthority, html, args.port);
if (args.selfTest) {
  const cases = {
    "path-escape": (() => { try { const copy = structuredClone(manifest); copy.slots[0].baseline.file = "../../package.json"; resolveBaseline(copy, "bgm01"); return false; } catch { return true; } })(),
    "unimported-candidate": (() => { try { resolveCandidate(manifest, "bgm01", "A"); return false; } catch { return true; } })(),
    "unknown-route": (() => { try { resolveCandidate(manifest, "bgm09", "A"); return false; } catch { return true; } })(),
    "technical-pending-route": (() => { try { resolveCandidate(manifest, "bgm01", "A"); return false; } catch { return true; } })(),
    "seek-guard": html.includes("seek_detected") && html.includes("onseeking"),
    "rate-guard": html.includes("rate_change_detected") && html.includes("playbackRate!==1"),
    "raw-tts-guard": html.includes("tts_playback_events") && html.includes("bgm_playing"),
  };
  if (!Object.hasOwn(cases, args.selfTest)) throw new Error(`unknown self-test:${args.selfTest}`);
  const pass = cases[args.selfTest] === true;
  console.log(JSON.stringify({ ...report, case: args.selfTest, pass }, null, 2));
  process.exit(pass ? 0 : 1);
}
if (args.audit) {
  console.log(JSON.stringify(report, null, 2));
  process.exit(report.pass ? 0 : 1);
}
if (!report.pass) throw new Error(`review surface audit failed:${report.missing_guard_tokens.join(",")}`);
const sessionState = writeSession(manifestHash, manifest, ttsAuthority, args.port);
writeStatus(report);
const publicAuthority = publicManifest(manifest, manifestHash, ttsAuthority);
const server = http.createServer((request, response) => {
  try {
    const url = new URL(request.url, `http://${HOST}:${args.port}`);
    if (request.method !== "GET") { response.writeHead(405, { Allow: "GET" }); response.end("read-only"); return; }
    if (url.pathname === "/") { response.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" }); response.end(html); return; }
    if (url.pathname === "/api/manifest") { response.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }); response.end(`${JSON.stringify(publicAuthority)}\n`); return; }
    if (url.pathname === "/api/session") { response.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }); response.end(`${JSON.stringify({ ...sessionState.session, authority_sha256: sessionState.sha256 })}\n`); return; }
    const baselineMatch = url.pathname.match(/^\/audio\/baseline\/(bgm0[1-8])$/u);
    const candidateMatch = url.pathname.match(/^\/audio\/candidate\/(bgm0[1-8])\/([AB])$/u);
    const ttsMatch = url.pathname.match(/^\/audio\/tts\/(\d|1\d)$/u);
    let file = null;
    if (baselineMatch) file = resolveBaseline(manifest, baselineMatch[1]);
    else if (candidateMatch) file = resolveCandidate(manifest, candidateMatch[1], candidateMatch[2]);
    else if (ttsMatch) file = ttsAuthority.rows[Number(ttsMatch[1])]?.file ?? null;
    if (!file) { response.writeHead(404); response.end("not found"); return; }
    const contentType = file.toLowerCase().endsWith(".mp3") ? "audio/mpeg" : "audio/wav";
    response.writeHead(200, { "Content-Type": contentType, "Content-Length": fs.statSync(file).size, "Accept-Ranges": "none", "Cache-Control": "no-store" });
    fs.createReadStream(file).pipe(response);
  } catch (error) {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }); response.end(error.message);
  }
});
server.listen(args.port, HOST, () => console.log(`APR-031 P1 Lyria human review: http://${HOST}:${args.port}`));
