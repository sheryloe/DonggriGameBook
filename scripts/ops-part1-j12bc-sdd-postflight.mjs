#!/usr/bin/env node
import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
const SPEC=String.raw`G:\Donggri_DevDrive\storage\codex-control\specs\20260815-donggrolgamebook-p1-toss-mobile-completion-v1`;
const BACKUP=String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-17\p1-j12bc-sdd-postflight`;
const apply=process.argv.includes("--apply"),confirmed=process.argv.includes("--confirm-part1-j12bc-sdd-postflight");
if(apply!==confirmed)throw new Error("apply_requires_exact_confirmation");
const hash=(v)=>createHash("sha256").update(v).digest("hex"),id=()=>`${new Date().toISOString().replace(/[-:.]/gu,"")}-${randomUUID().slice(0,8)}`;
const files={checklist:join(SPEC,"checklist.md"),evidence:join(SPEC,"evidence.md"),handoff:join(SPEC,"handoff.md")};
const before=Object.fromEntries(Object.entries(files).map(([k,v])=>[k,readFileSync(v,"utf8")]));
const exact=(s,a,b)=>{if(s.split(a).length-1!==1)throw new Error(`authority_drift:${a}`);return s.replace(a,b);};
let checklist=exact(before.checklist,"- [ ] J-12B `TODO`","- [x] J-12B `PASS`");
checklist=exact(checklist,"- [ ] J-12C `TODO`","- [x] J-12C `PASS`");
let evidence=before.evidence;
for(const [key,result] of [["J-12B","Denied/quota/malformed/interrupted/unsupported saves degrade safely and preserve last valid"],["J-12C","Failed P1 handoff blocks completion and exposes retry/retain/warned-exit"]]){
 const re=new RegExp(`^\\| ${key} \\| TODO \\| checklist\\.md#${key} \\| .* \\| CONTROL \\|$`,"mu");
 if(!re.test(evidence))throw new Error(`evidence_row_drift:${key}`);
 evidence=evidence.replace(re,`| ${key} | PASS | checklist.md#${key} | ${result} | CONTROL |`);
}
const heading="## 2026-08-17 J-12B/J-12C storage failure closure";
if(!evidence.includes(heading))evidence+=`\n\n${heading}\n\n- J-12B PASS: the P1 Zustand adapter preserves the previous valid envelope before every write, validates write readback, restores the last valid envelope for malformed or unsupported versions, and classifies denied access, quota, malformed JSON, unsupported schema, and interrupted/readback failure without crashing. The visible alert states that memory-only progress can be lost on app close and exposes an exact save retry.\n- J-12C PASS: CH05 now advances only when the exact campaign handoff persistence call succeeds. Failure leaves the result state intact and exposes save retry, retain-local-state, and two-step warned exit. The blocked branch contains no next-chapter call and makes zero false completion claims.\n- Focused contracts pass; apps typecheck is 4/4 over 191 sources; the final full content guard exits 0 including safe/balanced/risky CH05 RESULT routes. P2-P4 remains unchanged. Recovery authorities: E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-08-17/p1-safe-local-save/20260817T084902287Z-05aabaa9 (manifest 0a1fbf71971fa7be79d53f89d0a07915b7d61b42274be11078ed1deeb72111fe) and p1-campaign-handoff-blocking-result/20260817T084405173Z-6873cec0 (manifest e07630345131b460ab0ce81e6568c1482064abaaf4103204c60549ebe0a342d4).\n- J-12/J-12A physical process-kill/eviction/soak and device thresholds remain open; no physical evidence is inferred from local fixtures.\n`;
let handoff=exact(before.handoff,"- Next safe action: continue the remaining local J-12/J-12A/J-12B/J-12C persistence/performance gates, then K-01/K-01A candidate identity. J-08 reachable URLs and all Cloudflare/Console/device checks remain explicit EXTERNAL.","- Next safe action: measure the remaining J-12/J-12A performance/process-kill boundary without inventing physical evidence, then continue K-01/K-01A candidate identity. J-08 and all Cloudflare/Console/device checks remain EXTERNAL.");
const handHeading="## J-12B/J-12C terminal handoff";
if(!handoff.includes(handHeading))handoff+=`\n\n${handHeading}\n\n- Local save failures no longer crash or silently claim persistence; the last valid snapshot and a truthful degraded-state retry UI are in place.\n- CH05 campaign-handoff failure is now a blocking result state with retry, retain-local-state, and warned-exit paths.\n- J-12/J-12A remain open for physical eviction/process-kill/soak evidence. No commit, push, delete, deploy, upload, Cloudflare, Console, secrets, TTS regeneration, or P2-P4 write occurred.\n`;
const next={checklist,evidence,handoff},changes=Object.keys(next).filter(k=>next[k]!==before[k]);
const report={schema:"donggrol.p1_j12bc_sdd_postflight.v1",mode:apply?"apply":"plan",pass:true,changes,backup:null};
if(apply){const dir=join(BACKUP,id()),rows=[];for(const [k,file]of Object.entries(files)){const bytes=readFileSync(file),target=join(dir,"files",`${k}.md`);mkdirSync(dirname(target),{recursive:true});copyFileSync(file,target);rows.push({path:file,bytes:bytes.length,sha256:hash(bytes)});}mkdirSync(dir,{recursive:true});const manifest=join(dir,"manifest.json");writeFileSync(manifest,`${JSON.stringify({schema:"donggrol.p1_j12bc_sdd_backup.v1",created_at:new Date().toISOString(),files:rows},null,2)}\n`);for(const k of changes)writeFileSync(files[k],next[k],"utf8");report.backup={directory:dir,manifest_sha256:hash(readFileSync(manifest))};report.after=Object.fromEntries(Object.entries(files).map(([k,f])=>[k,hash(readFileSync(f))]));}
console.log(JSON.stringify(report,null,2));
