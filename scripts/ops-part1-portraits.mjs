import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ROOT = path.resolve(process.cwd());
const CODEX = "C:\\Users\\wlflq\\.codex\\generated_images\\019ff16e-8c69-7fa1-844f-9ca80490561d";
const BACKUPS = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-12\\p1-four-layer-refactor";
const PAIRS = [
  ["portrait_npc_yoon_haein_ch01_anchor.webp","exec-b1c9a95a-73b0-4aa3-adcf-e0cd7060926d.png","exec-bf56e4e0-7c83-4031-b16a-b14620cd7566.png"],
  ["portrait_npc_yoon_haein_ch04_support.webp","exec-296cd64f-ac14-477a-99cd-54961d2ce6f2.png","exec-f67ae555-be54-48c1-86dd-23af2c9a404c.png"],
  ["portrait_npc_yoon_haein_ch05_support.webp","exec-8a46e7af-c420-4931-89a4-9b686d6b209f.png","exec-f8c05cac-c13d-47ea-be6e-da429621b55a.png"],
  ["portrait_npc_jung_noah_ch01_support.webp","exec-70b101e2-73d6-4e3d-944b-9f92307c5fd7.png","exec-71c96ec0-e3d9-4b61-9a71-136a65dc6fe6.png"],
  ["portrait_npc_jung_noah_ch02_anchor.webp","exec-5cf3ed52-7acf-4a2d-a7fa-b6f817330636.png","exec-9c6ef871-7313-4a28-8155-770a6eb5b32e.png"],
  ["portrait_npc_seo_jinseo_ch02_support.webp","exec-402a4524-484c-4f39-b238-e8130474c9c3.png","exec-bf856e95-0c39-40fd-a059-17eb4aa081cf.png"],
  ["portrait_npc_ahn_bogyeong_ch03_anchor.webp","exec-07668826-dfc6-4e63-978d-348252cac2fb.png","exec-189dda16-f4cd-4055-b739-a163b03a2dc2.png"],
  ["portrait_npc_ryu_seon_ch03_support.webp","exec-01a33941-cc27-4770-90bd-6861d27d1a63.png","exec-aee2b6c5-5afe-49c9-a342-d4a96bfa0122.png"],
  ["portrait_npc_han_somyeong_ch04_anchor.webp","exec-3213ce46-c700-4492-af38-7a700a01c326.png","exec-260c043a-a82f-44a5-816b-79ed278695c0.png"],
  ["portrait_npc_kim_ara_ch05_anchor.webp","exec-b4e06e4c-25b5-4c50-bb4c-7af9db188d1c.png","exec-1cd1ef8f-625e-4bf8-9240-2450abd3da7b.png"]
];
const sha = async (file) => createHash("sha256").update(await fs.readFile(file)).digest("hex");
const rel = (file) => path.relative(ROOT, file).replace(/\\/gu,"/");

function parse(argv) {
  const out={apply:false,confirm:false,attempt:null};
  for(let i=0;i<argv.length;i+=1){const v=argv[i];if(v==="--plan"){}else if(v==="--apply")out.apply=true;else if(v==="--confirm-part1-portraits")out.confirm=true;else if(v==="--attempt-id")out.attempt=argv[++i];else throw new Error(`unknown_argument:${v}`);}
  if(out.apply&&!out.confirm)throw new Error("apply_requires:--confirm-part1-portraits");
  if(out.attempt&&!/^[A-Za-z0-9_-]{1,64}$/u.test(out.attempt))throw new Error("invalid_attempt_id");return out;
}

async function main(){
  const options=parse(process.argv.slice(2));const attempt=options.attempt??`${Date.now()}-portraits`;
  const candidate=path.join(ROOT,"public/generated/candidates/p1-four-layer-refactor",attempt,"portraits");
  const records=[];
  for(const [name,canonical,variant] of PAIRS){
    records.push({kind:"canonical",input:path.join(CODEX,canonical),destination:path.join(ROOT,"public/generated/images",name)});
    records.push({kind:"variant",input:path.join(CODEX,variant),destination:path.join(ROOT,"public/generated/images",name.replace(/\.webp$/u,"_v01.webp"))});
  }
  for(const r of records) await fs.access(r.input);
  if(!options.apply)return console.log(JSON.stringify({schema:"donggrol.p1_portraits.v1",mode:"plan",count:records.length,files:records.map(r=>({kind:r.kind,input:r.input,destination:rel(r.destination)}))},null,2));
  const backup=path.join(BACKUPS,attempt);try{await fs.access(backup);throw new Error(`backup_exists:${backup}`);}catch(e){if(e.code!=="ENOENT")throw e;}
  await fs.mkdir(path.join(backup,"files"),{recursive:true});await fs.mkdir(candidate,{recursive:true});
  const manifest=[];
  for(const r of records){
    const oldCopy=path.join(backup,"files",rel(r.destination));await fs.mkdir(path.dirname(oldCopy),{recursive:true});await fs.copyFile(r.destination,oldCopy);
    const out=path.join(candidate,path.basename(r.destination));await sharp(r.input).rotate().resize({width:1280,height:1280,fit:"inside",withoutEnlargement:true}).webp({quality:78}).toFile(out);
    const meta=await sharp(out).metadata();if(meta.format!=="webp"||Math.max(meta.width??0,meta.height??0)>1280)throw new Error(`invalid_candidate:${out}`);
    await fs.copyFile(out,r.destination);manifest.push({kind:r.kind,input:r.input,input_sha256:await sha(r.input),candidate:rel(out),destination:rel(r.destination),bytes:(await fs.stat(r.destination)).size,sha256:await sha(r.destination),width:meta.width,height:meta.height});
  }
  const report={schema:"donggrol.p1_portraits.v1",mode:"apply",attempt_id:attempt,count:manifest.length,recovery_authority:backup,candidate_root:rel(candidate),visual_review:"completed_before_apply",files:manifest};
  await fs.writeFile(path.join(backup,"portrait-manifest.json"),`${JSON.stringify(report,null,2)}\n`);await fs.writeFile(path.join(path.dirname(candidate),"portrait-manifest.json"),`${JSON.stringify(report,null,2)}\n`);console.log(JSON.stringify(report,null,2));
}
main().catch(e=>{console.error(e.stack??String(e));process.exitCode=1;});
