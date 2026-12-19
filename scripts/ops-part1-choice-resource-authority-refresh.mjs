#!/usr/bin/env node

import { createHash, randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const TARGET_RELATIVE = "scripts/audit-part1-choice-resource-repeat-safety.mjs";
const TARGET = path.join(ROOT, TARGET_RELATIVE);
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-choice-resource-authority-refresh";
const CONFIRM_FLAG = "--confirm-part1-choice-resource-authority-refresh";
const args = new Set(process.argv.slice(2));
const allowedArgs = new Set(["--apply", CONFIRM_FLAG, "--self-test"]);
for (const arg of args) if (!allowedArgs.has(arg)) throw new Error(`unknown_argument:${arg}`);
const APPLY = args.has("--apply");
const CONFIRM = args.has(CONFIRM_FLAG);
const SELF_TEST = args.has("--self-test");
if (CONFIRM && !APPLY) throw new Error("confirmation_without_apply");
if (SELF_TEST && (APPLY || CONFIRM)) throw new Error("self_test_must_be_read_only");

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const read = (relative) => readFileSync(path.join(ROOT, relative));
const parse = (relative) => JSON.parse(read(relative).toString("utf8"));
const replaceOnce = (source, before, after, label) => {
  const first = source.indexOf(before);
  if (first < 0 || source.indexOf(before, first + before.length) >= 0) throw new Error(`anchor_not_exactly_once:${label}`);
  return source.slice(0, first) + after + source.slice(first + before.length);
};

const chapters = Object.fromEntries([1, 2, 3, 4, 5].map((number) => {
  const chapter = parse(`private/content/data/chapters/ch${String(number).padStart(2, "0")}.json`);
  return [chapter.chapter_id, chapter];
}));
const runtime = parse("public/runtime-content/game-content-pack.json");
const protectedManifest = parse("docs/ops/PART1_AUTHORED_PREVIEW_INVARIANCE.json");
const flatten = (input) => Object.values(input).flatMap((chapter) => chapter.events.flatMap((event) => (event.choices ?? []).map((choice) => ({ chapter: chapter.chapter_id, event, ...choice }))));
const time = (event, choice) => {
  if (event.event_type === "outcome") return 0;
  const eventType = String(event.event_type).toLowerCase();
  const loot = [...(choice.effects ?? []), ...(event.on_complete_effects ?? [])].some((effect) => effect.op === "grant_loot_table");
  return loot || /loot|search|scavenge/u.test(eventType) ? 2 : 1;
};
const choiceProjection = (rows) => rows.map((row) => {
  const { chapter, event, ...choice } = row;
  return [chapter, event.event_id, choice];
});
const distribution = (rows) => ({
  choices: rows.length,
  outcomes: rows.filter((row) => row.event.event_type === "outcome").length,
  actionable: rows.filter((row) => row.event.event_type !== "outcome").length,
  time1: rows.filter((row) => row.event.event_type !== "outcome" && time(row.event, row) === 1).length,
  time2: rows.filter((row) => row.event.event_type !== "outcome" && time(row.event, row) === 2).length,
});
const expectedCurrent = { choices: 540, outcomes: 211, actionable: 329, time1: 265, time2: 64 };
const expectedPrior = { choices: 539, outcomes: 211, actionable: 328, time1: 264, time2: 64 };
const expectedTuple = {
  chapter_id: "CH05",
  event_id: "EV_CH05_ENTRY",
  choice_id: "ch05_contingency_entry",
  label: "꺼진 판독기 옆 정비 덕트로 몸을 밀어 넣는다",
  preview: "배지 판독을 포기하고 정비 덕트로 몸을 밀어 넣는다. 부상 +12, 소리 +8, 오염 +8, 경로 부담 +3이 남는다.",
  computed_time: 1,
};
const currentRows = flatten(chapters);
const runtimeRows = flatten(Object.fromEntries(["CH01", "CH02", "CH03", "CH04", "CH05"].map((chapterId) => [chapterId, runtime.chapters[chapterId]])));
if (JSON.stringify(distribution(currentRows)) !== JSON.stringify(expectedCurrent)) throw new Error(`current_distribution_drift:${JSON.stringify(distribution(currentRows))}`);
if (sha256(JSON.stringify(choiceProjection(currentRows))) !== "46207214010161b0089a76f19cac6a8dc363bae3fe0a63f998d0082cc8de7216") throw new Error("current_choice_projection_drift");
if (JSON.stringify(choiceProjection(runtimeRows)) !== JSON.stringify(choiceProjection(currentRows))) throw new Error("source_runtime_choice_projection_drift");
const tupleRows = currentRows.filter((row) => row.chapter === expectedTuple.chapter_id && row.event.event_id === expectedTuple.event_id && row.choice_id === expectedTuple.choice_id);
if (tupleRows.length !== 1) throw new Error(`approved_tuple_count:${tupleRows.length}`);
const tupleProjection = { chapter_id: tupleRows[0].chapter, event_id: tupleRows[0].event.event_id, choice_id: tupleRows[0].choice_id, label: tupleRows[0].label, preview: tupleRows[0].preview, computed_time: time(tupleRows[0].event, tupleRows[0]) };
if (JSON.stringify(tupleProjection) !== JSON.stringify(expectedTuple)) throw new Error(`approved_tuple_drift:${JSON.stringify(tupleProjection)}`);
const retroChapters = structuredClone(chapters);
const retroEntry = retroChapters.CH05.events.find((event) => event.event_id === expectedTuple.event_id);
retroEntry.choices = retroEntry.choices.filter((choice) => choice.choice_id !== expectedTuple.choice_id);
const retroRows = flatten(retroChapters);
if (JSON.stringify(distribution(retroRows)) !== JSON.stringify(expectedPrior)) throw new Error(`prior_distribution_not_restored:${JSON.stringify(distribution(retroRows))}`);
if (sha256(JSON.stringify(choiceProjection(retroRows))) !== "39791815c5e7191100ab68dea1bd7b72d9f72cb1f462242c48753c3e8a229f50") throw new Error("prior_choice_projection_not_restored");
let protectedPreviewMatches = 0;
for (const row of protectedManifest.choices ?? []) {
  const sourceChoice = chapters[row.chapter_id]?.events.find((event) => event.event_id === row.event_id)?.choices?.find((choice) => choice.choice_id === row.choice_id);
  const runtimeChoice = runtime.chapters[row.chapter_id]?.events_by_id?.[row.event_id]?.choices?.find((choice) => choice.choice_id === row.choice_id);
  const sourceHash = sourceChoice ? sha256(Buffer.from(String(sourceChoice.preview ?? ""), "utf8")) : null;
  const runtimeHash = runtimeChoice ? sha256(Buffer.from(String(runtimeChoice.preview ?? ""), "utf8")) : null;
  if (sourceHash !== row.accepted_preview_sha256 || runtimeHash !== row.accepted_preview_sha256) throw new Error(`protected_preview_drift:${row.choice_id}`);
  protectedPreviewMatches += 1;
}
if (protectedPreviewMatches !== 48) throw new Error(`protected_preview_count:${protectedPreviewMatches}`);

const before = read(TARGET_RELATIVE);
let desired = before.toString("utf8");
if (!desired.includes("PART1_CH05_CONTINGENCY_CHOICE_AUTHORITY")) {
  desired = replaceOnce(desired,
    'import fs from "node:fs";\nimport path from "node:path";',
    'import crypto from "node:crypto";\nimport fs from "node:fs";\nimport path from "node:path";',
    "crypto-import");
  desired = replaceOnce(desired,
    'const root=path.resolve(import.meta.dirname,".."); const read=(p)=>fs.readFileSync(path.join(root,p),"utf8"); const parse=(p)=>JSON.parse(read(p));',
    'const root=path.resolve(import.meta.dirname,".."); const read=(p)=>fs.readFileSync(path.join(root,p),"utf8"); const parse=(p)=>JSON.parse(read(p)); const sha256=(v)=>crypto.createHash("sha256").update(v).digest("hex");',
    "sha-helper");
  desired = replaceOnce(desired,
    'const expectedFalse=new Set(',
    'const PART1_CH05_CONTINGENCY_CHOICE_AUTHORITY={chapter_id:"CH05",event_id:"EV_CH05_ENTRY",choice_id:"ch05_contingency_entry",label:"꺼진 판독기 옆 정비 덕트로 몸을 밀어 넣는다",preview:"배지 판독을 포기하고 정비 덕트로 몸을 밀어 넣는다. 부상 +12, 소리 +8, 오염 +8, 경로 부담 +3이 남는다.",computed_time:1,current_projection_sha256:"46207214010161b0089a76f19cac6a8dc363bae3fe0a63f998d0082cc8de7216",prior_projection_sha256:"39791815c5e7191100ab68dea1bd7b72d9f72cb1f462242c48753c3e8a229f50"};\nconst expectedFalse=new Set(',
    "contingency-authority");
  desired = replaceOnce(desired,
    'function time(e,x){if(e.event_type==="outcome")return 0;const t=String(e.event_type).toLowerCase();const loot=[...(x.effects??[]),...(e.on_complete_effects??[])].some(y=>y.op==="grant_loot_table");return loot||/loot|search|scavenge/u.test(t)?2:1;}\n',
    'function time(e,x){if(e.event_type==="outcome")return 0;const t=String(e.event_type).toLowerCase();const loot=[...(x.effects??[]),...(e.on_complete_effects??[])].some(y=>y.op==="grant_loot_table");return loot||/loot|search|scavenge/u.test(t)?2:1;}\nfunction choiceProjection(rows){return rows.map(row=>{const{chapter,event,...choice}=row;return[chapter,event.event_id,choice];});}\nfunction distribution(rows){return{choices:rows.length,outcomes:rows.filter(x=>x.event.event_type==="outcome").length,actionable:rows.filter(x=>x.event.event_type!=="outcome").length,time1:rows.filter(x=>x.event.event_type!=="outcome"&&time(x.event,x)===1).length,time2:rows.filter(x=>x.event.event_type!=="outcome"&&time(x.event,x)===2).length};}\n',
    "projection-helpers");
  const oldAudit = 'function audit(src=source,run=runtime){const f=[];const s=choices(src),r=choices(Object.fromEntries(["CH01","CH02","CH03","CH04","CH05"].map(id=>[id,run.chapters[id]]))); if(s.length!==539)f.push(`choice_count:${s.length}`);const out=s.filter(x=>x.event.event_type==="outcome"),act=s.filter(x=>x.event.event_type!=="outcome");if(out.length!==211||out.some(x=>String(x.preview??"").trim()!==""))f.push("outcome_preview_contract");if(out.some(x=>time(x.event,x)!==0))f.push("outcome_time_contract");if(act.length!==328||act.filter(x=>time(x.event,x)===1).length!==264||act.filter(x=>time(x.event,x)===2).length!==64)f.push("actionable_time_distribution");for(const [id,p] of Object.entries(repaired)){const a=s.find(x=>x.choice_id===id),b=r.find(x=>x.choice_id===id);if(a?.preview!==p)f.push(`source_preview:${id}`);if(b?.preview!==p)f.push(`runtime_preview:${id}`);}if(expectedFalse.size!==16)f.push("false_claim_count");const exceptions=protectedManifest.choices.filter(x=>x.status==="accepted_truth_repair_exception");if(exceptions.length!==4)f.push(`protected_exception_count:${exceptions.length}`);if(!read("apps/part1/src/store/gameStore.ts").includes("version: 6"))f.push("persist_v6_missing");if(!read("apps/part1/src/store/gameStore.ts").includes("safehouseRestBudgets"))f.push("rest_budget_missing");if(!read("apps/part1/src/screens/SafehouseScreen.tsx").includes("이 챕터 휴식:"))f.push("rest_ui_missing");return f;}';
  const newAudit = 'function audit(src=source,run=runtime){const f=[];const s=choices(src),r=choices(Object.fromEntries(["CH01","CH02","CH03","CH04","CH05"].map(id=>[id,run.chapters[id]])));if(s.length!==540)f.push(`choice_count:${s.length}`);const out=s.filter(x=>x.event.event_type==="outcome"),act=s.filter(x=>x.event.event_type!=="outcome");if(out.length!==211||out.some(x=>String(x.preview??"").trim()!==""))f.push("outcome_preview_contract");if(out.some(x=>time(x.event,x)!==0))f.push("outcome_time_contract");if(act.length!==329||act.filter(x=>time(x.event,x)===1).length!==265||act.filter(x=>time(x.event,x)===2).length!==64)f.push("actionable_time_distribution");if(JSON.stringify(choiceProjection(s))!==JSON.stringify(choiceProjection(r)))f.push("source_runtime_choice_projection");if(sha256(JSON.stringify(choiceProjection(s)))!==PART1_CH05_CONTINGENCY_CHOICE_AUTHORITY.current_projection_sha256)f.push("current_choice_projection_hash");const added=s.filter(x=>x.chapter===PART1_CH05_CONTINGENCY_CHOICE_AUTHORITY.chapter_id&&x.event.event_id===PART1_CH05_CONTINGENCY_CHOICE_AUTHORITY.event_id&&x.choice_id===PART1_CH05_CONTINGENCY_CHOICE_AUTHORITY.choice_id);const tuple=added.length===1?{chapter_id:added[0].chapter,event_id:added[0].event.event_id,choice_id:added[0].choice_id,label:added[0].label,preview:added[0].preview,computed_time:time(added[0].event,added[0])}:null;const{current_projection_sha256:_current,prior_projection_sha256:_prior,...expectedTuple}=PART1_CH05_CONTINGENCY_CHOICE_AUTHORITY;if(JSON.stringify(tuple)!==JSON.stringify(expectedTuple))f.push("contingency_choice_tuple");const retro=structuredClone(src),retroEvent=retro.CH05.events.find(e=>e.event_id===PART1_CH05_CONTINGENCY_CHOICE_AUTHORITY.event_id);if(retroEvent)retroEvent.choices=retroEvent.choices.filter(x=>x.choice_id!==PART1_CH05_CONTINGENCY_CHOICE_AUTHORITY.choice_id);const retroRows=choices(retro),retroDistribution=distribution(retroRows);if(JSON.stringify(retroDistribution)!==JSON.stringify({choices:539,outcomes:211,actionable:328,time1:264,time2:64}))f.push("prior_distribution_restore");if(sha256(JSON.stringify(choiceProjection(retroRows)))!==PART1_CH05_CONTINGENCY_CHOICE_AUTHORITY.prior_projection_sha256)f.push("prior_choice_projection_hash");for(const [id,p] of Object.entries(repaired)){const a=s.find(x=>x.choice_id===id),b=r.find(x=>x.choice_id===id);if(a?.preview!==p)f.push(`source_preview:${id}`);if(b?.preview!==p)f.push(`runtime_preview:${id}`);}let protectedMatches=0;for(const row of protectedManifest.choices??[]){const a=s.find(x=>x.chapter===row.chapter_id&&x.event.event_id===row.event_id&&x.choice_id===row.choice_id),b=r.find(x=>x.chapter===row.chapter_id&&x.event.event_id===row.event_id&&x.choice_id===row.choice_id);if(!a||sha256(Buffer.from(String(a.preview??""),"utf8"))!==row.accepted_preview_sha256)f.push(`protected_source_preview:${row.choice_id}`);else protectedMatches+=1;if(!b||sha256(Buffer.from(String(b.preview??""),"utf8"))!==row.accepted_preview_sha256)f.push(`protected_runtime_preview:${row.choice_id}`);}if(protectedMatches!==48)f.push(`protected_preview_count:${protectedMatches}`);if(expectedFalse.size!==16)f.push("false_claim_count");const exceptions=protectedManifest.choices.filter(x=>x.status==="accepted_truth_repair_exception");if(exceptions.length!==4)f.push(`protected_exception_count:${exceptions.length}`);if(!read("apps/part1/src/store/gameStore.ts").includes("version: 6"))f.push("persist_v6_missing");if(!read("apps/part1/src/store/gameStore.ts").includes("safehouseRestBudgets"))f.push("rest_budget_missing");if(!read("apps/part1/src/screens/SafehouseScreen.tsx").includes("이 챕터 휴식:"))f.push("rest_ui_missing");return f;}';
  desired = replaceOnce(desired, oldAudit, newAudit, "audit-authority");
  desired = replaceOnce(desired,
    'else if(mode==="--self-test-runtime-drift"){r=structuredClone(runtime);r.chapters.CH01.events.flatMap(e=>e.choices??[]).find(x=>x.choice_id==="ch01_cache_skip").preview="drift";expect="runtime_preview:ch01_cache_skip";}',
    'else if(mode==="--self-test-runtime-drift"){r=structuredClone(runtime);r.chapters.CH01.events.flatMap(e=>e.choices??[]).find(x=>x.choice_id==="ch01_cache_skip").preview="drift";expect="runtime_preview:ch01_cache_skip";}else if(mode==="--self-test-choice-count"){s=structuredClone(source);const e=s.CH05.events.find(e=>e.event_id===PART1_CH05_CONTINGENCY_CHOICE_AUTHORITY.event_id);e.choices.push(structuredClone(e.choices.find(x=>x.choice_id===PART1_CH05_CONTINGENCY_CHOICE_AUTHORITY.choice_id)));expect="choice_count:541";}',
    "choice-count-negative");
  desired = replaceOnce(desired,
    'events:370,choices:539,actionable:328,outcome_empty:211,false_claim_repairs:16,direct_truth_repairs:3,protected_unchanged:44,protected_exceptions:4',
    'events:370,choices:540,actionable:329,time1:265,time2:64,outcome_empty:211,false_claim_repairs:16,direct_truth_repairs:3,protected_preview_hashes:48,protected_unchanged:44,protected_exceptions:4,current_choice_projection_sha256:PART1_CH05_CONTINGENCY_CHOICE_AUTHORITY.current_projection_sha256,prior_choice_projection_sha256:PART1_CH05_CONTINGENCY_CHOICE_AUTHORITY.prior_projection_sha256',
    "report-authority");
}
const after = Buffer.from(desired);
const report = {
  schema: "donggrol.p1_choice_resource_authority_refresh_ops.v1",
  approval: "APR-P1-CHOICE-RESOURCE-AUTHORITY-RETRY-001",
  mode: SELF_TEST ? "self-test" : APPLY ? "apply" : "plan",
  status: SELF_TEST ? "self-test-passed" : APPLY ? "terminal-verified" : "planned",
  exact_write_allowlist: [TARGET],
  target: { absolute: TARGET, before_bytes: before.length, before_sha256: sha256(before), after_bytes: after.length, after_sha256: sha256(after), changed: !before.equals(after) },
  authority: {
    approved_tuple: expectedTuple,
    current_distribution: expectedCurrent,
    prior_distribution_restored_by_exact_tuple_removal: expectedPrior,
    current_choice_projection_sha256: "46207214010161b0089a76f19cac6a8dc363bae3fe0a63f998d0082cc8de7216",
    prior_choice_projection_sha256: "39791815c5e7191100ab68dea1bd7b72d9f72cb1f462242c48753c3e8a229f50",
    source_runtime_choice_parity: true,
    protected_preview_hashes_matched: protectedPreviewMatches,
  },
  required_apply_flags: ["--apply", CONFIRM_FLAG],
  forbidden_writes: ["content", "runtime pack", "package.json", "apps", "P2-P4", "SDD"],
  writes_performed: false,
  package_contract_verified: false,
  new_negative_fixture_verified: false,
  recovery: null,
};

if (APPLY) {
  if (!CONFIRM) throw new Error("missing_confirmation");
  const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = path.join(BACKUP_ROOT, attemptId);
  if (existsSync(backupDir)) throw new Error(`backup_exists:${backupDir}`);
  const backupPath = path.join(backupDir, "files", TARGET_RELATIVE);
  mkdirSync(path.dirname(backupPath), { recursive: true });
  copyFileSync(TARGET, backupPath);
  if (!readFileSync(backupPath).equals(before)) throw new Error("backup_readback_mismatch");
  const manifestBody = Buffer.from(`${JSON.stringify({
    schema: "donggrol.p1_choice_resource_authority_refresh_backup.v1",
    attempt_id: attemptId,
    created_at_utc: new Date().toISOString(),
    exact_write_allowlist: [TARGET],
    target: { absolute: TARGET, backup: backupPath, bytes: before.length, sha256: sha256(before) },
    authority: report.authority,
  }, null, 2)}\n`);
  const manifestPath = path.join(backupDir, "prechange-manifest.json");
  writeFileSync(manifestPath, manifestBody);
  if (!readFileSync(manifestPath).equals(manifestBody)) throw new Error("manifest_readback_mismatch");
  if (!before.equals(after)) writeFileSync(TARGET, after);
  if (!readFileSync(TARGET).equals(after)) throw new Error("target_readback_mismatch");

  const packageGate = spawnSync("cmd.exe", ["/d", "/c", "npm", "run", "qa:part1:choice-resource-repeat-safety"], { cwd: ROOT, encoding: "utf8", maxBuffer: 20_000_000 });
  if (packageGate.status !== 0) throw new Error(`package_contract_failed:${packageGate.error?.message || packageGate.stderr || packageGate.stdout || `status=${packageGate.status}`}`);
  const newNegative = spawnSync(process.execPath, [TARGET, "--self-test-choice-count"], { cwd: ROOT, encoding: "utf8", maxBuffer: 5_000_000 });
  if (newNegative.status !== 0 || !newNegative.stdout.includes("PASS negative=--self-test-choice-count")) throw new Error(`new_negative_fixture_failed:${newNegative.stderr || newNegative.stdout}`);
  report.writes_performed = !before.equals(after);
  report.package_contract_verified = true;
  report.new_negative_fixture_verified = true;
  report.recovery = { attempt_id: attemptId, backup_dir: backupDir, prechange_manifest_sha256: sha256(manifestBody) };
  writeFileSync(path.join(backupDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`);
}

console.log(JSON.stringify(report, null, 2));
