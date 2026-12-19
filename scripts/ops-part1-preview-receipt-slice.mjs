#!/usr/bin/env node
// B-002: disclose undisclosed effect tokens in P1 CH02~CH04 choice previews (canon 4-2 completeness).
//
//   node scripts/ops-part1-preview-receipt-slice.mjs --plan  --manifest=<abs> --manifest-sha256=<hex>
//   node scripts/ops-part1-preview-receipt-slice.mjs --apply --manifest=<abs> --manifest-sha256=<hex> \
//        --confirm-part1-preview-receipt-slice --plan-digest=<sha256 from --plan> \
//        --attempt-id=<YYYYMMDDTHHMMSSmmmZ-xxxxxxxx> --frozen-at-utc=<ISO ms Z>
//
// WHY TEXT SUBSTITUTION: ch02.json and ch03.json are not byte-stable under JSON.parse→stringify(…,2),
// so this helper never re-serialises a chapter. Each row is applied by replacing the exact substring
// `"preview": <JSON.stringify(old)>` which the plan proves occurs exactly once in the file.
//
// WHAT THE PLAN PROVES BEFORE ANY WRITE (all fail-closed):
//   manifest sha · file before-sha/bytes · row exists · event is not an outcome · row is not one of the
//   48 protected authored previews · sha(current preview) == old · substring occurs exactly once ·
//   simulated gates on the NEW text: receipt completeness (verify-choice-receipts predicate, remaining
//   undisclosed 0 for the three files) · over-claim R7 (no stat word without a matching effect) · numeric
//   claims vs effect amounts (audit-part1-choice-effect-amounts predicate) · internal identifiers ·
//   dangling/orphan particles · slot-pair lint · josa repair 0 · STEP-13 editorial formula/preview/
//   fragment patterns · length 28..∞ · global uniqueness across ch01~05 · deep-diff after apply touches
//   only the manifest's preview fields · dialogue line tuple unchanged.
//
// Same write contract as scripts/refresh-part1-final-text-authorities.mjs (plan digest, fresh E backup,
// readback, CAS, temp+rename, no automatic retry). All three files are prepared in memory first; if any
// CAS check fails nothing is written.

import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { SLOT_MODIFIERS, SLOT_NOUNS } from "./lib/part1-korean-copy.mjs";
import { repairJosa } from "./lib/korean-josa.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const APPROVAL = "APR-DGB-P1-PREVIEW-RECEIPT-001";
const CONFIRM = "--confirm-part1-preview-receipt-slice";
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-09-05\p1-preview-receipt-slice`;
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
const suppliedFrozenAt = valueArg("--frozen-at-utc=");
const allowedArg = (arg) => ["--plan", "--apply", CONFIRM].includes(arg)
  || ["--manifest=", "--manifest-sha256=", "--plan-digest=", "--attempt-id=", "--frozen-at-utc="].some((prefix) => arg.startsWith(prefix));
for (const arg of argv) if (!allowedArg(arg)) throw new Error(`unknown_argument:${arg}`);
if (planMode === applyMode) throw new Error("exactly_one_mode_required:--plan_or_--apply");
if (confirmed && !applyMode) throw new Error("confirmation_without_apply");
if (!manifestPath || !manifestShaSupplied) throw new Error("manifest_and_sha_required");
if (applyMode && (!confirmed || !suppliedDigest || !suppliedAttempt || !suppliedFrozenAt)) {
  throw new Error(`apply_requires:${CONFIRM},--plan-digest,--attempt-id,--frozen-at-utc`);
}

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const stable = (value) => JSON.stringify(value);
const prettyJson = (value) => Buffer.from(`${JSON.stringify(value, null, 2)}\n`);
const repoPath = (relative) => path.join(ROOT, relative);
const readJson = (relative) => JSON.parse(fs.readFileSync(repoPath(relative), "utf8"));
const attemptId = suppliedAttempt ?? `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
const frozenAtUtc = suppliedFrozenAt ?? new Date().toISOString();
if (!/^[0-9]{8}T[0-9]{9}Z-[0-9a-f]{8}$/u.test(attemptId)) throw new Error(`invalid_attempt_id:${attemptId}`);
if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/u.test(frozenAtUtc) || !Number.isFinite(Date.parse(frozenAtUtc))) {
  throw new Error(`invalid_frozen_at_utc:${frozenAtUtc}`);
}

// --- manifest ------------------------------------------------------------------------------------
const manifestBytes = fs.readFileSync(manifestPath);
if (sha256(manifestBytes) !== manifestShaSupplied) throw new Error(`manifest_sha_mismatch:${sha256(manifestBytes)}`);
const manifest = JSON.parse(manifestBytes.toString("utf8"));
if (manifest.schema !== "donggrol.p1_preview_receipt_slice.v1") throw new Error(`manifest_schema:${manifest.schema}`);
if (!Array.isArray(manifest.files) || !Array.isArray(manifest.rows) || !manifest.rows.length) throw new Error("manifest_shape");

// --- predicates ported from the live gates ------------------------------------------------------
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
const staticResources = [
  ["reputation.pangyo_survivors", /판교(?: 생존자)? 평판/gu],
  ["reputation.munjeong_logistics", /문정(?: 물류)? 평판/gu],
  ["reputation.record_bureau", /기록국 평판/gu],
  ["reputation.jamsil_upper", /잠실 상층 평판/gu],
  ["reputation.jamsil_lower", /잠실 아래층 평판/gu],
  ["reputation.under_market", /(?:지하시장|암시장) 평판/gu],
  ["route.underworld_score", /뒷길 점수/gu],
  ["route.compassion_score", /연민 점수/gu],
  ["route.control_score", /질서 점수/gu],
  ["route.truth_score", /진실(?: 점수)?/gu],
  ["route.strain", /(?:누적 부담|경로 부담|긴장)/gu],
  ["carry_weight", /적재 무게/gu],
  ["contamination", /오염/gu],
  ["injury", /부상/gu],
  ["noise", /(?:소음|소리)/gu],
];
const npcResources = (npcRegistry.npcs ?? []).filter((npc) => npc.npc_id && (npc.display_name || npc.name))
  .map((npc) => [`trust.${npc.npc_id}`, new RegExp(`${escapeRegExp(npc.display_name || npc.name)} 신뢰`, "gu")]);
const resources = [...staticResources, ...npcResources];
function effectAmounts(choice) {
  const amounts = new Map();
  for (const effect of choice.effects ?? []) {
    if (typeof effect.value !== "number") continue;
    const target = String(effect.target ?? "");
    amounts.set(target, (amounts.get(target) ?? 0) + effect.value);
  }
  return amounts;
}
function numericClaims(text) {
  const source = String(text ?? "");
  const claims = [];
  for (const [target, regex] of resources) {
    regex.lastIndex = 0;
    for (const match of source.matchAll(regex)) {
      const tail = source.slice(match.index + match[0].length, match.index + match[0].length + 18);
      const numberMatch = tail.match(/^\s*(?:은|는|이|가|을|를)?\s*([+-]?\d+)/u);
      if (!numberMatch) continue;
      claims.push({ target, token: match[0], amount: Number(numberMatch[1]) });
    }
  }
  return claims;
}
// R7: a stat word in the preview must be backed by an effect on that stat family.
const OVERCLAIM = [
  ["소음", (fx) => fx.some((e) => e.target === "noise")],
  ["부상", (fx) => fx.some((e) => e.target === "injury")],
  ["오염", (fx) => fx.some((e) => e.target === "contamination")],
  ["긴장", (fx) => fx.some((e) => e.target === "route.strain")],
  ["부담", (fx) => fx.some((e) => e.target === "route.strain")],
  ["평판", (fx) => fx.some((e) => e.op === "add_reputation")],
  ["진실 점수", (fx) => fx.some((e) => e.target === "route.truth_score")],
  ["연민 점수", (fx) => fx.some((e) => e.target === "route.compassion_score")],
  ["질서 점수", (fx) => fx.some((e) => e.target === "route.control_score")],
  ["신뢰", (fx) => fx.some((e) => e.op === "add_trust")],
];
const INTERNAL_ID = /\broute\.[a-z_]+|\bEV_[A-Z0-9_]+\b|\bflag[:.][a-z0-9_]+|widget_state\./u;
const ORPHAN_PARTICLE = /(?<!처럼|같이|보다|만큼)\s(서|에서|에게|으로|부터|까지)\s(?!있|계시|서|가만)/u;
const DANGLING_END = /(을|를|이|가|은|는|와|과|의|로|고|며|서|만 남)$/u;
const NOT_A_SLOT = [/잠실 (상층|아래층) 평판/u, /문정 물류 평판/u];
function hasSlotPair(text) {
  if (NOT_A_SLOT.some((re) => re.test(text))) return null;
  const tokens = text.split(/\s+/u);
  for (let i = 0; i < tokens.length - 1; i += 1) if (SLOT_MODIFIERS.has(tokens[i]) && SLOT_NOUNS.has(tokens[i + 1])) return `${tokens[i]} ${tokens[i + 1]}`;
  return null;
}
const formulaPatterns = [
  /이번 선택으로 .+ 얻었다/u, /얻은 것은 .+(?:고|이고), 치른 것은/u, /치른 값은 .+남은 위험은/u, /가져가는 값으로 .+ 치렀다/u,
  /챙기고 자리를 떴다/u, /(?:확보한|손에 남은) 것은/u, /값으로 치렀다.+뒤에는 .+ 남는다/u, /.+ 얻고 .+ 내줬다/u,
  /내준 것은 .+다\. 그 자리에 .+ 들어섰다/u, /대가로 .+ 내줬고, .+ 다음 구간까지 따라붙는다/u, /붙잡을 시간이 얇아진다/u,
  /손대지 않은 흔적이 남아 있다/u, /재와 젖은 전선, 끊긴 주파수 속에서 챙길 것과 버릴 것이 갈린다/u, /(?:다음 화면|선택 영수증|결과 영수증|재진입 영수증)/u,
];
const previewPatterns = [
  /(?:대가|값|위험).{0,12}치른다/u, /로 이어질 때 남는 대가를 확인한다/u, /첫 흔적을 .+로 잇는다/u, /다음 구역로/u,
  /에서 .{0,48}치른다/u, /이어서 .{0,36}결과/u, /노선을 굳힌다/u, /그만큼 .+ 따라온다/u,
];
const fragmentPatterns = [/(?:접근|진입|돌파|이동|수색|확보|회수|정리|유지|방어|우회|전환|작동|추적|확인|선택)로?$/u, /(?:하고|하며|해서|면서|지만|거나|도록|위해)$/u];

// --- load files and chapters ---------------------------------------------------------------------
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
const allPreviews = new Map(); // preview text -> count across ch01~05 (before)
for (const relative of ALL_P1) {
  const chapter = readJson(relative);
  for (const event of chapter.events ?? []) for (const choice of event.choices ?? []) {
    const preview = String(choice.preview ?? "").replace(/\s+/gu, " ").trim();
    if (preview) allPreviews.set(preview, (allPreviews.get(preview) ?? 0) + 1);
  }
}

// --- per-row validation -----------------------------------------------------------------------------
const rowResults = [];
const failures = [];
const warnings = [];
const seenKeys = new Set();
const newPreviewsSeen = new Map();
for (const row of manifest.rows) {
  const key = `${row.chapter_id}/${row.event_id}/${row.choice_id}`;
  const fail = (code) => failures.push(`${key}:${code}`);
  if (seenKeys.has(key)) fail("duplicate_row");
  seenKeys.add(key);
  const relative = `private/content/data/chapters/${row.chapter_id.toLowerCase()}.json`;
  const state = fileState.get(relative);
  if (!state) { fail("file_not_in_manifest"); continue; }
  const event = (state.json.events ?? []).find((e) => e.event_id === row.event_id);
  const choice = event?.choices?.find((c) => c.choice_id === row.choice_id);
  if (!event || !choice) { fail("row_missing"); continue; }
  if (event.event_type === "outcome") fail("outcome_event");
  if (protectedKeys.has(key)) fail("protected_preview");
  const oldPreview = String(choice.preview ?? "");
  if (sha256(oldPreview) !== row.old_preview_sha256) fail("old_sha_mismatch");
  const newPreview = typeof row.new_preview === "string" ? row.new_preview : "";
  if (!newPreview.trim()) fail("new_preview_empty");
  if (newPreview === oldPreview) fail("new_equals_old");
  if (/\r|\n|\t/u.test(newPreview) || /\s{2,}/u.test(newPreview) || newPreview !== newPreview.trim()) fail("whitespace");
  const needle = `"preview": ${JSON.stringify(oldPreview)}`;
  const occurrences = state.text.split(needle).length - 1;
  if (occurrences !== 1) fail(`needle_occurrences:${occurrences}`);
  const effects = (choice.effects ?? []).filter((e) => !SILENT_OPS.has(e.op));
  // receipt completeness on the new text
  for (const eff of effects) {
    const toks = tokensFor(eff);
    if (!toks) continue;
    if (!toks.some((t) => newPreview.includes(t))) fail(`undisclosed:${eff.op}:${eff.target}`);
  }
  // R7 over-claim
  for (const [word, backed] of OVERCLAIM) if (newPreview.includes(word) && !backed(choice.effects ?? [])) fail(`overclaim:${word}`);
  // numeric claims
  const amounts = effectAmounts(choice);
  for (const claim of numericClaims(newPreview)) {
    const value = amounts.get(claim.target);
    if (typeof value !== "number") fail(`numeric_missing_effect:${claim.token}:${claim.amount}`);
    else if (Math.abs(value) !== Math.abs(claim.amount)) fail(`numeric_wrong_amount:${claim.token}:${claim.amount}:${value}`);
  }
  if (INTERNAL_ID.test(newPreview)) fail("internal_id");
  if (DANGLING_END.test(newPreview)) fail("dangling_end");
  if (ORPHAN_PARTICLE.test(newPreview)) fail("orphan_particle");
  const slot = hasSlotPair(newPreview);
  if (slot) fail(`slot_pair:${slot}`);
  const josa = repairJosa(newPreview);
  if (josa.fixes?.length) fail(`josa:${josa.fixes.map((f) => f.from ?? f.before ?? JSON.stringify(f)).join("|")}`);
  for (const pattern of formulaPatterns) if (pattern.test(newPreview)) fail(`formula_pattern:${pattern.source.slice(0, 24)}`);
  for (const pattern of previewPatterns) if (pattern.test(newPreview)) fail(`preview_pattern:${pattern.source.slice(0, 24)}`);
  for (const pattern of fragmentPatterns) if (pattern.test(newPreview)) fail("fragment_pattern");
  const length = [...newPreview].length;
  if (length < 28) fail(`too_short:${length}`);
  // R6: a bracket receipt suffix may only survive from the old text, never be introduced.
  const bracketSuffix = newPreview.match(/\s\[[^\]]+\]$/u)?.[0] ?? null;
  if (bracketSuffix) {
    if (!oldPreview.endsWith(bracketSuffix)) fail("new_bracket_suffix");
    if (!/[.!?]$/u.test(newPreview.slice(0, -bracketSuffix.length))) fail("no_terminal_punctuation");
  } else if (!/[.!?。！？]$/u.test(newPreview)) fail("no_terminal_punctuation");
  if (/\[[^\]]*\]/u.test(newPreview.slice(0, bracketSuffix ? -bracketSuffix.length : undefined))) fail("bracket_in_body");
  // lint-part1-korean "repeated-noun": any 2+ syllable run three times in one preview
  const freq = new Map();
  for (const word of newPreview.match(/[가-힣]{2,}/gu) ?? []) freq.set(word, (freq.get(word) ?? 0) + 1);
  const hot = [...freq.entries()].find(([, n]) => n >= 3);
  if (hot) fail(`repeated_noun:${hot[0]}:${hot[1]}`);
  if (length > 56) warnings.push(`${key}:over_56:${length}`);
  const normalized = newPreview.replace(/\s+/gu, " ").trim();
  if (allPreviews.has(normalized)) fail("duplicates_existing_preview");
  if (newPreviewsSeen.has(normalized)) fail("duplicates_new_preview");
  newPreviewsSeen.set(normalized, key);
  state.rows.push({ key, needle, replacement: `"preview": ${JSON.stringify(newPreview)}`, oldPreview, newPreview });
  rowResults.push({ key, event_type: event.event_type, old_sha256: sha256(oldPreview), new_sha256: sha256(newPreview), old_len: [...oldPreview].length, new_len: length, effects: effects.map((e) => `${e.op} ${e.target}=${e.value}`) });
}

// --- prepare after-text per file, deep-diff, remaining undisclosed, dialogue tuple ------------------
const dialogueDigest = (json) => sha256(stable((json.events ?? []).flatMap((e) => (e.text?.scene_blocks ?? []).filter((b) => b.kind === "dialogue").map((b) => [e.event_id, b.block_id, b.speaker_id, b.lines]))));
const fileResults = [];
for (const state of fileState.values()) {
  let text = state.text;
  for (const row of state.rows) {
    const parts = text.split(row.needle);
    if (parts.length !== 2) { failures.push(`${row.key}:needle_occurrences_at_apply:${parts.length - 1}`); continue; }
    text = parts.join(row.replacement);
  }
  state.after = Buffer.from(text, "utf8");
  let afterJson;
  try { afterJson = JSON.parse(text); } catch (error) { failures.push(`${state.relative}:after_not_json:${error.message}`); continue; }
  // deep diff: only the manifest preview fields may differ
  const expectedKeys = new Set(state.rows.map((r) => r.key));
  const diffs = [];
  const walk = (a, b, pointer) => {
    if (typeof a !== typeof b || Array.isArray(a) !== Array.isArray(b)) { diffs.push(pointer); return; }
    if (Array.isArray(a)) { if (a.length !== b.length) { diffs.push(pointer); return; } a.forEach((v, i) => walk(v, b[i], `${pointer}/${i}`)); return; }
    if (a && typeof a === "object") {
      const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
      for (const k of keys) walk(a[k], b[k], `${pointer}/${k}`);
      return;
    }
    if (a !== b) diffs.push(pointer);
  };
  walk(state.json, afterJson, "");
  const allowed = new Set();
  (state.json.events ?? []).forEach((e, ei) => (e.choices ?? []).forEach((c, ci) => {
    if (expectedKeys.has(`${state.json.chapter_id}/${e.event_id}/${c.choice_id}`)) allowed.add(`/events/${ei}/choices/${ci}/preview`);
  }));
  const unexpected = diffs.filter((d) => !allowed.has(d));
  const missingDiffs = [...allowed].filter((d) => !diffs.includes(d));
  if (unexpected.length) failures.push(`${state.relative}:unexpected_diff:${unexpected.slice(0, 5).join(",")}`);
  if (missingDiffs.length) failures.push(`${state.relative}:missing_diff:${missingDiffs.slice(0, 5).join(",")}`);
  if (dialogueDigest(state.json) !== dialogueDigest(afterJson)) failures.push(`${state.relative}:dialogue_changed`);
  // remaining undisclosed in this file after the slice
  let remaining = 0;
  for (const e of afterJson.events ?? []) for (const c of e.choices ?? []) {
    for (const eff of c.effects ?? []) {
      if (SILENT_OPS.has(eff.op)) continue;
      const toks = tokensFor(eff);
      if (!toks) continue;
      if (!toks.some((t) => String(c.preview || "").includes(t))) remaining += 1;
    }
  }
  if (remaining) failures.push(`${state.relative}:remaining_undisclosed:${remaining}`);
  fileResults.push({ relative: state.relative, rows: state.rows.length, before_bytes: state.before.length, before_sha256: sha256(state.before), after_bytes: state.after.length, after_sha256: sha256(state.after), diffs: diffs.length, remaining_undisclosed: remaining });
}

const planContract = {
  approval: APPROVAL,
  manifest: { path: manifestPath, sha256: manifestShaSupplied, rows: manifest.rows.length },
  files: fileResults,
  rows: rowResults,
};
const planDigest = sha256(Buffer.from(stable(planContract)));
if (applyMode && suppliedDigest !== planDigest) throw new Error(`plan_digest_mismatch:${planDigest}:${suppliedDigest}`);

const report = {
  schema: "donggrol.p1_preview_receipt_slice.v1",
  mode: planMode ? "plan" : "apply",
  status: planMode ? (failures.length ? "plan-rejected" : "planned") : "prebackup",
  plan_digest: planDigest,
  attempt_id: attemptId,
  frozen_at_utc: frozenAtUtc,
  ...planContract,
  simulation: { failures, warnings },
  writes_performed: false,
  recovery: null,
  required_apply_flags: ["--apply", `--manifest=${manifestPath}`, `--manifest-sha256=${manifestShaSupplied}`, CONFIRM, `--plan-digest=${planDigest}`, `--attempt-id=${attemptId}`, `--frozen-at-utc=${frozenAtUtc}`],
};
if (failures.length && applyMode) throw new Error(`plan_rejected:${failures.length}:${failures.slice(0, 3).join(" ")}`);

if (applyMode && !failures.length) {
  const backupDir = path.join(BACKUP_ROOT, attemptId);
  if (fs.existsSync(backupDir)) throw new Error(`backup_attempt_exists:${backupDir}`);
  fs.mkdirSync(path.join(backupDir, "files"), { recursive: true });
  const backupFiles = [];
  for (const state of fileState.values()) {
    const backupPath = path.join(backupDir, "files", state.relative);
    fs.mkdirSync(path.dirname(backupPath), { recursive: true });
    fs.copyFileSync(repoPath(state.relative), backupPath);
    const body = fs.readFileSync(backupPath);
    if (!body.equals(state.before)) throw new Error(`backup_readback_mismatch:${state.relative}`);
    backupFiles.push({ relative: state.relative, source: repoPath(state.relative), backup: backupPath, bytes: body.length, sha256: sha256(body), readback_verified: true });
  }
  const manifestCopy = path.join(backupDir, "preview-receipt-manifest.v1.json");
  fs.writeFileSync(manifestCopy, manifestBytes);
  const prechange = { schema: "donggrol.p1_preview_receipt_slice_backup.v1", approval: APPROVAL, attempt_id: attemptId, created_at_utc: new Date().toISOString(), plan_digest: planDigest, manifest_sha256: manifestShaSupplied, files: backupFiles };
  const prechangeBody = prettyJson(prechange);
  const prechangePath = path.join(backupDir, "prechange-manifest.json");
  fs.writeFileSync(prechangePath, prechangeBody);
  if (!fs.readFileSync(prechangePath).equals(prechangeBody)) throw new Error("manifest_readback_mismatch");
  for (const state of fileState.values()) {
    if (!fs.readFileSync(repoPath(state.relative)).equals(state.before)) throw new Error(`target_cas_drift_after_backup:${state.relative}`);
  }
  const written = [];
  for (const state of fileState.values()) {
    const temporary = `${repoPath(state.relative)}.b002-${attemptId}.tmp`;
    fs.writeFileSync(temporary, state.after);
    if (!fs.readFileSync(temporary).equals(state.after)) throw new Error(`temporary_readback_mismatch:${state.relative}`);
    fs.renameSync(temporary, repoPath(state.relative));
    if (!fs.readFileSync(repoPath(state.relative)).equals(state.after)) throw new Error(`target_readback_mismatch:${state.relative}:written_so_far=${written.join(",")}:recover_from=${backupDir}`);
    written.push(state.relative);
  }
  report.status = "committed-preverification";
  report.writes_performed = true;
  report.recovery = { attempt_id: attemptId, backup_dir: backupDir, file_count: backupFiles.length, prechange_manifest: prechangePath, prechange_manifest_sha256: sha256(prechangeBody), backup_readback_verified: true };
  const receiptBody = prettyJson(report);
  const receiptPath = path.join(backupDir, "apply-result.json");
  fs.writeFileSync(receiptPath, receiptBody);
  if (!fs.readFileSync(receiptPath).equals(receiptBody)) throw new Error("apply_receipt_readback_mismatch");
}

console.log(JSON.stringify(report, null, 2));
if (failures.length) process.exitCode = 1;
