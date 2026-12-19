import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
const ROOT=process.cwd(),CONFIRM="--confirm-p1-web-noads-step13-ui-contract",args=new Set(process.argv.slice(2));
const files=[path.join(ROOT,"apps/part1/index.html"),path.join(ROOT,"apps/part1/src/index.css")];const sha=b=>createHash("sha256").update(b).digest("hex");
let html=await readFile(files[0],"utf8"),css=await readFile(files[1],"utf8");
const nextHtml=html.replace(/\s*<!-- Fonts -->\s*<link rel="preconnect" href="https:\/\/fonts\.googleapis\.com">\s*<link rel="preconnect" href="https:\/\/fonts\.gstatic\.com" crossorigin>\s*<link href="https:\/\/fonts\.googleapis\.com\/css2\?[^\n]+rel="stylesheet">/u,"");
const nextCss=css
 .replace('--heading-font: "Space Grotesk", "Noto Sans KR", sans-serif;','--heading-font: "Malgun Gothic", "맑은 고딕", "Apple SD Gothic Neo", "Segoe UI", sans-serif;')
 .replace('--body-font: "Inter", "Noto Sans KR", sans-serif;','--body-font: "Malgun Gothic", "맑은 고딕", "Apple SD Gothic Neo", "Segoe UI", sans-serif;')
 .replace('--mono-font: "JetBrains Mono", "Space Mono", monospace;','--mono-font: Consolas, "Courier New", monospace;')
 .replace('z-index: 8900;','z-index: 900;');
if(nextHtml===html||nextCss===css||/fonts\.(?:googleapis|gstatic)\.com/u.test(nextHtml)||!nextCss.includes("z-index: 900;"))throw new Error("step13_preimage_or_patch_failure");
if(!args.has("--apply")||!args.has(CONFIRM)){console.log(JSON.stringify({pass:true,mode:"plan",changes:files},null,2));process.exit(0);}
const attempt=`${new Date().toISOString().replace(/[-:.]/g,"")}-${process.pid.toString(16)}`,backup=`E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-08-22/p1-web-noads-step13-ui-contract/${attempt}`;await mkdir(path.join(backup,"files"),{recursive:true});const rows=[];
for(const file of files){const before=await readFile(file),dest=path.join(backup,"files",path.relative(ROOT,file));await mkdir(path.dirname(dest),{recursive:true});await copyFile(file,dest);if(sha(before)!==sha(await readFile(dest)))throw new Error(`backup_hash_mismatch:${file}`);rows.push({path:file.replaceAll("\\","/"),bytes:before.length,sha256:sha(before),backup_path:dest.replaceAll("\\","/")});}
await writeFile(files[0],nextHtml);await writeFile(files[1],nextCss);await writeFile(path.join(backup,"manifest.json"),`${JSON.stringify({schema:"donggrol.p1_step13_ui_backup.v1",rows},null,2)}\n`);
const evidence={schema:"donggrol.p1_web_noads_step13_ui_contract.v1",status:"committed-preverification",attempt_id:attempt,recovery_authority:backup,external_font_requests_expected:0,mixer_z_index:900,modal_z_index_minimum:1000,changed:files.map(f=>path.relative(ROOT,f).replaceAll("\\","/"))};const dir="G:/Donggri_DevDrive/storage/codex-control/specs/20260821-donggrolgamebook-p1-web-noads-public-v1/evidence/DonggrolGameBook/2026-08-22/step-13-web-ui";await mkdir(dir,{recursive:true});await writeFile(path.join(dir,`${attempt}.json`),`${JSON.stringify(evidence,null,2)}\n`);console.log(JSON.stringify(evidence,null,2));
