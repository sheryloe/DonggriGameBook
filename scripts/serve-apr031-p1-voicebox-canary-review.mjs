import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import {
  P1_CANARY_REVIEW_SCHEMA,
  P1_CANARY_SESSION_SCHEMA,
  loadP1CanaryAuthority,
  p1CanaryPaths,
  sha256Bytes,
} from "./lib/apr031-p1-voicebox-canary-authority.mjs";

const root = process.cwd();
const host = "127.0.0.1";

function parseArgs(argv) {
  const args = { port: 43192, audit: false, selfTest: null };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--port") args.port = Number(argv[++index]);
    else if (token === "--audit") args.audit = true;
    else if (token === "--self-test") args.selfTest = argv[++index] ?? "all";
    else throw new Error(`unknown_argument:${token}`);
  }
  if (!Number.isInteger(args.port) || args.port < 1024 || args.port > 65535) throw new Error("port_must_be_1024_to_65535");
  return args;
}

function json(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

function renderHtml() {
  return `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>APR-031 P1 Voicebox 카나리 사람 청취</title>
<style>body{margin:0;background:#080d14;color:#eef5ff;font:15px/1.5 system-ui,"Noto Sans KR",sans-serif}main{max-width:900px;margin:auto;padding:24px 16px 100px}.guard,.card,.identity{border:1px solid #31445b;border-radius:14px;background:#111a25;padding:16px;margin:14px 0}.guard{border-color:#c8842e;background:#2a2014}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px}label{display:grid;gap:5px}input,select,textarea,button{box-sizing:border-box;width:100%;padding:10px;border-radius:8px;border:1px solid #3e5875;background:#09121d;color:#eef5ff}textarea{min-height:84px}.quote{border-left:3px solid #65a8ff;padding:10px 14px;background:#09121d}audio{width:100%;margin:12px 0}.status{font:12px/1.5 ui-monospace,monospace;color:#ffd075}.ok{color:#66e5a3}button{cursor:pointer;background:#21528e;font-weight:800}button:disabled{opacity:.4;cursor:not-allowed}.sticky{position:sticky;bottom:8px;background:#08111ef2;padding:12px;border:1px solid #31445b;border-radius:12px}</style></head>
<body><main><h1>P1 Voicebox 카나리 2문장 청취</h1><p class="guard">자동 재생 기록은 정확 파일을 정상 속도로 끝까지 재생했다는 기술 증거일 뿐입니다. 발음·감정·캐스팅 판정은 반드시 사람이 직접 듣고 작성해야 하며, 이 화면은 출시 GO를 만들지 않습니다. 탐색(seek)이나 배속을 사용하면 해당 세션은 무효가 됩니다.</p>
<section class="identity grid"><label>검수자 익명 ID<input id="reviewer" placeholder="RVW-8F31A2C4"></label><label>증거 ID<input id="evidence" placeholder="P1-VB-20260806-8F31A2C4"></label><label>실제 청취 기기·출력 경로<input id="device" placeholder="Galaxy S24 built-in speaker"></label><label><span>사람 직접 청취 attestation</span><input id="attest" type="checkbox"></label></section><div id="rows"></div>
<div class="sticky"><p id="global">2개 파일의 끝까지 재생·평가를 기다리는 중입니다.</p><button id="export" disabled>검수 export 다운로드</button></div><pre id="message"></pre>
<script>
let AUTHORITY=null,SESSION=null;const states=new Map();let sessionStartedAt=null;
const byId=id=>document.getElementById(id);const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function notesOk(v,n=20){return String(v||'').trim().length>=n}
function addEvent(state,type){if(state.invalid)return;const event={sequence:state.events.length+1,anchor_id:state.row.anchor_id,type,wall_time_ms:Date.now(),media_time_seconds:Number(state.audio.currentTime.toFixed(3)),playback_rate:state.audio.playbackRate};state.events.push(event);if(!sessionStartedAt)sessionStartedAt=new Date(event.wall_time_ms).toISOString();if(type==='ended')state.ended=true}
function coverage(state){let total=0,active=false,prev=null;for(const event of state.events){if(prev&&active&&['timeupdate','pause','ended'].includes(event.type))total+=Math.max(0,event.media_time_seconds-prev.media_time_seconds);if(event.type==='play')active=true;if(event.type==='pause'||event.type==='ended')active=false;prev=event}return Number(total.toFixed(3))}
function complete(state){return !state.invalid&&state.ended&&coverage(state)>=state.row.expected_duration_seconds-.6}
function assessmentComplete(state){const c=state.card;return complete(state)&&c.querySelector('[name=pronunciation]').value==='pass'&&c.querySelector('[name=emotion]').value==='pass'&&c.querySelector('[name=conflict]').value==='none'&&Number(c.querySelector('[name=defects]').value)===0&&notesOk(c.querySelector('[name=defectNotes]').value,12)&&notesOk(c.querySelector('[name=sceneNotes]').value)&&notesOk(c.querySelector('[name=castingNotes]').value)&&c.querySelector('[name=decision]').value==='keep'}
function refresh(){for(const state of states.values()){const done=complete(state);state.card.querySelector('.status').textContent=(state.invalid?'INVALID '+state.invalid:'covered '+coverage(state).toFixed(2)+'/'+state.row.expected_duration_seconds.toFixed(2)+' · ended '+state.ended);state.card.querySelector('.status').className='status '+(done?'ok':'');state.card.querySelectorAll('select,textarea,input[type=number]').forEach(el=>el.disabled=!done)}const all=[...states.values()];const ready=all.length===2&&all.every(assessmentComplete)&&byId('attest').checked&&byId('reviewer').value.trim().length>=12&&byId('evidence').value.trim().length>=12&&byId('device').value.trim().length>=12;byId('export').disabled=!ready;byId('global').textContent=ready?'기술 재생 2/2 + 사람 평가 2/2. export는 아직 승인 전 관찰 자료입니다.':'2개 파일의 끝까지 재생·평가와 실명 대신 고유 익명 ID 입력을 기다리는 중입니다.'}
function card(row,index){return '<section class="card" data-id="'+esc(row.anchor_id)+'"><h2>'+(index+1)+'. '+esc(row.speaker_label)+' · '+esc(row.chapter_id)+'</h2><p class="quote">'+esc(row.text)+'</p><p class="status">재생 대기</p><audio controls preload="metadata" src="/audio/'+index+'"></audio><div class="grid"><label>한국어 발음<select name="pronunciation" disabled><option></option><option value="pass">pass</option><option value="fail">fail</option></select></label><label>감정 적합성<select name="emotion" disabled><option></option><option value="pass">pass</option><option value="fail">fail</option></select></label><label>역할 충돌<select name="conflict" disabled><option></option><option value="none">none</option><option value="present">present</option></select></label><label>critical defect 수<input name="defects" type="number" min="0" value="0" disabled></label><label>판정<select name="decision" disabled><option></option><option value="keep">keep</option><option value="regen">regen</option></select></label></div><label>critical defect 근거<textarea name="defectNotes" disabled></textarea></label><label>장면·감정 근거<textarea name="sceneNotes" disabled></textarea></label><label>역할·캐스팅 근거<textarea name="castingNotes" disabled></textarea></label></section>'}
function bind(){AUTHORITY.rows.forEach((row,index)=>{byId('rows').insertAdjacentHTML('beforeend',card(row,index));const c=byId('rows').lastElementChild,a=c.querySelector('audio'),s={row,card:c,audio:a,events:[],ended:false,invalid:null};states.set(row.anchor_id,s);a.addEventListener('play',()=>{if(a.playbackRate!==1){s.invalid='playback_rate';a.pause();return}addEvent(s,'play');refresh()});a.addEventListener('timeupdate',()=>{addEvent(s,'timeupdate');refresh()});a.addEventListener('pause',()=>{if(!a.ended)addEvent(s,'pause');refresh()});a.addEventListener('ended',()=>{a.currentTime=a.duration;addEvent(s,'ended');refresh()});a.addEventListener('seeking',()=>{s.invalid='seek_detected';a.pause();refresh()});a.addEventListener('ratechange',()=>{if(a.playbackRate!==1){s.invalid='rate_change_detected';a.pause()}refresh()});c.querySelectorAll('select,textarea,input').forEach(el=>{el.addEventListener('input',refresh);el.addEventListener('change',refresh)})});['reviewer','evidence','device','attest'].forEach(id=>{byId(id).addEventListener('input',refresh);byId(id).addEventListener('change',refresh)});refresh()}
async function hashText(v){const b=new TextEncoder().encode(v);return [...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(x=>x.toString(16).padStart(2,'0')).join('')}
byId('export').addEventListener('click',async()=>{try{refresh();if(byId('export').disabled)throw new Error('청취·평가 조건이 아직 닫혀 있습니다.');const completed=new Date().toISOString();const rows=AUTHORITY.rows.map(row=>{const s=states.get(row.anchor_id),c=s.card;return{...row,covered_playback_seconds:coverage(s),ended_observed:s.ended,full_playback_completed:complete(s),playback_events:s.events,korean_pronunciation:c.querySelector('[name=pronunciation]').value,emotion_fit:c.querySelector('[name=emotion]').value,role_conflict:c.querySelector('[name=conflict]').value,critical_defect_count:Number(c.querySelector('[name=defects]').value),critical_defect_notes:c.querySelector('[name=defectNotes]').value.trim(),scene_fit_notes:c.querySelector('[name=sceneNotes]').value.trim(),casting_notes:c.querySelector('[name=castingNotes]').value.trim(),decision:c.querySelector('[name=decision]').value}});const events=rows.flatMap(r=>r.playback_events);const out={schema:'${P1_CANARY_REVIEW_SCHEMA}',template_only:false,self_test_fixture:false,evidence_id:byId('evidence').value.trim(),reviewer_id:byId('reviewer').value.trim(),listening_device:byId('device').value.trim(),session_started_at:sessionStartedAt,session_completed_at:completed,actual_human_session_attested:byId('attest').checked,capture_session_id:SESSION.capture_session_id,challenge_nonce:SESSION.challenge_nonce,playback_session_authority_sha256:SESSION.authority_sha256,source_report_sha256:AUTHORITY.source_report_sha256,source_manifest_sha256:AUTHORITY.source_manifest_sha256,casting_manifest_sha256:AUTHORITY.casting_manifest_sha256,rows,playback_event_log_sha256:await hashText(JSON.stringify(events)),human_listening_approved:false,casting_approved:false,p1_batch_14_allowed:false,release_approved:false,release_go_allowed:false};const blob=new Blob([JSON.stringify(out,null,2)+'\n'],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='APR031_P1_VOICEBOX_CANARY_LISTENING_EXPORT.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);byId('message').textContent='관찰 export 완료. 별도 importer와 exact-hash 재검증 전에는 승인되지 않습니다.'}catch(error){byId('message').textContent='차단: '+error.message}});
Promise.all([fetch('/api/authority',{cache:'no-store'}).then(r=>r.json()),fetch('/api/session',{cache:'no-store'}).then(r=>r.json())]).then(([a,s])=>{AUTHORITY=a;SESSION=s;bind()}).catch(e=>{byId('message').textContent='초기화 실패: '+e.message});
</script></body></html>`;
}

function sessionAuthority(authority, port) {
  const issued = Date.now();
  return {
    schema: P1_CANARY_SESSION_SCHEMA,
    capture_session_id: `P1-VB-${new Date(issued).toISOString().replace(/[-:.]/gu, "")}-${crypto.randomBytes(6).toString("hex")}`,
    challenge_nonce: crypto.randomBytes(16).toString("hex"),
    issued_at: new Date(issued).toISOString(),
    expires_at: new Date(issued + 6 * 60 * 60 * 1000).toISOString(),
    host,
    port,
    source_report_sha256: authority.report_sha256,
    source_manifest_sha256: authority.source_manifest_sha256,
    casting_manifest_sha256: authority.casting_manifest_sha256,
    human_listening_approved: false,
    release_go_allowed: false,
  };
}

function writeSession(authority, port) {
  const paths = p1CanaryPaths(root);
  const session = sessionAuthority(authority, port);
  const bytes = Buffer.from(json(session), "utf8");
  const attemptRoot = path.join(root, "docs", "ops", "attempts", "p1-voicebox-canary-review-sessions", session.capture_session_id);
  if (fs.existsSync(attemptRoot)) throw new Error("review_session_collision");
  fs.mkdirSync(attemptRoot, { recursive: true });
  fs.writeFileSync(path.join(attemptRoot, "session-authority.json"), bytes, { flag: "wx" });
  fs.writeFileSync(paths.session, bytes, "utf8");
  return { session, bytes, sha256: sha256Bytes(bytes), attemptRoot };
}

function publicAuthority(authority) {
  return {
    schema: "donggrol.apr031.p1_voicebox_canary_review_authority.v1",
    source_report_sha256: authority.report_sha256,
    source_manifest_sha256: authority.source_manifest_sha256,
    casting_manifest_sha256: authority.casting_manifest_sha256,
    rows: authority.rows,
    human_listening_approved: false,
    release_go_allowed: false,
  };
}

function auditSurface(authority, html) {
  const tokens = ["seek_detected", "rate_change_detected", "playback_events", "playback_event_log_sha256", "actual_human_session_attested", "release_go_allowed:false", "/api/session", "/api/authority"];
  const missing = tokens.filter((token) => !html.includes(token));
  return {
    schema: "donggrol.apr031.p1_voicebox_canary_review_surface_audit.v1",
    pass: authority.rows.length === 2 && missing.length === 0,
    row_count: authority.rows.length,
    source_report_sha256: authority.report_sha256,
    surface_sha256: sha256Bytes(Buffer.from(html, "utf8")),
    missing_guard_tokens: missing,
    browser_playback_telemetry_is_human_approval: false,
    release_go_allowed: false,
  };
}

const args = parseArgs(process.argv.slice(2));
const authority = loadP1CanaryAuthority(root);
const html = renderHtml();
const audit = auditSurface(authority, html);
if (args.selfTest) {
  const cases = {
    all: audit.pass,
    "seek-guard": html.includes("seek_detected") && html.includes("seeking"),
    "rate-guard": html.includes("rate_change_detected") && html.includes("playbackRate!==1"),
    "no-self-approval": html.includes("human_listening_approved:false") && html.includes("release_go_allowed:false"),
  };
  if (!Object.hasOwn(cases, args.selfTest)) throw new Error(`unknown_self_test:${args.selfTest}`);
  const pass = cases[args.selfTest] === true;
  console.log(json({ ...audit, case: args.selfTest, pass }));
  process.exit(pass ? 0 : 1);
}
if (args.audit) {
  console.log(json(audit));
  process.exit(audit.pass ? 0 : 1);
}
const sessionState = writeSession(authority, args.port);
const server = http.createServer((request, response) => {
  try {
    const url = new URL(request.url, `http://${host}:${args.port}`);
    if (request.method !== "GET") {
      response.writeHead(405, { Allow: "GET" });
      response.end("read-only");
      return;
    }
    if (url.pathname === "/") {
      response.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
      response.end(html);
      return;
    }
    if (url.pathname === "/api/authority") {
      response.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
      response.end(json(publicAuthority(authority)));
      return;
    }
    if (url.pathname === "/api/session") {
      response.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
      response.end(json({ ...sessionState.session, authority_sha256: sessionState.sha256 }));
      return;
    }
    const match = url.pathname.match(/^\/audio\/(0|1)$/u);
    if (!match) {
      response.writeHead(404);
      response.end("not found");
      return;
    }
    const row = authority.rows[Number(match[1])];
    const file = path.resolve(root, ...row.repo_file.split("/"));
    response.writeHead(200, { "Content-Type": "audio/wav", "Content-Length": fs.statSync(file).size, "Accept-Ranges": "none", "Cache-Control": "no-store" });
    fs.createReadStream(file).pipe(response);
  } catch (error) {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end(error.message);
  }
});
server.listen(args.port, host, () => console.log(`APR-031 P1 Voicebox human review: http://${host}:${args.port}`));
