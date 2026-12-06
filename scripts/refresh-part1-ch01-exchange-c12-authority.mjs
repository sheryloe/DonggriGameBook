#!/usr/bin/env node
// docs/ops/PART1_C12_CURRENT_APPROACH_AUTHORITY.json 재봉인 — CH01 교환 2건 배선 (APR-DGB-QUEST-003).
//
// c12 감사는 실행 선택지 투영을 **색인 순서**로 권위 행과 대조한다. 4단계에서 CH01에 실행 선택지 2개가
// 새로 들어갔으므로(ch01_signal_rooftop_lure, ch01_exit_escort) 그 뒤의 모든 행이 한 칸씩 밀려 CH05까지
// evidence_drift 로 보인다. 기존 337행은 **한 글자도 바꾸지 않고** 새 행 2개를 제자리에 끼운다.
//
// 신설 행의 접근 분류(primary/secondary)는 이 스크립트가 선언하고 근거를 함께 적는다. 3자 검토 없이
// 넣는 것이므로 review_status 를 "quest-redesign-step4-add" 로 구분해 나중에 검토 대상으로 남긴다.
//
//   node scripts/refresh-part1-ch01-exchange-c12-authority.mjs --plan
//   node scripts/refresh-part1-ch01-exchange-c12-authority.mjs --apply --confirm-part1-ch01-exchange-c12 \
//        --plan-digest=<sha256> --attempt-id=<YYYYMMDDTHHMMSSmmmZ-xxxxxxxx>
//
// 갱신 키: rows(+2), method.denominator/excluded_outcome_choices/excluded_outcome_digest_sha256,
// authority.current_source_files/current_semantic_projection_sha256/current_choice_resource_projection_sha256/
// p2_p4_runtime_fingerprint_sha256, validation.row_count/unique_row_keys/primary_counts/chapter_counts.
// 그 외(historical_review_*, reconciliation, status, c12_pass, remaining_gates, generated_at_utc)는 불변.

import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { p2p4Fingerprint } from "./part1-combat-reward-authority-lib.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const APPROVAL = "APR-DGB-QUEST-003";
const CONFIRM = "--confirm-part1-ch01-exchange-c12";
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-09-08\p1-ch01-exchange-c12-authority`;
const TARGET = "docs/ops/PART1_C12_CURRENT_APPROACH_AUTHORITY.json";
const A = ["information", "social", "stealth", "resource", "force"];

// 신설 행 — 분류 근거를 같이 적는다.
const ADDED = {
  "CH01::EV_CH01_ROOFTOP_SIGNAL::ch01_signal_rooftop_lure": {
    primary_approach: "resource",
    secondary_approaches: ["stealth"],
    rationale: "예비 배터리 1개를 소모해 옥상 스피커를 유인용으로 남긴다. 물자를 쓰는 행동이 본질(resource)이고, 그 목적이 하강 시 발소리를 덮는 것(stealth)이다. 형제 ch01_signal_cut_broadcast 는 resource/force.",
  },
  "CH01::EV_CH01_EXIT_CHECK::ch01_exit_escort": {
    primary_approach: "social",
    secondary_approaches: ["resource", "information"],
    rationale: "식량바를 건네 정노아의 동행을 산다. 사람과의 거래가 본질(social)이고, 물자 소모(resource)와 위협 위치 확인(information)이 따른다. 형제 ch01_exit_check 는 information/stealth·resource.",
  },
};
const REVIEW_STATUS = "quest-redesign-step4-add";

// 3자 검토 반영 (evidence/…/three-way-review, 2026-09-08). primary 는 셋 다 일치, secondary 는 Codex 가 escort 에 stealth 추가를
// 제안(preview 「소리 없이」·outcome 「발소리 대신 손짓」·무료 exit_check 소음 +1 회피)하고 Antigravity 는 원안 동의 →
// 합집합으로 확정. 두 행의 review_status 를 3자 다수결로 올린다. 헬퍼를 다시 돌리면 ADDED 행이 이미 있으므로 이 블록만 적용된다.
const REVIEW_UPDATES = {
  "CH01::EV_CH01_ROOFTOP_SIGNAL::ch01_signal_rooftop_lure": { primary_approach: "resource", secondary_approaches: ["stealth"], review_status: "current-three-reviewer-majority", reviewers: { claude: "resource/[stealth]", antigravity: "agree", codex: "agree" } },
  "CH01::EV_CH01_EXIT_CHECK::ch01_exit_escort": { primary_approach: "social", secondary_approaches: ["resource", "information", "stealth"], review_status: "current-three-reviewer-majority", reviewers: { claude: "social/[resource,information]", antigravity: "agree", codex: "revise:+stealth" } },
};

// 4단계에서 preview·effects 를 고친 기존 선택지 3개. 분류(primary/secondary)는 바뀌지 않는다 — 확정 지급을
// 덧붙였거나(수색 선택지 2개) 기존 소음 +2 에 유인 가드를 달았을 뿐이다. 이 3행만 증거를 현재 본문으로 갱신한다.
const EDITED = {
  "CH01::EV_CH01_CONCOURSE_SCAVENGE::ch01_scavenge_open": "grant_item itm_battery_pack 1 확정 지급 추가, preview·gain_label 공개",
  "CH01::EV_CH01_EXTRACTION_PREP::ch01_extract_salvage": "grant_item itm_ration_bar 1 확정 지급 추가, preview·gain_label 공개",
  "CH01::EV_CH01_ESCAPE_RUN::ch01_escape_fast": "add_stat noise 2 에 meta.if !flag:ch01_rooftop_lure_set 가드, preview 에 조건 문장 추가",
  // 보정(APR-DGB-QUEST-004): 3자 검토 이의 반영 — 동행에 같은 장 즉시 이득 sub_stat noise 2, preview·gain_label 공개
  "CH01::EV_CH01_EXIT_CHECK::ch01_exit_escort": "sub_stat noise 2 즉시 이득 추가(3자 검토 이의), preview·gain_label 공개",
};

const argv = process.argv.slice(2);
const args = new Set(argv);
const planMode = args.has("--plan");
const applyMode = args.has("--apply");
const valueArg = (prefix) => argv.find((a) => a.startsWith(prefix))?.slice(prefix.length) ?? null;
const suppliedDigest = valueArg("--plan-digest=");
const suppliedAttempt = valueArg("--attempt-id=");
for (const a of argv) if (!["--plan", "--apply", CONFIRM].includes(a) && !["--plan-digest=", "--attempt-id="].some((p) => a.startsWith(p))) throw new Error(`unknown_argument:${a}`);
if (planMode === applyMode) throw new Error("exactly_one_mode_required");
if (applyMode && (!args.has(CONFIRM) || !suppliedDigest || !suppliedAttempt)) throw new Error(`apply_requires:${CONFIRM},--plan-digest,--attempt-id`);
const attemptId = suppliedAttempt ?? "00000000T000000000Z-00000000";
if (applyMode && !/^[0-9]{8}T[0-9]{9}Z-[0-9a-f]{8}$/u.test(attemptId)) throw new Error(`invalid_attempt_id:${attemptId}`);

const sha = (v) => createHash("sha256").update(v).digest("hex");
const stable = (v) => Array.isArray(v) ? v.map(stable) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, stable(v[k])])) : v;
const sj = (v) => JSON.stringify(stable(v));
const readRepo = (rel) => fs.readFileSync(path.join(ROOT, rel));
const parse = (rel) => JSON.parse(readRepo(rel).toString("utf8"));
const prettyJson = (v) => Buffer.from(`${JSON.stringify(v, null, 2)}\n`);

const target = path.join(ROOT, TARGET);
const before = fs.readFileSync(target);
const authority = JSON.parse(before.toString("utf8"));
const failures = [];

// ---- 감사와 같은 산식으로 현재 투영을 만든다 (audit-part1-c12-current-approach-authority.mjs 이관)
const source = [], outcomes = [], events = [], sourceMeta = [], sourceFiles = [];
for (let n = 1; n <= 5; n += 1) {
  const rel = `private/content/data/chapters/ch${String(n).padStart(2, "0")}.json`;
  const bytes = readRepo(rel);
  const c = JSON.parse(bytes.toString("utf8"));
  sourceFiles.push({ chapter_id: c.chapter_id, relative: rel, bytes: bytes.length, sha256: sha(bytes) });
  for (const e of c.events) {
    if (e.event_type !== "outcome" && (e.choices ?? []).length > 1) events.push(`${c.chapter_id}::${e.event_id}`);
    for (const x of e.choices ?? []) {
      const row = { row_key: `${c.chapter_id}::${e.event_id}::${x.choice_id}`, label: x.label ?? "", preview: x.preview ?? "", conditions: x.conditions ?? [], effects: x.effects ?? [], next_event_id: x.next_event_id ?? null, intent_tags: x.intent_tags ?? [] };
      const structural = e.event_type !== "outcome" && /_OUTCOME_/u.test(e.event_id) && /_continue$/u.test(x.choice_id) && (x.effects ?? []).length === 0;
      if (e.event_type === "outcome" || structural) outcomes.push(row);
      else { source.push(row); sourceMeta.push({ chapter_id: c.chapter_id, event_id: e.event_id, event_type: e.event_type, node_id: e.node_id ?? null, choice_id: x.choice_id }); }
    }
  }
}

// choice-resource 투영 (audit-part1-choice-resource-repeat-safety.mjs 산식)
const crSource = Object.fromEntries([1, 2, 3, 4, 5].map((n) => { const c = parse(`private/content/data/chapters/ch${String(n).padStart(2, "0")}.json`); return [c.chapter_id, c]; }));
const crRows = Object.values(crSource).flatMap((c) => c.events.flatMap((e) => (e.choices ?? []).map((x) => ({ chapter: c.chapter_id, event: e, ...x }))));
const crProjection = crRows.map((row) => { const { chapter, event, ...choice } = row; return [chapter, event.event_id, choice]; });
const choiceResourceSha = sha(JSON.stringify(crProjection));

const runtime = parse("public/runtime-content/game-content-pack.json");
const runtimeProjection = [];
for (const id of ["CH01", "CH02", "CH03", "CH04", "CH05"]) for (const e of runtime.chapters[id].events) if (e.event_type !== "outcome") for (const x of e.choices ?? []) if (!(/_OUTCOME_/u.test(e.event_id) && /_continue$/u.test(x.choice_id) && (x.effects ?? []).length === 0)) runtimeProjection.push({ row_key: `${id}::${e.event_id}::${x.choice_id}`, label: x.label ?? "", preview: x.preview ?? "", conditions: x.conditions ?? [], effects: x.effects ?? [], next_event_id: x.next_event_id ?? null, intent_tags: x.intent_tags ?? [] });
if (sj(runtimeProjection) !== sj(source)) failures.push("runtime_not_exported_yet");

// ---- 기존 행을 row_key 로 보존하고, 신설 행을 색인 자리에 끼운다
const existing = new Map(authority.rows.map((r) => [r.row_key, r]));
if (existing.size !== authority.rows.length) failures.push("existing_duplicate_keys");
// 재실행 가능: 이미 권위에 있는 ADDED 행은 추가하지 않는다(그 행은 EDITED / REVIEW_UPDATES 로만 움직인다)
const addedKeys = new Set(Object.keys(ADDED).filter((k) => !existing.has(k)));
const sourceKeys = new Set(source.map((r) => r.row_key));
for (const k of existing.keys()) if (!sourceKeys.has(k)) failures.push(`existing_row_missing_in_source:${k}`);
for (const k of addedKeys) if (!sourceKeys.has(k)) failures.push(`added_missing_in_source:${k}`);
if (source.length !== authority.rows.length + addedKeys.size) failures.push(`row_count:${source.length}!=${authority.rows.length}+${addedKeys.size}`);

const rows = [];
let seq = 0;
for (let i = 0; i < source.length; i += 1) {
  const s = source[i], m = sourceMeta[i];
  seq += 1;
  const rowId = `CURRENT-ACTION-${String(seq).padStart(3, "0")}`;
  const evidence = { label: s.label, preview: s.preview, conditions: s.conditions, effects: s.effects, next_event_id: s.next_event_id, intent_tags: s.intent_tags };
  if (existing.has(s.row_key)) {
    const r = structuredClone(existing.get(s.row_key));
    const drifted = Object.keys(evidence).filter((k) => sj(r.evidence?.[k]) !== sj(evidence[k]));
    if (drifted.length && EDITED[s.row_key]) {
      // 승인된 편집 3건: 증거만 현재 본문으로, 분류는 그대로
      r.evidence = evidence;
      r.evidence_refreshed = { approval: APPROVAL, fields: drifted, change: EDITED[s.row_key] };
    } else if (drifted.length) {
      // 그 외 기존 행의 증거가 현재 본문과 다르면 이 lane 밖의 드리프트다 — 조용히 덮지 않는다
      for (const k of drifted) failures.push(`existing_evidence_drift:${s.row_key}:${k}`);
    }
    if (REVIEW_UPDATES[s.row_key]) {
      const u = REVIEW_UPDATES[s.row_key];
      if (r.primary_approach !== u.primary_approach) failures.push(`review_update_changes_primary:${s.row_key}`); // primary 는 검토가 바꾸지 않았다
      r.secondary_approaches = [...u.secondary_approaches];
      r.review_status = u.review_status;
      r.three_way_review = { approval: APPROVAL, evidence: "specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/2026-09-08/p1-ch01-exchange-wiring/three-way-review", reviewers: u.reviewers };
    }
    if (r.row_id !== rowId) r.row_id = rowId; // 색인 밀림만 반영
    rows.push(r);
  } else {
    const spec = ADDED[s.row_key];
    if (!A.includes(spec.primary_approach) || spec.secondary_approaches.some((v) => !A.includes(v) || v === spec.primary_approach) || spec.secondary_approaches.length > 3) failures.push(`invalid_classification:${s.row_key}`);
    rows.push({ row_key: s.row_key, chapter_id: m.chapter_id, event_id: m.event_id, event_type: m.event_type, node_id: m.node_id, choice_id: m.choice_id, evidence, row_id: rowId, primary_approach: spec.primary_approach, secondary_approaches: spec.secondary_approaches, review_status: REVIEW_STATUS, classification_rationale: spec.rationale, approval: APPROVAL });
  }
}

const primaryCounts = Object.fromEntries(A.map((a) => [a, rows.filter((r) => r.primary_approach === a).length]));
const chapterCounts = {};
for (const id of ["CH01", "CH02", "CH03", "CH04", "CH05"]) {
  const mine = rows.filter((r) => r.chapter_id === id);
  chapterCounts[id] = { actionable_choices: mine.length, primary_counts: Object.fromEntries(A.map((a) => [a, mine.filter((r) => r.primary_approach === a).length])), multi_choice_events: events.filter((k) => k.startsWith(`${id}::`)).length };
}

const after = structuredClone(authority);
after.rows = rows;
after.method = { ...authority.method, denominator: rows.length, excluded_outcome_choices: outcomes.length, excluded_outcome_digest_sha256: sha(sj(outcomes)), decision_event_denominator: events.length };
after.authority = { ...authority.authority, current_source_files: sourceFiles, current_semantic_projection_sha256: sha(sj(source)), current_choice_resource_projection_sha256: choiceResourceSha, p2_p4_runtime_fingerprint_sha256: p2p4Fingerprint(runtime) };
after.validation = { ...authority.validation, row_count: rows.length, unique_row_keys: new Set(rows.map((r) => r.row_key)).size, decision_event_count: events.length, primary_counts: primaryCounts, chapter_counts: chapterCounts };
// attempt_id 는 넣지 않는다 — plan 과 apply 의 after 바이트가 달라져 digest 가 어긋난다. 복구 경로는 E 백업 apply-result 가 갖는다.
after.amendments = [...(authority.amendments ?? []), { approval: APPROVAL, added_rows: [...addedKeys], evidence_refreshed_rows: Object.keys(EDITED), review_status: REVIEW_STATUS, note: "CH01 교환 2건 배선으로 실행 선택지 2개 신설. 기존 337행 분류 불변, 승인된 편집 3행만 증거 갱신, row_id 색인 재부여." }];

// 검증: 기존 행은 row_id 외 불변 (승인된 편집 3건은 evidence·evidence_refreshed 만 다를 수 있다)
for (const r of authority.rows) {
  const n = rows.find((x) => x.row_key === r.row_key);
  // evidence_refreshed / three_way_review 는 이 헬퍼가 붙이는 표시라 양쪽 모두 비교에서 뺀다(재실행 시 기존 행에도 있다)
  const { row_id: _a, evidence: ea, evidence_refreshed: _c1, secondary_approaches: sa, review_status: rsa, three_way_review: _t1, ...ra } = r;
  const { row_id: _b, evidence: eb, evidence_refreshed: _c2, secondary_approaches: sb, review_status: rsb, three_way_review: _t2, ...rb } = n ?? {};
  if (sj(ra) !== sj(rb)) failures.push(`existing_row_changed:${r.row_key}`);
  if (!REVIEW_UPDATES[r.row_key] && (sj(sa) !== sj(sb) || rsa !== rsb)) failures.push(`existing_review_changed:${r.row_key}`);
  if (!EDITED[r.row_key] && sj(ea) !== sj(eb)) failures.push(`existing_evidence_changed:${r.row_key}`);
}
if (rows.length !== 339 || outcomes.length !== 304 || events.length !== 148) failures.push(`unexpected_denominators:${rows.length}/${outcomes.length}/${events.length}`);
// primary 계수는 이번 실행에서 실제로 추가된 행만큼만 움직여야 한다
const expectedDelta = { information: 0, social: 0, stealth: 0, resource: 0, force: 0 };
for (const k of addedKeys) expectedDelta[ADDED[k].primary_approach] += 1;
for (const a of A) if (primaryCounts[a] !== authority.validation.primary_counts[a] + expectedDelta[a]) failures.push(`primary_count_delta_unexpected:${a}`);

const afterBytes = prettyJson(after);
const planContract = { approval: APPROVAL, target: TARGET, before_sha256: sha(before), after_sha256: sha(afterBytes), rows: rows.length, outcomes: outcomes.length, decision_events: events.length, primary_counts: primaryCounts, added: [...addedKeys], projection_sha256: after.authority.current_semantic_projection_sha256, choice_resource_projection_sha256: choiceResourceSha };
const planDigest = sha(Buffer.from(JSON.stringify(planContract)));
if (applyMode && suppliedDigest !== planDigest) throw new Error(`plan_digest_mismatch:${planDigest}:${suppliedDigest}`);
const report = { schema: "donggrol.p1_c12_exchange_refresh.v1", mode: planMode ? "plan" : "apply", status: planMode ? (failures.length ? "plan-rejected" : "planned") : "prebackup", plan_digest: planDigest, attempt_id: attemptId, ...planContract, simulation: { failures }, writes_performed: false, recovery: null };
if (failures.length && applyMode) throw new Error(`plan_rejected:${failures.length}:${failures.slice(0, 3).join(" ")}`);

if (applyMode && !failures.length) {
  const backupDir = path.join(BACKUP_ROOT, attemptId);
  if (fs.existsSync(backupDir)) throw new Error(`backup_attempt_exists:${backupDir}`);
  fs.mkdirSync(path.join(backupDir, "files", path.dirname(TARGET)), { recursive: true });
  const backupPath = path.join(backupDir, "files", TARGET);
  fs.copyFileSync(target, backupPath);
  if (!fs.readFileSync(backupPath).equals(before)) throw new Error("backup_readback_mismatch");
  const prechange = prettyJson({ schema: "donggrol.p1_c12_exchange_refresh_backup.v1", approval: APPROVAL, attempt_id: attemptId, created_at_utc: new Date().toISOString(), plan_digest: planDigest, files: [{ relative: TARGET, backup: backupPath, bytes: before.length, sha256: sha(before) }] });
  const prechangePath = path.join(backupDir, "prechange-manifest.json");
  fs.writeFileSync(prechangePath, prechange);
  if (!fs.readFileSync(prechangePath).equals(prechange)) throw new Error("manifest_readback_mismatch");
  if (!fs.readFileSync(target).equals(before)) throw new Error("target_cas_drift_after_backup");
  const temporary = `${target}.c12-${attemptId}.tmp`;
  fs.writeFileSync(temporary, afterBytes);
  if (!fs.readFileSync(temporary).equals(afterBytes)) throw new Error("temporary_readback_mismatch");
  fs.renameSync(temporary, target);
  if (!fs.readFileSync(target).equals(afterBytes)) throw new Error(`target_readback_mismatch:recover_from=${backupDir}`);
  report.status = "committed-preverification";
  report.writes_performed = true;
  report.recovery = { attempt_id: attemptId, backup_dir: backupDir, prechange_manifest: prechangePath };
  const receipt = prettyJson(report);
  const receiptPath = path.join(backupDir, "apply-result.json");
  fs.writeFileSync(receiptPath, receipt);
  if (!fs.readFileSync(receiptPath).equals(receipt)) throw new Error("apply_receipt_readback_mismatch");
}
console.log(JSON.stringify(report, null, 2));
if (failures.length) process.exitCode = 1;
