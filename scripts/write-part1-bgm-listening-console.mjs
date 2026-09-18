import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const bgmSystemPath = "docs/ops/PART1_BGM_SYSTEM_AUDIT.json";
const jsonPath = "docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.json";
const htmlPath = "docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.html";
const mdPath = "docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.md";
const targetExportPath = "docs/ops/PART1_BGM_CHRONO_LISTENING_EXPORT.json";
const minObservedPlaybackSecondsPerRow = 20;
const totalObservedPlaybackSecondsRequired = 160;
const minSceneFitRationaleChars = 48;
const minSceneFitRationaleWords = 7;
const narrativeFunctions = [
  ["ambient_pressure", "ambient pressure"],
  ["tension_rise", "tension rise"],
  ["stealth_pressure", "stealth pressure"],
  ["space_isolation", "space isolation"],
  ["broadcast_signal", "broadcast signal"],
  ["quiet_room", "quiet room"],
  ["surface_dread", "surface dread"],
  ["transition_support", "transition support"],
  ["other_review", "other review"],
];

async function readJson(relativePath, fallback = {}) {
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

function browserPath(relativePath) {
  const clean = String(relativePath ?? "").replaceAll("\\", "/");
  return clean.startsWith("public/") ? `/${clean.slice("public/".length)}` : clean;
}

function rowFromTrack(track) {
  return {
    slot: Number(track.slot ?? 0),
    title: track.title ?? "",
    source: track.source ?? "",
    file: track.file ?? "",
    browser_path: browserPath(track.file ?? ""),
    file_src: fileSrc(track.file ?? ""),
    sha256: track.actual_sha256 ?? track.sha256 ?? "",
    bytes: Number(track.bytes ?? 0),
    default_mood_fit_score: null,
    default_loop_tolerance_score: null,
    default_tts_masking_risk: "pending",
    default_mobile_start_check: "pending",
    default_decision: "pending",
    default_narrative_function: "pending",
    default_scene_fit_rationale: "",
    default_notes: "",
  };
}

function buildConsole(bgmSystem) {
  const rows = [...(bgmSystem.tracks ?? [])].sort((a, b) => Number(a.slot ?? 0) - Number(b.slot ?? 0)).map(rowFromTrack);
  return {
    schema: "donggrol.part1.bgm_chrono_listening_console.v1",
    generated_at: new Date().toISOString(),
    source_bgm_system_audit: bgmSystemPath,
    source_bgm_system_generated_at: bgmSystem.generated_at ?? "",
    source_bgm_system_sha_hint: rows.map((row) => row.sha256).join(":"),
    target_export_path: targetExportPath,
    html_path: htmlPath,
    markdown_path: mdPath,
    json_path: jsonPath,
    row_count: rows.length,
    rows,
    default_reviewer: "",
    default_exported_at: "",
    template_only: true,
    use_as_proof: false,
    ready_for_manual_import: false,
    public_go_allowed: false,
    manual_score_autofill_allowed: false,
    substitutes_tts_or_mobile_proof: false,
    context_only_for_scorecard_items: ["950-05", "950-14"],
    export_contract: {
      schema: "donggrol.part1.bgm_chrono_listening_export.v1",
      target_export_path: targetExportPath,
      source_bgm_system_audit: bgmSystemPath,
      source_bgm_system_generated_at: bgmSystem.generated_at ?? "",
      row_count: rows.length,
      public_go_allowed: false,
      manual_score_autofill_allowed: false,
      substitutes_tts_or_mobile_proof: false,
      note_quality_guard_required: true,
      duplicate_note_rows_required: 0,
      similar_note_rows_required: 0,
      playback_observation_guard_required: true,
      min_observed_playback_seconds_per_row: minObservedPlaybackSecondsPerRow,
      total_observed_playback_seconds_required: totalObservedPlaybackSecondsRequired,
      scene_fit_guard_required: true,
      accountable_identity_guard_required: true,
      narrative_function_rows_required: rows.length,
      scene_fit_rows_required: rows.length,
      min_scene_fit_rationale_chars: minSceneFitRationaleChars,
      min_scene_fit_rationale_words: minSceneFitRationaleWords,
    },
    download_guard: {
      enabled: true,
      prevents_incomplete_export_download: true,
      required_row_count: rows.length,
      requires: [
        "accountable non-placeholder reviewer",
        "exported_at",
        "mood_fit_score for all rows",
        "loop_tolerance_score for all rows",
        "tts_masking_risk not pending for all rows",
        "mobile_start_check not pending for all rows",
        "decision not pending for all rows",
        "narrative_function not pending for all rows",
        "scene_fit_rationale anchored to the current BGM scene/title for all rows",
        "substantive unique non-similar notes for all rows",
        "observed browser playback for all rows",
      ],
    },
    accountability_guard: {
      enabled: true,
      field: "reviewer",
      rejects_placeholder_identity: true,
      requires_non_placeholder_human_identity: true,
      proof_claim_allowed: false,
      public_go_allowed: false,
      manual_score_autofill_allowed: false,
      note: "Blocks placeholder reviewer names such as self-test, test, anonymous, sample, or role-only labels.",
    },
    scene_fit_guard: {
      enabled: true,
      min_scene_fit_rationale_chars: minSceneFitRationaleChars,
      min_scene_fit_rationale_words: minSceneFitRationaleWords,
      requires_title_or_source_anchor: true,
      requires_scene_language: true,
      required_row_count: rows.length,
      proof_claim_allowed: false,
      public_go_allowed: false,
      manual_score_autofill_allowed: false,
      note: "Scene-fit rationale raises friction against generic BGM approval but remains context-only and not standalone proof.",
    },
    playback_observation_guard: {
      enabled: true,
      observed_in_browser_only: true,
      min_observed_playback_seconds_per_row: minObservedPlaybackSecondsPerRow,
      total_observed_playback_seconds_required: totalObservedPlaybackSecondsRequired,
      required_row_count: rows.length,
      proof_claim_allowed: false,
      public_go_allowed: false,
      manual_score_autofill_allowed: false,
      note: "Observed playback telemetry raises friction against fast-fill exports but remains context-only and not standalone proof.",
    },
    draft_recovery: {
      enabled: true,
      draft_schema: "donggrol.part1.bgm_chrono_listening_draft.v1",
      download_name: "PART1_BGM_CHRONO_LISTENING_DRAFT.json",
      draft_only: true,
      proof_export_allowed: false,
      ready_for_manual_import: false,
      public_go_allowed: false,
      manual_score_autofill_allowed: false,
      substitutes_tts_or_mobile_proof: false,
    },
    completion_guidance: {
      enabled: true,
      first_incomplete_row_hint: true,
      per_row_missing_fields: true,
      aria_live_status: true,
      no_storage_or_network: true,
    },
    audio_binding_contract: {
      enabled: true,
      expected_html_audio_count: rows.length,
      expected_file_src_prefix: "../../public/generated/audio/bgm/P1/system/",
      expected_browser_path_prefix: "/generated/audio/bgm/P1/system/",
      requires: [
        "each row file_src points to the current BGM system audit MP3 file",
        "each row browser_path points to the public runtime MP3 path",
        "each HTML audio src matches the row file_src in slot order",
        "each row sha256 and bytes match the current BGM system audit track",
      ],
    },
    operator_rules: [
      "Listen to the 8 BGM tracks in slot order before the TTS 20-line listening session.",
      "Use this only to catch mood, loop, masking, or mobile-start risks.",
      "The download button stays locked until all 8 rows have scores, risk checks, decisions, narrative function, scene-fit rationale, concrete notes, accountable non-placeholder reviewer, timestamp, and playback.",
      `Each row must accumulate at least ${minObservedPlaybackSecondsPerRow} seconds of observed browser playback before export; total observed playback must be at least ${totalObservedPlaybackSecondsRequired} seconds.`,
      `Each row must explain why this BGM fits the current scene or game function in at least ${minSceneFitRationaleChars} characters and ${minSceneFitRationaleWords} words, anchored to the track title/source.`,
      "Each note must be row-specific, at least 24 characters, at least 5 words, and mention listening substance such as mood, loop, TTS masking, mobile start, mix, voice, or ambience.",
      "Near-duplicate notes that only change row numbers, order words, or tiny suffixes are rejected.",
      "Use Download Draft and Load Draft only to prevent local note loss during the listening pass; a draft is not proof and cannot be imported.",
      "Use the row status column and first incomplete row hint to finish missing fields without guessing.",
      "Use an accountable reviewer identity; placeholder names such as self-test, test, anonymous, sample, or role-only labels are rejected.",
      "Do not use BGM context as a replacement for the TTS human listening export.",
      "Do not use BGM context as a replacement for physical mobile/Toss-like WebView proof.",
      "Export JSON from the browser, then place it at docs/ops/PART1_BGM_CHRONO_LISTENING_EXPORT.json for audit if you want to preserve notes.",
      "This console is not proof and cannot open Public GO.",
    ],
  };
}

function renderRow(row) {
  const narrativeFunctionOptions = [
    '<option value="pending" selected>pending</option>',
    ...narrativeFunctions.map(([value, label]) => `<option value="${escapeAttribute(value)}">${escapeHtml(label)}</option>`),
  ].join("");
  return [
    `<tr data-slot="${row.slot}">`,
    `<td class="index">${row.slot}</td>`,
    `<td><strong>${escapeHtml(row.title)}</strong><span>${escapeHtml(row.source)}</span><code>${escapeHtml(row.sha256.slice(0, 12))}</code></td>`,
    `<td><audio controls preload="none" src="${escapeAttribute(row.file_src)}"></audio><small>${escapeHtml(row.file)} / ${row.bytes} bytes</small></td>`,
    `<td><select data-field="narrative_function" aria-label="Narrative function ${row.slot}">${narrativeFunctionOptions}</select></td>`,
    `<td><textarea rows="2" data-field="scene_fit_rationale" aria-label="Scene fit rationale ${row.slot}"></textarea></td>`,
    `<td><input inputmode="decimal" type="number" min="0" max="100" step="1" data-field="mood_fit_score" aria-label="Mood fit score ${row.slot}"></td>`,
    `<td><input inputmode="decimal" type="number" min="0" max="100" step="1" data-field="loop_tolerance_score" aria-label="Loop tolerance score ${row.slot}"></td>`,
    `<td><select data-field="tts_masking_risk" aria-label="TTS masking risk ${row.slot}"><option value="pending" selected>pending</option><option value="low">low</option><option value="medium">medium</option><option value="high">high</option></select></td>`,
    `<td><select data-field="mobile_start_check" aria-label="Mobile start check ${row.slot}"><option value="pending" selected>pending</option><option value="pass">pass</option><option value="review">review</option><option value="fail">fail</option></select></td>`,
    `<td><select data-field="decision" aria-label="Decision ${row.slot}"><option value="pending" selected>pending</option><option value="keep">keep</option><option value="adjust_mix">adjust_mix</option><option value="replace">replace</option><option value="defer_to_mobile">defer_to_mobile</option></select></td>`,
    `<td><strong class="rowStatus" data-field="row_status">missing</strong><small data-field="playback_observed">0s observed</small><small data-field="row_missing">scene fit, score, checks, decision, note, playback</small></td>`,
    `<td><textarea rows="2" data-field="notes" aria-label="Notes ${row.slot}"></textarea></td>`,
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
    "<title>Part 1 BGM Chronological Listening Console</title>",
    "<style>",
    ":root{color-scheme:dark;--bg:#101216;--panel:#181c22;--line:#303743;--text:#f3f5f7;--muted:#a8b0bd;--accent:#7cc7ff;--warn:#f1c86b}",
    "*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font-family:Segoe UI,Arial,sans-serif;font-size:14px;line-height:1.45}",
    "header{position:sticky;top:0;z-index:2;background:rgba(16,18,22,.96);border-bottom:1px solid var(--line);padding:16px 20px}",
    "h1{margin:0 0 8px;font-size:22px;letter-spacing:0}p{margin:0;color:var(--muted)}main{padding:18px 20px 28px}",
    ".meta,.toolbar{display:flex;flex-wrap:wrap;gap:10px;margin-top:12px}.pill{border:1px solid var(--line);border-radius:6px;padding:6px 8px;background:var(--panel);color:var(--muted)}",
    ".toolbar{align-items:end}.field{display:grid;gap:5px}.field label{font-size:12px;color:var(--muted)}input,select,textarea,button{border:1px solid var(--line);border-radius:6px;background:#0f1318;color:var(--text);font:inherit}",
    "input,select,textarea{padding:8px;min-width:0}textarea{resize:vertical;width:100%}button{padding:9px 12px;cursor:pointer;background:#17202a}button:hover{border-color:var(--accent)}",
    ".danger{color:var(--warn)}.status{margin-top:10px;color:var(--muted)}.rowStatus{display:block;color:var(--warn)}tr[data-ready='true'] .rowStatus{color:#8ee6a8}tr[data-ready='true']{background:#111b16}",
    "table{width:100%;border-collapse:collapse;table-layout:fixed;background:var(--panel);border:1px solid var(--line)}",
    "th,td{border-bottom:1px solid var(--line);padding:10px;vertical-align:top}th{position:sticky;top:102px;background:#151a20;text-align:left;color:var(--muted);font-size:12px}",
    "td.index{width:42px;color:var(--muted)}td span,td small,td code{display:block;color:var(--muted);margin-top:4px;word-break:break-word}audio{width:100%;min-width:150px}",
    ".output{width:100%;min-height:220px;margin-top:14px;font-family:Consolas,monospace;white-space:pre}",
    "@media(max-width:980px){table,thead,tbody,tr,th,td{display:block}thead{display:none}tr{border-bottom:2px solid var(--line)}th{position:static}audio{min-width:0}.toolbar{display:grid}.field{width:100%}}",
    "</style>",
    "</head>",
    "<body>",
    "<header>",
    "<h1>Part 1 BGM Chronological Listening Console</h1>",
    '<p class="danger">Context only. This page starts blank, does not write repo files, and cannot replace TTS/mobile proof or open Public GO.</p>',
    '<div class="meta">',
    `<span class="pill">BGM system ${escapeHtml(consoleData.source_bgm_system_generated_at)}</span>`,
    `<span class="pill">tracks ${consoleData.row_count}</span>`,
    `<span class="pill">target ${escapeHtml(consoleData.target_export_path)}</span>`,
    "</div>",
    '<div class="toolbar">',
    '<div class="field"><label for="reviewer">reviewer</label><input id="reviewer" autocomplete="off"></div>',
    '<div class="field"><label for="exportedAt">exported_at ISO</label><input id="exportedAt" autocomplete="off" placeholder="YYYY-MM-DDTHH:mm:ss.sssZ"></div>',
    '<button type="button" id="stampTime">Set current time</button>',
    '<button type="button" id="buildJson">Build JSON</button>',
    '<button type="button" id="copyJson">Copy JSON</button>',
    '<button type="button" id="downloadDraft">Download Draft</button>',
    '<div class="field"><label for="loadDraftFile">load draft</label><input id="loadDraftFile" type="file" accept="application/json,.json"></div>',
    '<button type="button" id="downloadJson" disabled>Download JSON</button>',
    "</div>",
    '<div class="status" id="status">pending rows: 8 / scored rows: 0 / context ready: false</div>',
    '<div class="status" id="rowGuidance" aria-live="polite">first incomplete row: 1 / missing score, checks, decision, note</div>',
    "</header>",
    "<main>",
    "<table>",
    "<thead><tr><th>#</th><th>Track</th><th>Audio</th><th>Narrative function</th><th>Scene fit</th><th>Mood fit</th><th>Loop</th><th>TTS masking</th><th>Mobile start</th><th>Decision</th><th>Status</th><th>Notes</th></tr></thead>",
    `<tbody>${rows}</tbody>`,
    "</table>",
    '<textarea class="output" id="jsonOutput" spellcheck="false" aria-label="Export JSON output"></textarea>',
    "</main>",
    "<script>",
    `const consoleData = ${jsonForScript(consoleData)};`,
    "const numberOrNull=(value)=>value===''||value==null?null:Number(value);",
    "const noteSignalPattern=/(?:\\b(mood|loop|tts|mask|masking|mobile|start|mix|voice|narration|volume|fade|tension|rhythm|ambience|ambient|drone|pulse|beat|silence|pressure|texture|risk)\\b|\\uBD84\\uC704\\uAE30|\\uB8E8\\uD504|\\uBAA8\\uBC14\\uC77C|\\uC2DC\\uC791|\\uBBF9\\uC2A4|\\uBAA9\\uC18C\\uB9AC|\\uB098\\uB808\\uC774\\uC158|\\uBCFC\\uB968|\\uD398\\uC774\\uB4DC|\\uAE34\\uC7A5|\\uB9AC\\uB4EC|\\uC568\\uBE44\\uC5B8\\uC2A4|\\uB9C8\\uC2A4\\uD0B9|\\uC704\\uD5D8)/iu;",
    "const genericNoteKeys=new Set(['ok','good','sounds good','fine','nice','keep','pass','self test concrete listening note','self test concrete bgm context note','\\uC88B\\uC74C','\\uC88B\\uB2E4','\\uAD1C\\uCC2E\\uC74C','\\uAD1C\\uCC2E\\uB2E4','\\uD1B5\\uACFC','\\uC624\\uCF00\\uC774']);",
    `const minSceneFitRationaleChars=${minSceneFitRationaleChars};`,
    `const minSceneFitRationaleWords=${minSceneFitRationaleWords};`,
    `const narrativeFunctionValues=new Set(${JSON.stringify(narrativeFunctions.map(([value]) => value))});`,
    "const sceneFitSignalPattern=/(?:\\b(scene|narrative|emotion|choice|transition|chapter|room|basement|concrete|terminal|observation|hydraulic|tower|surface|broadcast|quiet|dread|pressure|isolation|signal|threat|risk|dialogue|voice|mobile|loop|mood|tension|start|stalking)\\b|\\uC7A5\\uBA74|\\uC11C\\uC0AC|\\uAC10\\uC815|\\uC120\\uD0DD|\\uC804\\uD658|\\uCC55\\uD130|\\uBC29|\\uC9C0\\uD558|\\uCF58\\uD06C\\uB9AC\\uD2B8|\\uD130\\uBBF8\\uB110|\\uAD00\\uCC30|\\uC218\\uC555|\\uD0D1|\\uD45C\\uBA74|\\uBC29\\uC1A1|\\uC870\\uC6A9|\\uACF5\\uD3EC|\\uC555\\uBC15|\\uACE0\\uB9BD|\\uC2E0\\uD638|\\uC704\\uD611|\\uB300\\uC0AC|\\uBAA9\\uC18C\\uB9AC|\\uBAA8\\uBC14\\uC77C|\\uB8E8\\uD504|\\uBD84\\uC704\\uAE30|\\uAE34\\uC7A5)/iu;",
    "const sceneAnchorStopTokens=new Set(['the','and','one','with','room','stories','at','under','beneath']);",
    "const noteSimilarityIgnoredTokens=new Set(['row','rows','slot','slots','note','notes','same','copy','copied','across','every','each','self','test','variant','one','two','three','four','five','six','seven','eight','nine','ten','first','second','third','fourth','fifth']);",
    "const identityPlaceholderKeys=new Set(['test','self test','selftest','tester','qa','operator','reviewer','owner','user','admin','anonymous','anon','none','n a','na','sample','placeholder']);",
    "const identityPlaceholderPattern=/(?:^|\\s)(?:self test|selftest|placeholder|sample|anonymous|anon|test|tester)(?:\\s|$)/u;",
    "function noteKey(value){return String(value||'').toLowerCase().replace(/[^\\p{L}\\p{N}]+/gu,' ').trim().replace(/\\s+/gu,' ')}",
    "function accountableIdentity(value){const text=String(value||'').trim();const key=noteKey(text);return text.length>=3&&/[\\p{L}]{2,}/u.test(text)&&!identityPlaceholderKeys.has(key)&&!identityPlaceholderPattern.test(key)}",
    "function noteWordCount(value){const key=noteKey(value);return key?key.split(' ').filter(Boolean).length:0}",
    "function duplicateNoteKeys(rows){const counts=new Map();rows.forEach((row)=>{const key=noteKey(row.notes);if(key)counts.set(key,(counts.get(key)||0)+1)});return new Set([...counts.entries()].filter(([,count])=>count>1).map(([key])=>key))}",
    "function meaningfulNoteTokens(value){return [...new Set(noteKey(value).split(' ').filter((token)=>token.length>=3&&!/[0-9]/u.test(token)&&!noteSimilarityIgnoredTokens.has(token)))]}",
    "function nearDuplicateMatch(leftTokens,rightTokens){const left=new Set(leftTokens);const right=new Set(rightTokens);const smaller=Math.min(left.size,right.size);if(smaller<4)return false;const union=new Set([...left,...right]);if(union.size===0)return false;let overlap=0;for(const token of left){if(right.has(token))overlap+=1}const jaccard=overlap/union.size;const coverage=overlap/smaller;return jaccard>=0.82||(coverage>=0.8&&union.size<=Math.max(left.size,right.size)+2)}",
    "function similarNoteIds(rows){const items=rows.map((row)=>({id:row.slot,tokens:meaningfulNoteTokens(row.notes)}));const similar=new Set();for(let index=0;index<items.length;index+=1){for(let other=index+1;other<items.length;other+=1){if(nearDuplicateMatch(items[index].tokens,items[other].tokens)){similar.add(items[index].id);similar.add(items[other].id)}}}return similar}",
    "function concreteNote(value){const text=String(value||'').trim();const key=noteKey(text);return text.length>=24&&noteWordCount(text)>=5&&!genericNoteKeys.has(key)&&noteSignalPattern.test(text)}",
    "function sceneAnchorTokens(row){return noteKey(`${row.title||''} ${row.source||''}`).split(' ').filter((token)=>token.length>=4&&!sceneAnchorStopTokens.has(token))}",
    "function sceneFitAnchored(row){const key=noteKey(row.scene_fit_rationale);const anchors=sceneAnchorTokens(row);return anchors.length===0||anchors.some((token)=>key.includes(token))}",
    "function sceneFitRationale(row){const text=String(row.scene_fit_rationale||'').trim();return text.length>=minSceneFitRationaleChars&&noteWordCount(text)>=minSceneFitRationaleWords&&sceneFitSignalPattern.test(text)&&sceneFitAnchored(row)}",
    "function sceneFitReadyRows(rows){return rows.filter((row)=>narrativeFunctionValues.has(row.narrative_function)&&sceneFitRationale(row)).length}",
    `const minObservedPlaybackSecondsPerRow=${minObservedPlaybackSecondsPerRow};`,
    `const totalObservedPlaybackSecondsRequired=${totalObservedPlaybackSecondsRequired};`,
    "const playbackBySlot=new Map(consoleData.rows.map((row)=>[row.slot,{observed_seconds:0,max_position_seconds:0,play_events:0,ended:false,last_media_time:null}]));",
    "function playbackForSlot(slot){return playbackBySlot.get(Number(slot))||{observed_seconds:0,max_position_seconds:0,play_events:0,ended:false,last_media_time:null}}",
    "function playbackReady(row){return Number(row.observed_playback_seconds||0)>=minObservedPlaybackSecondsPerRow&&Number(row.audio_play_events||0)>0}",
    "function playbackReadyRows(rows){return rows.filter(playbackReady).length}",
    "function updatePlaybackDisplay(slot){const tr=document.querySelector(`[data-slot=\"${slot}\"]`);if(!tr)return;const state=playbackForSlot(slot);const target=tr.querySelector('[data-field=\"playback_observed\"]');if(target)target.textContent=`${Math.floor(state.observed_seconds)}s observed / min ${minObservedPlaybackSecondsPerRow}s`}",
    "function bindPlaybackObservers(){for(const base of consoleData.rows){const tr=document.querySelector(`[data-slot=\"${base.slot}\"]`);const audio=tr&&tr.querySelector('audio');if(!audio)continue;const state=playbackForSlot(base.slot);const sync=()=>{state.max_position_seconds=Math.max(state.max_position_seconds,Number(audio.currentTime||0));updatePlaybackDisplay(base.slot);refresh()};audio.addEventListener('play',()=>{state.play_events+=1;state.last_media_time=Number(audio.currentTime||0);sync()});audio.addEventListener('timeupdate',()=>{const current=Number(audio.currentTime||0);if(state.last_media_time!==null){const delta=current-state.last_media_time;if(delta>0&&delta<=3)state.observed_seconds+=delta}state.last_media_time=current;sync()});audio.addEventListener('seeked',()=>{state.last_media_time=Number(audio.currentTime||0);sync()});audio.addEventListener('ended',()=>{state.ended=true;sync()});updatePlaybackDisplay(base.slot)}}",
    "function missingFields(row,duplicateKeys=new Set(),similarIds=new Set()){const missing=[];if(!narrativeFunctionValues.has(row.narrative_function))missing.push('narrative function');if(!sceneFitRationale(row))missing.push('scene fit rationale');if(!Number.isFinite(row.mood_fit_score))missing.push('mood score');if(!Number.isFinite(row.loop_tolerance_score))missing.push('loop score');if(!row.tts_masking_risk||row.tts_masking_risk==='pending')missing.push('TTS masking');if(!row.mobile_start_check||row.mobile_start_check==='pending')missing.push('mobile start');if(!row.decision||row.decision==='pending')missing.push('decision');if(!concreteNote(row.notes))missing.push('substantive note');if(duplicateKeys.has(noteKey(row.notes)))missing.push('unique note');if(similarIds.has(row.slot))missing.push('non-similar note');if(!playbackReady(row))missing.push('observed playback');return missing}",
    "function collectRows(){return consoleData.rows.map((base)=>{const tr=document.querySelector(`[data-slot=\"${base.slot}\"]`);const playback=playbackForSlot(base.slot);return{slot:base.slot,title:base.title,source:base.source,file:base.file,browser_path:base.browser_path,sha256:base.sha256,narrative_function:tr.querySelector('[data-field=\"narrative_function\"]').value,scene_fit_rationale:tr.querySelector('[data-field=\"scene_fit_rationale\"]').value,mood_fit_score:numberOrNull(tr.querySelector('[data-field=\"mood_fit_score\"]').value),loop_tolerance_score:numberOrNull(tr.querySelector('[data-field=\"loop_tolerance_score\"]').value),tts_masking_risk:tr.querySelector('[data-field=\"tts_masking_risk\"]').value,mobile_start_check:tr.querySelector('[data-field=\"mobile_start_check\"]').value,decision:tr.querySelector('[data-field=\"decision\"]').value,notes:tr.querySelector('[data-field=\"notes\"]').value,observed_playback_seconds:Number(playback.observed_seconds.toFixed(2)),max_observed_position_seconds:Number(playback.max_position_seconds.toFixed(2)),audio_play_events:playback.play_events,audio_ended_observed:playback.ended}})}",
    "function buildExport(){const rows=collectRows();const reviewer=document.getElementById('reviewer').value.trim();const exportedAt=document.getElementById('exportedAt').value.trim();const accountableReviewer=accountableIdentity(reviewer);const duplicateKeys=duplicateNoteKeys(rows);const similarIds=similarNoteIds(rows);const decided=rows.filter((row)=>row.decision&&row.decision!=='pending').length;const scored=rows.filter((row)=>Number.isFinite(row.mood_fit_score)&&Number.isFinite(row.loop_tolerance_score)).length;const narrativeFunctionRows=rows.filter((row)=>narrativeFunctionValues.has(row.narrative_function)).length;const sceneFitRows=sceneFitReadyRows(rows);const maskingChecked=rows.filter((row)=>row.tts_masking_risk&&row.tts_masking_risk!=='pending').length;const mobileChecked=rows.filter((row)=>row.mobile_start_check&&row.mobile_start_check!=='pending').length;const concreteNotes=rows.filter((row)=>concreteNote(row.notes)).length;const duplicateNotes=rows.filter((row)=>duplicateKeys.has(noteKey(row.notes))).length;const similarNotes=rows.filter((row)=>similarIds.has(row.slot)).length;const observedRows=playbackReadyRows(rows);const totalObserved=Number(rows.reduce((sum,row)=>sum+Number(row.observed_playback_seconds||0),0).toFixed(2));const minObserved=rows.length?Math.min(...rows.map((row)=>Number(row.observed_playback_seconds||0))):0;const sceneFitGuard=narrativeFunctionRows===8&&sceneFitRows===8;const noteQualityGuard=concreteNotes===8&&duplicateNotes===0&&similarNotes===0;const playbackObservationGuard=observedRows===8&&totalObserved>=totalObservedPlaybackSecondsRequired;const contextReady=decided===8&&scored===8&&narrativeFunctionRows===8&&maskingChecked===8&&mobileChecked===8&&sceneFitGuard&&noteQualityGuard&&playbackObservationGuard&&accountableReviewer&&exportedAt!=='';return{schema:'donggrol.part1.bgm_chrono_listening_export.v1',generated_at:consoleData.source_bgm_system_generated_at,source_bgm_system_audit:consoleData.source_bgm_system_audit,exported_at:exportedAt,reviewer,rows,decided_rows:decided,scored_rows:scored,narrative_function_rows:narrativeFunctionRows,scene_fit_rows:sceneFitRows,tts_masking_checked_rows:maskingChecked,mobile_start_checked_rows:mobileChecked,concrete_note_rows:concreteNotes,duplicate_note_rows:duplicateNotes,similar_note_rows:similarNotes,observed_playback_rows:observedRows,min_observed_playback_seconds:Number(minObserved.toFixed(2)),total_observed_playback_seconds:totalObserved,scene_fit_guard_pass:sceneFitGuard,note_quality_guard_pass:noteQualityGuard,playback_observation_guard_pass:playbackObservationGuard,accountable_identity_guard_pass:accountableReviewer,download_guard_pass:contextReady,context_ready_for_post_manual_review:contextReady,public_go_allowed:false,manual_score_autofill_allowed:false,substitutes_tts_or_mobile_proof:false}}",
    "function buildDraft(){const data=buildExport();return{schema:'donggrol.part1.bgm_chrono_listening_draft.v1',generated_at:new Date().toISOString(),source_console_generated_at:consoleData.generated_at,source_bgm_system_audit:consoleData.source_bgm_system_audit,source_bgm_system_sha_hint:consoleData.source_bgm_system_sha_hint,reviewer:data.reviewer,exported_at:data.exported_at,rows:data.rows,draft_only:true,proof_export_allowed:false,ready_for_manual_import:false,public_go_allowed:false,manual_score_autofill_allowed:false,substitutes_tts_or_mobile_proof:false,context_ready_snapshot:data.context_ready_for_post_manual_review}}",
    "function setSelectValue(select,value){if([...select.options].some((option)=>option.value===value))select.value=value}",
    "function draftScoreValue(value){return value===''||value==null?'':(Number.isFinite(Number(value))?String(Number(value)):'')}",
    "function applyDraft(draft){if(!draft||draft.schema!=='donggrol.part1.bgm_chrono_listening_draft.v1')throw new Error('invalid draft schema');if(draft.source_bgm_system_sha_hint!==consoleData.source_bgm_system_sha_hint)throw new Error('draft source does not match current BGM system');if(draft.draft_only!==true||draft.proof_export_allowed!==false||draft.ready_for_manual_import!==false||draft.public_go_allowed!==false)throw new Error('draft cannot be proof or import-ready');const rows=Array.isArray(draft.rows)?draft.rows:[];const bySlot=new Map(rows.map((row)=>[Number(row.slot),row]));document.getElementById('reviewer').value=String(draft.reviewer||'');document.getElementById('exportedAt').value=String(draft.exported_at||'');for(const base of consoleData.rows){const row=bySlot.get(Number(base.slot));if(!row)continue;if(row.sha256&&row.sha256!==base.sha256)throw new Error(`draft row ${base.slot} asset mismatch`);const tr=document.querySelector(`[data-slot=\"${base.slot}\"]`);setSelectValue(tr.querySelector('[data-field=\"narrative_function\"]'),String(row.narrative_function||'pending'));tr.querySelector('[data-field=\"scene_fit_rationale\"]').value=String(row.scene_fit_rationale||'');tr.querySelector('[data-field=\"mood_fit_score\"]').value=draftScoreValue(row.mood_fit_score);tr.querySelector('[data-field=\"loop_tolerance_score\"]').value=draftScoreValue(row.loop_tolerance_score);setSelectValue(tr.querySelector('[data-field=\"tts_masking_risk\"]'),String(row.tts_masking_risk||'pending'));setSelectValue(tr.querySelector('[data-field=\"mobile_start_check\"]'),String(row.mobile_start_check||'pending'));setSelectValue(tr.querySelector('[data-field=\"decision\"]'),String(row.decision||'pending'));tr.querySelector('[data-field=\"notes\"]').value=String(row.notes||'')}refresh();document.getElementById('status').textContent+=' / draft loaded'}",
    "function refreshGuidance(rows){let first=null;const duplicateKeys=duplicateNoteKeys(rows);const similarIds=similarNoteIds(rows);rows.forEach((row)=>{const tr=document.querySelector(`[data-slot=\"${row.slot}\"]`);const missing=missingFields(row,duplicateKeys,similarIds);const ready=missing.length===0;tr.dataset.ready=String(ready);tr.querySelector('[data-field=\"row_status\"]').textContent=ready?'ready':'missing';tr.querySelector('[data-field=\"row_missing\"]').textContent=ready?'complete':missing.join(', ');if(!ready&&first===null)first={slot:row.slot,missing}});const text=first?`first incomplete row: ${first.slot} / missing ${first.missing.join(', ')}`:'all rows complete';document.getElementById('rowGuidance').textContent=text}",
    "function refresh(){const data=buildExport();refreshGuidance(data.rows);const download=document.getElementById('downloadJson');download.disabled=!data.context_ready_for_post_manual_review;download.title=data.context_ready_for_post_manual_review?'Ready to download':'Complete accountable non-placeholder reviewer, timestamp, scene fit, scores, risk checks, decisions, observed playback, and substantive unique non-similar notes for all 8 rows';document.getElementById('jsonOutput').value=JSON.stringify(data,null,2);document.getElementById('status').textContent=`pending rows: ${8-data.decided_rows} / scene fit rows: ${data.scene_fit_rows} / scored rows: ${data.scored_rows} / masking checked: ${data.tts_masking_checked_rows} / mobile checked: ${data.mobile_start_checked_rows} / playback rows: ${data.observed_playback_rows} / playback total: ${data.total_observed_playback_seconds}s / accountable reviewer: ${data.accountable_identity_guard_pass} / substantive notes: ${data.concrete_note_rows} / duplicate notes: ${data.duplicate_note_rows} / similar notes: ${data.similar_note_rows} / context ready: ${data.context_ready_for_post_manual_review}`;return data}",
    "document.getElementById('stampTime').addEventListener('click',()=>{document.getElementById('exportedAt').value=new Date().toISOString();refresh()});",
    "document.getElementById('buildJson').addEventListener('click',refresh);",
    "document.getElementById('copyJson').addEventListener('click',async()=>{const data=refresh();await navigator.clipboard.writeText(JSON.stringify(data,null,2));document.getElementById('status').textContent+=' / copied'});",
    "document.getElementById('downloadDraft').addEventListener('click',()=>{const data=buildDraft();const blob=new Blob([JSON.stringify(data,null,2)+'\\n'],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=consoleData.draft_recovery.download_name;a.click();URL.revokeObjectURL(a.href);document.getElementById('status').textContent+=' / draft downloaded'});",
    "document.getElementById('loadDraftFile').addEventListener('change',(event)=>{const file=event.target.files&&event.target.files[0];if(!file)return;const reader=new FileReader();reader.onload=()=>{try{applyDraft(JSON.parse(String(reader.result||'')))}catch(error){document.getElementById('status').textContent=`draft rejected: ${error.message}`}finally{event.target.value=''}};reader.onerror=()=>{document.getElementById('status').textContent='draft rejected: file read failed';event.target.value=''};reader.readAsText(file)});",
    "document.getElementById('downloadJson').addEventListener('click',()=>{const data=refresh();if(!data.context_ready_for_post_manual_review){document.getElementById('status').textContent+=' / download blocked until complete';return}const blob=new Blob([JSON.stringify(data,null,2)+'\\n'],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='PART1_BGM_CHRONO_LISTENING_EXPORT.json';a.click();URL.revokeObjectURL(a.href)});",
    "document.addEventListener('input',refresh);document.addEventListener('change',refresh);bindPlaybackObservers();refresh();",
    "</script>",
    "</body>",
    "</html>",
    "",
  ].join("\n");
}

function renderMarkdown(consoleData) {
  return [
    "# Part 1 BGM Chronological Listening Console",
    "",
    `- generated_at: ${consoleData.generated_at}`,
    `- source_bgm_system_generated_at: ${consoleData.source_bgm_system_generated_at}`,
    `- html: \`${consoleData.html_path}\``,
    `- target_export_path: \`${consoleData.target_export_path}\``,
    `- template_only: ${consoleData.template_only}`,
    `- use_as_proof: ${consoleData.use_as_proof}`,
    `- ready_for_manual_import: ${consoleData.ready_for_manual_import}`,
    `- public_go_allowed: ${consoleData.public_go_allowed}`,
    `- substitutes_tts_or_mobile_proof: ${consoleData.substitutes_tts_or_mobile_proof}`,
    `- draft_recovery_enabled: ${consoleData.draft_recovery.enabled}`,
    `- draft_download_name: \`${consoleData.draft_recovery.download_name}\``,
    `- scene_fit_guard_enabled: ${consoleData.scene_fit_guard.enabled}`,
    `- min_scene_fit_rationale_chars: ${consoleData.scene_fit_guard.min_scene_fit_rationale_chars}`,
    `- min_scene_fit_rationale_words: ${consoleData.scene_fit_guard.min_scene_fit_rationale_words}`,
    `- playback_observation_guard_enabled: ${consoleData.playback_observation_guard.enabled}`,
    `- min_observed_playback_seconds_per_row: ${consoleData.playback_observation_guard.min_observed_playback_seconds_per_row}`,
    `- total_observed_playback_seconds_required: ${consoleData.playback_observation_guard.total_observed_playback_seconds_required}`,
    "",
    "## Operator Rules",
    "",
    ...consoleData.operator_rules.map((rule) => `- ${rule}`),
    "",
    "## Tracks",
    "",
    "| slot | title | source | default_decision | audio | sha256 |",
    "| ---: | --- | --- | --- | --- | --- |",
    ...consoleData.rows.map((row) => `| ${row.slot} | ${normalize(row.title)} | ${normalize(row.source)} | ${row.default_decision} | \`${normalize(row.file)}\` | \`${row.sha256}\` |`),
    "",
  ].join("\n");
}

const bgmSystem = await readJson(bgmSystemPath, {});
const consoleData = buildConsole(bgmSystem);

await mkdir(outputDir, { recursive: true });
await writeFile(path.join(root, jsonPath), `${JSON.stringify(consoleData, null, 2)}\n`, "utf8");
await writeFile(path.join(root, htmlPath), renderHtml(consoleData), "utf8");
await writeFile(path.join(root, mdPath), renderMarkdown(consoleData), "utf8");

console.log(
  JSON.stringify(
    {
      schema: consoleData.schema,
      generated_at: consoleData.generated_at,
      source_bgm_system_generated_at: consoleData.source_bgm_system_generated_at,
      rows: consoleData.row_count,
      target_export_path: consoleData.target_export_path,
      template_only: consoleData.template_only,
      ready_for_manual_import: consoleData.ready_for_manual_import,
      public_go_allowed: consoleData.public_go_allowed,
      substitutes_tts_or_mobile_proof: consoleData.substitutes_tts_or_mobile_proof,
      html: htmlPath,
      json: jsonPath,
      markdown: mdPath,
    },
    null,
    2,
  ),
);
