import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const OPS = path.join(ROOT, "docs", "ops");
const WRITE = process.argv.includes("--write");
const SELF_TEST = process.argv.find((arg) => arg.startsWith("--self-test-"))?.slice("--self-test-".length) ?? null;

const AUTHORITY_ROOT = "F:\\DonggriPlatform_Asset\\codex\\logs\\DonggrolGameBook\\20260729-wave12-closeout";
const AUTHORITY_MANIFEST = path.join(AUTHORITY_ROOT, "P4_SIX_LINE_CANARY_V1.json");
const AUTHORITY_MANIFEST_SHA256 = "245d4e69fbf018f41d8524686add4a4af3eeaff061058cd1f7daf86b1ac24b07";
const VOICE_MANIFEST = path.join(ROOT, "public", "runtime-content", "voice-profiles.json");
const OUT = {
  html: path.join(OPS, "P4_VOICEBOX_SIX_LINE_CANARY_LISTENING_CONSOLE.html"),
  template: path.join(OPS, "P4_VOICEBOX_SIX_LINE_CANARY_LISTENING_EXPORT.template.json"),
  auditJson: path.join(OPS, "P4_VOICEBOX_SIX_LINE_CANARY_LISTENING_AUDIT.json"),
  auditMarkdown: path.join(OPS, "P4_VOICEBOX_SIX_LINE_CANARY_LISTENING_AUDIT.md")
};
const EXPECTED_ANCHORS = [
  "tts_w11_021_shin_dogyeom_entry",
  "tts_w11_022_mo_eunjae_registry",
  "tts_w11_023_moon_rahee_registry",
  "tts_w11_037_shin_dogyeom_route",
  "tts_w11_024_cha_munsik_entry",
  "tts_w11_038_yoon_haein_ch19_route"
];

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/u, ""));
}

function sha256Buffer(buffer) {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

function sha256File(file) {
  return sha256Buffer(fs.readFileSync(file));
}

function repoRelative(file) {
  return path.relative(ROOT, file).replaceAll("\\", "/");
}

function round(value, digits = 3) {
  return Number(Number(value).toFixed(digits));
}

function parseWav(file) {
  const buffer = fs.readFileSync(file);
  if (buffer.length < 44 || buffer.toString("ascii", 0, 4) !== "RIFF" || buffer.toString("ascii", 8, 12) !== "WAVE") {
    return { parse_ok: false, error: "not_riff_wave" };
  }
  let offset = 12;
  let format = null;
  let dataBytes = null;
  while (offset + 8 <= buffer.length) {
    const id = buffer.toString("ascii", offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4);
    const body = offset + 8;
    if (body + size > buffer.length) return { parse_ok: false, error: `truncated_${id.trim() || "chunk"}` };
    if (id === "fmt " && size >= 16) {
      format = {
        audio_format: buffer.readUInt16LE(body),
        channels: buffer.readUInt16LE(body + 2),
        sample_rate_hz: buffer.readUInt32LE(body + 4),
        byte_rate: buffer.readUInt32LE(body + 8),
        block_align: buffer.readUInt16LE(body + 12),
        bits_per_sample: buffer.readUInt16LE(body + 14)
      };
    }
    if (id === "data") dataBytes = size;
    offset = body + size + (size % 2);
  }
  if (!format || dataBytes === null || format.byte_rate <= 0 || format.block_align <= 0) {
    return { parse_ok: false, error: "missing_fmt_or_data" };
  }
  const samples = dataBytes / format.block_align;
  return {
    parse_ok: true,
    file_bytes: buffer.length,
    data_bytes: dataBytes,
    duration_seconds: round(dataBytes / format.byte_rate, 3),
    samples,
    ...format
  };
}

function deepClone(value) {
  return JSON.parse(JSON.stringify(value));
}

function jsonBytes(value) {
  return Buffer.from(`${JSON.stringify(value, null, 2)}\n`, "utf8");
}

function buildState() {
  const authorityBytes = fs.readFileSync(AUTHORITY_MANIFEST);
  const authority = JSON.parse(authorityBytes.toString("utf8").replace(/^\uFEFF/u, ""));
  const voiceManifest = readJson(VOICE_MANIFEST);
  const voiceById = new Map((voiceManifest.anchors ?? []).map((anchor) => [anchor.anchor_id, anchor]));
  const rows = (authority.generated ?? []).map((entry) => {
    const attemptFile = path.join(AUTHORITY_ROOT, ...entry.attempt_file.path.split("/"));
    const repoFile = path.join(ROOT, ...entry.repo_file.path.split("/"));
    const attemptExists = fs.existsSync(attemptFile);
    const repoExists = fs.existsSync(repoFile);
    const attemptWav = attemptExists ? parseWav(attemptFile) : { parse_ok: false, error: "missing" };
    const repoWav = repoExists ? parseWav(repoFile) : { parse_ok: false, error: "missing" };
    const runtimeAnchor = voiceById.get(entry.anchor_id) ?? null;
    return {
      sequence: entry.sequence,
      anchor_id: entry.anchor_id,
      part_id: entry.part_id,
      chapter_id: entry.chapter_id,
      event_id: entry.event_id,
      speaker_id: entry.speaker_id,
      speaker_label: entry.speaker_label,
      preset_voice_id: entry.preset_voice_id,
      text: entry.text,
      text_sha256: entry.text_sha256,
      seed: entry.seed,
      filename: path.basename(attemptFile),
      authority_file: attemptFile,
      repo_file: repoRelative(repoFile),
      runtime_path: entry.runtime_path,
      expected_bytes: entry.attempt_file.bytes,
      expected_sha256: entry.attempt_file.sha256,
      authority_exists: attemptExists,
      authority_observed_bytes: attemptExists ? fs.statSync(attemptFile).size : 0,
      authority_observed_sha256: attemptExists ? sha256File(attemptFile) : null,
      repo_exists: repoExists,
      repo_observed_bytes: repoExists ? fs.statSync(repoFile).size : 0,
      repo_observed_sha256: repoExists ? sha256File(repoFile) : null,
      wav: attemptWav,
      repo_wav: repoWav,
      runtime_manifest_state: runtimeAnchor ? {
        production_state: runtimeAnchor.production_state,
        generated: runtimeAnchor.generated === true,
        human_listening_approved: runtimeAnchor.human_listening_approved === true,
        casting_approved: runtimeAnchor.casting_approved === true,
        release_approved: runtimeAnchor.release_approved === true,
        runtime_path: runtimeAnchor.runtime_path
      } : null
    };
  });
  const generatedAt = new Date().toISOString();
  const template = {
    schema: "donggrol.p4.voicebox_six_line_canary_listening_export.v1",
    generated_at: generatedAt,
    template_only: true,
    use_as_proof: false,
    import_performed: false,
    import_allowed_by_this_packet: false,
    source_authority: {
      manifest_path: AUTHORITY_MANIFEST,
      manifest_sha256: sha256Buffer(authorityBytes),
      model_id: authority.model_id,
      model_revision: authority.model_revision,
      dtype: authority.dtype
    },
    operator: {
      reviewer_id: "",
      listening_device: "",
      session_started_at: "",
      exported_at: "",
      actual_human_session_attested: false
    },
    row_count: rows.length,
    completed_playback_count: 0,
    completed_assessment_count: 0,
    all_six_full_playback_completed: false,
    all_six_human_assessments_completed: false,
    human_listening_completed: false,
    human_listening_approved: false,
    casting_approved: false,
    release_approved: false,
    next_batch_allowed: false,
    rows: rows.map((row) => ({
      sequence: row.sequence,
      anchor_id: row.anchor_id,
      chapter_id: row.chapter_id,
      event_id: row.event_id,
      speaker_id: row.speaker_id,
      speaker_label: row.speaker_label,
      preset_voice_id: row.preset_voice_id,
      text: row.text,
      text_sha256: row.text_sha256,
      filename: row.filename,
      authority_file: row.authority_file,
      repo_file: row.repo_file,
      runtime_path: row.runtime_path,
      expected_bytes: row.expected_bytes,
      expected_sha256: row.expected_sha256,
      expected_duration_seconds: row.wav.duration_seconds,
      selected_file_bytes: 0,
      selected_file_sha256: "",
      exact_bytes_match: false,
      exact_sha256_match: false,
      browser_duration_seconds: null,
      duration_match: false,
      covered_playback_seconds: 0,
      ended_observed: false,
      full_playback_completed: false,
      assessment: {
        korean_pronunciation: null,
        emotion_fit: null,
        role_conflict: null,
        critical_defect_count: null,
        critical_defect_notes: "",
        scene_fit_notes: "",
        casting_notes: "",
        decision: null
      },
      assessment_completed: false,
      evidence_asset_ids: []
    })),
    safety_boundary: {
      automatic_score_allowed: false,
      automatic_human_approval_allowed: false,
      automatic_casting_approval_allowed: false,
      automatic_release_approval_allowed: false,
      automatic_next_batch_allowed: false,
      note: "A downloaded console export records operator observations only. Separate evidence review/import and state transition remain required."
    }
  };
  return {
    generatedAt,
    authority,
    authorityManifestSha256: sha256Buffer(authorityBytes),
    voiceManifest,
    rows,
    template
  };
}

function applySelfTest(state, mode) {
  if (!mode) return;
  if (mode === "false-listening") {
    state.template.rows[0].full_playback_completed = true;
  } else if (mode === "hash-drift") {
    state.rows[0].authority_observed_sha256 = "0".repeat(64);
  } else if (mode === "partial-play") {
    const row = state.template.rows[0];
    row.ended_observed = true;
    row.covered_playback_seconds = round(row.expected_duration_seconds / 2, 3);
    row.full_playback_completed = true;
  } else if (mode === "auto-approval") {
    state.template.human_listening_approved = true;
    state.template.casting_approved = true;
    state.template.release_approved = true;
  } else if (mode === "next-batch") {
    state.template.next_batch_allowed = true;
  } else {
    throw new Error(`Unknown self-test mode: ${mode}`);
  }
}

function validate(state, html) {
  const errors = [];
  const { authority, rows, template, voiceManifest } = state;
  if (state.authorityManifestSha256 !== AUTHORITY_MANIFEST_SHA256) errors.push("F authority manifest SHA256 drift detected");
  if (authority.schema !== "donggrol.wave12.p4_six_line_voicebox_canary.v1" || authority.pass !== true || authority.state !== "technical_pass_human_review_pending") errors.push("F authority manifest technical state is invalid");
  if (authority.generated_count !== 6 || rows.length !== 6) errors.push("P4 canary must contain exactly six rows");
  if (rows.map((row) => row.anchor_id).join(",") !== EXPECTED_ANCHORS.join(",")) errors.push("P4 canary anchor order/set drift detected");
  if (authority.human_listening_approved || authority.casting_approved || authority.release_ready || authority.next_batch_allowed) errors.push("F authority human/casting/release/next-batch state must remain false");
  if (authority.preset_reuse_is_intentional_and_requires_human_casting !== true) errors.push("preset reuse must continue to require human casting");

  for (const row of rows) {
    if (!row.authority_exists || row.authority_observed_bytes !== row.expected_bytes || row.authority_observed_sha256 !== row.expected_sha256) errors.push(`${row.anchor_id}: F WAV bytes/SHA256 drift detected`);
    if (!row.repo_exists || row.repo_observed_bytes !== row.expected_bytes || row.repo_observed_sha256 !== row.expected_sha256) errors.push(`${row.anchor_id}: repo WAV bytes/SHA256 drift detected`);
    if (!row.wav.parse_ok || !row.repo_wav.parse_ok || row.wav.audio_format !== 1 || row.wav.channels !== 1 || row.wav.sample_rate_hz !== 24000 || row.wav.bits_per_sample !== 16 || row.wav.duration_seconds <= 0) errors.push(`${row.anchor_id}: WAV technical format/duration invalid`);
    if (JSON.stringify(row.wav) !== JSON.stringify(row.repo_wav)) errors.push(`${row.anchor_id}: F/repo WAV metadata mismatch`);
    if (sha256Buffer(Buffer.from(row.text, "utf8")) !== row.text_sha256) errors.push(`${row.anchor_id}: locked Korean text SHA256 drift detected`);
    if (!row.runtime_manifest_state || !row.runtime_manifest_state.generated || row.runtime_manifest_state.runtime_path !== row.runtime_path) errors.push(`${row.anchor_id}: runtime manifest generated/path state mismatch`);
    if (row.runtime_manifest_state?.human_listening_approved || row.runtime_manifest_state?.casting_approved || row.runtime_manifest_state?.release_approved) errors.push(`${row.anchor_id}: runtime manifest human/casting/release state must remain false`);
  }
  if (voiceManifest.human_listening_approved || voiceManifest.casting_approved || voiceManifest.release_approved) errors.push("global Voice manifest approvals must remain false");

  if (template.template_only !== true || template.use_as_proof !== false || template.import_performed || template.import_allowed_by_this_packet) errors.push("blank export must remain a non-proof, non-import template");
  if (template.row_count !== 6 || template.rows.length !== 6) errors.push("blank export must contain six rows");
  if (template.completed_playback_count !== 0 || template.completed_assessment_count !== 0 || template.all_six_full_playback_completed || template.all_six_human_assessments_completed || template.human_listening_completed) errors.push("blank export must not claim listening or assessment completion");
  if (template.human_listening_approved || template.casting_approved || template.release_approved) errors.push("automatic human/casting/release approval detected");
  if (template.next_batch_allowed) errors.push("next batch cannot be allowed by this packet");
  for (const row of template.rows) {
    const playbackClaim = row.full_playback_completed || row.ended_observed || row.covered_playback_seconds > 0 || row.selected_file_bytes > 0 || row.selected_file_sha256 || row.exact_bytes_match || row.exact_sha256_match || row.duration_match || row.browser_duration_seconds !== null;
    if (playbackClaim) {
      if (!row.ended_observed || row.covered_playback_seconds + 0.35 < row.expected_duration_seconds) errors.push(`${row.anchor_id}: false or partial full-listening claim detected`);
      errors.push(`${row.anchor_id}: blank template cannot contain playback observations`);
    }
    if (row.assessment_completed || Object.values(row.assessment).some((value) => value !== null && value !== "")) errors.push(`${row.anchor_id}: blank template cannot contain human assessment`);
  }
  const boundaries = template.safety_boundary;
  if (!boundaries || Object.entries(boundaries).some(([key, value]) => key.startsWith("automatic_") && value !== false)) errors.push("automatic score/approval/next-batch boundary drift detected");

  const requiredHtmlTokens = [
    "crypto.subtle.digest",
    'id="autoload"',
    "fetch('/'+expected.repo_file",
    "bindSelectedFile",
    "ended_observed",
    "covered_playback_seconds",
    "korean_pronunciation",
    "emotion_fit",
    "role_conflict",
    "critical_defect_count",
    "casting_notes",
    "decision",
    "output.next_batch_allowed=false",
    "output.human_listening_approved=false",
    "output.casting_approved=false",
    "output.release_approved=false"
  ];
  if (!requiredHtmlTokens.every((token) => html.includes(token))) errors.push("offline console guard token missing");
  if (/checked\s*=\s*["']?checked/iu.test(html)) errors.push("offline console must not pre-check human controls");
  return errors;
}

function safeEmbeddedJson(value) {
  return JSON.stringify(value).replaceAll("<", "\\u003c");
}

function renderHtml(state) {
  const authorityRows = state.template.rows.map((row) => ({
    sequence: row.sequence,
    anchor_id: row.anchor_id,
    chapter_id: row.chapter_id,
    event_id: row.event_id,
    speaker_id: row.speaker_id,
    speaker_label: row.speaker_label,
    preset_voice_id: row.preset_voice_id,
    text: row.text,
    text_sha256: row.text_sha256,
    filename: row.filename,
    authority_file: row.authority_file,
    repo_file: row.repo_file,
    runtime_path: row.runtime_path,
    expected_bytes: row.expected_bytes,
    expected_sha256: row.expected_sha256,
    expected_duration_seconds: row.expected_duration_seconds
  }));
  return `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>P4 Voicebox 6-line Canary Guarded Listening</title>
  <style>
    :root{color-scheme:dark;--bg:#070b12;--panel:#111927;--line:#2a3c55;--ink:#edf4ff;--muted:#9fb0c7;--ok:#67e8a7;--warn:#ffd166;--bad:#ff7c91;--accent:#73a7ff}*{box-sizing:border-box}body{margin:0;background:radial-gradient(circle at top,#13223a 0,#070b12 52%);color:var(--ink);font:15px/1.55 system-ui,-apple-system,"Noto Sans KR",sans-serif}main{max-width:1060px;margin:auto;padding:24px 18px 80px}.hero,.toolbar,.card{background:rgba(17,25,39,.95);border:1px solid var(--line);border-radius:16px;box-shadow:0 18px 48px #0008}.hero,.toolbar{padding:20px;margin-bottom:16px}.hero h1{margin:0 0 8px;font-size:clamp(24px,5vw,38px)}.danger{color:var(--warn);font-weight:800}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}.field{display:grid;gap:6px}.field span{color:var(--muted);font-size:13px}input,select,textarea,button{font:inherit;color:var(--ink);background:#0a111d;border:1px solid #38506f;border-radius:9px;padding:10px}textarea{min-height:78px;resize:vertical}button{cursor:pointer;background:#214f91;border-color:#73a7ff;font-weight:800}button:disabled{cursor:not-allowed;opacity:.42}.progress{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}.chip{padding:6px 10px;border-radius:999px;background:#0a111d;border:1px solid var(--line);color:var(--muted)}.chip.ok{color:var(--ok);border-color:#287b58}.chip.bad{color:var(--bad);border-color:#7c2e3c}.card{padding:20px;margin:16px 0}.card h2{margin:0 0 4px}.meta{color:var(--muted);font-size:13px;word-break:break-all}.quote{font-size:18px;border-left:3px solid var(--accent);padding:12px 14px;margin:14px 0;background:#0a111d}.hash{font-family:ui-monospace,monospace;font-size:12px;word-break:break-all}.status{margin:10px 0;padding:10px;border-radius:9px;background:#0a111d;color:var(--warn)}audio{width:100%;margin:10px 0}.assessment{border-top:1px solid var(--line);padding-top:14px;margin-top:14px}.assessment[aria-disabled="true"]{opacity:.52}.footer-guard{position:sticky;bottom:10px;background:#08101df2;border:1px solid var(--line);border-radius:14px;padding:12px;margin-top:22px;display:flex;gap:12px;align-items:center;justify-content:space-between}.small{font-size:12px;color:var(--muted)}
  </style>
</head>
<body>
<main>
  <section class="hero">
    <h1>P4 Voicebox 6-line Canary</h1>
    <p>6개 WAV를 직접 선택하고 각각 끝까지 재생해야 평가 입력이 열립니다. 파일 bytes·SHA256·duration·<code>ended</code>를 확인하며, 재생 완료는 사람 승인이나 캐스팅 승인을 뜻하지 않습니다.</p>
    <p class="danger">이 콘솔은 점수·human approval·casting approval·release·next batch를 자동으로 올리지 않습니다.</p>
  </section>
  <section class="toolbar">
    <div class="grid">
      <label class="field"><span>리뷰어 ID</span><input id="reviewer" autocomplete="off" placeholder="실제 청취자 식별자"></label>
      <label class="field"><span>청취 장비</span><input id="device" autocomplete="off" placeholder="헤드폰/이어폰 모델"></label>
      <div class="field"><span>localhost 자동 연결</span><button id="autoload" type="button">검증된 WAV 6개 자동 연결</button><span id="autoloadStatus" class="small">로컬 서버에서만 동작하며 사람 청취를 대신하지 않습니다.</span></div>
      <label class="field"><span>수동 WAV 선택</span><input id="files" type="file" accept="audio/wav,.wav" multiple></label>
    </div>
    <div class="progress"><span class="chip" id="hashProgress">exact file 0/6</span><span class="chip" id="playProgress">full playback 0/6</span><span class="chip" id="assessmentProgress">assessment 0/6</span><span class="chip bad">next batch: false</span></div>
  </section>
  <div id="rows"></div>
  <div class="footer-guard"><div><strong id="readyText">실제 6/6 청취와 평가가 아직 끝나지 않았습니다.</strong><div class="small">다운로드 후에도 별도 evidence review/import가 필요하며 승인 상태는 계속 false입니다.</div></div><button id="export" disabled>관찰 export 다운로드</button></div>
</main>
<script>
const AUTHORITY = ${safeEmbeddedJson(authorityRows)};
const BASE_TEMPLATE = ${safeEmbeddedJson(state.template)};
const sessionStartedAt = new Date().toISOString();
const states = new Map();
const objectUrls = [];

function escapeHtml(value){return String(value == null ? "" : value).replace(/[&<>"']/g,function(c){if(c==='&')return '&amp;';if(c==='<')return '&lt;';if(c==='>')return '&gt;';if(c.charCodeAt(0)===34)return '&quot;';return '&#39;'})}
function hex(buffer){return Array.from(new Uint8Array(buffer)).map(function(b){return b.toString(16).padStart(2,"0")}).join("")}
async function fileSha256(file){return hex(await crypto.subtle.digest("SHA-256",await file.arrayBuffer()))}
function mergedCoverage(intervals){const sorted=intervals.slice().sort(function(a,b){return a[0]-b[0]});const merged=[];sorted.forEach(function(pair){if(!merged.length||pair[0]>merged[merged.length-1][1]+0.35)merged.push(pair.slice());else merged[merged.length-1][1]=Math.max(merged[merged.length-1][1],pair[1])});return merged.reduce(function(sum,pair){return sum+Math.max(0,pair[1]-pair[0])},0)}
function addInterval(state,end){if(state.lastTime==null){state.lastTime=end;return}const start=state.lastTime;const delta=end-start;if(delta>=0&&delta<=2)state.intervals.push([start,end]);state.lastTime=end}
function fullPlayback(state){return state.hashOk&&state.durationOk&&state.ended&&mergedCoverage(state.intervals)+0.35>=state.expected.expected_duration_seconds}
function assessmentValue(card,name){return card.querySelector('[name="'+name+'"]').value}
function assessmentComplete(state){const card=state.card;const pronunciation=assessmentValue(card,"korean_pronunciation");const emotion=assessmentValue(card,"emotion_fit");const conflict=assessmentValue(card,"role_conflict");const defects=assessmentValue(card,"critical_defect_count");const decision=assessmentValue(card,"decision");const criticalNotes=assessmentValue(card,"critical_defect_notes").trim();const sceneNotes=assessmentValue(card,"scene_fit_notes").trim();const castingNotes=assessmentValue(card,"casting_notes").trim();if(!pronunciation||!emotion||!conflict||defects===""||!decision||!sceneNotes||!castingNotes)return false;const count=Number(defects);if(!Number.isInteger(count)||count<0)return false;if(count>0&&!criticalNotes)return false;const reject=pronunciation==="fail"||emotion==="fail"||conflict==="present"||count>0;if(reject&&decision!=="regen")return false;if(!reject&&decision==="keep")return true;return decision==="regen"}
function setAssessmentDisabled(state,disabled){state.card.querySelector('.assessment').setAttribute('aria-disabled',String(disabled));state.card.querySelectorAll('.assessment select,.assessment textarea,.assessment input').forEach(function(control){control.disabled=disabled})}
function updateRow(state){const coverage=mergedCoverage(state.intervals);const full=fullPlayback(state);setAssessmentDisabled(state,!full);state.card.querySelector('.status').textContent='bytes/SHA '+(state.hashOk?'PASS':'PENDING')+' · duration '+(state.durationOk?'PASS':'PENDING')+' · ended '+state.ended+' · covered '+coverage.toFixed(2)+'/'+state.expected.expected_duration_seconds.toFixed(2)+'s';state.card.querySelector('.status').style.color=full?'var(--ok)':'var(--warn)';updateGlobal()}
function updateGlobal(){const all=Array.from(states.values());const exact=all.filter(function(s){return s.hashOk}).length;const played=all.filter(fullPlayback).length;const assessed=all.filter(function(s){return fullPlayback(s)&&assessmentComplete(s)}).length;document.getElementById('hashProgress').textContent='exact file '+exact+'/6';document.getElementById('playProgress').textContent='full playback '+played+'/6';document.getElementById('assessmentProgress').textContent='assessment '+assessed+'/6';const ready=exact===6&&played===6&&assessed===6&&document.getElementById('reviewer').value.trim()&&document.getElementById('device').value.trim();document.getElementById('export').disabled=!ready;document.getElementById('readyText').textContent=ready?'6/6 실제 재생·평가 완료. 관찰 export만 만들 수 있습니다. 승인과 next batch는 false입니다.':'실제 6/6 청취와 평가가 아직 끝나지 않았습니다.'}
function cardMarkup(row){return '<section class="card" data-anchor="'+escapeHtml(row.anchor_id)+'"><h2>'+row.sequence+'. '+escapeHtml(row.speaker_label)+' · '+escapeHtml(row.chapter_id)+'</h2><div class="meta">'+escapeHtml(row.anchor_id)+' · preset '+escapeHtml(row.preset_voice_id)+'</div><div class="quote">'+escapeHtml(row.text)+'</div><div class="hash">'+escapeHtml(row.filename)+'<br>bytes '+row.expected_bytes+'<br>SHA256 '+escapeHtml(row.expected_sha256)+'<br>duration '+row.expected_duration_seconds.toFixed(3)+'s</div><div class="status">WAV 선택 대기</div><audio controls preload="metadata" disabled></audio><div class="assessment" aria-disabled="true"><div class="grid"><label class="field"><span>한국어 발음</span><select name="korean_pronunciation" disabled><option value="">선택</option><option value="pass">pass</option><option value="review">review</option><option value="fail">fail</option></select></label><label class="field"><span>감정 적합성</span><select name="emotion_fit" disabled><option value="">선택</option><option value="pass">pass</option><option value="review">review</option><option value="fail">fail</option></select></label><label class="field"><span>역할/프리셋 충돌</span><select name="role_conflict" disabled><option value="">선택</option><option value="none">없음</option><option value="present">있음</option></select></label><label class="field"><span>critical defect 수</span><input name="critical_defect_count" type="number" min="0" step="1" disabled></label><label class="field"><span>keep / regen</span><select name="decision" disabled><option value="">선택</option><option value="keep">keep</option><option value="regen">regen</option></select></label></div><div class="grid"><label class="field"><span>critical defect 메모</span><textarea name="critical_defect_notes" disabled></textarea></label><label class="field"><span>장면·감정 적합성 메모</span><textarea name="scene_fit_notes" disabled></textarea></label><label class="field"><span>역할·캐스팅 메모</span><textarea name="casting_notes" disabled></textarea></label></div></div></section>'}

const rowsRoot=document.getElementById('rows');
AUTHORITY.forEach(function(expected){rowsRoot.insertAdjacentHTML('beforeend',cardMarkup(expected));const card=rowsRoot.lastElementChild;const audio=card.querySelector('audio');const state={expected:expected,card:card,audio:audio,file:null,selectedBytes:0,selectedSha256:'',hashOk:false,duration:null,durationOk:false,ended:false,intervals:[],lastTime:null};states.set(expected.anchor_id,state);audio.addEventListener('loadedmetadata',function(){state.duration=audio.duration;state.durationOk=Number.isFinite(audio.duration)&&Math.abs(audio.duration-expected.expected_duration_seconds)<=0.1;updateRow(state)});audio.addEventListener('play',function(){if(audio.playbackRate!==1)audio.playbackRate=1;state.lastTime=audio.currentTime});audio.addEventListener('ratechange',function(){if(audio.playbackRate!==1)audio.playbackRate=1});audio.addEventListener('timeupdate',function(){addInterval(state,audio.currentTime);updateRow(state)});audio.addEventListener('seeking',function(){state.lastTime=null});audio.addEventListener('seeked',function(){state.lastTime=audio.currentTime});audio.addEventListener('pause',function(){addInterval(state,audio.currentTime);state.lastTime=null;updateRow(state)});audio.addEventListener('ended',function(){addInterval(state,audio.duration);state.lastTime=null;state.ended=true;updateRow(state)});card.querySelectorAll('.assessment select,.assessment textarea,.assessment input').forEach(function(control){control.addEventListener('input',updateGlobal);control.addEventListener('change',updateGlobal)})});

async function bindSelectedFile(file){const expected=AUTHORITY.find(function(row){return row.filename===file.name});if(!expected)return false;const state=states.get(expected.anchor_id);state.file=file;state.selectedBytes=file.size;state.selectedSha256=await fileSha256(file);state.hashOk=file.size===expected.expected_bytes&&state.selectedSha256===expected.expected_sha256;state.duration=null;state.durationOk=false;state.ended=false;state.intervals=[];state.lastTime=null;if(state.hashOk){const url=URL.createObjectURL(file);objectUrls.push(url);state.audio.src=url;state.audio.disabled=false;state.audio.load()}else{state.audio.removeAttribute('src');state.audio.disabled=true}updateRow(state);return state.hashOk}
document.getElementById('files').addEventListener('change',async function(event){const selected=Array.from(event.target.files||[]);for(const file of selected)await bindSelectedFile(file);updateGlobal()});
document.getElementById('autoload').addEventListener('click',async function(){const button=this;const status=document.getElementById('autoloadStatus');const localHosts=['127.0.0.1','localhost','[::1]'];if(location.protocol!=='http:'||!localHosts.includes(location.hostname)){status.textContent='localhost HTTP에서만 자동 연결할 수 있습니다.';return}button.disabled=true;let exact=0;try{for(const expected of AUTHORITY){const response=await fetch('/'+expected.repo_file,{cache:'no-store'});if(!response.ok)throw new Error(expected.filename+' HTTP '+response.status);const blob=await response.blob();const file=new File([blob],expected.filename,{type:'audio/wav',lastModified:0});if(await bindSelectedFile(file))exact+=1}status.textContent='exact-hash WAV '+exact+'/6 연결 완료. 이제 각 파일을 끝까지 직접 듣고 평가하세요.'}catch(error){status.textContent='자동 연결 실패: '+String(error&&error.message||error)}finally{button.disabled=false;updateGlobal()}});
document.getElementById('reviewer').addEventListener('input',updateGlobal);document.getElementById('device').addEventListener('input',updateGlobal);
document.getElementById('export').addEventListener('click',function(){updateGlobal();if(document.getElementById('export').disabled)return;const output=JSON.parse(JSON.stringify(BASE_TEMPLATE));output.generated_at=new Date().toISOString();output.template_only=false;output.operator={reviewer_id:document.getElementById('reviewer').value.trim(),listening_device:document.getElementById('device').value.trim(),session_started_at:sessionStartedAt,exported_at:new Date().toISOString(),actual_human_session_attested:true};output.completed_playback_count=6;output.completed_assessment_count=6;output.all_six_full_playback_completed=true;output.all_six_human_assessments_completed=true;output.human_listening_completed=true;output.human_listening_approved=false;output.casting_approved=false;output.release_approved=false;output.next_batch_allowed=false;output.rows=output.rows.map(function(row){const state=states.get(row.anchor_id);const card=state.card;row.selected_file_bytes=state.selectedBytes;row.selected_file_sha256=state.selectedSha256;row.exact_bytes_match=state.selectedBytes===row.expected_bytes;row.exact_sha256_match=state.selectedSha256===row.expected_sha256;row.browser_duration_seconds=Number(state.duration.toFixed(3));row.duration_match=state.durationOk;row.covered_playback_seconds=Number(mergedCoverage(state.intervals).toFixed(3));row.ended_observed=state.ended;row.full_playback_completed=fullPlayback(state);row.assessment={korean_pronunciation:assessmentValue(card,'korean_pronunciation'),emotion_fit:assessmentValue(card,'emotion_fit'),role_conflict:assessmentValue(card,'role_conflict'),critical_defect_count:Number(assessmentValue(card,'critical_defect_count')),critical_defect_notes:assessmentValue(card,'critical_defect_notes').trim(),scene_fit_notes:assessmentValue(card,'scene_fit_notes').trim(),casting_notes:assessmentValue(card,'casting_notes').trim(),decision:assessmentValue(card,'decision')};row.assessment_completed=assessmentComplete(state);return row});const blob=new Blob([JSON.stringify(output,null,2)+'\\n'],{type:'application/json'});const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download='P4_VOICEBOX_SIX_LINE_CANARY_LISTENING_EXPORT.json';link.click();setTimeout(function(){URL.revokeObjectURL(url)},1000)});
window.addEventListener('beforeunload',function(){objectUrls.forEach(URL.revokeObjectURL)});updateGlobal();
</script>
</body>
</html>
`;
}

function buildReport(state, html, errors) {
  const templateBytes = jsonBytes(state.template);
  const htmlBytes = Buffer.from(html, "utf8");
  return {
    schema: "donggrol.p4.voicebox_six_line_canary_listening_audit.v1",
    generated_at: state.generatedAt,
    status: errors.length === 0 ? "guarded_console_ready_human_listening_pending" : "failed_closed",
    pass: errors.length === 0,
    source_authority: {
      manifest_path: AUTHORITY_MANIFEST,
      manifest_bytes: fs.statSync(AUTHORITY_MANIFEST).size,
      manifest_sha256: state.authorityManifestSha256,
      read_only: true
    },
    technical_state: {
      row_count: state.rows.length,
      authority_exact_hash_count: state.rows.filter((row) => row.authority_observed_sha256 === row.expected_sha256 && row.authority_observed_bytes === row.expected_bytes).length,
      repo_exact_hash_count: state.rows.filter((row) => row.repo_observed_sha256 === row.expected_sha256 && row.repo_observed_bytes === row.expected_bytes).length,
      wav_parse_count: state.rows.filter((row) => row.wav.parse_ok).length,
      sample_rate_hz: [...new Set(state.rows.map((row) => row.wav.sample_rate_hz))],
      channels: [...new Set(state.rows.map((row) => row.wav.channels))],
      bits_per_sample: [...new Set(state.rows.map((row) => row.wav.bits_per_sample))],
      total_duration_seconds: round(state.rows.reduce((sum, row) => sum + Number(row.wav.duration_seconds || 0), 0), 3),
      rows: state.rows.map((row) => ({
        anchor_id: row.anchor_id,
        speaker_label: row.speaker_label,
        preset_voice_id: row.preset_voice_id,
        filename: row.filename,
        bytes: row.expected_bytes,
        sha256: row.expected_sha256,
        duration_seconds: row.wav.duration_seconds,
        sample_rate_hz: row.wav.sample_rate_hz,
        channels: row.wav.channels,
        bits_per_sample: row.wav.bits_per_sample,
        authority_exact_match: row.authority_observed_bytes === row.expected_bytes && row.authority_observed_sha256 === row.expected_sha256,
        repo_exact_match: row.repo_observed_bytes === row.expected_bytes && row.repo_observed_sha256 === row.expected_sha256
      }))
    },
    artifacts: {
      console: {
        path: repoRelative(OUT.html),
        bytes: htmlBytes.length,
        sha256: sha256Buffer(htmlBytes)
      },
      blank_export_template: {
        path: repoRelative(OUT.template),
        bytes: templateBytes.length,
        sha256: sha256Buffer(templateBytes),
        template_only: true,
        use_as_proof: false
      }
    },
    required_human_fields_per_row: [
      "full playback duration/ended",
      "Korean pronunciation",
      "emotion fit",
      "role/preset conflict",
      "critical defect count and notes",
      "scene/casting notes",
      "keep/regen decision"
    ],
    protected_state: {
      completed_playback_count: 0,
      completed_assessment_count: 0,
      human_listening_completed: false,
      human_listening_approved: false,
      casting_approved: false,
      release_approved: false,
      next_batch_allowed: false,
      automatic_score_allowed: false,
      import_performed: false
    },
    errors,
    next_safe_action: "Open the offline console, select the six exact WAVs from the read-only F canary directory, listen to every file end-to-end, enter independent human notes and keep/regen decisions, then submit the downloaded observation export for a separately approved review/import transition."
  };
}

function markdown(report) {
  return [
    "# P4 Voicebox Six-line Canary Guarded Listening Audit",
    "",
    `- generated_at: ${report.generated_at}`,
    `- status: ${report.status}`,
    `- pass: ${report.pass}`,
    `- F authority SHA256: ${report.source_authority.manifest_sha256}`,
    `- WAV exact hash: ${report.technical_state.authority_exact_hash_count}/6 (F), ${report.technical_state.repo_exact_hash_count}/6 (repo)`,
    `- parsed duration: ${report.technical_state.total_duration_seconds}s`,
    "- human listening/casting/release: false",
    "- next_batch_allowed: false",
    "",
    "| Anchor | Speaker / preset | Seconds | Bytes/SHA | Human state |",
    "| --- | --- | ---: | --- | --- |",
    ...report.technical_state.rows.map((row) => `| ${row.anchor_id} | ${row.speaker_label} / ${row.preset_voice_id} | ${row.duration_seconds} | ${row.bytes} / ${row.sha256.slice(0, 12)}… | pending |`),
    "",
    "The console records exact-file playback telemetry and operator observations only. It cannot grant human, casting, release, score, import, or next-batch approval.",
    ""
  ].join("\n");
}

const state = buildState();
applySelfTest(state, SELF_TEST);
const html = renderHtml(state);
const errors = validate(state, html);
const report = buildReport(state, html, errors);

if (SELF_TEST) {
  if (errors.length === 0) {
    console.error(`[p4-canary-listening] self-test ${SELF_TEST} escaped validation`);
    process.exit(1);
  }
  console.log(`[p4-canary-listening] negative mutation detected: ${SELF_TEST} -> ${errors.join("; ")}`);
  process.exit(0);
}

if (WRITE) {
  fs.mkdirSync(OPS, { recursive: true });
  fs.writeFileSync(OUT.html, html, "utf8");
  fs.writeFileSync(OUT.template, jsonBytes(state.template));
  fs.writeFileSync(OUT.auditJson, jsonBytes(report));
  fs.writeFileSync(OUT.auditMarkdown, `${markdown(report)}\n`, "utf8");
}

console.log(`[p4-canary-listening] pass=${report.pass} F=${report.technical_state.authority_exact_hash_count}/6 repo=${report.technical_state.repo_exact_hash_count}/6 duration=${report.technical_state.total_duration_seconds}s human=false next_batch=false write=${WRITE}`);
if (!report.pass) {
  console.error(errors.join("\n"));
  process.exit(1);
}
