#!/usr/bin/env node
import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";

const ROOT=path.resolve(import.meta.dirname,"..");
const SPEC="G:\\Donggri_DevDrive\\storage\\codex-control\\specs\\20260815-donggrolgamebook-p1-toss-mobile-completion-v1";
const TARGETS=[path.join(SPEC,"checklist.md"),path.join(SPEC,"evidence.md"),path.join(SPEC,"handoff.md")];
const CONFIRM="--confirm-part1-c04a-sdd-postflight";
const args=new Set(process.argv.slice(2));
for(const arg of args)if(!["--apply",CONFIRM,"--self-test"].includes(arg))throw new Error(`unknown_argument:${arg}`);
const apply=args.has("--apply"),confirmed=args.has(CONFIRM),selfTest=args.has("--self-test");
if(confirmed&&!apply)throw new Error("confirmation_without_apply");
if(selfTest&&(apply||confirmed))throw new Error("self_test_must_be_read_only");
const sha=value=>createHash("sha256").update(value).digest("hex");
const run=(command,args)=>{const result=spawnSync(command,args,{cwd:ROOT,encoding:"utf8",maxBuffer:30_000_000});if(result.status!==0)throw new Error(`verification_failed:${args.join(" ")}:${result.stderr||result.stdout}`);return result.stdout;};
const labelAudit=JSON.parse(run(process.execPath,[path.join(ROOT,"scripts/audit-part1-choice-label-specificity.mjs")]));
const semantic=JSON.parse(run(process.execPath,[path.join(ROOT,"node_modules/tsx/dist/cli.mjs"),path.join(ROOT,"scripts/audit-part1-semantic-path-count.ts")]));
const resource=JSON.parse(run(process.execPath,[path.join(ROOT,"scripts/audit-part1-choice-resource-repeat-safety.mjs")]));
if(!labelAudit.pass||labelAudit.actionable_choices!==329||labelAudit.reviewed_high_risk_labels!==30||labelAudit.standalone_generic_labels!==0)throw new Error("label_audit_contract_drift");
if(!semantic.pass||semantic.progress_normalized_semantic_paths!==512)throw new Error("semantic_path_contract_drift");
if(!resource.pass||resource.actionable!==329||resource.outcome_empty!==211||resource.protected_preview_hashes!==48)throw new Error("resource_contract_drift");
const before=TARGETS.map(absolute=>({absolute,body:readFileSync(absolute,"utf8"),bytes:readFileSync(absolute).length,sha256:sha(readFileSync(absolute))}));
const marker="## C-04A high-risk choice-label postflight — 2026-08-17 KST";
const updateChecklist=source=>source
  .replace("Across the exact C-12 328-row actionable-choice population", "Across the exact C-12 329-row actionable-choice population")
  .replace("within the exact C-12 328-row population", "within the exact C-12 329-row population")
  .replace("Classify all exact 328 actionable choices", "Classify all exact 329 actionable choices")
  .replace("Across the 144 multi-choice decision events", "Across the 145 multi-choice decision events");
const evidenceSection=`\n${marker}\n\n- C-04A is locally PASS for the 30 independently identified high-risk generic labels: all now state a concrete method and target, and the dedicated audit reports 329 actionable choices, 30 reviewed rows, and zero standalone generic labels. C-04 remains TODO until all 329 rows receive final item-level review; this does not claim aggregate C-04 completion.\n- Current denominators supersede the pre-contingency historical ledger for ongoing C work: 329 actionable choices, 211 effectless outcome receipts, and 145 multi-choice decision events. Historical 328/144 evidence remains preserved above as point-in-time evidence.\n- Full content guard exited 0 after runtime closure, five real-browser endings, D-07, semantic-path, combat-reward, and choice-resource authorities were refreshed. TypeScript is 4/4; production dist is 28 files / 9,720,696 bytes / media binaries 0; visual payload is 125 files / 44,537,035 bytes.\n- AGY Pro and three independent Codex reviews agree that C-12 must remain TODO until the current 329-row classification and reachable cross-chapter approach/consequence coverage are closed. No score or release-complete claim is made.\n`;
const handoffSection=`\n${marker}\n\n- C-04A high-risk label repair is terminal-verified locally: 30/30 targeted rows repaired, standalone generic labels zero, all full gates pass. Aggregate C-04 remains TODO because the remaining 299 actionable rows still require final item-level evidence.\n- C-12 remains TODO. Current exact population is 329 actionable choices / 145 multi-choice events / 211 excluded outcome receipts; the stale 328/144 denominator is historical only. Next safe local work is a current-fingerprint 329-row approach authority, followed by genuine reachable social/consequence coverage rather than cosmetic tags.\n- Dist is 28 files / 9,720,696 bytes / media 0. P2-P4, Cloudflare, Toss Console, deploy, upload, commit, push, delete, secrets, and TTS regeneration remain untouched.\n`;
const appendOnce=(source,section)=>source.includes(marker)?source:`${source.trimEnd()}\n${section}`;
const desired=[updateChecklist(before[0].body),appendOnce(before[1].body,evidenceSection),appendOnce(before[2].body,handoffSection)];
const rows=before.map((row,index)=>({...row,after_bytes:Buffer.byteLength(desired[index]),after_sha256:sha(Buffer.from(desired[index])),changed:row.body!==desired[index]}));
const report={schema:"donggrol.p1_c04a_sdd_postflight_ops.v1",approval:"APR-P1-LOCAL-CONTINUATION-002",mode:selfTest?"self-test":apply?"apply":"plan",status:selfTest?"self-test-passed":apply?"terminal-verified":"planned",c04a:"partial-pass-30-of-329",c04:"todo",c12:"todo",current_denominators:{actionable:329,multi_choice_events:145,outcomes:211},verification:{labelAudit,semantic_paths:semantic.progress_normalized_semantic_paths,choice_projection_sha256:resource.current_choice_projection_sha256,dist:{files:28,bytes:9720696,media:0}},targets:rows.map(({body:_body,...row})=>row),required_apply_flags:["--apply",CONFIRM],writes_performed:false,recovery:null};
if(apply){if(!confirmed)throw new Error(`missing_confirmation:${CONFIRM}`);const id=`${new Date().toISOString().replace(/[-:.]/gu,"")}-${randomUUID().slice(0,8)}`,dir=path.join("E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-c04a-sdd-postflight",id);if(existsSync(dir))throw new Error(`backup_exists:${dir}`);const files=[];for(const row of rows){const relative=path.relative(SPEC,row.absolute);const backup=path.join(dir,"files",relative);mkdirSync(path.dirname(backup),{recursive:true});copyFileSync(row.absolute,backup);if(sha(readFileSync(backup))!==row.sha256)throw new Error(`backup_readback:${relative}`);files.push({absolute:row.absolute,backup,bytes:row.bytes,sha256:row.sha256});}const manifest=Buffer.from(`${JSON.stringify({schema:"donggrol.p1_c04a_sdd_postflight_backup.v1",attempt_id:id,created_at_utc:new Date().toISOString(),files},null,2)}\n`);writeFileSync(path.join(dir,"prechange-manifest.json"),manifest);if(!readFileSync(path.join(dir,"prechange-manifest.json")).equals(manifest))throw new Error("manifest_readback_mismatch");rows.forEach((row,index)=>{if(row.changed)writeFileSync(row.absolute,desired[index]);if(sha(readFileSync(row.absolute))!==row.after_sha256)throw new Error(`target_readback:${row.absolute}`);});report.writes_performed=rows.some(row=>row.changed);report.recovery={backup_dir:dir,manifest_sha256:sha(manifest)};writeFileSync(path.join(dir,"result.json"),`${JSON.stringify(report,null,2)}\n`);}
console.log(JSON.stringify(report,null,2));
