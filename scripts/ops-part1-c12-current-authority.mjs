#!/usr/bin/env node
import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { p2p4Fingerprint } from "./part1-combat-reward-authority-lib.mjs";

const ROOT=path.resolve(import.meta.dirname,"..");
const args=new Set(process.argv.slice(2));
const CONFIRM="--confirm-part1-c12-current-authority";
for(const arg of args)if(!["--apply",CONFIRM,"--self-test"].includes(arg))throw new Error(`unknown_argument:${arg}`);
const apply=args.has("--apply"),confirmed=args.has(CONFIRM),selfTest=args.has("--self-test");
if(confirmed&&!apply)throw new Error("confirmation_without_apply");
if(selfTest&&(apply||confirmed))throw new Error("self_test_must_be_read_only");

const BACKUP_ROOT="E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-18\\p1-c12-current-authority";
const OLD_REVIEW="G:\\Donggri_DevDrive\\storage\\codex-control\\reports\\DonggrolGameBook\\2026-08-15\\p1-quality-ledgers\\reviews\\reviewer-c-approaches.json";
const AUTH_REL="docs/ops/PART1_C12_CURRENT_APPROACH_AUTHORITY.json";
const AUDIT_REL="scripts/audit-part1-c12-current-approach-authority.mjs";
const PACKAGE_REL="package.json";
const EXPECTED_P2P4="5849e5e4322afaec9463801a05acfd24c9272f33aed82212a7a28459111c621c";
const sha=value=>createHash("sha256").update(value).digest("hex");
const stable=value=>Array.isArray(value)?value.map(stable):value&&typeof value==="object"?Object.fromEntries(Object.keys(value).sort().map(key=>[key,stable(value[key])])):value;
const stableJson=value=>JSON.stringify(stable(value));
const parse=relative=>JSON.parse(readFileSync(path.join(ROOT,relative),"utf8"));

const PRIMARY_OVERRIDES={
  ch01_writer_safe_loot:"social",ch01_signal_keep_broadcast:"social",ch01_signal_force:"information",ch01_escape_fast:"force",ch01_scavenge_skip:"information",ch01_locker_writer_skip:"information",ch01_escape_skip:"information",
  ch02_waterlock_storage:"information",ch02_backalley_exit:"stealth",ch02_market_loop_signal:"social",ch02_cold_crawl_exit:"information",ch02_ledger_skip:"force",
  ch03_blackout_skip:"stealth",ch03_showroom_pass:"stealth",ch03_showroom_route:"stealth",ch03_overrun_skip:"stealth",
  ch04_cold_locals:"social",ch04_vendor_skip:"resource",
  ch05_start:"resource",ch05_ara_first:"social",ch05_data_limited:"social",ch05_console_auto:"information",ch05_server_purge:"force",ch05_scan_skip:"resource",
  ch05_contingency_entry:"stealth"
};
const SECONDARY_OVERRIDES={
  ch01_writer_safe_loot:[],ch01_signal_keep_broadcast:["resource"],ch01_signal_force:["force"],ch01_escape_fast:["stealth"],ch01_scavenge_skip:["resource"],ch01_locker_writer_skip:[],ch01_escape_skip:[],
  ch02_waterlock_storage:["resource"],ch02_backalley_exit:["information"],ch02_market_loop_signal:["information"],ch02_cold_crawl_exit:[],ch02_ledger_skip:["information"],
  ch03_blackout_skip:["resource"],ch03_showroom_pass:["resource"],ch03_showroom_route:["information"],ch03_overrun_skip:["resource"],
  ch04_cold_locals:["resource"],ch04_rail_walk:["force"],ch04_vendor_skip:[],ch04_vendor_repair_trade:["social"],
  ch05_start:["information"],ch05_ara_first:["resource","force"],ch05_data_limited:["information"],ch05_console_auto:["force"],ch05_server_purge:["information"],ch05_scan_skip:["stealth"],ch05_relay_lock:["information"],
  ch05_contingency_entry:["force"]
};
const APPROACHES=["information","social","stealth","resource","force"];
const chapters={};
const sourceFiles=[];
for(let n=1;n<=5;n++){
  const relative=`private/content/data/chapters/ch${String(n).padStart(2,"0")}.json`,bytes=readFileSync(path.join(ROOT,relative));
  const chapter=JSON.parse(bytes);chapters[chapter.chapter_id]=chapter;sourceFiles.push({chapter_id:chapter.chapter_id,relative,bytes:bytes.length,sha256:sha(bytes)});
}
const runtime=parse("public/runtime-content/game-content-pack.json");
const old=JSON.parse(readFileSync(OLD_REVIEW,"utf8"));
const oldByKey=new Map(old.rows.map(row=>[row.row_key,row]));
const currentRows=[];const outcomeRows=[];const eventRows=[];
for(const chapter of Object.values(chapters))for(const event of chapter.events){
  const choices=event.choices??[];
  if(event.event_type!=="outcome"&&choices.length>1)eventRows.push({event_key:`${chapter.chapter_id}::${event.event_id}`,chapter_id:chapter.chapter_id,event_id:event.event_id,node_id:event.node_id??null,choice_count:choices.length});
  for(const choice of choices){
    const evidence={label:choice.label??"",preview:choice.preview??"",conditions:choice.conditions??[],effects:choice.effects??[],next_event_id:choice.next_event_id??null,intent_tags:choice.intent_tags??[]};
    const base={row_key:`${chapter.chapter_id}::${event.event_id}::${choice.choice_id}`,chapter_id:chapter.chapter_id,event_id:event.event_id,event_type:event.event_type,node_id:event.node_id??null,choice_id:choice.choice_id,evidence};
    (event.event_type==="outcome"?outcomeRows:currentRows).push(base);
  }
}
if(currentRows.length!==329||outcomeRows.length!==211||eventRows.length!==145)throw new Error(`population_drift:${currentRows.length}:${outcomeRows.length}:${eventRows.length}`);
const projection=currentRows.map(row=>({row_key:row.row_key,...row.evidence}));
const sourceProjectionSha=sha(stableJson(projection));
const currentKeySet=new Set(currentRows.map(row=>row.row_key));
const driftKeys=[];const addedKeys=[];
for(const row of currentRows){const historical=oldByKey.get(row.row_key);if(!historical){addedKeys.push(row.row_key);continue;}const oldEvidence={label:historical.evidence.label??"",preview:historical.evidence.preview??"",conditions:historical.evidence.conditions??[],effects:historical.evidence.effects??[],next_event_id:historical.evidence.next_event_id??null,intent_tags:historical.evidence.intent_tags??[]};if(stableJson(oldEvidence)!==stableJson(row.evidence))driftKeys.push(row.row_key);}
if(driftKeys.length!==69||addedKeys.length!==1||[...oldByKey.keys()].some(key=>!currentKeySet.has(key)))throw new Error(`historical_reconciliation_drift:${driftKeys.length}:${addedKeys.length}`);
const reviewedKeys=new Set([...driftKeys,...addedKeys]);
const classifiedRows=currentRows.map((row,index)=>{
  const historical=oldByKey.get(row.row_key);const primary=PRIMARY_OVERRIDES[row.choice_id]??historical?.primary_approach;
  if(!primary)throw new Error(`missing_classification:${row.row_key}`);
  const secondary=(SECONDARY_OVERRIDES[row.choice_id]??historical?.secondary_approaches??[]).filter(value=>value!==primary);
  return {...row,row_id:`CURRENT-ACTION-${String(index+1).padStart(3,"0")}`,primary_approach:primary,secondary_approaches:[...new Set(secondary)],review_status:reviewedKeys.has(row.row_key)?(historical?"current-three-reviewer-majority":"current-three-reviewer-add"):"historical-evidence-unchanged"};
});
const primaryCounts=Object.fromEntries(APPROACHES.map(value=>[value,classifiedRows.filter(row=>row.primary_approach===value).length]));
const chapterCounts=Object.fromEntries(Object.keys(chapters).map(chapterId=>[chapterId,{actionable_choices:classifiedRows.filter(row=>row.chapter_id===chapterId).length,primary_counts:Object.fromEntries(APPROACHES.map(value=>[value,classifiedRows.filter(row=>row.chapter_id===chapterId&&row.primary_approach===value).length])),multi_choice_events:eventRows.filter(row=>row.chapter_id===chapterId).length}]));
if(stableJson(primaryCounts)!==stableJson({information:84,social:26,stealth:52,resource:113,force:54}))throw new Error(`adjudicated_total_drift:${JSON.stringify(primaryCounts)}`);
const p2p4=p2p4Fingerprint(runtime);if(p2p4!==EXPECTED_P2P4)throw new Error(`p2_p4_fingerprint_drift:${p2p4}`);
const authority={
  schema:"donggrol.p1_c12_current_approach_authority.v1",status:"classification-current-c12-not-pass",generated_at_utc:"2026-08-18T05:30:00.000Z",c12_pass:false,
  authority:{historical_review_path:OLD_REVIEW.replaceAll("\\","/"),historical_review_sha256:sha(readFileSync(OLD_REVIEW)),current_source_files:sourceFiles,current_semantic_projection_sha256:sourceProjectionSha,current_choice_resource_projection_sha256:"f7f6f7c69f02b7b1778b43a38269581e89460d1e0173862406593775a767c7bb",p2_p4_runtime_fingerprint_sha256:p2p4},
  method:{denominator:329,excluded_outcome_choices:211,excluded_outcome_digest_sha256:sha(stableJson(outcomeRows.map(row=>({row_key:row.row_key,...row.evidence})))),primary_contract:"exactly one of information|social|stealth|resource|force",secondary_contract:"zero to three evidence-backed approaches",decision_event_denominator:145,principle:"method and player action outrank outcome flavor; label, preview, conditions, effects, next state, and intent tags are reviewed together"},
  reconciliation:{historical_rows:328,evidence_unchanged_rows:259,current_drift_rows:69,added_rows:1,removed_rows:0,primary_reclassifications:24,reviewed_row_count:70,reviewers:[{id:"CODEX-A",reported_totals:{information:82,social:25,stealth:53,resource:114,force:55}},{id:"CODEX-B",reported_totals:{information:88,social:23,stealth:49,resource:115,force:54}},{id:"CODEX-C",reported_totals:{information:85,social:26,stealth:51,resource:113,force:54}}],adjudication:"row-level two-of-three primary majority; disputed optional secondary claims are conservatively omitted",adjudicated_primary_counts:primaryCounts},
  validation:{row_count:classifiedRows.length,unique_row_keys:new Set(classifiedRows.map(row=>row.row_key)).size,decision_event_count:eventRows.length,primary_counts:primaryCounts,chapter_counts:chapterCounts},
  remaining_gates:["every chapter and approach needs at least three reachable witnesses across at least two nodes","every chapter and approach needs at least one later state, relationship, resource, or route consequence","current browser coverage and paired-control causality must be captured","C04 remaining 299 labels require item-level evidence"],
  rows:classifiedRows
};

const auditSource=`#!/usr/bin/env node\nimport{createHash}from\"node:crypto\";import{readFileSync}from\"node:fs\";import path from\"node:path\";import{p2p4Fingerprint}from\"./part1-combat-reward-authority-lib.mjs\";const ROOT=path.resolve(import.meta.dirname,\"..\"),A=[\"information\",\"social\",\"stealth\",\"resource\",\"force\"],sha=v=>createHash(\"sha256\").update(v).digest(\"hex\"),stable=v=>Array.isArray(v)?v.map(stable):v&&typeof v===\"object\"?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v,sj=v=>JSON.stringify(stable(v)),parse=p=>JSON.parse(readFileSync(path.join(ROOT,p),\"utf8\"));let authority=parse(\"docs/ops/PART1_C12_CURRENT_APPROACH_AUTHORITY.json\");const fixture=process.argv[2]??null;if(fixture===\"--self-test-stale-denominator\")authority.method.denominator=328;else if(fixture===\"--self-test-missing-row\")authority.rows.pop();else if(fixture===\"--self-test-invalid-primary\")authority.rows[0].primary_approach=\"magic\";else if(fixture===\"--self-test-source-drift\")authority.authority.current_semantic_projection_sha256=\"0\".repeat(64);else if(fixture===\"--self-test-duplicate-row\")authority.rows.push(structuredClone(authority.rows[0]));else if(fixture)throw new Error(\`unknown_fixture:\${fixture}\`);const failures=[];const source=[],outcomes=[],events=[];for(let n=1;n<=5;n++){const c=parse(\`private/content/data/chapters/ch\${String(n).padStart(2,\"0\")}.json\`);for(const e of c.events){if(e.event_type!==\"outcome\"&&(e.choices??[]).length>1)events.push(\`\${c.chapter_id}::\${e.event_id}\`);for(const x of e.choices??[]){const row={row_key:\`\${c.chapter_id}::\${e.event_id}::\${x.choice_id}\`,label:x.label??\"\",preview:x.preview??\"\",conditions:x.conditions??[],effects:x.effects??[],next_event_id:x.next_event_id??null,intent_tags:x.intent_tags??[]};(e.event_type===\"outcome\"?outcomes:source).push(row)}}}if(authority.method.denominator!==329)failures.push(\"denominator\");if(authority.method.decision_event_denominator!==145||events.length!==145)failures.push(\"decision_event_denominator\");if(source.length!==329||authority.rows.length!==329)failures.push(\"row_count\");const keys=authority.rows.map(r=>r.row_key);if(new Set(keys).size!==329)failures.push(\"duplicate_or_missing_row\");if(keys.length!==source.length||keys.some((k,i)=>k!==source[i].row_key))failures.push(\"row_order_or_key\");if(authority.rows.some(r=>!A.includes(r.primary_approach)))failures.push(\"invalid_primary\");if(authority.rows.some(r=>!Array.isArray(r.secondary_approaches)||r.secondary_approaches.length>3||new Set(r.secondary_approaches).size!==r.secondary_approaches.length||r.secondary_approaches.some(v=>!A.includes(v)||v===r.primary_approach)))failures.push(\"invalid_secondary\");if(sha(sj(source))!==authority.authority.current_semantic_projection_sha256)failures.push(\"source_projection_hash\");for(let i=0;i<Math.min(source.length,authority.rows.length);i++){const r=authority.rows[i],s=source[i];for(const k of[\"label\",\"preview\",\"conditions\",\"effects\",\"next_event_id\",\"intent_tags\"])if(sj(r.evidence?.[k])!==sj(s[k])){failures.push(\`evidence_drift:\${r.row_key}:\${k}\`);break}}if(authority.method.excluded_outcome_choices!==211||outcomes.length!==211||sha(sj(outcomes))!==authority.method.excluded_outcome_digest_sha256)failures.push(\"outcome_exclusion\");const runtime=parse(\"public/runtime-content/game-content-pack.json\"),runtimeProjection=[];for(const id of[\"CH01\",\"CH02\",\"CH03\",\"CH04\",\"CH05\"])for(const e of runtime.chapters[id].events)if(e.event_type!==\"outcome\")for(const x of e.choices??[])runtimeProjection.push({row_key:\`\${id}::\${e.event_id}::\${x.choice_id}\`,label:x.label??\"\",preview:x.preview??\"\",conditions:x.conditions??[],effects:x.effects??[],next_event_id:x.next_event_id??null,intent_tags:x.intent_tags??[]});if(sj(runtimeProjection)!==sj(source))failures.push(\"runtime_projection\");if(p2p4Fingerprint(runtime)!==authority.authority.p2_p4_runtime_fingerprint_sha256)failures.push(\"p2_p4_fingerprint\");const counts=Object.fromEntries(A.map(a=>[a,authority.rows.filter(r=>r.primary_approach===a).length]));if(sj(counts)!==sj(authority.validation.primary_counts))failures.push(\"primary_totals\");if(authority.c12_pass!==false||authority.remaining_gates.length<3)failures.push(\"premature_c12_pass\");const expected={\"--self-test-stale-denominator\":\"denominator\",\"--self-test-missing-row\":\"row_count\",\"--self-test-invalid-primary\":\"invalid_primary\",\"--self-test-source-drift\":\"source_projection_hash\",\"--self-test-duplicate-row\":\"row_count\"}[fixture];if(expected){if(!failures.includes(expected))throw new Error(\`negative_not_rejected:\${expected}:\${failures}\`);console.log(\`[P1 C12 current authority] PASS negative=\${fixture}\`)}else{console.log(JSON.stringify({schema:\"donggrol.p1_c12_current_approach_audit.v1\",pass:failures.length===0,actionable_choices:source.length,multi_choice_events:events.length,outcomes_excluded:outcomes.length,primary_counts:counts,c12_pass:false,failures},null,2));if(failures.length)process.exitCode=1}\n`;
const authorityBytes=Buffer.from(`${JSON.stringify(authority,null,2)}\n`),auditBytes=Buffer.from(auditSource);
const pkgPath=path.join(ROOT,PACKAGE_REL),pkgBefore=readFileSync(pkgPath);let pkg=pkgBefore.toString("utf8");
if(!pkg.includes('"qa:part1:c12-current-approach-authority"')){const anchor='    "qa:part1:choice-label-specificity":';const index=pkg.indexOf(anchor);if(index<0)throw new Error("package_script_anchor_missing");pkg=pkg.slice(0,index)+'    "qa:part1:c12-current-approach-authority": "node scripts/audit-part1-c12-current-approach-authority.mjs && node scripts/audit-part1-c12-current-approach-authority.mjs --self-test-stale-denominator && node scripts/audit-part1-c12-current-approach-authority.mjs --self-test-missing-row && node scripts/audit-part1-c12-current-approach-authority.mjs --self-test-invalid-primary && node scripts/audit-part1-c12-current-approach-authority.mjs --self-test-source-drift && node scripts/audit-part1-c12-current-approach-authority.mjs --self-test-duplicate-row",\n'+pkg.slice(index);}
if(!pkg.includes("npm run qa:part1:c12-current-approach-authority")){const anchor="npm run qa:part1:choice-label-specificity &&";if(!pkg.includes(anchor))throw new Error("content_guard_anchor_missing");pkg=pkg.replace(anchor,"npm run qa:part1:choice-label-specificity && npm run qa:part1:c12-current-approach-authority &&");}
const desired=new Map([[AUTH_REL,authorityBytes],[AUDIT_REL,auditBytes],[PACKAGE_REL,Buffer.from(pkg)]]);
const changes=[...desired].map(([relative,after])=>{const absolute=path.join(ROOT,relative),exists=existsSync(absolute),before=exists?readFileSync(absolute):Buffer.alloc(0);return{relative,absolute,exists,before,after,changed:!before.equals(after),before_sha256:exists?sha(before):null,after_sha256:sha(after)}});
if(selfTest){if(changes.filter(x=>x.changed).length<2)throw new Error("self_test_expected_material_plan");}
const report={schema:"donggrol.p1_c12_current_authority_ops.v1",approval:"APR-P1-C12-CURRENT-AUTHORITY-001",mode:selfTest?"self-test":apply?"apply":"plan",status:selfTest?"self-test-passed":changes.some(x=>x.changed)?(apply?"committed-preverification":"planned"):"already-applied-no-write",population:{actionable:329,outcomes:211,multi_choice_events:145,unchanged:259,drift:69,added:1},primary_counts:primaryCounts,c12_pass:false,source_projection_sha256:sourceProjectionSha,required_apply_flags:["--apply",CONFIRM],files:changes.map(({before,after,...x})=>x),writes_performed:false,recovery:null};
if(apply){if(!confirmed)throw new Error(`missing_confirmation:${CONFIRM}`);const changed=changes.filter(x=>x.changed);if(changed.length){const id=`${new Date().toISOString().replace(/[-:.]/gu,"")}-${randomUUID().slice(0,8)}`,dir=path.join(BACKUP_ROOT,id);if(existsSync(dir))throw new Error(`backup_exists:${dir}`);mkdirSync(path.join(dir,"files"),{recursive:true});const manifestRows=[];for(const item of changed){if(item.exists){const backup=path.join(dir,"files",item.relative);mkdirSync(path.dirname(backup),{recursive:true});copyFileSync(item.absolute,backup);if(!readFileSync(backup).equals(item.before))throw new Error(`backup_readback_mismatch:${item.relative}`);}manifestRows.push({relative:item.relative,absolute:item.absolute,existed:item.exists,bytes:item.before.length,sha256:item.exists?sha(item.before):null});}const manifest=Buffer.from(`${JSON.stringify({schema:"donggrol.p1_c12_current_authority_backup.v1",attempt_id:id,created_at_utc:new Date().toISOString(),files:manifestRows},null,2)}\n`);writeFileSync(path.join(dir,"prechange-manifest.json"),manifest);if(!readFileSync(path.join(dir,"prechange-manifest.json")).equals(manifest))throw new Error("manifest_readback_mismatch");for(const item of changed){mkdirSync(path.dirname(item.absolute),{recursive:true});writeFileSync(item.absolute,item.after);if(!readFileSync(item.absolute).equals(item.after))throw new Error(`target_readback_mismatch:${item.relative}`);}const gate=spawnSync("cmd.exe",["/d","/c","npm","run","qa:part1:c12-current-approach-authority"],{cwd:ROOT,encoding:"utf8",maxBuffer:40_000_000});report.writes_performed=true;report.recovery={backup_dir:dir,manifest_sha256:sha(manifest)};report.focused_gate={exit_code:gate.status,stdout:gate.stdout,stderr:gate.stderr};report.status=gate.status===0?"terminal-verified-classification-only":"failed-closed-committed";writeFileSync(path.join(dir,"result.json"),`${JSON.stringify(report,null,2)}\n`);if(gate.status!==0)throw new Error(`focused_gate_failed:${gate.stderr||gate.stdout}`);}}
console.log(JSON.stringify(report,null,2));
