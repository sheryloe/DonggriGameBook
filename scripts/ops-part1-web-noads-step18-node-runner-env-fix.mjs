import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
const ROOT=process.cwd(),CONFIRM="--confirm-p1-web-noads-step18-node-runner-env-fix",args=new Set(process.argv.slice(2));
const files=["scripts/run-part1-combat-choice-contract.mjs","scripts/run-part1-combat-reward-closure.mjs","scripts/run-part1-quest-terminal-witnesses.mjs","scripts/run-part1-repeat-budget-contract.mjs"];
const json=v=>`${JSON.stringify(v,null,2)}\n`,sha=v=>createHash("sha256").update(v).digest("hex");
const rows=[];
for(const file of files){const before=await readFile(path.join(ROOT,file),"utf8");const after=before.replace('    "import.meta.env.VITE_PUBLIC_ASSET_BASE_URL": \'""\',','    "import.meta.env.VITE_PUBLIC_ASSET_BASE_URL": \'""\',\n    "import.meta.env.VITE_PART1_ASSET_DELIVERY": \'""\',');if(after===before||!after.includes("VITE_PART1_ASSET_DELIVERY"))throw new Error(`runner_preimage_mismatch:${file}`);rows.push({file,before,after});}
if(!args.has("--apply")||!args.has(CONFIRM)){console.log(json({pass:true,mode:"plan",files}));process.exit(0);}
const attemptId=`${new Date().toISOString().replace(/[-:.]/g,"")}-${process.pid.toString(16)}`,backup=path.join("E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-08-22/p1-web-noads-step18-node-runner-env-fix",attemptId),manifest=[];
for(const row of rows){const src=path.join(ROOT,row.file),dst=path.join(backup,"files",row.file);await mkdir(path.dirname(dst),{recursive:true});await copyFile(src,dst);if(sha(await readFile(src))!==sha(await readFile(dst)))throw new Error(`backup_hash_mismatch:${row.file}`);manifest.push({path:row.file,bytes:Buffer.byteLength(row.before),sha256:sha(row.before),backup_path:dst.replaceAll("\\","/")});}
await writeFile(path.join(backup,"manifest.json"),json({schema:"donggrol.p1_step18_node_runner_env_backup.v1",rows:manifest}));for(const row of rows)await writeFile(path.join(ROOT,row.file),row.after);console.log(json({status:"committed-preverification",attempt_id:attemptId,recovery_authority:backup.replaceAll("\\","/"),files}));
