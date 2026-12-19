import crypto from "node:crypto";
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
const sizeOf = require("image-size");
const root = process.cwd();
const imageRoot = path.join(root, "public", "generated", "images");
const content = JSON.parse(fs.readFileSync(path.join(root, "public", "runtime-content", "game-content-pack.json"), "utf8"));
const manifest = JSON.parse(fs.readFileSync(path.join(root, "public", "runtime-content", "runtime-asset-manifest.json"), "utf8"));
const mediaPack = JSON.parse(fs.readFileSync(path.join(root, "public", "runtime-content", "media-pack.json"), "utf8"));
const overrides = JSON.parse(fs.readFileSync(path.join(root, "packages", "app-runtime", "src", "assets", "runtimeArtOverrides.json"), "utf8"));
const extensions = ["png", "webp", "jpg", "jpeg", "svg"];
const mappingByKey = new Map((manifest.mappings ?? []).map((mapping) => [`${mapping.chapter_id}:${mapping.runtime_art_key}`, mapping]));
const overrideByKey = new Map(overrides.mappings.flatMap((mapping) => mapping.runtime_art_keys.map((runtimeKey) => [`${mapping.chapter_id}:${runtimeKey}`, mapping.src])));
const acceptedMediaByPath = new Map(
  (mediaPack.assets ?? [])
    .filter((asset) => asset.review_state === "human_accepted" && asset.human_visual_approval === true)
    .map((asset) => [String(asset.source_path).replaceAll("\\", "/"), asset])
);
const refs = [];

function addRef(partId, chapterId, runtimeKey, role, sourceId) {
  if (!runtimeKey) return;
  refs.push({ part_id: partId, chapter_id: chapterId, runtime_art_key: runtimeKey, role, source_id: sourceId });
}

for (let chapterNumber = 1; chapterNumber <= 20; chapterNumber += 1) {
  const chapterId = `CH${String(chapterNumber).padStart(2, "0")}`;
  const partId = `P${Math.ceil(chapterNumber / 5)}`;
  const chapter = content.chapters[chapterId];
  for (const event of chapter.events) {
    addRef(partId, chapterId, event.presentation?.art_key, "event_scene", event.event_id);
    addRef(partId, chapterId, event.presentation?.cinematic_still_key, "event_cinematic", event.event_id);
  }
  const cinematic = chapter.chapter_cinematic ?? {};
  for (const [field, role] of [
    ["still_art_key", "briefing"],
    ["world_map_art_key", "map"],
    ["anchor_portrait_key", "portrait_anchor"],
    ["support_portrait_key", "portrait_support"],
    ["boss_splash_key", "boss"],
    ["result_card_art_key", "result"]
  ]) addRef(partId, chapterId, cinematic[field], role, `${chapterId}:${field}`);
}

function findPublicFile(stem) {
  for (const extension of extensions) {
    const candidate = path.join(imageRoot, `${stem}.${extension}`);
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

function resolveKey(chapterId, runtimeKey) {
  const mapping = mappingByKey.get(`${chapterId}:${runtimeKey}`) ?? null;
  const override = overrideByKey.get(`${chapterId}:${runtimeKey}`);
  if (override) return { mapping, absolute_path: path.join(root, "public", override.replace(/^\//u, "")) };
  const direct = findPublicFile(runtimeKey);
  if (direct) return { mapping, absolute_path: direct };
  if (!mapping) return { mapping, absolute_path: null };
  const filenameStem = String(mapping.filename_target ?? "").replace(/\.[^.]+$/u, "");
  return { mapping, absolute_path: findPublicFile(mapping.art_key_final) ?? findPublicFile(filenameStem) };
}

function resolveRef(ref) {
  const primary = resolveKey(ref.chapter_id, ref.runtime_art_key);
  if (primary.absolute_path) return { ...ref, ...primary, fallback_used: false };
  const fallbackKey = content.chapters[ref.chapter_id]?.chapter_cinematic?.still_art_key;
  const fallback = fallbackKey && fallbackKey !== ref.runtime_art_key ? resolveKey(ref.chapter_id, fallbackKey) : { mapping: null, absolute_path: null };
  return { ...ref, mapping: primary.mapping, absolute_path: fallback.absolute_path, fallback_used: Boolean(fallback.absolute_path), fallback_key: fallbackKey ?? null };
}

const resolvedRefs = refs.map(resolveRef);
const grouped = new Map();
for (const ref of resolvedRefs) {
  const key = ref.absolute_path ?? `missing:${ref.chapter_id}:${ref.runtime_art_key}`;
  const current = grouped.get(key) ?? [];
  current.push(ref);
  grouped.set(key, current);
}

function inspectSvg(filePath) {
  if (!filePath?.toLowerCase().endsWith(".svg")) return { text_nodes: 0, shape_nodes: 0, embedded_text: [], production_copy_signal: false };
  const source = fs.readFileSync(filePath, "utf8");
  const embeddedText = [...source.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/giu)]
    .map((match) => match[1].replace(/<[^>]+>/gu, " ").replace(/\s+/gu, " ").trim())
    .filter(Boolean);
  const productionPattern = /(?:\bP[1-4]\s*\/\/\s*CH\d{2}\b|\bCH\d{2}\b|BPM|film grain|documentary realism|lighting|atmospheric|palette|composition|moral pressure|urban apocalypse|entry gate|broadcast equipment|official notice)/iu;
  return {
    text_nodes: embeddedText.length,
    shape_nodes: [...source.matchAll(/<(?:path|polygon|polyline|rect|circle|ellipse|line)\b/giu)].length,
    embedded_text: embeddedText,
    production_copy_signal: embeddedText.some((text) => productionPattern.test(text))
  };
}

const items = [...grouped.entries()].map(([key, itemRefs]) => {
  const filePath = key.startsWith("missing:") ? null : key;
  const bytes = filePath ? fs.readFileSync(filePath) : null;
  let dimensions = { width: 0, height: 0, type: "missing" };
  if (filePath) {
    try {
      dimensions = sizeOf(filePath);
    } catch {
      dimensions = { width: 0, height: 0, type: path.extname(filePath).slice(1) };
    }
  }
  const svg = inspectSvg(filePath);
  const roles = [...new Set(itemRefs.map((ref) => ref.role))];
  const runtimeKeys = [...new Set(itemRefs.map((ref) => `${ref.chapter_id}:${ref.runtime_art_key}`))];
  const chapters = [...new Set(itemRefs.map((ref) => ref.chapter_id))];
  const parts = [...new Set(itemRefs.map((ref) => ref.part_id))];
  const fallbackRefs = itemRefs.filter((ref) => ref.fallback_used);
  const riskFlags = [];
  if (!filePath) riskFlags.push("missing_runtime_asset");
  if (fallbackRefs.length > 0) riskFlags.push("runtime_fallback_substitution");
  if (fallbackRefs.some((ref) => ref.role.startsWith("portrait"))) riskFlags.push("portrait_uses_scene_fallback");
  if (fallbackRefs.some((ref) => ref.role === "result")) riskFlags.push("result_uses_scene_fallback");
  if (svg.production_copy_signal) riskFlags.push("embedded_production_copy");
  if (svg.text_nodes >= 3) riskFlags.push("embedded_text_heavy");
  if (runtimeKeys.length >= 6) riskFlags.push("high_scene_reuse");
  const specializedForeground = roles.some((role) => role.startsWith("portrait") || role === "boss");
  const backgroundLike = !specializedForeground
    && roles.some((role) => ["event_scene", "event_cinematic", "briefing", "map", "result"].includes(role));
  if (backgroundLike && dimensions.width > 0 && (dimensions.width < 1200 || dimensions.height < 675)) riskFlags.push("low_background_resolution");
  const detailedVector = filePath?.toLowerCase().endsWith(".svg") && svg.shape_nodes >= 24;
  if (backgroundLike && bytes && bytes.length < 8_000 && !detailedVector) riskFlags.push("thin_background_file");
  const basename = filePath ? path.basename(filePath) : "";
  const knownCh16 = chapters.includes("CH16") && ["ch16_entry.svg", "ch16_route.svg", "bg_ch16_fracture_harbor_primary.svg", "bg_ch16_fracture_harbor_primary.webp", "bg_ch16_fracture_harbor_secondary.webp"].includes(basename);
  const wave02Ch16 = chapters.includes("CH16") && /^ch16_fracture_.+_v2\.svg$/u.test(basename);
  if (knownCh16) riskFlags.push("wave01_visual_rejection");
  if (wave02Ch16) riskFlags.push("wave02_human_visual_review_pending");
  const riskScore = (knownCh16 ? 100 : 0) + (wave02Ch16 ? 20 : 0) + (svg.production_copy_signal ? 55 : 0) + (svg.text_nodes >= 3 ? 20 : 0) + (runtimeKeys.length >= 6 ? 15 : 0) + (fallbackRefs.length > 0 ? 35 : 0) + (riskFlags.includes("portrait_uses_scene_fallback") ? 35 : 0) + (riskFlags.includes("low_background_resolution") ? 10 : 0) + (!filePath ? 120 : 0);
  const resolvedFile = filePath ? path.relative(root, filePath).replaceAll(path.sep, "/") : null;
  const acceptedMedia = resolvedFile ? acceptedMediaByPath.get(resolvedFile) : null;
  const exactHumanAcceptance = Boolean(
    acceptedMedia
      && bytes
      && acceptedMedia.bytes === bytes.length
      && acceptedMedia.sha256 === crypto.createHash("sha256").update(bytes).digest("hex")
  );
  const replacementRequired = !exactHumanAcceptance && (
    riskScore >= 70
    || fallbackRefs.length > 0
    || riskFlags.includes("high_scene_reuse")
    || riskFlags.includes("low_background_resolution")
    || riskFlags.includes("missing_runtime_asset")
    || riskFlags.includes("portrait_uses_scene_fallback")
    || riskFlags.includes("result_uses_scene_fallback")
  );
  return {
    review_id: `visual:${crypto.createHash("sha1").update(key).digest("hex").slice(0, 12)}`,
    parts,
    chapters,
    roles,
    runtime_keys: runtimeKeys,
    resolved_file: resolvedFile,
    browser_src: filePath ? `../../${path.relative(root, filePath).replaceAll(path.sep, "/")}` : null,
    sha256: bytes ? crypto.createHash("sha256").update(bytes).digest("hex") : null,
    bytes: bytes?.length ?? 0,
    width: dimensions.width ?? 0,
    height: dimensions.height ?? 0,
    format: dimensions.type ?? path.extname(filePath ?? "").slice(1),
    reuse_count: runtimeKeys.length,
    runtime_fallback_count: fallbackRefs.length,
    runtime_fallback_keys: fallbackRefs.map((ref) => `${ref.chapter_id}:${ref.runtime_art_key}->${ref.fallback_key}`),
    embedded_text_nodes: svg.text_nodes,
    svg_shape_nodes: svg.shape_nodes,
    embedded_text_preview: svg.embedded_text.slice(0, 5),
    risk_flags: riskFlags,
    risk_score: riskScore,
    review_state: exactHumanAcceptance ? "human_accepted" : replacementRequired ? "replacement_required" : "manual_review_required",
    human_visual_quality_proven: exactHumanAcceptance,
    replacement_required: replacementRequired,
    release_go_allowed: false
  };
}).sort((left, right) => right.risk_score - left.risk_score || String(left.resolved_file).localeCompare(String(right.resolved_file)));

const partSummary = ["P1", "P2", "P3", "P4"].map((partId) => {
  const partItems = items.filter((item) => item.parts.includes(partId));
  return {
    part_id: partId,
    review_items: partItems.length,
    risk_items: partItems.filter((item) => item.risk_flags.length > 0).length,
    production_copy_items: partItems.filter((item) => item.risk_flags.includes("embedded_production_copy")).length,
    replacement_required: partItems.filter((item) => item.replacement_required).length,
    human_approved: partItems.filter((item) => item.human_visual_quality_proven).length
  };
});
const report = {
  schema: "donggrol.part1_4.visual_quality_workbench.v1",
  generated_at: new Date().toISOString(),
  status: "manual_visual_review_and_replacement_pending",
  path_resolution_proven: items.every((item) => item.resolved_file),
  visual_quality_proven: false,
  release_go_allowed: false,
  runtime_override_count: overrideByKey.size,
  part_summary: partSummary,
  items
};

fs.writeFileSync(path.join(root, "docs", "ops", "PART1_4_VISUAL_QUALITY_WORKBENCH.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
fs.writeFileSync(path.join(root, "docs", "ops", "PART1_4_VISUAL_QUALITY_WORKBENCH.md"), [
  "# P1-P4 Visual Quality Workbench",
  "",
  `- review items: ${items.length}`,
  `- risk items: ${items.filter((item) => item.risk_flags.length > 0).length}`,
  `- embedded production-copy items: ${items.filter((item) => item.risk_flags.includes("embedded_production_copy")).length}`,
    `- replacement required: ${items.filter((item) => item.replacement_required).length}`,
    `- exact-hash human accepted: ${items.filter((item) => item.human_visual_quality_proven).length}`,
  "- visual quality proven: false",
  "- release GO: false",
  "",
  "| Priority | Part | Chapter | File | Reuse | Risks |",
  "| ---: | --- | --- | --- | ---: | --- |",
  ...items.slice(0, 40).map((item) => `| ${item.risk_score} | ${item.parts.join(",")} | ${item.chapters.join(",")} | ${item.resolved_file ?? "missing"} | ${item.reuse_count} | ${item.risk_flags.join(", ") || "manual review"} |`),
  ""
].join("\n"), "utf8");

const htmlData = JSON.stringify(report).replaceAll("<", "\\u003c");
const html = `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>P1-P4 비주얼 품질 워크벤치</title><style>
:root{color-scheme:dark;font-family:Segoe UI,Noto Sans KR,sans-serif;background:#0c0f14;color:#edf0f4}*{box-sizing:border-box}body{margin:0}header{position:sticky;top:0;z-index:2;padding:14px 18px;background:#111720;border-bottom:1px solid #2a3340}h1{font-size:20px;margin:0 0 5px}p{margin:0;color:#aab4c0}.toolbar{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}button,select,input,textarea{font:inherit}button,select{min-height:38px;padding:7px 11px;border:1px solid #465365;background:#1b2430;color:#eef2f6}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:12px;padding:14px}.item{display:grid;gap:9px;padding:12px;border:1px solid #2b3542;background:#141a22}.item[data-risk="high"]{border-color:#b96962}.media{aspect-ratio:16/9;background:#080b0f;overflow:hidden}.media img{width:100%;height:100%;object-fit:cover}.meta{font:12px Consolas,monospace;color:#a8b4c3;overflow-wrap:anywhere}.flags{display:flex;gap:5px;flex-wrap:wrap}.flag{padding:3px 6px;border:1px solid #67504d;color:#e6b1aa;font-size:11px}.decision{display:grid;grid-template-columns:1fr 1fr;gap:8px}.decision label{display:flex;gap:6px;align-items:center}.notes{width:100%;min-height:58px;padding:8px;background:#0d1218;color:#eef2f6;border:1px solid #364251}.empty{display:none}.item[data-hidden="true"]{display:none}</style></head>
<body><header><h1>P1-P4 비주얼 품질 워크벤치</h1><p>자동 위험 신호는 승인 증거가 아닙니다. 실제 화면을 보고 각 자산을 판정하세요.</p><div class="toolbar"><select id="part"><option value="all">전체 Part</option><option>P1</option><option>P2</option><option>P3</option><option>P4</option></select><select id="risk"><option value="all">전체 항목</option><option value="risk">위험 신호만</option><option value="replacement">교체 필수</option></select><button id="export">검토 JSON 내보내기</button></div></header><main id="items"></main>
<script>const data=${htmlData};const draftKey='donggrol.visual-quality-workbench.v1';const draft=JSON.parse(localStorage.getItem(draftKey)||'{}');const root=document.getElementById('items');function esc(v){return String(v??'').replace(/[&<>\"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;'}[c]))}for(const item of data.items){const el=document.createElement('article');el.className='item';el.dataset.parts=item.parts.join(',');el.dataset.risk=item.risk_score>=70?'high':'normal';el.dataset.replacement=String(item.replacement_required);el.dataset.id=item.review_id;const saved=draft[item.review_id]||{};el.innerHTML='<div class="media">'+(item.browser_src?'<img loading="lazy" src="'+esc(item.browser_src)+'" alt="">':'')+'</div><strong>'+esc(item.chapters.join(', ')+' · '+(item.resolved_file||'missing'))+'</strong><div class="meta">'+esc(item.runtime_keys.join(' | '))+'</div><div class="flags">'+item.risk_flags.map(x=>'<span class="flag">'+esc(x)+'</span>').join('')+'</div><div class="decision"><label><input type="radio" name="'+item.review_id+'" value="approve" '+(saved.decision==='approve'?'checked':'')+'>승인</label><label><input type="radio" name="'+item.review_id+'" value="reject" '+(saved.decision==='reject'?'checked':'')+'>교체</label></div><textarea class="notes" placeholder="장면 적합성, 구성, 가독성 근거">'+esc(saved.notes||'')+'</textarea>';root.appendChild(el)}function save(){const next={};for(const el of document.querySelectorAll('.item')){next[el.dataset.id]={decision:el.querySelector('input:checked')?.value||'pending',notes:el.querySelector('.notes').value.trim()}}localStorage.setItem(draftKey,JSON.stringify(next));return next}root.addEventListener('change',save);root.addEventListener('input',save);function filter(){const p=document.getElementById('part').value;const r=document.getElementById('risk').value;for(const el of document.querySelectorAll('.item')){const item=data.items.find(x=>x.review_id===el.dataset.id);el.dataset.hidden=String((p!=='all'&&!item.parts.includes(p))||(r==='risk'&&!item.risk_flags.length)||(r==='replacement'&&!item.replacement_required))}}document.getElementById('part').onchange=filter;document.getElementById('risk').onchange=filter;document.getElementById('export').onclick=()=>{const decisions=save();const rows=data.items.map(item=>({review_id:item.review_id,sha256:item.sha256,decision:decisions[item.review_id]?.decision||'pending',notes:decisions[item.review_id]?.notes||'',observed_seconds:0}));const payload={schema:'donggrol.part1_4.visual_quality_human_export.v1',source_generated_at:data.generated_at,exported_at:new Date().toISOString(),decision_owner:'',rows,template_only:false,use_as_proof:false,release_go_allowed:false};const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='PART1_4_VISUAL_QUALITY_HUMAN_EXPORT.json';a.click();URL.revokeObjectURL(a.href)};</script></body></html>`;
fs.writeFileSync(path.join(root, "docs", "ops", "PART1_4_VISUAL_QUALITY_WORKBENCH.html"), html, "utf8");
console.log(`[part1-4-visual-workbench] items=${items.length} risks=${items.filter((item) => item.risk_flags.length > 0).length} replacement=${items.filter((item) => item.replacement_required).length} visual-quality=false`);
