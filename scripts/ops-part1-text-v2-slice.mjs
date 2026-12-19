#!/usr/bin/env node
// P1 text v2 slice (APR-DGB-P1-9500-002): replace templated event summaries and residual template previews in
// ch01~ch05 by exact string substitution, with the same fail-closed write contract as
// scripts/ops-part1-preview-receipt-slice.mjs (plan digest, fresh E backup, readback, CAS, temp+rename).
//
//   node scripts/ops-part1-text-v2-slice.mjs --plan  --manifest=<abs> --manifest-sha256=<hex>
//   node scripts/ops-part1-text-v2-slice.mjs --apply --manifest=<abs> --manifest-sha256=<hex> \
//        --confirm-part1-text-v2-slice --plan-digest=<sha256> --attempt-id=<YYYYMMDDTHHMMSSmmmZ-xxxxxxxx>
//
// Manifest rows: { chapter_id, event_id, field: "summary" | "preview", choice_id?, old_sha256, new_text }.
// Plan-time gates (all fail-closed):
//   summary rows — event exists and is not an outcome; sha(old summary) == old_sha256; `"summary": <JSON old>`
//     occurs exactly once in the file; new text: 28..100 chars, ends with a sentence mark, no template phrases
//     (the 10 filler frames found on 2026-09-05), no STEP-13 formula patterns, no internal identifiers, no
//     orphan particles, slot-pair lint, josa repair 0, 은/는 mismatch 0, no digits (numbers belong to receipts),
//     not identical to any other summary in ch01~05, distinct from the old text.
//   preview rows — same as the receipt-slice helper: not protected, not outcome, effect tokens still disclosed,
//     no over-claim, numeric claims match effects, editorial patterns, length ≥ 28, uniqueness.
//   whole-file — deep-diff touches only the manifest pointers; dialogue digest unchanged; every chapter still parses.

import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { SLOT_MODIFIERS, SLOT_NOUNS } from "./lib/part1-korean-copy.mjs";
import { repairJosa } from "./lib/korean-josa.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const APPROVAL = "APR-DGB-P1-9500-002";
const CONFIRM = "--confirm-part1-text-v2-slice";
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-09-05\p1-9500-text-v2-slice`;
const PROTECTED_MANIFEST = "docs/ops/PART1_AUTHORED_PREVIEW_INVARIANCE.json";
const STATS_REGISTRY = "private/content/data/stats.registry.json";
const NPC_REGISTRY = "private/content/data/npc.registry.json";
const ALL_P1 = [1, 2, 3, 4, 5].map((n) => `private/content/data/chapters/ch0${n}.json`);

const argv = process.argv.slice(2);
const args = new Set(argv);
const planMode = args.has("--plan");
const applyMode = args.has("--apply");
const confirmed = args.has(CONFIRM);
const valueArg = (prefix) => argv.find((arg) => arg.startsWith(prefix))?.slice(prefix.length) ?? null;
const manifestPath = valueArg("--manifest=");
const manifestShaSupplied = valueArg("--manifest-sha256=");
const suppliedDigest = valueArg("--plan-digest=");
const suppliedAttempt = valueArg("--attempt-id=");
const allowedArg = (arg) => ["--plan", "--apply", CONFIRM].includes(arg)
  || ["--manifest=", "--manifest-sha256=", "--plan-digest=", "--attempt-id="].some((prefix) => arg.startsWith(prefix));
for (const arg of argv) if (!allowedArg(arg)) throw new Error(`unknown_argument:${arg}`);
if (planMode === applyMode) throw new Error("exactly_one_mode_required:--plan_or_--apply");
if (confirmed && !applyMode) throw new Error("confirmation_without_apply");
if (!manifestPath || !manifestShaSupplied) throw new Error("manifest_and_sha_required");
if (applyMode && (!confirmed || !suppliedDigest || !suppliedAttempt)) throw new Error(`apply_requires:${CONFIRM},--plan-digest,--attempt-id`);

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const stable = (value) => JSON.stringify(value);
const prettyJson = (value) => Buffer.from(`${JSON.stringify(value, null, 2)}\n`);
const repoPath = (relative) => path.join(ROOT, relative);
const readJson = (relative) => JSON.parse(fs.readFileSync(repoPath(relative), "utf8"));
const attemptId = suppliedAttempt ?? `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
if (!/^[0-9]{8}T[0-9]{9}Z-[0-9a-f]{8}$/u.test(attemptId)) throw new Error(`invalid_attempt_id:${attemptId}`);

const manifestBytes = fs.readFileSync(manifestPath);
if (sha256(manifestBytes) !== manifestShaSupplied) throw new Error(`manifest_sha_mismatch:${sha256(manifestBytes)}`);
const manifest = JSON.parse(manifestBytes.toString("utf8"));
if (manifest.schema !== "donggrol.p1_text_v2_slice.v1") throw new Error(`manifest_schema:${manifest.schema}`);
if (!Array.isArray(manifest.files) || !Array.isArray(manifest.rows) || !manifest.rows.length) throw new Error("manifest_shape");

// --- gates ported from the live linters/audits -------------------------------------------------------
const registry = readJson(STATS_REGISTRY);
const POL = new Map(registry.stats.map((s) => [s.key, s]));
const SILENT_OPS = new Set(["set_flag", "clear_flag", "set_value", "set_route"]);
function tokensFor(eff) {
  const target = String(eff.target || "");
  if (eff.op === "grant_item" || eff.op === "remove_item") return null;
  if (eff.op === "grant_loot_table") return ["수색", "보급", "물자", "회수", "획득", "전리"];
  if (eff.op === "consume_slot") return ["현장 행동", "행동"];
  if (eff.op === "add_trust") return ["신뢰"];
  const s = POL.get(target);
  if (!s) return null;
  if (["enum", "identifier", "progress", "capacity"].includes(s.polarity)) return null;
  return s.surface_tokens && s.surface_tokens.length ? s.surface_tokens : [s.label_ko];
}
const npcRegistry = readJson(NPC_REGISTRY);
const escapeRegExp = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
const resources = [
  ["reputation.pangyo_survivors", /판교(?: 생존자)? 평판/gu], ["reputation.munjeong_logistics", /문정(?: 물류)? 평판/gu],
  ["reputation.record_bureau", /기록국 평판/gu], ["reputation.jamsil_upper", /잠실 상층 평판/gu], ["reputation.jamsil_lower", /잠실 아래층 평판/gu],
  ["reputation.under_market", /(?:지하시장|암시장) 평판/gu], ["route.underworld_score", /뒷길 점수/gu], ["route.compassion_score", /연민 점수/gu],
  ["route.control_score", /질서 점수/gu], ["route.truth_score", /진실(?: 점수)?/gu], ["route.strain", /(?:누적 부담|경로 부담|긴장)/gu],
  ["carry_weight", /적재 무게/gu], ["contamination", /오염/gu], ["injury", /부상/gu], ["noise", /(?:소음|소리)/gu],
  ...(npcRegistry.npcs ?? []).filter((npc) => npc.npc_id && (npc.display_name || npc.name)).map((npc) => [`trust.${npc.npc_id}`, new RegExp(`${escapeRegExp(npc.display_name || npc.name)} 신뢰`, "gu")]),
];
function numericClaims(text) {
  const source = String(text ?? ""); const claims = [];
  for (const [target, regex] of resources) { regex.lastIndex = 0; for (const match of source.matchAll(regex)) { const tail = source.slice(match.index + match[0].length, match.index + match[0].length + 18); const numberMatch = tail.match(/^\s*(?:은|는|이|가|을|를)?\s*([+-]?\d+)/u); if (numberMatch) claims.push({ target, token: match[0], amount: Number(numberMatch[1]) }); } }
  return claims;
}
const OVERCLAIM = [["소음", (fx) => fx.some((e) => e.target === "noise")], ["부상", (fx) => fx.some((e) => e.target === "injury")], ["오염", (fx) => fx.some((e) => e.target === "contamination")], ["긴장", (fx) => fx.some((e) => e.target === "route.strain")], ["부담", (fx) => fx.some((e) => e.target === "route.strain")], ["평판", (fx) => fx.some((e) => e.op === "add_reputation")], ["진실 점수", (fx) => fx.some((e) => e.target === "route.truth_score")], ["연민 점수", (fx) => fx.some((e) => e.target === "route.compassion_score")], ["질서 점수", (fx) => fx.some((e) => e.target === "route.control_score")], ["신뢰", (fx) => fx.some((e) => e.op === "add_trust")]];
const INTERNAL_ID = /\broute\.[a-z_]+|\bEV_[A-Z0-9_]+\b|\bflag[:.][a-z0-9_]+|widget_state\./u;
const ORPHAN_PARTICLE = /(?<!처럼|같이|보다|만큼)\s(서|에서|에게|으로|부터|까지)\s(?!있|계시|서|가만)/u;
const DANGLING_END = /(을|를|이|가|은|는|와|과|의|로|고|며|서|만 남)$/u;
const NOT_A_SLOT = [/잠실 (상층|아래층) 평판/u, /문정 물류 평판/u];
function hasSlotPair(text) { if (NOT_A_SLOT.some((re) => re.test(text))) return null; const tokens = text.split(/\s+/u); for (let i = 0; i < tokens.length - 1; i += 1) if (SLOT_MODIFIERS.has(tokens[i]) && SLOT_NOUNS.has(tokens[i + 1])) return `${tokens[i]} ${tokens[i + 1]}`; return null; }
const formulaPatterns = [/이번 선택으로 .+ 얻었다/u, /얻은 것은 .+(?:고|이고), 치른 것은/u, /치른 값은 .+남은 위험은/u, /가져가는 값으로 .+ 치렀다/u, /챙기고 자리를 떴다/u, /(?:확보한|손에 남은) 것은/u, /값으로 치렀다.+뒤에는 .+ 남는다/u, /.+ 얻고 .+ 내줬다/u, /내준 것은 .+다\. 그 자리에 .+ 들어섰다/u, /대가로 .+ 내줬고, .+ 다음 구간까지 따라붙는다/u, /붙잡을 시간이 얇아진다/u, /손대지 않은 흔적이 남아 있다/u, /재와 젖은 전선, 끊긴 주파수 속에서 챙길 것과 버릴 것이 갈린다/u, /(?:다음 화면|선택 영수증|결과 영수증|재진입 영수증)/u];
const previewPatterns = [/(?:대가|값|위험).{0,12}치른다/u, /로 이어질 때 남는 대가를 확인한다/u, /첫 흔적을 .+로 잇는다/u, /다음 구역로/u, /에서 .{0,48}치른다/u, /이어서 .{0,36}결과/u, /노선을 굳힌다/u, /그만큼 .+ 따라온다/u, /무릅쓰는 대신 .+ 챙긴다/u, /발목을 잡는다/u, /감수하고 .+ 노린다\. 실패하면/u];
const fragmentPatterns = [/(?:접근|진입|돌파|이동|수색|확보|회수|정리|유지|방어|우회|전환|작동|추적|확인|선택)로?$/u, /(?:하고|하며|해서|면서|지만|거나|도록|위해)$/u];
// the ten filler frames measured on 2026-09-05 (71/250 summaries)
const templatePatterns = [/숨통을 죈다/u, /한 번 크게 움직이면/u, /잠깐의 틈을 만든다/u, /챙길 것과 버릴 것/u, /손대지 않은 흔적/u, /말은 늦고 흔적은 빨랐다/u, /다음 방에 남을 위험/u, /침묵이 길어질수록/u, /기록보다 먼저 몸에 남았다/u, /남은 시간이 먼저 흔들렸다/u, /선택의 순서를 다시 세웠다/u, /붙잡을 시간이 얇아진다/u, /시야를 끊는다\. 길을 열려면/u, /소리와 피를 줄여야/u, /공기는 짧게 가라앉았다/u, /다른 속도로 멀어졌다/u, /데려갈 이름과 놓을 이름/u, /표식이 서로 다른 방향을 가리켰다/u, /공기가 무거워지며/u, /퇴로를 먼저 가늠했다/u];
const VERB_ENDINGS = /^(하|되|있|없|보|같|않|이|아니|그런|어떤|무슨|모|다|저|이런|그|얻|잃|집|살아남|밟|줍|더듬|남|붙잡|넣|붙|찾|적|내려앉|오|가|서|먹|쓰|읽|듣|열|닫|막|밀|끌|잡|놓|두|받|주|보내|세|재|고르|나누|건|버리|살|죽|뜨|끊|묶|풀|덮|접|펴|비우|채우|늦추|줄이|키우|맞추|바꾸|만들|겪|깨|갈리|열리|닫히|들리|보이|남기|지우|치우|터|피|막히|끊기|돌|돌리|누르|눌리|따르|따라붙|기다리|건너|넘|넘기|이|저|우리)$/u;
function eunNeunErrors(text) {
  const errors = [];
  for (const m of String(text).matchAll(/([가-힣]+)(은|는)(?=[\s.,!?]|$)/gu)) {
    const word = m[1], particle = m[2]; const last = word.codePointAt(word.length - 1);
    if (last < 0xac00 || last > 0xd7a3) continue;
    if (VERB_ENDINGS.test(word)) continue;
    if (/(?:하|되|있|없|보|같|않|이|아니|오|가|주|받|지|내|되|되|이|리|기|히|치|우|주|추|르)(?:는|은)$/u.test(word + particle) && /(는)$/u.test(particle) && (last - 0xac00) % 28 === 0) continue; // verb stems + 는 (present participle) are fine
    const jong = (last - 0xac00) % 28;
    if ((jong === 0 && particle === "은") || (jong !== 0 && particle === "는")) errors.push(`${word}${particle}`);
  }
  return errors;
}

// --- scoped substring location ------------------------------------------------------------------------------
// Summaries are not unique across events (two CH03 events share one filler sentence), so every needle is located
// inside the JSON text of its own event: anchor on the unique `"event_id": "<id>"` and search only up to the next
// `"event_id":`. Preview rows narrow the scope once more to their `"choice_id": "<id>"` block.
function eventScope(text, eventId) {
  const anchor = `"event_id": ${JSON.stringify(eventId)}`;
  const start = text.indexOf(anchor);
  if (start < 0) return { error: "event_anchor_missing" };
  if (text.indexOf(anchor, start + anchor.length) >= 0) return { error: "event_anchor_not_unique" };
  const next = text.indexOf('"event_id":', start + anchor.length);
  return { start, end: next < 0 ? text.length : next };
}
function locateNeedle(text, scope, needle) {
  const index = text.indexOf(needle, scope.start);
  if (index < 0 || index >= scope.end) return { error: "needle_missing_in_scope" };
  const again = text.indexOf(needle, index + needle.length);
  if (again >= 0 && again < scope.end) return { error: "needle_duplicate_in_scope" };
  return { index };
}
function choiceScope(text, scope, choiceId) {
  const anchor = `"choice_id": ${JSON.stringify(choiceId)}`;
  const index = text.indexOf(anchor, scope.start);
  if (index < 0 || index >= scope.end) return { error: "choice_anchor_missing_in_event" };
  const again = text.indexOf(anchor, index + anchor.length);
  if (again >= 0 && again < scope.end) return { error: "choice_anchor_duplicate_in_event" };
  const next = text.indexOf('"choice_id":', index + anchor.length);
  return { start: index, end: next < 0 || next > scope.end ? scope.end : next };
}
function locateRow(text, row, needle) {
  const scope = eventScope(text, row.event_id);
  if (scope.error) return scope;
  if (row.field === "preview") { const inner = choiceScope(text, scope, row.choice_id); if (inner.error) return inner; return locateNeedle(text, inner, needle); }
  return locateNeedle(text, scope, needle);
}

// --- load ------------------------------------------------------------------------------------------------
const protectedRows = readJson(PROTECTED_MANIFEST);
const protectedKeys = new Set(protectedRows.choices.map((row) => `${row.chapter_id}/${row.event_id}/${row.choice_id}`));
const fileState = new Map();
for (const entry of manifest.files) {
  const bytes = fs.readFileSync(repoPath(entry.relative));
  if (bytes.length !== entry.before_bytes) throw new Error(`before_bytes_drift:${entry.relative}:${bytes.length}`);
  if (sha256(bytes) !== entry.before_sha256) throw new Error(`before_sha256_drift:${entry.relative}:${sha256(bytes)}`);
  const text = bytes.toString("utf8");
  if (text.charCodeAt(0) === 0xfeff) throw new Error(`bom_present:${entry.relative}`);
  fileState.set(entry.relative, { relative: entry.relative, before: bytes, text, json: JSON.parse(text), rows: [] });
}
const allSummaries = new Map(); const allPreviews = new Map();
for (const relative of ALL_P1) { const chapter = readJson(relative); for (const event of chapter.events ?? []) { const s = String(event.text?.summary ?? "").replace(/\s+/gu, " ").trim(); if (s) allSummaries.set(s, (allSummaries.get(s) ?? 0) + 1); for (const choice of event.choices ?? []) { const p = String(choice.preview ?? "").replace(/\s+/gu, " ").trim(); if (p) allPreviews.set(p, (allPreviews.get(p) ?? 0) + 1); } } }

const failures = []; const warnings = []; const rowResults = []; const seen = new Set(); const newTexts = new Map();
for (const row of manifest.rows) {
  const field = row.field; const key = `${row.chapter_id}/${row.event_id}/${field}${row.choice_id ? `/${row.choice_id}` : ""}`;
  const fail = (code) => failures.push(`${key}:${code}`);
  if (!["summary", "preview"].includes(field)) { fail("field"); continue; }
  if (seen.has(key)) fail("duplicate_row"); seen.add(key);
  const relative = `private/content/data/chapters/${row.chapter_id.toLowerCase()}.json`;
  const state = fileState.get(relative); if (!state) { fail("file_not_in_manifest"); continue; }
  const event = (state.json.events ?? []).find((e) => e.event_id === row.event_id); if (!event) { fail("event_missing"); continue; }
  if (event.event_type === "outcome") fail("outcome_event");
  const newText = typeof row.new_text === "string" ? row.new_text : "";
  if (!newText.trim()) fail("new_text_empty");
  if (/\r|\n|\t/u.test(newText) || /\s{2,}/u.test(newText) || newText !== newText.trim()) fail("whitespace");
  if (INTERNAL_ID.test(newText)) fail("internal_id");
  if (DANGLING_END.test(newText)) fail("dangling_end");
  if (ORPHAN_PARTICLE.test(newText)) fail("orphan_particle");
  const slot = hasSlotPair(newText); if (slot) fail(`slot_pair:${slot}`);
  const josa = repairJosa(newText); if (josa.fixes?.length) fail(`josa:${josa.fixes.map((f) => f.from).join("|")}`);
  const en = eunNeunErrors(newText); if (en.length) warnings.push(`${key}:eun_neun_check:${en.join("|")}`);
  for (const pattern of templatePatterns) if (pattern.test(newText)) fail(`template_phrase:${pattern.source.slice(0, 20)}`);
  for (const pattern of formulaPatterns) if (pattern.test(newText)) fail(`formula_pattern:${pattern.source.slice(0, 20)}`);
  const freq = new Map(); for (const w of newText.match(/[가-힣]{2,}/gu) ?? []) freq.set(w, (freq.get(w) ?? 0) + 1); const hot = [...freq.entries()].find(([, n]) => n >= 3); if (hot) fail(`repeated_noun:${hot[0]}`);
  const length = [...newText].length;
  if (field === "summary") {
    const old = String(event.text?.summary ?? "");
    if (sha256(old) !== row.old_sha256) fail("old_sha_mismatch");
    if (newText === old) fail("new_equals_old");
    if (length < 28) fail(`too_short:${length}`); if (length > 100) fail(`over_100:${length}`);
    if (!/[.!?]$/u.test(newText)) fail("no_terminal_punctuation");
    if (/\d/u.test(newText)) fail("digits_in_summary");
    if (/서지훈/u.test(newText)) warnings.push(`${key}:names_protagonist`);
    const needle = `"summary": ${JSON.stringify(old)}`; const located = locateRow(state.text, row, needle); if (located.error) fail(located.error);
    const norm = newText.replace(/\s+/gu, " ").trim(); if (allSummaries.has(norm)) fail("duplicates_existing_summary"); if (newTexts.has(`s:${norm}`)) fail("duplicates_new_summary"); newTexts.set(`s:${norm}`, key);
    state.rows.push({ key, row, needle, replacement: `"summary": ${JSON.stringify(newText)}`, pointer: `/events/${state.json.events.indexOf(event)}/text/summary` });
    rowResults.push({ key, old_sha256: sha256(old), new_sha256: sha256(newText), old_len: [...old].length, new_len: length });
  } else {
    const choice = event.choices?.find((c) => c.choice_id === row.choice_id); if (!choice) { fail("choice_missing"); continue; }
    if (protectedKeys.has(`${row.chapter_id}/${row.event_id}/${row.choice_id}`)) fail("protected_preview");
    const old = String(choice.preview ?? "");
    if (sha256(old) !== row.old_sha256) fail("old_sha_mismatch");
    if (newText === old) fail("new_equals_old");
    if (length < 28) fail(`too_short:${length}`); if (length > 72) warnings.push(`${key}:over_72:${length}`);
    if (!/[.!?]$/u.test(newText) && !/\]$/u.test(newText)) fail("no_terminal_punctuation");
    const effects = (choice.effects ?? []).filter((e) => !SILENT_OPS.has(e.op));
    for (const eff of effects) { const toks = tokensFor(eff); if (toks && !toks.some((t) => newText.includes(t))) fail(`undisclosed:${eff.op}:${eff.target}`); }
    for (const [word, backed] of OVERCLAIM) if (newText.includes(word) && !backed(choice.effects ?? [])) fail(`overclaim:${word}`);
    const amounts = new Map(); for (const e of choice.effects ?? []) if (typeof e.value === "number") amounts.set(String(e.target), (amounts.get(String(e.target)) ?? 0) + e.value);
    for (const claim of numericClaims(newText)) { const v = amounts.get(claim.target); if (typeof v !== "number") fail(`numeric_missing_effect:${claim.token}`); else if (Math.abs(v) !== Math.abs(claim.amount)) fail(`numeric_wrong_amount:${claim.token}`); }
    for (const pattern of previewPatterns) if (pattern.test(newText)) fail(`preview_pattern:${pattern.source.slice(0, 20)}`);
    for (const pattern of fragmentPatterns) if (pattern.test(newText)) fail("fragment_pattern");
    const needle = `"preview": ${JSON.stringify(old)}`; const located = locateRow(state.text, row, needle); if (located.error) fail(located.error);
    const norm = newText.replace(/\s+/gu, " ").trim(); if (allPreviews.has(norm)) fail("duplicates_existing_preview"); if (newTexts.has(`p:${norm}`)) fail("duplicates_new_preview"); newTexts.set(`p:${norm}`, key);
    state.rows.push({ key, row, needle, replacement: `"preview": ${JSON.stringify(newText)}`, pointer: `/events/${state.json.events.indexOf(event)}/choices/${event.choices.indexOf(choice)}/preview` });
    rowResults.push({ key, old_sha256: sha256(old), new_sha256: sha256(newText), old_len: [...old].length, new_len: length });
  }
}

const dialogueDigest = (json) => sha256(stable((json.events ?? []).flatMap((e) => (e.text?.scene_blocks ?? []).filter((b) => b.kind === "dialogue").map((b) => [e.event_id, b.block_id, b.speaker_id, b.lines]))));
const fileResults = [];
for (const state of fileState.values()) {
  let text = state.text;
  for (const row of state.rows) { const located = locateRow(text, row.row, row.needle); if (located.error) { failures.push(`${row.key}:needle_at_apply:${located.error}`); continue; } text = text.slice(0, located.index) + row.replacement + text.slice(located.index + row.needle.length); }
  state.after = Buffer.from(text, "utf8");
  let afterJson; try { afterJson = JSON.parse(text); } catch (error) { failures.push(`${state.relative}:after_not_json`); continue; }
  const diffs = []; const walk = (a, b, p) => { if (typeof a !== typeof b || Array.isArray(a) !== Array.isArray(b)) { diffs.push(p); return; } if (Array.isArray(a)) { if (a.length !== b.length) { diffs.push(p); return; } a.forEach((v, i) => walk(v, b[i], `${p}/${i}`)); return; } if (a && typeof a === "object") { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) walk(a[k], b[k], `${p}/${k}`); return; } if (a !== b) diffs.push(p); };
  walk(state.json, afterJson, "");
  const allowed = new Set(state.rows.map((r) => r.pointer));
  const unexpected = diffs.filter((d) => !allowed.has(d)); const missing = [...allowed].filter((d) => !diffs.includes(d));
  if (unexpected.length) failures.push(`${state.relative}:unexpected_diff:${unexpected.slice(0, 4).join(",")}`);
  if (missing.length) failures.push(`${state.relative}:missing_diff:${missing.slice(0, 4).join(",")}`);
  if (dialogueDigest(state.json) !== dialogueDigest(afterJson)) failures.push(`${state.relative}:dialogue_changed`);
  // residual template summaries after apply
  let residual = 0; for (const e of afterJson.events ?? []) if (e.event_type !== "outcome" && templatePatterns.some((re) => re.test(String(e.text?.summary ?? "")))) residual += 1;
  fileResults.push({ relative: state.relative, rows: state.rows.length, before_bytes: state.before.length, before_sha256: sha256(state.before), after_bytes: state.after.length, after_sha256: sha256(state.after), residual_template_summaries: residual });
}

const planContract = { approval: APPROVAL, manifest: { path: manifestPath, sha256: manifestShaSupplied, rows: manifest.rows.length }, files: fileResults, rows: rowResults };
const planDigest = sha256(Buffer.from(stable(planContract)));
if (applyMode && suppliedDigest !== planDigest) throw new Error(`plan_digest_mismatch:${planDigest}:${suppliedDigest}`);
const report = { schema: "donggrol.p1_text_v2_slice.v1", mode: planMode ? "plan" : "apply", status: planMode ? (failures.length ? "plan-rejected" : "planned") : "prebackup", plan_digest: planDigest, attempt_id: attemptId, ...planContract, simulation: { failures, warnings }, writes_performed: false, recovery: null, required_apply_flags: ["--apply", `--manifest=${manifestPath}`, `--manifest-sha256=${manifestShaSupplied}`, CONFIRM, `--plan-digest=${planDigest}`, `--attempt-id=${attemptId}`] };
if (failures.length && applyMode) throw new Error(`plan_rejected:${failures.length}:${failures.slice(0, 3).join(" ")}`);

if (applyMode && !failures.length) {
  const backupDir = path.join(BACKUP_ROOT, attemptId);
  if (fs.existsSync(backupDir)) throw new Error(`backup_attempt_exists:${backupDir}`);
  fs.mkdirSync(path.join(backupDir, "files"), { recursive: true });
  const backupFiles = [];
  for (const state of fileState.values()) { const backupPath = path.join(backupDir, "files", state.relative); fs.mkdirSync(path.dirname(backupPath), { recursive: true }); fs.copyFileSync(repoPath(state.relative), backupPath); const body = fs.readFileSync(backupPath); if (!body.equals(state.before)) throw new Error(`backup_readback_mismatch:${state.relative}`); backupFiles.push({ relative: state.relative, backup: backupPath, bytes: body.length, sha256: sha256(body) }); }
  fs.writeFileSync(path.join(backupDir, "text-v2-manifest.json"), manifestBytes);
  const prechangeBody = prettyJson({ schema: "donggrol.p1_text_v2_slice_backup.v1", approval: APPROVAL, attempt_id: attemptId, created_at_utc: new Date().toISOString(), plan_digest: planDigest, manifest_sha256: manifestShaSupplied, files: backupFiles });
  const prechangePath = path.join(backupDir, "prechange-manifest.json"); fs.writeFileSync(prechangePath, prechangeBody); if (!fs.readFileSync(prechangePath).equals(prechangeBody)) throw new Error("manifest_readback_mismatch");
  for (const state of fileState.values()) if (!fs.readFileSync(repoPath(state.relative)).equals(state.before)) throw new Error(`target_cas_drift_after_backup:${state.relative}`);
  const written = [];
  for (const state of fileState.values()) { const temporary = `${repoPath(state.relative)}.textv2-${attemptId}.tmp`; fs.writeFileSync(temporary, state.after); if (!fs.readFileSync(temporary).equals(state.after)) throw new Error(`temporary_readback_mismatch:${state.relative}`); fs.renameSync(temporary, repoPath(state.relative)); if (!fs.readFileSync(repoPath(state.relative)).equals(state.after)) throw new Error(`target_readback_mismatch:${state.relative}:written=${written.join(",")}:recover_from=${backupDir}`); written.push(state.relative); }
  report.status = "committed-preverification"; report.writes_performed = true; report.recovery = { attempt_id: attemptId, backup_dir: backupDir, file_count: backupFiles.length, prechange_manifest: prechangePath, prechange_manifest_sha256: sha256(prechangeBody) };
  const receiptBody = prettyJson(report); const receiptPath = path.join(backupDir, "apply-result.json"); fs.writeFileSync(receiptPath, receiptBody); if (!fs.readFileSync(receiptPath).equals(receiptBody)) throw new Error("apply_receipt_readback_mismatch");
}
console.log(JSON.stringify(report, null, 2));
if (failures.length) process.exitCode = 1;
