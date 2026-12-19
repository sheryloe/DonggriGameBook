#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT=path.resolve(import.meta.dirname,"..");
const TARGET="scripts/test-part1-encounter-choice-copy.mjs";
const BACKUP_ROOT="E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-encounter-copy-authority-refresh-002";
const CONFIRM="--confirm-part1-encounter-copy-authority-refresh-002";
const args=new Set(process.argv.slice(2));for(const arg of args)if(!new Set(["--apply",CONFIRM,"--self-test"]).has(arg))throw new Error(`unknown_argument:${arg}`);
const apply=args.has("--apply"),confirmed=args.has(CONFIRM),selfTest=args.has("--self-test");if(confirmed&&!apply)throw new Error("confirmation_without_apply");if(selfTest&&(apply||confirmed))throw new Error("self_test_must_be_read_only");
const sha=(value)=>crypto.createHash("sha256").update(value).digest("hex"),projectionSha=(value)=>sha(Buffer.from(JSON.stringify(value))),json=(value)=>Buffer.from(`${JSON.stringify(value,null,2)}\n`),abs=(relative)=>path.join(ROOT,relative),read=(relative)=>fs.readFileSync(abs(relative));
const sourceText=read(TARGET).toString("utf8");
function extractMap(name,nextName){const start=sourceText.indexOf(`const ${name} =`),end=sourceText.indexOf(`const ${nextName} =`,start);if(start<0||end<0)throw new Error(`map_anchor_missing:${name}`);const body=sourceText.slice(start,end).replace(`const ${name} =`,"return").trim().replace(/;$/u,"");return Function(body)();}
const p0=extractMap("APPROVED_P0_TEXT","APPROVED_MOVEMENT_TEXT");
const movement=extractMap("APPROVED_MOVEMENT_TEXT","APPROVED_QUEST_RESOLUTION_EFFECTS");
const chapters=[],runtime=JSON.parse(read("public/runtime-content/game-content-pack.json").toString("utf8"));
for(const id of ["CH01","CH02","CH03","CH04","CH05"]){const chapter=JSON.parse(read(`private/content/data/chapters/${id.toLowerCase()}.json`).toString("utf8"));chapters.push(chapter);if(JSON.stringify(runtime.chapters[id].events)!==JSON.stringify(chapter.events))throw new Error(`source_runtime_event_drift:${id}`);}
const noncombat=[],dialogue=[];
for(const chapter of chapters)for(const event of chapter.events??[]){const guarded=structuredClone(event.text);if(movement.has(event.event_id)){const [before,after]=movement.get(event.event_id);if(guarded?.body?.[0]!==after)throw new Error(`movement_text_drift:${event.event_id}`);guarded.body[0]=before;}for(const block of guarded?.scene_blocks??[])if(p0.has(block.block_id)){if(JSON.stringify(block.lines)!==JSON.stringify(p0.get(block.block_id)))throw new Error(`p0_text_drift:${block.block_id}`);block.lines=["<approved-p0-copy>"];}dialogue.push([chapter.chapter_id,event.event_id,guarded]);for(const choice of event.choices??[])if(!event.combat)noncombat.push([chapter.chapter_id,event.event_id,choice.choice_id,choice.preview]);}
if(noncombat.length!==486||dialogue.length!==370)throw new Error(`projection_count_drift:${noncombat.length}:${dialogue.length}`);
const oldPreview="e8ada60ab0b72849eeed33bc53096dbb7dd2bad64c0f8a8dfd9310f7c3eaec9e",newPreview=projectionSha(noncombat),oldDialogue="4f7cfd9fd3c3fc416527ae827835d0b2ceeb4a447a5e53832bf9b81eb07f4c8b",newDialogue=projectionSha(dialogue);
function replaceCount(text,before,after,count,label){const observed=text.split(before).length-1;if(observed!==count)throw new Error(`anchor_count:${label}:${observed}`);return text.split(before).join(after);}
let desired=replaceCount(sourceText,oldPreview,newPreview,2,"noncombat_preview");desired=replaceCount(desired,oldDialogue,newDialogue,1,"dialogue");
const before=read(TARGET),after=Buffer.from(desired),changed=!before.equals(after);
const report={schema:"donggrol.p1_encounter_copy_authority_refresh_002_ops.v1",approval:"APR-P1-ENCOUNTER-COPY-AUTHORITY-REFRESH-002",mode:selfTest?"self-test":apply?"apply":"plan",status:selfTest?"self-test-passed":changed?(apply?"committed-preverification":"planned"):"already-applied-no-write",projection:{noncombat_choices:noncombat.length,old_noncombat_sha256:oldPreview,new_noncombat_sha256:newPreview,dialogue_events:dialogue.length,old_dialogue_sha256:oldDialogue,new_dialogue_sha256:newDialogue},source_runtime_event_parity:5,target:{relative:TARGET,before_bytes:before.length,before_sha256:sha(before),after_bytes:after.length,after_sha256:sha(after)},required_apply_flags:["--apply",CONFIRM],writes_performed:false,recovery:null};
if(apply){if(!confirmed)throw new Error(`missing_confirmation:${CONFIRM}`);if(changed){const id=`${new Date().toISOString().replace(/[-:.]/gu,"")}-${crypto.randomUUID().slice(0,8)}`,dir=path.join(BACKUP_ROOT,id),backup=path.join(dir,"files",TARGET);fs.mkdirSync(path.dirname(backup),{recursive:true});fs.copyFileSync(abs(TARGET),backup);if(!fs.readFileSync(backup).equals(before))throw new Error("backup_readback_mismatch");const manifest=json({schema:"donggrol.p1_encounter_copy_authority_refresh_002_backup.v1",attempt_id:id,created_at_utc:new Date().toISOString(),target:{relative:TARGET,absolute:abs(TARGET),backup,bytes:before.length,sha256:sha(before)}});fs.writeFileSync(path.join(dir,"prechange-manifest.json"),manifest);fs.writeFileSync(abs(TARGET),after);if(!read(TARGET).equals(after))throw new Error("target_readback_mismatch");report.writes_performed=true;report.recovery={backup_dir:dir,manifest_sha256:sha(manifest)};fs.writeFileSync(path.join(dir,"result.json"),json(report));}}
console.log(JSON.stringify(report,null,2));
