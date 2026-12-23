import os from "node:os";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const challengePath = "docs/ops/PART1_MANUAL_SESSION_CHALLENGE.json";
const overlayPath = "docs/ops/PART1_MANUAL_CAPTURE_OVERLAY_DATA.json";
const overlayAuditPath = "docs/ops/PART1_MANUAL_CAPTURE_OVERLAY_AUDIT.json";
const assetManifestPath = "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json";
const scorecardPath = "docs/ops/PART1_950_SCORECARD_AUDIT.json";
const jsonPath = "docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.json";
const htmlPath = "docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.html";
const mdPath = "docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.md";
const targetExportPath = "docs/ops/PART1_MOBILE_TOSS_CAPTURE_EXPORT.json";
const targetFilledEvidencePath = "docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json";

async function readJson(relativePath, fallback = null) {
  try {
    const text = await readFile(path.join(root, relativePath), "utf8");
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch {
    return fallback;
  }
}

function localAddresses(port) {
  const addresses = ["http://localhost:5173/"];
  for (const entries of Object.values(os.networkInterfaces())) {
    for (const entry of entries ?? []) {
      if (entry.family === "IPv4" && !entry.internal) addresses.push(`http://${entry.address}:${port}/`);
    }
  }
  return [...new Set(addresses)];
}

function primaryMobileUrl(urls) {
  return (
    urls.find((url) => /\/\/192\.168\./u.test(url)) ??
    urls.find((url) => /\/\/10\./u.test(url)) ??
    urls.find((url) => /\/\/172\.(1[6-9]|2\d|3[0-1])\./u.test(url)) ??
    urls.find((url) => !url.includes("localhost") && !url.includes("127.0.0.1")) ??
    urls[0] ??
    "http://localhost:5173/"
  );
}

function withManualCapture(url) {
  const clean = String(url ?? "").trim();
  if (!clean) return "";
  return clean.includes("?") ? `${clean}&manualCapture=1` : `${clean}?manualCapture=1`;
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

function jsonForScript(value) {
  return JSON.stringify(value).replaceAll("<", "\\u003c").replaceAll(">", "\\u003e").replaceAll("&", "\\u0026");
}

function normalize(value) {
  return String(value ?? "").replaceAll("|", "/").replace(/\r?\n/gu, " ");
}

function assetCount(manifest, predicate) {
  return (manifest.assets ?? manifest.files ?? []).filter(predicate).length;
}

function buildConsole({ challenge, overlay, overlayAudit, assetManifest, scorecard }) {
  const devServerUrls = localAddresses(5173);
  const captureUrls = devServerUrls.map(withManualCapture);
  const primaryUrl = withManualCapture(primaryMobileUrl(devServerUrls));
  const pendingIds = (scorecard.items ?? []).filter((item) => item.floor_proven !== true).map((item) => item.id);
  return {
    schema: "donggrol.part1.mobile_toss_capture_console.v1",
    generated_at: new Date().toISOString(),
    source_challenge: challengePath,
    source_challenge_generated_at: challenge.generated_at ?? "",
    challenge_nonce: challenge.challenge_nonce ?? "",
    challenge_phrase: challenge.challenge_phrase ?? "",
    challenge_source_hash: challenge.challenge_source_hash ?? "",
    required_visible_capture_text: challenge.required_visible_capture_text ?? challenge.challenge_phrase ?? "",
    source_overlay: overlayPath,
    source_overlay_generated_at: overlay.generated_at ?? "",
    source_overlay_audit: overlayAuditPath,
    source_overlay_audit_pass: overlayAudit.pass === true,
    overlay_enabled_by_default: overlay.enabled_by_default === true,
    asset_manifest: assetManifestPath,
    asset_manifest_generated_at: assetManifest.generated_at ?? "",
    asset_count: Number(assetManifest.asset_count ?? assetManifest.files?.length ?? assetManifest.assets?.length ?? 0),
    screenshot_count: Number(assetManifest.screenshot_count ?? assetCount(assetManifest, (item) => /screenshot|\.png|\.jpe?g|\.webp/iu.test(item.file ?? item.relative_path ?? ""))),
    video_count: Number(assetManifest.video_count ?? assetCount(assetManifest, (item) => /video|\.mp4|\.webm|\.mov/iu.test(item.file ?? item.relative_path ?? ""))),
    scorecard: {
      artifact: scorecardPath,
      conservative_total: Number(scorecard.conservative_total ?? 0),
      items_floor_proven: Number(scorecard.items_floor_proven ?? 0),
      item_count: Number(scorecard.item_count ?? 20),
      pending_ids: pendingIds,
      scorecard_950_17_status: (scorecard.items ?? []).find((item) => item.id === "950-17")?.status ?? "missing",
      scorecard_950_20_status: (scorecard.items ?? []).find((item) => item.id === "950-20")?.status ?? "missing",
    },
    dev_server_command: "npm run dev:part1 -- --host 0.0.0.0",
    dev_server_urls: devServerUrls,
    capture_urls: captureUrls,
    primary_capture_url: primaryUrl,
    html_path: htmlPath,
    markdown_path: mdPath,
    json_path: jsonPath,
    target_export_path: targetExportPath,
    target_filled_evidence_path: targetFilledEvidencePath,
    viewport_min: 360,
    viewport_max: 430,
    first_three_minute_score_min: 90,
    default_fields: {
      operator: "",
      device_model: "",
      os_browser: "",
      webview_shell: "",
      viewport_width: null,
      test_started_at: "",
      audio_unlock_observed_at: "",
      first_three_minute_completed_at: "",
      first_three_minute_score: null,
      back_behavior_result: "pending",
      scroll_result: "pending",
      audio_unlock_result: "pending",
      challenge_phrase_visible: false,
      operator_visual_ack: false,
      visible_text_transcript: "",
      evidence_asset_file: "",
      screenshot_sha256: "",
      video_sha256: "",
      touch_response_notes: "",
      first_three_minute_notes: "",
      notes: "",
      public_test_decision: "pending",
    },
    template_only: true,
    use_as_proof: false,
    ready_for_manual_import: false,
    physical_toss_proven: false,
    public_go_allowed: false,
    manual_score_autofill_allowed: false,
    writes_filled_evidence: false,
    writes_asset_sidecar: false,
    scorecard_items_supported: ["950-17", "950-20"],
    export_contract: {
      schema: "donggrol.part1.mobile_toss_capture_export.v1",
      target_export_path: targetExportPath,
      target_filled_evidence_path: targetFilledEvidencePath,
      asset_manifest: assetManifestPath,
      minimum_viewport_width: 360,
      maximum_viewport_width: 430,
      minimum_first_three_minute_score: 90,
      public_go_allowed: false,
      manual_score_autofill_allowed: false,
      note_quality_guard_required: true,
      duplicate_note_fields_required: 0,
      similar_note_fields_required: 0,
      accountable_identity_guard_required: true,
    },
    accountability_guard: {
      enabled: true,
      field: "mobile.operator",
      rejects_placeholder_identity: true,
      requires_non_placeholder_human_identity: true,
      proof_claim_allowed: false,
      public_go_allowed: false,
      manual_score_autofill_allowed: false,
      note: "Blocks placeholder mobile operator names such as self-test, test, anonymous, sample, or role-only labels.",
    },
    operator_rules: [
      "Start the dev server with npm run dev:part1 -- --host 0.0.0.0 before opening the capture URL on a physical phone.",
      "Use the capture URL with manualCapture=1 so the current challenge phrase is visible on the actual game screen.",
      "Use an accountable operator identity; placeholder names such as self-test, test, anonymous, sample, or role-only labels are rejected.",
      "Do not enter a first-three-minute score until the physical session has run for at least 180 seconds.",
      "Record viewport width, audio unlock, back behavior, scroll behavior, and three distinct substantive notes from the physical device only.",
      "Each note must be at least 24 characters and 5 words, not generic or copied, and must mention physical mobile/Toss observation substance such as tap, touch, back, scroll, audio unlock, viewport, challenge, screenshot, video, WebView, or hash binding.",
      "Near-duplicate notes that only change order words, row labels, or tiny suffixes are rejected.",
      "After saving screenshot/video assets, run npm run ops:part1:evidence-assets and bind proof with the existing asset proof binder.",
      "After downloading PART1_MOBILE_TOSS_CAPTURE_EXPORT.json, run npm run ops:part1:mobile-toss-evidence-closeout -- --confirm-real-capture so the closeout runner checks default download candidates, imports the real export, audits it, applies safe fields, and reruns the doctor.",
      "Use an explicit --input on the closeout runner only after intentionally selecting an exact numbered browser download.",
      "This console exports an operator draft only. It does not write repo files, proof sidecars, filled evidence, or Public GO.",
    ],
  };
}

function renderMarkdown(consoleData) {
  return [
    "# Part 1 Mobile/Toss Capture Console",
    "",
    `- generated_at: ${consoleData.generated_at}`,
    `- challenge_phrase: \`${consoleData.challenge_phrase}\``,
    `- challenge_source_hash: \`${consoleData.challenge_source_hash}\``,
    `- primary_capture_url: ${consoleData.primary_capture_url}`,
    `- target_export_path: \`${consoleData.target_export_path}\``,
    `- target_filled_evidence_path: \`${consoleData.target_filled_evidence_path}\``,
    `- asset_manifest: \`${consoleData.asset_manifest}\``,
    `- asset_count: ${consoleData.asset_count}`,
    `- template_only: ${consoleData.template_only}`,
    `- use_as_proof: ${consoleData.use_as_proof}`,
    `- ready_for_manual_import: ${consoleData.ready_for_manual_import}`,
    `- physical_toss_proven: ${consoleData.physical_toss_proven}`,
    `- public_go_allowed: ${consoleData.public_go_allowed}`,
    `- manual_score_autofill_allowed: ${consoleData.manual_score_autofill_allowed}`,
    `- writes_filled_evidence: ${consoleData.writes_filled_evidence}`,
    `- writes_asset_sidecar: ${consoleData.writes_asset_sidecar}`,
    "",
    "## Capture URLs",
    "",
    ...consoleData.capture_urls.map((url) => `- ${url}`),
    "",
    "## Blank Default Fields",
    "",
    "| field | default |",
    "| --- | --- |",
    ...Object.entries(consoleData.default_fields).map(([key, value]) => `| ${key} | ${normalize(value === "" ? "(blank)" : value)} |`),
    "",
    "## Operator Rules",
    "",
    ...consoleData.operator_rules.map((rule) => `- ${rule}`),
    "",
  ].join("\n");
}

function renderHtml(consoleData) {
  const urlCards = consoleData.capture_urls
    .map(
      (url, index) =>
        `<div class="launch-card"><strong>${index === 0 ? "Local" : "LAN"} capture URL</strong><a href="${escapeAttribute(url)}">${escapeHtml(url)}</a><button type="button" data-copy="${escapeAttribute(url)}">Copy</button></div>`,
    )
    .join("\n");
  const rules = consoleData.operator_rules.map((rule) => `<li>${escapeHtml(rule)}</li>`).join("\n");
  return [
    "<!doctype html>",
    '<html lang="en">',
    "<head>",
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    "<title>Part 1 Mobile/Toss Capture Console</title>",
    "<style>",
    ":root{color-scheme:dark;--bg:#111318;--panel:#191d24;--line:#323946;--text:#f4f6f8;--muted:#a9b2bf;--accent:#80d0ff;--warn:#f2cc73}",
    "*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font-family:Segoe UI,Arial,sans-serif;font-size:14px;line-height:1.45}",
    "header{position:sticky;top:0;background:rgba(17,19,24,.96);border-bottom:1px solid var(--line);padding:16px 20px;z-index:2}",
    "h1{font-size:22px;margin:0 0 8px;letter-spacing:0}p{margin:0;color:var(--muted)}main{padding:18px 20px 30px;display:grid;gap:16px}",
    ".danger{color:var(--warn)}.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.panel{background:var(--panel);border:1px solid var(--line);border-radius:8px;padding:14px}",
    ".launch-card{display:grid;gap:7px;margin:8px 0}.launch-card a{color:var(--accent);word-break:break-all}.meta{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}.pill{border:1px solid var(--line);border-radius:6px;padding:6px 8px;color:var(--muted);background:var(--panel)}",
    "label{display:grid;gap:5px;color:var(--muted);font-size:12px}input,select,textarea,button{border:1px solid var(--line);border-radius:6px;background:#10141a;color:var(--text);font:inherit}input,select,textarea{padding:8px;width:100%}textarea{resize:vertical;min-height:70px}button{padding:8px 10px;cursor:pointer;background:#18212a}button:hover{border-color:var(--accent)}",
    ".output{width:100%;min-height:260px;font-family:Consolas,monospace;white-space:pre}.full{grid-column:1/-1}.status{color:var(--muted)}code{color:var(--accent)}",
    "@media(max-width:800px){.grid{grid-template-columns:1fr}header{position:static}}",
    "</style>",
    "</head>",
    "<body>",
    "<header>",
    "<h1>Part 1 Mobile/Toss Capture Console</h1>",
    '<p class="danger">Operator entry only. This page starts blank, exports a draft, and cannot write proof or open Public GO.</p>',
    '<div class="meta">',
    `<span class="pill">challenge ${escapeHtml(consoleData.challenge_phrase)}</span>`,
    `<span class="pill">viewport ${consoleData.viewport_min}-${consoleData.viewport_max}px</span>`,
    `<span class="pill">score >= ${consoleData.first_three_minute_score_min}</span>`,
    `<span class="pill">assets ${consoleData.asset_count}</span>`,
    "</div>",
    "</header>",
    "<main>",
    '<section class="panel full">',
    "<h2>Capture URL</h2>",
    `<p>Open with <code>manualCapture=1</code> so <code>${escapeHtml(consoleData.challenge_phrase)}</code> is visible in the actual game capture.</p>`,
    urlCards,
    "</section>",
    '<section class="panel full">',
    "<h2>Rules</h2>",
    `<ul>${rules}</ul>`,
    "</section>",
    '<section class="grid full" id="captureForm">',
    '<label>operator<input id="operator" autocomplete="off"></label>',
    '<label>device_model<input id="deviceModel" autocomplete="off"></label>',
    '<label>os_browser<input id="osBrowser" autocomplete="off"></label>',
    '<label>webview_shell<input id="webviewShell" autocomplete="off" placeholder="Toss sandbox, Chrome, Samsung Internet, etc."></label>',
    '<label>viewport_width<input id="viewportWidth" inputmode="numeric" type="number" min="0" step="1"></label>',
    '<label>test_started_at<input id="testStartedAt" autocomplete="off" placeholder="YYYY-MM-DDTHH:mm:ss.sssZ"><button type="button" data-stamp="testStartedAt">Set current time</button></label>',
    '<label>audio_unlock_observed_at<input id="audioUnlockObservedAt" autocomplete="off" placeholder="YYYY-MM-DDTHH:mm:ss.sssZ"><button type="button" data-stamp="audioUnlockObservedAt">Set current time</button></label>',
    '<label>first_three_minute_completed_at<input id="firstThreeMinuteCompletedAt" autocomplete="off" placeholder="YYYY-MM-DDTHH:mm:ss.sssZ"><button type="button" data-stamp="firstThreeMinuteCompletedAt">Set current time</button></label>',
    '<label>first_three_minute_score<input id="firstThreeScore" inputmode="numeric" type="number" min="0" max="100" step="1"></label>',
    '<label>back_behavior_result<select id="backBehavior"><option value="pending" selected>pending</option><option value="pass">pass</option><option value="fail">fail</option></select></label>',
    '<label>scroll_result<select id="scrollResult"><option value="pending" selected>pending</option><option value="pass">pass</option><option value="fail">fail</option></select></label>',
    '<label>audio_unlock_result<select id="audioUnlockResult"><option value="pending" selected>pending</option><option value="pass">pass</option><option value="fail">fail</option></select></label>',
    '<label>challenge_phrase_visible<select id="challengePhraseVisible"><option value="false" selected>false</option><option value="true">true</option></select></label>',
    '<label>operator_visual_ack<select id="operatorVisualAck"><option value="false" selected>false</option><option value="true">true</option></select></label>',
    '<label>evidence_asset_file<input id="evidenceAssetFile" autocomplete="off"></label>',
    '<label>screenshot_sha256<input id="screenshotSha256" autocomplete="off"></label>',
    '<label>video_sha256<input id="videoSha256" autocomplete="off"></label>',
    '<label>public_test_decision<select id="publicTestDecision"><option value="pending" selected>pending</option><option value="go">go</option><option value="no_go">no_go</option></select></label>',
    '<label class="full">visible_text_transcript<textarea id="visibleTextTranscript"></textarea></label>',
    '<label class="full">touch_response_notes<textarea id="touchResponseNotes"></textarea></label>',
    '<label class="full">first_three_minute_notes<textarea id="firstThreeMinuteNotes"></textarea></label>',
    '<label class="full">notes<textarea id="notes"></textarea></label>',
    "</section>",
    '<section class="panel full">',
    '<p class="status" id="status">ready: false / filled fields: 0</p>',
    '<button type="button" id="buildJson">Build JSON</button> ',
    '<button type="button" id="copyJson">Copy JSON</button> ',
    '<button type="button" id="downloadJson" disabled>Download JSON</button>',
    '<textarea class="output" id="jsonOutput" spellcheck="false"></textarea>',
    "</section>",
    "</main>",
    "<script>",
    `const consoleData = ${jsonForScript(consoleData)};`,
    "const $ = (id) => document.getElementById(id);",
    "const value = (id) => $(id).value.trim();",
    "const numberOrNull = (id) => value(id)==='' ? null : Number(value(id));",
    "const boolSelect = (id) => value(id)==='true';",
    "const parseTime = (v) => { const t = Date.parse(v); return Number.isFinite(t) ? t : null; };",
    "const noteSignalPattern=/(?:\\b(tap|touch|route|back|scroll|audio|unlock|bgm|tts|mobile|phone|viewport|challenge|screenshot|video|hash|webview|toss|text|overlay|session|minutes|physical)\\b|\\uD130\\uCE58|\\uD0ED|\\uB4A4\\uB85C|\\uC2A4\\uD06C\\uB864|\\uC624\\uB514\\uC624|\\uD574\\uC81C|\\uBAA8\\uBC14\\uC77C|\\uD734\\uB300\\uD3F0|\\uD654\\uBA74|\\uCC4C\\uB9B0\\uC9C0|\\uC2A4\\uD06C\\uB9B0\\uC0F7|\\uC601\\uC0C1|\\uD574\\uC2DC|\\uC6F9\\uBDF0|\\uD1A0\\uC2A4|\\uD14D\\uC2A4\\uD2B8|\\uC624\\uBC84\\uB808\\uC774|\\uC138\\uC158)/iu;",
    "const genericNoteKeys=new Set(['ok','good','sounds good','fine','nice','keep','pass','clear','observed','works','\\uC88B\\uC74C','\\uC88B\\uB2E4','\\uAD1C\\uCC2E\\uC74C','\\uAD1C\\uCC2E\\uB2E4','\\uD1B5\\uACFC','\\uC624\\uCF00\\uC774']);",
    "const noteSimilarityIgnoredTokens=new Set(['row','rows','slot','slots','field','fields','note','notes','same','copy','copied','across','every','each','self','test','variant','one','two','three','four','five','six','seven','eight','nine','ten','first','second','third','fourth','fifth']);",
    "const identityPlaceholderKeys=new Set(['test','self test','selftest','tester','qa','operator','reviewer','owner','user','admin','anonymous','anon','none','n a','na','sample','placeholder']);",
    "const identityPlaceholderPattern=/(?:^|\\s)(?:self test|selftest|placeholder|sample|anonymous|anon|test|tester)(?:\\s|$)/u;",
    "function noteKey(value){return String(value||'').toLowerCase().replace(/[^\\p{L}\\p{N}]+/gu,' ').trim().replace(/\\s+/gu,' ')}",
    "function accountableIdentity(value){const text=String(value||'').trim();const key=noteKey(text);return text.length>=3&&/[\\p{L}]{2,}/u.test(text)&&!identityPlaceholderKeys.has(key)&&!identityPlaceholderPattern.test(key)}",
    "function noteWordCount(value){const key=noteKey(value);return key?key.split(' ').filter(Boolean).length:0}",
    "function meaningfulNoteTokens(value){return [...new Set(noteKey(value).split(' ').filter((token)=>token.length>=3&&!/[0-9]/u.test(token)&&!noteSimilarityIgnoredTokens.has(token)))]}",
    "function nearDuplicateMatch(leftTokens,rightTokens){const left=new Set(leftTokens);const right=new Set(rightTokens);const smaller=Math.min(left.size,right.size);if(smaller<4)return false;const union=new Set([...left,...right]);if(union.size===0)return false;let overlap=0;for(const token of left){if(right.has(token))overlap+=1}const jaccard=overlap/union.size;const coverage=overlap/smaller;return jaccard>=0.82||(coverage>=0.8&&union.size<=Math.max(left.size,right.size)+2)}",
    "function similarNoteIndexes(values){const items=values.map((value,index)=>({index,tokens:meaningfulNoteTokens(value)}));const similar=new Set();for(let index=0;index<items.length;index+=1){for(let other=index+1;other<items.length;other+=1){if(nearDuplicateMatch(items[index].tokens,items[other].tokens)){similar.add(items[index].index);similar.add(items[other].index)}}}return similar}",
    "function concreteNote(value){const text=String(value||'').trim();const key=noteKey(text);return text.length>=24&&noteWordCount(text)>=5&&!genericNoteKeys.has(key)&&noteSignalPattern.test(text)}",
    "function noteQuality(fields){const values=[fields.touch_response_notes,fields.first_three_minute_notes,fields.notes];const keys=values.map(noteKey).filter(Boolean);const duplicateKeys=new Set(keys.filter((key,index)=>keys.indexOf(key)!==index));const similarIndexes=similarNoteIndexes(values);const concrete=values.filter(concreteNote).length;const duplicates=values.filter((value)=>duplicateKeys.has(noteKey(value))).length;const similar=values.filter((_,index)=>similarIndexes.has(index)).length;return{concrete,duplicates,similar,pass:concrete===3&&duplicates===0&&similar===0}}",
    "function buildExport(){const started=value('testStartedAt');const completed=value('firstThreeMinuteCompletedAt');const startMs=parseTime(started);const completeMs=parseTime(completed);const elapsed=startMs!==null&&completeMs!==null?Math.round((completeMs-startMs)/1000):null;const fields={operator:value('operator'),device_model:value('deviceModel'),os_browser:value('osBrowser'),webview_shell:value('webviewShell'),viewport_width:numberOrNull('viewportWidth'),test_started_at:started,audio_unlock_observed_at:value('audioUnlockObservedAt'),first_three_minute_completed_at:completed,first_three_minute_elapsed_seconds:elapsed,first_three_minute_score:numberOrNull('firstThreeScore'),back_behavior_result:value('backBehavior'),scroll_result:value('scrollResult'),audio_unlock_result:value('audioUnlockResult'),challenge_phrase_visible:boolSelect('challengePhraseVisible'),operator_visual_ack:boolSelect('operatorVisualAck'),visible_text_transcript:value('visibleTextTranscript'),evidence_asset_file:value('evidenceAssetFile'),screenshot_sha256:value('screenshotSha256'),video_sha256:value('videoSha256'),touch_response_notes:value('touchResponseNotes'),first_three_minute_notes:value('firstThreeMinuteNotes'),notes:value('notes'),public_test_decision:value('publicTestDecision')};const accountableOperator=accountableIdentity(fields.operator);const hashPresent=/^[a-f0-9]{64}$/i.test(fields.screenshot_sha256)||/^[a-f0-9]{64}$/i.test(fields.video_sha256);const notes=noteQuality(fields);const ready=accountableOperator&&fields.device_model&&fields.os_browser&&fields.viewport_width>=360&&fields.viewport_width<=430&&fields.first_three_minute_score>=90&&elapsed>=180&&fields.back_behavior_result==='pass'&&fields.scroll_result==='pass'&&fields.audio_unlock_result==='pass'&&fields.challenge_phrase_visible&&fields.operator_visual_ack&&fields.visible_text_transcript.includes(consoleData.challenge_phrase)&&hashPresent&&fields.public_test_decision==='go'&&notes.pass;return{schema:consoleData.export_contract.schema,source_console:consoleData.json_path,source_challenge:consoleData.source_challenge,challenge_phrase:consoleData.challenge_phrase,challenge_source_hash:consoleData.challenge_source_hash,asset_manifest:consoleData.asset_manifest,target_filled_evidence_path:consoleData.target_filled_evidence_path,exported_at:new Date().toISOString(),mobile:fields,concrete_note_fields:notes.concrete,duplicate_note_fields:notes.duplicates,similar_note_fields:notes.similar,note_quality_guard_pass:notes.pass,accountable_identity_guard_pass:accountableOperator,ready_for_manual_import:Boolean(ready),physical_toss_proven:false,public_go_allowed:false,manual_score_autofill_allowed:false,use_as_proof:false,template_only:false,writes_filled_evidence:false,writes_asset_sidecar:false}}",
    "function refresh(){const data=buildExport();$('jsonOutput').value=JSON.stringify(data,null,2);const filled=Object.values(data.mobile).filter((v)=>v!==''&&v!==null&&v!==false&&v!=='pending').length;const download=$('downloadJson');download.disabled=!data.ready_for_manual_import;download.title=data.ready_for_manual_import?'Ready to download':'Complete accountable non-placeholder operator, physical fields, and three substantive distinct non-similar notes before download';$('status').textContent=`ready: ${data.ready_for_manual_import} / accountable operator: ${data.accountable_identity_guard_pass} / filled fields: ${filled} / substantive notes: ${data.concrete_note_fields} / duplicate notes: ${data.duplicate_note_fields} / similar notes: ${data.similar_note_fields} / Public GO: false`;return data}",
    "document.querySelectorAll('[data-stamp]').forEach((button)=>button.addEventListener('click',()=>{document.getElementById(button.dataset.stamp).value=new Date().toISOString();refresh()}));",
    "document.querySelectorAll('[data-copy]').forEach((button)=>button.addEventListener('click',async()=>{await navigator.clipboard.writeText(button.dataset.copy);$('status').textContent='capture URL copied / Public GO: false'}));",
    "$('buildJson').addEventListener('click',refresh);",
    "$('copyJson').addEventListener('click',async()=>{const data=refresh();await navigator.clipboard.writeText(JSON.stringify(data,null,2));$('status').textContent+=' / copied'});",
    "$('downloadJson').addEventListener('click',()=>{const data=refresh();if(!data.ready_for_manual_import){$('status').textContent+=' / download blocked until complete';return}const blob=new Blob([JSON.stringify(data,null,2)+'\\n'],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='PART1_MOBILE_TOSS_CAPTURE_EXPORT.json';a.click();URL.revokeObjectURL(a.href)});",
    "document.addEventListener('input',refresh);document.addEventListener('change',refresh);refresh();",
    "</script>",
    "</body>",
    "</html>",
    "",
  ].join("\n");
}

await mkdir(outputDir, { recursive: true });

const [challenge, overlay, overlayAudit, assetManifest, scorecard] = await Promise.all([
  readJson(challengePath, {}),
  readJson(overlayPath, {}),
  readJson(overlayAuditPath, {}),
  readJson(assetManifestPath, {}),
  readJson(scorecardPath, {}),
]);

const consoleData = buildConsole({ challenge, overlay, overlayAudit, assetManifest, scorecard });
await writeFile(path.join(root, jsonPath), `${JSON.stringify(consoleData, null, 2)}\n`, "utf8");
await writeFile(path.join(root, htmlPath), renderHtml(consoleData), "utf8");
await writeFile(path.join(root, mdPath), renderMarkdown(consoleData), "utf8");

console.log(
  JSON.stringify(
    {
      schema: consoleData.schema,
      pass: true,
      status: "mobile_toss_capture_console_written",
      challenge_phrase: consoleData.challenge_phrase,
      primary_capture_url: consoleData.primary_capture_url,
      asset_count: consoleData.asset_count,
      public_go_allowed: consoleData.public_go_allowed,
      ready_for_manual_import: consoleData.ready_for_manual_import,
      physical_toss_proven: consoleData.physical_toss_proven,
      json: jsonPath,
      html: htmlPath,
      markdown: mdPath,
    },
    null,
    2,
  ),
);
