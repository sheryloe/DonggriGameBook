#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT=path.resolve(import.meta.dirname,"..");
const BACKUP_ROOT="E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-18\\p1-c12-ch01-social-consequence";
const CONFIRM="--confirm-part1-c12-ch01-social-consequence";
const args=new Set(process.argv.slice(2));
for(const arg of args)if(!["--apply",CONFIRM,"--self-test"].includes(arg))throw new Error(`unknown_argument:${arg}`);
const apply=args.has("--apply"),confirmed=args.has(CONFIRM),selfTest=args.has("--self-test");
if(confirmed&&!apply)throw new Error("confirmation_without_apply");
if(selfTest&&(apply||confirmed))throw new Error("self_test_must_be_read_only");

const TARGETS=["private/content/data/chapters/ch01.json","public/runtime-content/game-content-pack.json","public/runtime-content/part1/bootstrap.json","public/runtime-content/part1/content-index.json"];
const abs=relative=>path.join(ROOT,relative),sha=value=>crypto.createHash("sha256").update(value).digest("hex"),json=value=>Buffer.from(`${JSON.stringify(value,null,2)}\n`);
const before=new Map(TARGETS.map(relative=>[relative,fs.readFileSync(abs(relative))]));
const desired=new Map(before);
const testimonyEffect={op:"add_reputation",target:"reputation.record_bureau",value:1,meta:{if:"flag:ch01_writer_testimony_shared"}};
const socialChoice={
  label:"무전 잡음을 감수하고 강민재에게 누락 명단의 호출부호를 묻는다",
  conditions:["flag:rescued_writer"],
  preview:"강민재의 증언 호출부호와 윤해인 신뢰 1을 얻는다. 대신 대화가 새어 소음 1이 오른다.",
  effects:[{op:"set_flag",target:"flag:ch01_writer_testimony_shared",value:true},{op:"add_trust",target:"trust.npc_yoon_haein",value:1},{op:"add_stat",target:"noise",value:1}],
  intent_tags:["협상","신뢰","교신","구조"],
  gain_label:"증언 호출부호·신뢰 +1",cost_label:"소음 +1",risk_label:"무전 감청",condition_label:"구조 선택 조건",condition_hint:"강민재를 구조해 대화할 수 있을 때만 호출부호를 확보할 수 있다.",current_label:"구조 여부 확인"
};
let sourceChoiceCount=0,sourceSignalCount=0,sourceOutcomeCount=0;
function patchTree(value,label){let choiceCount=0,signalCount=0,outcomeCount=0;const walk=node=>{if(!node||typeof node!=="object")return;if(node.choice_id==="ch01_writer_safe_loot"){Object.assign(node,structuredClone(socialChoice));choiceCount+=1;}if(node.choice_id==="ch01_signal_keep_broadcast"){node.effects=(node.effects??[]).filter(effect=>!(effect.op===testimonyEffect.op&&effect.target===testimonyEffect.target&&effect.meta?.if===testimonyEffect.meta.if));node.effects.push(structuredClone(testimonyEffect));signalCount+=1;}if(node.event_id==="EV_CH01_DIRECTOR98_CH01_WRITER_SAFE_LOOT"){node.npc_ids=["npc_support_writer"];node.text.summary="강민재가 누락 명단의 호출부호를 건넸다. 옥상 방송에 그 증언을 실으면 기록국의 반응이 한 단계 더 커진다.";node.text.body=["증언 호출부호와 윤해인 신뢰 1 상승을 확보했다.","대화가 길어진 값으로 소음 1과 무전 감청 위험이 남았다."];const next=(node.choices??[]).find(choice=>choice.choice_id==="ch01_writer_safe_loot_continue");if(next)next.label="강민재의 호출부호를 챙겨 옥상 송신기로 간다";outcomeCount+=1;}for(const child of Object.values(node))walk(child);};walk(value);if(!choiceCount||!signalCount||!outcomeCount)throw new Error(`target_occurrence_missing:${label}:${choiceCount}:${signalCount}:${outcomeCount}`);return{value,choiceCount,signalCount,outcomeCount};}
for(const relative of TARGETS.slice(0,3)){const content=JSON.parse(before.get(relative).toString("utf8")),patched=patchTree(content,relative);desired.set(relative,json(patched.value));if(relative===TARGETS[0]){sourceChoiceCount=patched.choiceCount;sourceSignalCount=patched.signalCount;sourceOutcomeCount=patched.outcomeCount;}}
if(sourceChoiceCount!==1||sourceSignalCount!==1||sourceOutcomeCount!==1)throw new Error("source_occurrence_not_exact");
const index=JSON.parse(before.get(TARGETS[3]).toString("utf8")),packBytes=desired.get(TARGETS[1]),bootstrapBytes=desired.get(TARGETS[2]);index.source_full_pack={bytes:packBytes.length,sha256:sha(packBytes)};index.bootstrap.bytes=bootstrapBytes.length;index.bootstrap.sha256=sha(bootstrapBytes);desired.set(TARGETS[3],json(index));
const changes=[...desired].filter(([relative,bytes])=>!before.get(relative).equals(bytes));
if(selfTest){const test=JSON.parse(desired.get(TARGETS[0]).toString("utf8")),events=test.events,choice=events.flatMap(event=>event.choices??[]).find(item=>item.choice_id==="ch01_writer_safe_loot"),signal=events.flatMap(event=>event.choices??[]).find(item=>item.choice_id==="ch01_signal_keep_broadcast");if(choice?.effects?.[0]?.target!=="flag:ch01_writer_testimony_shared"||signal?.effects?.filter(effect=>effect.meta?.if==="flag:ch01_writer_testimony_shared").length!==1)throw new Error("self_test_transform");}
const report={schema:"donggrol.p1_c12_ch01_social_consequence_ops.v1",approval:"APR-P1-LOCAL-CONTINUATION-002",mode:selfTest?"self-test":apply?"apply":"plan",status:selfTest?"self-test-passed":changes.length?(apply?"committed-preverification":"planned"):"already-applied-no-write",contract:{reclassified_choice:"CH01::EV_CH01_WRITER_SAFEHOUSE::ch01_writer_safe_loot",producer_flag:"flag:ch01_writer_testimony_shared",later_consumer:"CH01::EV_CH01_ROOFTOP_SIGNAL::ch01_signal_keep_broadcast",conditional_consequence:"reputation.record_bureau +1",actionable_population_unchanged:329},targets:changes.map(([relative,bytes])=>({relative,before_bytes:before.get(relative).length,before_sha256:sha(before.get(relative)),after_bytes:bytes.length,after_sha256:sha(bytes)})),required_apply_flags:["--apply",CONFIRM],writes_performed:false,recovery:null};
if(apply){if(!confirmed)throw new Error(`missing_confirmation:${CONFIRM}`);if(changes.length){const attemptId=`${new Date().toISOString().replace(/[-:.]/gu,"")}-${crypto.randomUUID().slice(0,8)}`,dir=path.join(BACKUP_ROOT,attemptId),manifestRows=[];for(const[relative]of changes){const backup=path.join(dir,"files",relative);fs.mkdirSync(path.dirname(backup),{recursive:true});fs.copyFileSync(abs(relative),backup);if(!fs.readFileSync(backup).equals(before.get(relative)))throw new Error(`backup_readback_mismatch:${relative}`);manifestRows.push({relative,bytes:before.get(relative).length,sha256:sha(before.get(relative))});}const manifest=json({schema:"donggrol.p1_c12_ch01_social_consequence_backup.v1",attempt_id:attemptId,created_at_utc:new Date().toISOString(),targets:manifestRows});fs.writeFileSync(path.join(dir,"prechange-manifest.json"),manifest);if(!fs.readFileSync(path.join(dir,"prechange-manifest.json")).equals(manifest))throw new Error("manifest_readback_mismatch");for(const[relative,bytes]of changes){fs.writeFileSync(abs(relative),bytes);if(!fs.readFileSync(abs(relative)).equals(bytes))throw new Error(`target_readback_mismatch:${relative}`);}report.writes_performed=true;report.recovery={backup_dir:dir,manifest_sha256:sha(manifest)};fs.writeFileSync(path.join(dir,"result.json"),json(report));}}
console.log(JSON.stringify(report,null,2));
