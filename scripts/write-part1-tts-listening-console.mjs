import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const packetPath = "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.json";
const templatePath = "docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT.template.json";
const jsonPath = "docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.json";
const htmlPath = "docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.html";
const mdPath = "docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.md";
const targetExportPath = "docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT.json";
const minObservedPlaybackSecondsPerAudio = 3;
const totalObservedPlaybackSecondsRequired = 120;
const observedAudioStreamsRequired = 40;

async function readJson(relativePath, fallback = null) {
  try {
    const text = await readFile(path.join(root, relativePath), "utf8");
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch {
    return fallback;
  }
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function escapeAttribute(value) {
  return escapeHtml(value).replaceAll("'", "&#39;");
}

function normalize(value) {
  return String(value ?? "").replaceAll("|", "/").replace(/\r?\n/gu, " ");
}

function jsonForScript(value) {
  return JSON.stringify(value).replaceAll("<", "\\u003c").replaceAll(">", "\\u003e").replaceAll("&", "\\u0026");
}

function fileSrc(relativePath) {
  const clean = String(relativePath ?? "").replaceAll("\\", "/");
  return clean ? `../../${clean}` : "";
}

function browserPath(relativePath, suppliedBrowserPath = "") {
  if (suppliedBrowserPath) return suppliedBrowserPath;
  const clean = String(relativePath ?? "").replaceAll("\\", "/");
  return clean.startsWith("public/") ? `/${clean.slice("public/".length)}` : clean;
}

function rowFromPacketLine(line) {
  const runtimeRelative = line.runtime?.relative_path ?? "";
  const chatterboxRelative = line.chatterbox?.relative_path ?? "";
  return {
    no: Number(line.no ?? 0),
    event_id: String(line.runtime_event_id ?? "").trim(),
    chapter_id: line.chapter_id ?? "",
    label: line.korean_label ?? line.runtime_event_id ?? "",
    default_runtime_score: null,
    default_chatterbox_score: null,
    default_decision: "pending",
    default_notes: "",
    runtime: {
      relative_path: runtimeRelative,
      browser_path: browserPath(runtimeRelative, line.runtime?.browser_path ?? ""),
      file_src: fileSrc(runtimeRelative),
      exists: line.runtime?.exists === true,
      duration_seconds: line.runtime?.duration_seconds ?? null,
      avg_bitrate_kbps: line.runtime?.avg_bitrate_kbps ?? null,
      sha256: line.runtime?.sha256 ?? "",
      sha256_short: line.runtime?.sha256_short ?? "",
    },
    chatterbox: {
      relative_path: chatterboxRelative,
      browser_path: browserPath(chatterboxRelative, line.chatterbox?.browser_path ?? ""),
      file_src: fileSrc(chatterboxRelative),
      exists: line.chatterbox?.exists === true,
      duration_seconds: line.chatterbox?.duration_seconds ?? null,
      provider: line.chatterbox?.provider ?? "chatterbox-multilingual-v2",
      status: line.chatterbox?.status ?? "missing",
    },
  };
}

function buildConsole(packet, template) {
  const rows = (packet.lines ?? []).map(rowFromPacketLine);
  return {
    schema: "donggrol.part1.tts_20line_listening_console.v1",
    generated_at: new Date().toISOString(),
    source_packet_json: packetPath,
    source_packet: "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html",
    source_packet_generated_at: packet.generated_at ?? "",
    source_template_json: templatePath,
    source_template_generated_at: template?.template_generated_at ?? "",
    runtime_audio_set_fingerprint: packet.runtime_audio_set_fingerprint ?? "",
    target_export_path: targetExportPath,
    html_path: htmlPath,
    markdown_path: mdPath,
    json_path: jsonPath,
    row_count: rows.length,
    rows,
    default_decision_owner: "",
    default_exported_at: "",
    template_only: true,
    use_as_proof: false,
    ready_for_manual_import: false,
    public_go_allowed: false,
    manual_score_autofill_allowed: false,
    scorecard_item: "950-14",
    scorecard_950_14_status: "pending_manual",
    allowed_decisions: ["pending", "keep_runtime", "promote_chatterbox", "regen_needed", "waive"],
    export_contract: {
      schema: "donggrol.part1.tts_20line_comparison_export.v1",
      source_packet: "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html",
      source_packet_json: packetPath,
      target_export_path: targetExportPath,
      public_go_allowed: false,
      manual_score_autofill_allowed: false,
      minimum_selected_score_average: 90,
      note_quality_guard_required: true,
      duplicate_note_rows_required: 0,
      similar_note_rows_required: 0,
      playback_observation_guard_required: true,
      min_observed_playback_seconds_per_audio: minObservedPlaybackSecondsPerAudio,
      total_observed_playback_seconds_required: totalObservedPlaybackSecondsRequired,
      observed_audio_streams_required: observedAudioStreamsRequired,
      accountable_identity_guard_required: true,
    },
    accountability_guard: {
      enabled: true,
      field: "decision_owner",
      rejects_placeholder_identity: true,
      requires_non_placeholder_human_identity: true,
      proof_claim_allowed: false,
      public_go_allowed: false,
      manual_score_autofill_allowed: false,
      note: "Blocks placeholder decision-owner names such as self-test, test, anonymous, sample, or role-only labels.",
    },
    playback_observation_guard: {
      enabled: true,
      observed_in_browser_only: true,
      min_observed_playback_seconds_per_audio: minObservedPlaybackSecondsPerAudio,
      total_observed_playback_seconds_required: totalObservedPlaybackSecondsRequired,
      required_runtime_audio_rows: rows.length,
      required_chatterbox_audio_rows: rows.length,
      required_audio_streams: rows.length * 2,
      proof_claim_allowed: false,
      public_go_allowed: false,
      manual_score_autofill_allowed: false,
      note: "Observed playback telemetry raises friction against fast-fill TTS comparison exports but remains human-listening context only and not standalone proof.",
    },
    operator_rules: [
      "Listen to runtime and Chatterbox audio for every row before entering scores.",
      `Each runtime and Chatterbox audio control must accumulate at least ${minObservedPlaybackSecondsPerAudio} seconds of observed browser playback before export.`,
      `The total observed TTS comparison playback must be at least ${totalObservedPlaybackSecondsRequired} seconds across 40 audio controls.`,
      "Keep every row pending until the listener has actually chosen a decision.",
      "Use an accountable decision_owner identity; placeholder names such as self-test, test, anonymous, sample, or role-only labels are rejected.",
      "For regen_needed or waive, enter the score actually heard for the current runtime; a low selected score intentionally keeps the export not ready until the issue is resolved.",
      "Every row must include a row-specific note, at least 24 characters and 5 words, with listening substance such as runtime, Chatterbox, TTS, voice, line, tone, pace, pronunciation, noise, volume, timing, or emotion.",
      "Near-duplicate notes that only change row numbers, order words, or tiny suffixes are rejected.",
      "Export JSON from the browser, then run npm run ops:part1:tts-evidence-closeout -- --confirm-real-listening so the closeout runner inspects duplicate download candidates, imports the real export, audits it, and reruns the doctor.",
      "Use --input on the closeout runner only after intentionally selecting an exact numbered browser download.",
      "This console is not proof and cannot open Public GO.",
    ],
  };
}

function renderRow(row) {
  return [
    `<tr data-event-id="${escapeAttribute(row.event_id)}">`,
    `<td class="index">${row.no}</td>`,
    `<td><strong>${escapeHtml(row.chapter_id)}</strong><span>${escapeHtml(row.label)}</span><code>${escapeHtml(row.event_id)}</code></td>`,
    `<td><audio controls preload="none" data-audio-kind="runtime" src="${escapeAttribute(row.runtime.file_src)}"></audio><small>${escapeHtml(row.runtime.duration_seconds ?? "")}s / ${escapeHtml(row.runtime.sha256_short)}</small><small data-field="runtime_playback_observed">0s observed</small></td>`,
    `<td><audio controls preload="none" data-audio-kind="chatterbox" src="${escapeAttribute(row.chatterbox.file_src)}"></audio><small>${escapeHtml(row.chatterbox.duration_seconds ?? "")}s / ${escapeHtml(row.chatterbox.provider)}</small><small data-field="chatterbox_playback_observed">0s observed</small></td>`,
    `<td><input inputmode="decimal" type="number" min="0" max="100" step="1" data-field="runtime_score" aria-label="Runtime score for ${escapeAttribute(row.event_id)}"></td>`,
    `<td><input inputmode="decimal" type="number" min="0" max="100" step="1" data-field="chatterbox_score" aria-label="Chatterbox score for ${escapeAttribute(row.event_id)}"></td>`,
    `<td><select data-field="decision" aria-label="Decision for ${escapeAttribute(row.event_id)}"><option value="pending" selected>pending</option><option value="keep_runtime">keep_runtime</option><option value="promote_chatterbox">promote_chatterbox</option><option value="regen_needed">regen_needed</option><option value="waive">waive</option></select></td>`,
    `<td><textarea rows="2" data-field="notes" aria-label="Notes for ${escapeAttribute(row.event_id)}"></textarea></td>`,
    "</tr>",
  ].join("");
}

function renderHtml(consoleData) {
  const rows = consoleData.rows.map(renderRow).join("\n");
  return [
    "<!doctype html>",
    '<html lang="en">',
    "<head>",
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    "<title>Part 1 TTS 20-line Listening Console</title>",
    "<style>",
    ":root{color-scheme:dark;--bg:#101216;--panel:#181c22;--line:#303743;--text:#f3f5f7;--muted:#a8b0bd;--accent:#7cc7ff;--warn:#f1c86b}",
    "*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font-family:Segoe UI,Arial,sans-serif;font-size:14px;line-height:1.45}",
    "header{position:sticky;top:0;z-index:2;background:rgba(16,18,22,.96);border-bottom:1px solid var(--line);padding:16px 20px}",
    "h1{margin:0 0 8px;font-size:22px;letter-spacing:0}p{margin:0;color:var(--muted)}main{padding:18px 20px 28px}",
    ".meta,.toolbar{display:flex;flex-wrap:wrap;gap:10px;margin-top:12px}.pill{border:1px solid var(--line);border-radius:6px;padding:6px 8px;background:var(--panel);color:var(--muted)}",
    ".toolbar{align-items:end}.field{display:grid;gap:5px}.field label{font-size:12px;color:var(--muted)}input,select,textarea,button{border:1px solid var(--line);border-radius:6px;background:#0f1318;color:var(--text);font:inherit}",
    "input,select,textarea{padding:8px;min-width:0}textarea{resize:vertical;width:100%}button{padding:9px 12px;cursor:pointer;background:#17202a}button:hover{border-color:var(--accent)}",
    ".danger{color:var(--warn)}.status{margin-top:10px;color:var(--muted)}table{width:100%;border-collapse:collapse;table-layout:fixed;background:var(--panel);border:1px solid var(--line)}",
    "th,td{border-bottom:1px solid var(--line);padding:10px;vertical-align:top}th{position:sticky;top:102px;background:#151a20;text-align:left;color:var(--muted);font-size:12px}",
    "td.index{width:42px;color:var(--muted)}td span,td small,td code{display:block;color:var(--muted);margin-top:4px;word-break:break-word}audio{width:100%;min-width:130px}",
    "td:nth-child(5),td:nth-child(6){width:80px}td:nth-child(8){width:22%}.output{width:100%;min-height:220px;margin-top:14px;font-family:Consolas,monospace;white-space:pre}",
    "@media(max-width:900px){table,thead,tbody,tr,th,td{display:block}thead{display:none}tr{border-bottom:2px solid var(--line)}th{position:static}td{border-bottom:0}audio{min-width:0}.toolbar{display:grid}.field{width:100%}}",
    "</style>",
    "</head>",
    "<body>",
    "<header>",
    "<h1>Part 1 TTS 20-line Listening Console</h1>",
    '<p class="danger">Operator entry only. This page starts blank, does not write repo files, and cannot open Public GO.</p>',
    '<div class="meta">',
    `<span class="pill">packet ${escapeHtml(consoleData.source_packet_generated_at)}</span>`,
    `<span class="pill">fingerprint ${escapeHtml(consoleData.runtime_audio_set_fingerprint)}</span>`,
    `<span class="pill">rows ${consoleData.row_count}</span>`,
    `<span class="pill">target ${escapeHtml(consoleData.target_export_path)}</span>`,
    "</div>",
    '<div class="toolbar">',
    '<div class="field"><label for="decisionOwner">decision_owner</label><input id="decisionOwner" autocomplete="off"></div>',
    '<div class="field"><label for="exportedAt">exported_at ISO</label><input id="exportedAt" autocomplete="off" placeholder="YYYY-MM-DDTHH:mm:ss.sssZ"></div>',
    '<button type="button" id="stampTime">Set current time</button>',
    '<button type="button" id="buildJson">Build JSON</button>',
    '<button type="button" id="copyJson">Copy JSON</button>',
    '<button type="button" id="downloadJson" disabled>Download JSON</button>',
    "</div>",
    '<div class="status" id="status">pending rows: 20 / selected score rows: 0 / average: pending</div>',
    "</header>",
    "<main>",
    "<table>",
    "<thead><tr><th>#</th><th>Event</th><th>Runtime</th><th>Chatterbox</th><th>Runtime score</th><th>Chatterbox score</th><th>Decision</th><th>Notes</th></tr></thead>",
    `<tbody>${rows}</tbody>`,
    "</table>",
    '<textarea class="output" id="jsonOutput" spellcheck="false" aria-label="Export JSON output"></textarea>',
    "</main>",
    "<script>",
    `const consoleData = ${jsonForScript(consoleData)};`,
    "const rows = consoleData.rows;",
    "const numberOrNull = (value) => value === '' || value == null ? null : Number(value);",
    "const scoreForDecision = (row) => row.decision === 'promote_chatterbox' ? row.chatterbox_score : row.runtime_score;",
    "const noteSignalPattern=/(?:\\b(runtime|chatterbox|tts|voice|line|tone|pace|pronunciation|noise|clip|volume|timing|emotion|breath|clarity|dialogue|narration|regen|waive)\\b|\\uC74C\\uC131|\\uB300\\uC0AC|\\uBC1C\\uC74C|\\uD1A4|\\uC18D\\uB3C4|\\uBCFC\\uB968|\\uC7A1\\uC74C|\\uB04A\\uAE40|\\uAC10\\uC815|\\uD638\\uD761|\\uBA85\\uB8CC|\\uD0C0\\uC774\\uBC0D|\\uC7AC\\uC0DD\\uC131)/iu;",
    "const genericNoteKeys=new Set(['ok','good','sounds good','fine','nice','keep','pass','clear listening pass','self test decision note','self test regen needed decision note','self test waive decision note','\\uC88B\\uC74C','\\uC88B\\uB2E4','\\uAD1C\\uCC2E\\uC74C','\\uAD1C\\uCC2E\\uB2E4','\\uD1B5\\uACFC','\\uC624\\uCF00\\uC774']);",
    "const noteSimilarityIgnoredTokens=new Set(['row','rows','slot','slots','event','events','note','notes','same','copy','copied','across','every','each','self','test','variant','one','two','three','four','five','six','seven','eight','nine','ten','first','second','third','fourth','fifth']);",
    "const identityPlaceholderKeys=new Set(['test','self test','selftest','tester','qa','operator','reviewer','owner','user','admin','anonymous','anon','none','n a','na','sample','placeholder']);",
    "const identityPlaceholderPattern=/(?:^|\\s)(?:self test|selftest|placeholder|sample|anonymous|anon|test|tester)(?:\\s|$)/u;",
    "function noteKey(value){return String(value||'').toLowerCase().replace(/[^\\p{L}\\p{N}]+/gu,' ').trim().replace(/\\s+/gu,' ')}",
    "function accountableIdentity(value){const text=String(value||'').trim();const key=noteKey(text);return text.length>=3&&/[\\p{L}]{2,}/u.test(text)&&!identityPlaceholderKeys.has(key)&&!identityPlaceholderPattern.test(key)}",
    "function noteWordCount(value){const key=noteKey(value);return key?key.split(' ').filter(Boolean).length:0}",
    "function duplicateNoteKeys(rows){const counts=new Map();rows.forEach((row)=>{const key=noteKey(row.notes);if(key)counts.set(key,(counts.get(key)||0)+1)});return new Set([...counts.entries()].filter(([,count])=>count>1).map(([key])=>key))}",
    "function meaningfulNoteTokens(value){return [...new Set(noteKey(value).split(' ').filter((token)=>token.length>=3&&!/[0-9]/u.test(token)&&!noteSimilarityIgnoredTokens.has(token)))]}",
    "function nearDuplicateMatch(leftTokens,rightTokens){const left=new Set(leftTokens);const right=new Set(rightTokens);const smaller=Math.min(left.size,right.size);if(smaller<4)return false;const union=new Set([...left,...right]);if(union.size===0)return false;let overlap=0;for(const token of left){if(right.has(token))overlap+=1}const jaccard=overlap/union.size;const coverage=overlap/smaller;return jaccard>=0.82||(coverage>=0.8&&union.size<=Math.max(left.size,right.size)+2)}",
    "function similarNoteIds(rows){const items=rows.map((row)=>({id:row.event_id,tokens:meaningfulNoteTokens(row.notes)}));const similar=new Set();for(let index=0;index<items.length;index+=1){for(let other=index+1;other<items.length;other+=1){if(nearDuplicateMatch(items[index].tokens,items[other].tokens)){similar.add(items[index].id);similar.add(items[other].id)}}}return similar}",
    "function concreteNote(value){const text=String(value||'').trim();const key=noteKey(text);return text.length>=24&&noteWordCount(text)>=5&&!genericNoteKeys.has(key)&&noteSignalPattern.test(text)}",
    `const minObservedPlaybackSecondsPerAudio=${minObservedPlaybackSecondsPerAudio};`,
    `const totalObservedPlaybackSecondsRequired=${totalObservedPlaybackSecondsRequired};`,
    `const observedAudioStreamsRequired=${observedAudioStreamsRequired};`,
    "const playbackKinds=['runtime','chatterbox'];",
    "const playbackByAudio=new Map(rows.flatMap((row)=>playbackKinds.map((kind)=>[`${row.event_id}:${kind}`,{observed_seconds:0,max_position_seconds:0,play_events:0,ended:false,last_media_time:null}])));",
    "function playbackFor(eventId,kind){return playbackByAudio.get(`${eventId}:${kind}`)||{observed_seconds:0,max_position_seconds:0,play_events:0,ended:false,last_media_time:null}}",
    "function playbackSnapshot(eventId,kind){const state=playbackFor(eventId,kind);return{observed_playback_seconds:Number(state.observed_seconds.toFixed(2)),max_observed_position_seconds:Number(state.max_position_seconds.toFixed(2)),audio_play_events:state.play_events,audio_ended_observed:state.ended}}",
    "function playbackReadyState(state){const observed=state.observed_seconds??state.observed_playback_seconds??0;return Number(observed)>=minObservedPlaybackSecondsPerAudio&&Number(state.audio_play_events??state.play_events??0)>0}",
    "function playbackReadyAudioStreams(rows){return rows.reduce((count,row)=>count+(playbackReadyState(row.runtime)?1:0)+(playbackReadyState(row.chatterbox)?1:0),0)}",
    "function updatePlaybackDisplay(eventId,kind){const tr=document.querySelector(`[data-event-id=\"${CSS.escape(eventId)}\"]`);if(!tr)return;const target=tr.querySelector(`[data-field=\"${kind}_playback_observed\"]`);if(target){const state=playbackFor(eventId,kind);target.textContent=`${Math.floor(state.observed_seconds)}s observed / min ${minObservedPlaybackSecondsPerAudio}s`}}",
    "function bindPlaybackObservers(){for(const base of rows){const tr=document.querySelector(`[data-event-id=\"${CSS.escape(base.event_id)}\"]`);if(!tr)continue;for(const kind of playbackKinds){const audio=tr.querySelector(`audio[data-audio-kind=\"${kind}\"]`);if(!audio)continue;const state=playbackFor(base.event_id,kind);const sync=()=>{state.max_position_seconds=Math.max(state.max_position_seconds,Number(audio.currentTime||0));updatePlaybackDisplay(base.event_id,kind);refresh()};audio.addEventListener('play',()=>{state.play_events+=1;state.last_media_time=Number(audio.currentTime||0);sync()});audio.addEventListener('timeupdate',()=>{const current=Number(audio.currentTime||0);if(state.last_media_time!==null){const delta=current-state.last_media_time;if(delta>0&&delta<=3)state.observed_seconds+=delta}state.last_media_time=current;sync()});audio.addEventListener('seeked',()=>{state.last_media_time=Number(audio.currentTime||0);sync()});audio.addEventListener('ended',()=>{state.ended=true;sync()});updatePlaybackDisplay(base.event_id,kind)}}}",
    "function collectRows(){return rows.map((base)=>{const tr=document.querySelector(`[data-event-id=\"${CSS.escape(base.event_id)}\"]`);return{no:base.no,event_id:base.event_id,chapter_id:base.chapter_id,label:base.label,runtime_score:numberOrNull(tr.querySelector('[data-field=\"runtime_score\"]').value),chatterbox_score:numberOrNull(tr.querySelector('[data-field=\"chatterbox_score\"]').value),decision:tr.querySelector('[data-field=\"decision\"]').value,notes:tr.querySelector('[data-field=\"notes\"]').value,runtime:{relative_path:base.runtime.relative_path,browser_path:base.runtime.browser_path,duration_seconds:base.runtime.duration_seconds,avg_bitrate_kbps:base.runtime.avg_bitrate_kbps,sha256:base.runtime.sha256,sha256_short:base.runtime.sha256_short,...playbackSnapshot(base.event_id,'runtime')},chatterbox:{relative_path:base.chatterbox.relative_path,browser_path:base.chatterbox.browser_path,duration_seconds:base.chatterbox.duration_seconds,provider:base.chatterbox.provider,status:base.chatterbox.status,...playbackSnapshot(base.event_id,'chatterbox')}}})}",
    "function buildExport(){const exportRows=collectRows();const duplicateKeys=duplicateNoteKeys(exportRows);const similarIds=similarNoteIds(exportRows);const decided=exportRows.filter((row)=>row.decision&&row.decision!=='pending').length;const selected=exportRows.map(scoreForDecision).filter((score)=>Number.isFinite(score));const average=selected.length===20?Number((selected.reduce((sum,score)=>sum+score,0)/selected.length).toFixed(2)):null;const owner=document.getElementById('decisionOwner').value.trim();const exportedAt=document.getElementById('exportedAt').value.trim();const accountableOwner=accountableIdentity(owner);const concreteNotes=exportRows.filter((row)=>concreteNote(row.notes)).length;const duplicateNotes=exportRows.filter((row)=>duplicateKeys.has(noteKey(row.notes))).length;const similarNotes=exportRows.filter((row)=>similarIds.has(row.event_id)).length;const observedRuntime=exportRows.filter((row)=>playbackReadyState(row.runtime)).length;const observedChatterbox=exportRows.filter((row)=>playbackReadyState(row.chatterbox)).length;const observedStreams=observedRuntime+observedChatterbox;const observedSeconds=exportRows.flatMap((row)=>[Number(row.runtime.observed_playback_seconds||0),Number(row.chatterbox.observed_playback_seconds||0)]);const minObserved=observedSeconds.length?Math.min(...observedSeconds):0;const totalObserved=Number(observedSeconds.reduce((sum,value)=>sum+value,0).toFixed(2));const noteQualityGuard=concreteNotes===20&&duplicateNotes===0&&similarNotes===0;const playbackObservationGuard=observedStreams===observedAudioStreamsRequired&&totalObserved>=totalObservedPlaybackSecondsRequired;const ready=decided===20&&selected.length===20&&average>=90&&accountableOwner&&exportedAt!==''&&noteQualityGuard&&playbackObservationGuard;return{schema:'donggrol.part1.tts_20line_comparison_export.v1',generated_at:consoleData.source_packet_generated_at,source_packet:consoleData.source_packet,source_packet_json:consoleData.source_packet_json,runtime_audio_set_fingerprint:consoleData.runtime_audio_set_fingerprint,exported_at:exportedAt,decision_owner:owner,rows:exportRows,decided_rows:decided,concrete_note_rows:concreteNotes,duplicate_note_rows:duplicateNotes,similar_note_rows:similarNotes,observed_runtime_audio_rows:observedRuntime,observed_chatterbox_audio_rows:observedChatterbox,observed_audio_streams:observedStreams,min_observed_playback_seconds:Number(minObserved.toFixed(2)),total_observed_playback_seconds:totalObserved,note_quality_guard_pass:noteQualityGuard,playback_observation_guard_pass:playbackObservationGuard,accountable_identity_guard_pass:accountableOwner,ready_for_manual_import:ready,public_go_allowed:false,manual_score_autofill_allowed:false,template_only:false,use_as_proof:false,selected_score_average:average}}",
    "function refresh(){const data=buildExport();document.getElementById('jsonOutput').value=JSON.stringify(data,null,2);const pending=20-data.decided_rows;const selected=data.rows.map(scoreForDecision).filter((score)=>Number.isFinite(score)).length;const download=document.getElementById('downloadJson');download.disabled=!data.ready_for_manual_import;download.title=data.ready_for_manual_import?'Ready to download':'Complete accountable non-placeholder owner, timestamp, 20 decisions, selected scores, average >=90, observed playback on both audio sets, and substantive unique non-similar notes for all rows';document.getElementById('status').textContent=`pending rows: ${pending} / selected score rows: ${selected} / average: ${data.selected_score_average??'pending'} / playback streams: ${data.observed_audio_streams}/${observedAudioStreamsRequired} / playback total: ${data.total_observed_playback_seconds}s / accountable owner: ${data.accountable_identity_guard_pass} / substantive notes: ${data.concrete_note_rows} / duplicate notes: ${data.duplicate_note_rows} / similar notes: ${data.similar_note_rows} / ready: ${data.ready_for_manual_import}`;return data}",
    "document.getElementById('stampTime').addEventListener('click',()=>{document.getElementById('exportedAt').value=new Date().toISOString();refresh()});",
    "document.getElementById('buildJson').addEventListener('click',refresh);",
    "document.getElementById('copyJson').addEventListener('click',async()=>{const data=refresh();await navigator.clipboard.writeText(JSON.stringify(data,null,2));document.getElementById('status').textContent+=' / copied'});",
    "document.getElementById('downloadJson').addEventListener('click',()=>{const data=refresh();if(!data.ready_for_manual_import){document.getElementById('status').textContent+=' / download blocked until complete';return}const blob=new Blob([JSON.stringify(data,null,2)+'\\n'],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='PART1_TTS_20LINE_COMPARISON_EXPORT.json';a.click();URL.revokeObjectURL(a.href)});",
    "document.addEventListener('input',refresh);document.addEventListener('change',refresh);bindPlaybackObservers();refresh();",
    "</script>",
    "</body>",
    "</html>",
    "",
  ].join("\n");
}

function renderMarkdown(consoleData) {
  const tableRows = consoleData.rows.map(
    (row) =>
      `| ${row.no} | ${row.chapter_id} | ${row.event_id} | ${normalize(row.label)} | ${row.default_decision} |  |  | \`${normalize(row.runtime.relative_path)}\` | \`${normalize(row.chatterbox.relative_path)}\` |`,
  );
  return [
    "# Part 1 TTS 20-line Listening Console",
    "",
    `- generated_at: ${consoleData.generated_at}`,
    `- source_packet_generated_at: ${consoleData.source_packet_generated_at}`,
    `- runtime_audio_set_fingerprint: \`${consoleData.runtime_audio_set_fingerprint}\``,
    `- html: \`${consoleData.html_path}\``,
    `- target_export_path: \`${consoleData.target_export_path}\``,
    `- template_only: ${consoleData.template_only}`,
    `- use_as_proof: ${consoleData.use_as_proof}`,
    `- ready_for_manual_import: ${consoleData.ready_for_manual_import}`,
    `- public_go_allowed: ${consoleData.public_go_allowed}`,
    `- manual_score_autofill_allowed: ${consoleData.manual_score_autofill_allowed}`,
    `- playback_observation_guard_enabled: ${consoleData.playback_observation_guard.enabled}`,
    `- min_observed_playback_seconds_per_audio: ${consoleData.playback_observation_guard.min_observed_playback_seconds_per_audio}`,
    `- total_observed_playback_seconds_required: ${consoleData.playback_observation_guard.total_observed_playback_seconds_required}`,
    `- default_decision_owner: ${consoleData.default_decision_owner || "(blank)"}`,
    `- default_exported_at: ${consoleData.default_exported_at || "(blank)"}`,
    "",
    "## Operator Rules",
    "",
    ...consoleData.operator_rules.map((rule) => `- ${rule}`),
    "",
    "## Rows",
    "",
    "| no | chapter | event_id | label | default_decision | runtime_score | chatterbox_score | runtime_audio | chatterbox_audio |",
    "| ---: | --- | --- | --- | --- | ---: | ---: | --- | --- |",
    ...tableRows,
    "",
  ].join("\n");
}

const [packet, template] = await Promise.all([readJson(packetPath, {}), readJson(templatePath, {})]);
const consoleData = buildConsole(packet, template);
await mkdir(outputDir, { recursive: true });
await writeFile(path.join(root, jsonPath), `${JSON.stringify(consoleData, null, 2)}\n`, "utf8");
await writeFile(path.join(root, htmlPath), renderHtml(consoleData), "utf8");
await writeFile(path.join(root, mdPath), renderMarkdown(consoleData), "utf8");

console.log(
  JSON.stringify(
    {
      schema: consoleData.schema,
      generated_at: consoleData.generated_at,
      source_packet_generated_at: consoleData.source_packet_generated_at,
      runtime_audio_set_fingerprint: consoleData.runtime_audio_set_fingerprint,
      rows: consoleData.row_count,
      target_export_path: consoleData.target_export_path,
      template_only: consoleData.template_only,
      ready_for_manual_import: consoleData.ready_for_manual_import,
      public_go_allowed: consoleData.public_go_allowed,
      manual_score_autofill_allowed: consoleData.manual_score_autofill_allowed,
      html: htmlPath,
      json: jsonPath,
      markdown: mdPath,
    },
    null,
    2,
  ),
);
