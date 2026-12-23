#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT=path.resolve(import.meta.dirname,"..");
const TARGET="apps/part1/src/content/runtimeClosure.json";
const BACKUP_ROOT="E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-runtime-closure-content-refresh";
const CONFIRM="--confirm-part1-runtime-closure-content-refresh";
const args=new Set(process.argv.slice(2));
for(const arg of args)if(!new Set(["--apply",CONFIRM,"--self-test"]).has(arg))throw new Error(`unknown_argument:${arg}`);
const apply=args.has("--apply"),confirmed=args.has(CONFIRM),selfTest=args.has("--self-test");
if(confirmed&&!apply)throw new Error("confirmation_without_apply");
if(selfTest&&(apply||confirmed))throw new Error("self_test_must_be_read_only");
const abs=(relative)=>path.join(ROOT,relative),read=(relative)=>fs.readFileSync(abs(relative));
const sha=(value)=>crypto.createHash("sha256").update(value).digest("hex"),json=(value)=>Buffer.from(`${JSON.stringify(value,null,2)}\n`);
const fullPack=read("public/runtime-content/game-content-pack.json"),index=read("public/runtime-content/part1/content-index.json");
const parsedIndex=JSON.parse(index.toString("utf8"));
if(parsedIndex.source_full_pack.bytes!==fullPack.length||parsedIndex.source_full_pack.sha256!==sha(fullPack))throw new Error("content_index_full_pack_drift");
const before=read(TARGET),closure=JSON.parse(before.toString("utf8"));
const mediaBefore=JSON.stringify(closure.media);
closure.source_full_pack_sha256=sha(fullPack);
closure.content_index.bytes=index.length;
closure.content_index.sha256=sha(index);
closure.content_version=`p1-${sha(fullPack).slice(0,16)}-${closure.media.closure_sha256.slice(0,16)}`;
if(JSON.stringify(closure.media)!==mediaBefore)throw new Error("media_authority_changed");
const after=json(closure),changed=!before.equals(after);
const report={schema:"donggrol.p1_runtime_closure_content_refresh_ops.v1",approval:"APR-P1-RUNTIME-CLOSURE-CONTENT-REFRESH-001",mode:selfTest?"self-test":apply?"apply":"plan",status:selfTest?"self-test-passed":changed?(apply?"committed-preverification":"planned"):"already-applied-no-write",target:{relative:TARGET,before_bytes:before.length,before_sha256:sha(before),after_bytes:after.length,after_sha256:sha(after)},source_full_pack:{bytes:fullPack.length,sha256:sha(fullPack)},content_index:{bytes:index.length,sha256:sha(index)},media_unchanged:true,required_apply_flags:["--apply",CONFIRM],writes_performed:false,recovery:null};
if(apply){if(!confirmed)throw new Error(`missing_confirmation:${CONFIRM}`);if(changed){const id=`${new Date().toISOString().replace(/[-:.]/gu,"")}-${crypto.randomUUID().slice(0,8)}`,dir=path.join(BACKUP_ROOT,id),backup=path.join(dir,"files",TARGET);fs.mkdirSync(path.dirname(backup),{recursive:true});fs.copyFileSync(abs(TARGET),backup);if(!fs.readFileSync(backup).equals(before))throw new Error("backup_readback_mismatch");const manifest=json({schema:"donggrol.p1_runtime_closure_content_refresh_backup.v1",attempt_id:id,created_at_utc:new Date().toISOString(),target:{relative:TARGET,absolute:abs(TARGET),backup,bytes:before.length,sha256:sha(before)}});fs.writeFileSync(path.join(dir,"prechange-manifest.json"),manifest);if(!fs.readFileSync(path.join(dir,"prechange-manifest.json")).equals(manifest))throw new Error("manifest_readback_mismatch");fs.writeFileSync(abs(TARGET),after);if(!read(TARGET).equals(after))throw new Error("target_readback_mismatch");report.writes_performed=true;report.recovery={backup_dir:dir,manifest_sha256:sha(manifest)};fs.writeFileSync(path.join(dir,"result.json"),json(report));}}
console.log(JSON.stringify(report,null,2));
