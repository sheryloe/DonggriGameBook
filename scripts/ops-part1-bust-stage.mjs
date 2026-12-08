import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ROOT=path.resolve(process.cwd());
const INBOX=path.join(ROOT,"public/generated/images/inbox/P1/bust-candidates");
const BACKUPS="E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-12\\p1-four-layer-refactor";
const ROWS=[
 ["npc_jung_noah","C:\\Users\\wlflq\\.codex\\generated_images\\019ff66e-c1e0-7a31-a170-b7c0a4b50fad\\exec-cc2c5ac0-f814-4305-82eb-09061f3740da.png","public/generated/images/portrait_npc_jung_noah_ch02_anchor.webp"],
 ["npc_seo_jinseo","C:\\Users\\wlflq\\.codex\\generated_images\\019ff671-5531-7633-8850-09b73988d148\\exec-843b510c-3a78-43cf-bb07-a24f80dabeff.png","public/generated/images/portrait_npc_seo_jinseo_ch02_support.webp"],
 ["npc_ryu_seon","C:\\Users\\wlflq\\.codex\\generated_images\\019ff671-5560-71b2-9d4f-707f442bb1aa\\exec-3f4d9328-bba8-4cff-85bd-7fa563d0b68e.png","public/generated/images/portrait_npc_ryu_seon_ch03_support.webp"],
 ["npc_han_somyeong","C:\\Users\\wlflq\\.codex\\generated_images\\019ff671-555f-7862-9943-1d142959d53c\\exec-08266b35-b023-4592-86f5-1d17043f38d4.png","public/generated/images/portrait_npc_han_somyeong_ch04_anchor.webp"],
 ["npc_kim_ara","C:\\Users\\wlflq\\.codex\\generated_images\\019ff671-55b2-78d2-8764-aabafd290061\\exec-0dd7f78e-f20f-43a6-a73c-c1018f6af7e6.png","public/generated/images/portrait_npc_kim_ara_ch05_anchor.webp"],
 ["npc_oh_taesik","C:\\Users\\wlflq\\.codex\\generated_images\\019ff671-553b-7942-b83a-b484c55ee340\\exec-f236d2fa-1229-4213-ad67-d376fc73b6e4.png",null],
 ["npc_han_yeji","C:\\Users\\wlflq\\.codex\\generated_images\\019ff671-5573-7752-ba82-56cb67e00d56\\exec-55fe7048-6766-4efb-99db-12c29e78d85f.png",null],
 ["npc_baek_dohyeong","C:\\Users\\wlflq\\.codex\\generated_images\\019ff671-555c-7b52-91a2-1520bf456729\\exec-98207bc0-21f1-4376-8731-ff4206b3ba12.png",null]
];
const sha=async f=>createHash("sha256").update(await fs.readFile(f)).digest("hex");
function parse(a){const o={apply:false,confirm:false,attempt:null};for(let i=0;i<a.length;i++){if(a[i]==="--plan"){}else if(a[i]==="--apply")o.apply=true;else if(a[i]==="--confirm-part1-bust-stage")o.confirm=true;else if(a[i]==="--attempt-id")o.attempt=a[++i];else throw new Error(`unknown_argument:${a[i]}`);}if(o.apply&&!o.confirm)throw new Error("apply_requires:--confirm-part1-bust-stage");return o;}
async function main(){const o=parse(process.argv.slice(2));for(const [,render,ref] of ROWS){await fs.access(render);if(ref)await fs.access(path.join(ROOT,ref));}if(!o.apply)return console.log(JSON.stringify({schema:"donggrol.p1_bust_stage.v1",mode:"plan",count:8},null,2));const attempt=o.attempt??`${Date.now()}-bust-stage`;const backup=path.join(BACKUPS,attempt);await fs.mkdir(path.join(backup,"terra-renders"),{recursive:true});await fs.mkdir(path.join(INBOX,"references"),{recursive:true});const files=[];for(const [id,render,ref] of ROWS){const renderDest=path.join(INBOX,`bust_${id}.png`);try{await fs.access(renderDest);throw new Error(`refusing_overwrite:${renderDest}`);}catch(e){if(e.code!=="ENOENT")throw e;}await fs.copyFile(render,renderDest);const refDest=path.join(INBOX,"references",`portrait_${id}.png`);if(ref)await sharp(path.join(ROOT,ref)).png().toFile(refDest);else await fs.copyFile(render,refDest);const backupRender=path.join(backup,"terra-renders",path.basename(render));await fs.copyFile(render,backupRender);files.push({npc_id:id,render_source:render,render_sha256:await sha(render),staged_render:path.relative(ROOT,renderDest).replace(/\\/g,"/"),reference:path.relative(ROOT,refDest).replace(/\\/g,"/")});}const report={schema:"donggrol.p1_bust_stage.v1",mode:"apply",attempt_id:attempt,recovery_authority:backup,files};await fs.writeFile(path.join(backup,"stage-manifest.json"),`${JSON.stringify(report,null,2)}\n`);console.log(JSON.stringify(report,null,2));}
main().catch(e=>{console.error(e.stack??String(e));process.exitCode=1;});
