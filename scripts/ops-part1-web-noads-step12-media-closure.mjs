import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
const ROOT=process.cwd(); const CONFIRM="--confirm-p1-web-noads-step12-media-closure"; const args=new Set(process.argv.slice(2));
const pkgFile=path.join(ROOT,"package.json"); const sha=(b)=>createHash("sha256").update(b).digest("hex");
if(!args.has("--apply")||!args.has(CONFIRM)){console.log(JSON.stringify({pass:true,mode:"plan",target:pkgFile},null,2));process.exit(0);}
const before=await readFile(pkgFile); const pkg=JSON.parse(before.toString("utf8"));
pkg.scripts["ops:part1:web-noads-step12-media-closure"]="scripts\\ops-part1-web-noads-step12-media-closure.bat";
pkg.scripts["qa:part1:web-media-deploy-closure"]="node scripts/audit-part1-web-media-deploy-closure.mjs";
if(!pkg.scripts["qa:part1:content-guard"].includes("qa:part1:web-media-deploy-closure")) pkg.scripts["qa:part1:content-guard"]=pkg.scripts["qa:part1:content-guard"].replace("npm run qa:part1:responsive-images", "npm run qa:part1:responsive-images && npm run qa:part1:web-media-deploy-closure");
const after=Buffer.from(`${JSON.stringify(pkg,null,2)}\n`); const attempt=`${new Date().toISOString().replace(/[-:.]/g,"")}-${process.pid.toString(16)}`;
const backup=`E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-08-22/p1-web-noads-step12-media-closure/${attempt}`; await mkdir(path.join(backup,"files"),{recursive:true});
const backupFile=path.join(backup,"files","package.json"); await copyFile(pkgFile,backupFile); if(sha(before)!==sha(await readFile(backupFile)))throw new Error("backup_hash_mismatch");
await writeFile(pkgFile,after); const evidence={schema:"donggrol.p1_web_noads_step12_media_closure.v1",status:"committed-preverification",attempt_id:attempt,recovery_authority:backup,changed:["package.json"],deleted:0,tts_regenerated:0};
await writeFile(path.join(backup,"manifest.json"),`${JSON.stringify({path:pkgFile,before_sha256:sha(before),after_sha256:sha(after),backup_path:backupFile},null,2)}\n`);
const evidenceDir="G:/Donggri_DevDrive/storage/codex-control/specs/20260821-donggrolgamebook-p1-web-noads-public-v1/evidence/DonggrolGameBook/2026-08-22/step-12-media-closure";await mkdir(evidenceDir,{recursive:true});await writeFile(path.join(evidenceDir,`${attempt}.json`),`${JSON.stringify(evidence,null,2)}\n`);console.log(JSON.stringify(evidence,null,2));
