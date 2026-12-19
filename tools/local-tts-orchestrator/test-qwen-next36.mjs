// CPU/read-only tests. Synthetic choices remain in memory and are never exported as human authority.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {EventEmitter} from 'node:events';
import {buildPlan,humanReceipt,machineReceipt,applyPlan,child,ownedGenerationAttempts,stopOwnedTree,BATCH_TIMEOUT_MS,REMAINING,SPEC} from './run-qwen-next36.mjs';
import {evaluatePilot} from './evaluate-qwen-pilot.mjs';
const cases=[],assert=(x,label)=>{if(!x)throw Error(label);};
function rejects(label,fn,pattern){try{fn();}catch(e){assert(String(e).includes(pattern),String(e));cases.push(label);return;}throw Error('accepted:'+label);}
async function rejectsAsync(label,fn,pattern){try{await fn();}catch(e){assert(String(e).includes(pattern),String(e));cases.push(label);return;}throw Error('accepted:'+label);}
const mappingFile=SPEC+'/evidence/DonggrolGameBook/2026-09-08/codex-takeover/listening-seed-map.json';
const mapping=JSON.parse(fs.readFileSync(mappingFile,'utf8'));
const digest=createHash('sha256').update(fs.readFileSync(mappingFile)).digest('hex');
const report=JSON.parse(fs.readFileSync(SPEC+'/evidence/DonggrolGameBook/2026-09-08/codex-takeover/listening-report.json','utf8'));
const machineEvaluation=evaluatePilot(report,mapping);
const fixture={schema:'donggrol.human_pilot_selection.v1',selected_at:'2000-01-01T00:00:00.000Z',
 rows:[{ordinal:50,choice:'A'},{ordinal:63,choice:'B'},{ordinal:69,choice:'C'}],runtime_promotion_authorized:false};
assert(BATCH_TIMEOUT_MS===28800000,'fixed_timeout');
let stopCommand=null;stopOwnedTree({pid:123456,exitCode:null},(exe,args)=>{stopCommand={exe,args};});
assert(JSON.stringify(stopCommand.args)===JSON.stringify(['/PID','123456','/T','/F']),'bounded_process_tree');cases.push('watchdog-stops-owned-PID-tree-only-mocked');
rejects('watchdog-wont-stop-exited-process',()=>stopOwnedTree({pid:123456,exitCode:0},()=>{throw Error('should_not_run');}),'owned_process_must_still_be_live');
// Root close cannot certify descendants after a failed taskkill. No actual files or processes.
const fdOriginal={open:fs.openSync,close:fs.closeSync};
try{
 fs.openSync=()=>12345;fs.closeSync=()=>{};
 const proc=new EventEmitter();Object.assign(proc,{pid:123456,exitCode:null,unref(){this.detached=true;}});
 let timeoutCallback;
 const pending=child(['in-memory-only-runner'],'in-memory-only-log',{spawnProcess:()=>proc,stopTree:()=>{throw Error('mock-partial-tree-stop-failure');},
  armTimeout:callback=>{timeoutCallback=callback;return 1;},cancelTimeout:()=>{}});
 timeoutCallback();proc.exitCode=0;proc.emit('close',0);
 const outcome=await pending;
 assert(outcome.exit===124&&outcome.writer_quiescence===false&&proc.detached,'parent_close_not_tree_exit');
 cases.push('timeout-stop-failure-root-close-retains-unknown-quiescence');
}finally{fs.openSync=fdOriginal.open;fs.closeSync=fdOriginal.close;}
rejects('changed-pilot-mapping-refused',()=>humanReceipt(fixture,mapping,'0'.repeat(64)),'immutable_pilot_mapping_hash_drift');
assert(humanReceipt(null,mapping,digest).ready===false,'missing_hold');cases.push('missing-human-hold');
assert(machineReceipt(null,report,mapping).ready===false,'missing_machine_hold');cases.push('missing-machine-hold');
const machineResolved=machineReceipt(machineEvaluation,report,mapping);
assert(machineResolved.ready&&machineResolved.next36_generation_authorized&&!machineResolved.runtime_promotion_authorized,'machine_receipt');cases.push('machine-receipt-authorizes-generation-only');
const forgedMachine=structuredClone(machineEvaluation);forgedMachine.selected_ids[0]='63-A';
rejects('machine-receipt-digest-drift',()=>machineReceipt(forgedMachine,report,mapping),'machine_evaluation_digest');
const resolved=humanReceipt(fixture,mapping,digest);
assert(resolved.ready&&resolved.choices.length===3&&resolved.choices.every(r=>r.wav_sha256.length===64),'receipt_mapping');cases.push('three-choices-bind-exact-wave-hashes');
for(const ordinal of [50,63,69]){
 const changed=structuredClone(fixture);changed.rows.find(r=>r.ordinal===ordinal).choice='NONE';
 assert(humanReceipt(changed,mapping,digest).ready===false,'none_hold');
}cases.push('any-none-holds-all-generation');
for(const [label,edit,error] of [
 ['duplicate-ordinal',r=>r.rows[1].ordinal=50,'duplicate'],['unknown-ordinal',r=>r.rows[1].ordinal=64,'ordinals'],
 ['null-choice',r=>r.rows[1].choice=null,'choice'],['extra-row',r=>r.rows.push({ordinal:1,choice:'A'}),'count'],
 ['promotion-flag',r=>r.runtime_promotion_authorized=true,'must_not_promote'],['bad-schema',r=>r.schema='wrong','schema'],
 ['missing-time',r=>delete r.selected_at,'timestamp']]){
 const altered=structuredClone(fixture);edit(altered);rejects(label,()=>humanReceipt(altered,mapping,digest),error);
}
const first=buildPlan(),second=buildPlan();
assert(first.plan_digest===second.plan_digest,'stable_digest');cases.push('stable-current-readonly-plan');
assert(first.status==='hold_human_pilot'&&first.writes===0,'actual_nohuman_hold');cases.push('real-plan-human-hold');
const c=first.contract,jobs=c.batches.flatMap(b=>b.jobs);
assert(jobs.length===36&&new Set(jobs.map(j=>j.job_id)).size===36&&c.preserved_pilot_candidates===9&&c.total_candidates_in_approved_retry_lane===45,'cap');cases.push('36-plus-preserved9-equals45');
assert(c.expected_absent_paths.length===144,'absence_paths');cases.push('all-144-final-and-partial-paths');
assert(c.protected_files.length===404,'protected_corpus');cases.push('all202-candidate-pairs-protected');
assert(c.batches.every(b=>JSON.stringify(b.jobs.map(j=>j.ordinal))===JSON.stringify(REMAINING)),'all_offsets_exact_ordinals');cases.push('exact12-per-offset');
assert(c.dependencies.some(d=>d.file.endsWith('generate-qwen-clone.py'))&&c.dependencies.some(d=>d.file.endsWith('run-qwen-sequential.py')),'canonical_sources');cases.push('canonical-child-source-hashes-bound');
assert(c.dependencies.some(d=>d.file.endsWith(path.join('speech_tokenizer','config.json')))&&c.dependencies.some(d=>d.file.endsWith('merges.txt')),'qwen_processor_sources');cases.push('qwen-processor-and-tokenizer-bound');
const forged=structuredClone(first);forged.contract.human_receipt=resolved;forged.status='ready_for_exact_apply_confirmation';
const machineForged=structuredClone(first);machineForged.contract.machine_receipt=machineResolved;machineForged.contract.machine_evaluation_file=path.resolve('in-memory-only-machine-receipt.json');machineForged.status='ready_for_exact_apply_confirmation';
const machineForgedDigest=createHash('sha256').update(JSON.stringify(machineForged.contract,(_,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x)).digest('hex');
machineForged.plan_digest=machineForgedDigest;
const guardedNames=['mkdirSync','writeFileSync','copyFileSync','renameSync','openSync'];
const guardedOriginal=Object.fromEntries(guardedNames.map(name=>[name,fs[name]]));
try{
 for(const name of guardedNames)fs[name]=()=>{throw Error('test_unexpected_filesystem_write');};
 await rejectsAsync('apply-without-confirmation',()=>applyPlan(first,{digest:first.plan_digest,attempt:'20260909T000000000Z-00000000'}),'explicit_apply');
 await rejectsAsync('apply-no-human-even-with-flags',()=>applyPlan(first,{digest:first.plan_digest,attempt:'20260909T000000000Z-00000000',confirm:true,confirmHuman:true}),'human_pilot_hold');
 await rejectsAsync('human-confirmation-cannot-authorize-machine-path',()=>applyPlan(machineForged,{digest:machineForgedDigest,attempt:'20260909T000000000Z-00000000',confirm:true,confirmHuman:true}),'explicit_pilot_authority');
 await rejectsAsync('machine-confirmation-requires-bound-file',()=>applyPlan(machineForged,{digest:machineForgedDigest,attempt:'20260909T000000000Z-00000000',confirm:true,confirmMachine:true}),'machine_evaluation_dependency_hash');
 await rejectsAsync('changed-human-contract-invalidates-digest',()=>applyPlan(forged,{digest:first.plan_digest,attempt:'20260909T000000000Z-00000000',confirm:true,confirmHuman:true}),'plan_contract_digest_mismatch');
 await rejectsAsync('wrong-digest-refused',()=>applyPlan(forged,{digest:'0'.repeat(64),attempt:'20260909T000000000Z-00000000',confirm:true,confirmHuman:true}),'plan_digest_mismatch');
 const serialize=v=>JSON.stringify(v,(_,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
 const selfDigest=createHash('sha256').update(serialize(forged.contract)).digest('hex');
 await rejectsAsync('self-digested-human-without-source-file-refused',()=>applyPlan({...forged,plan_digest:selfDigest},{digest:selfDigest,attempt:'20260909T000000000Z-00000000',confirm:true,confirmHuman:true}),'human_selection_file_required');
}finally{for(const name of guardedNames)fs[name]=guardedOriginal[name];}
// Exercise finally failure handling against an in-memory filesystem only. A command-file write
// fails before child spawn; then run-directory enumeration also fails. E receipt must still exist.
const stable=v=>JSON.stringify(v,(_,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
const attempt='20260909T000000000Z-00000000';
const mockHumanFile=path.join(SPEC,'evidence','in-memory-only-human-fixture.json'),mockHumanBytes=JSON.stringify(fixture);
const mockContract={...c,dependencies:[{file:mockHumanFile,bytes:Buffer.byteLength(mockHumanBytes),sha256:createHash('sha256').update(mockHumanBytes).digest('hex')}],
 protected_files:[],human_receipt:resolved,human_selection_file:mockHumanFile,batches:[{offset:1000,jobs:[]}]};
const mockDigest=createHash('sha256').update(stable(mockContract)).digest('hex');
const mockPacket={...first,status:'ready_for_exact_apply_confirmation',contract:mockContract,plan_digest:mockDigest};
const dirs=new Set(),files=new Map(),runDir=path.join(c.attempt_root,attempt),backup=path.join(c.backup_root,attempt);
const names=['existsSync','mkdirSync','writeFileSync','renameSync','readdirSync','lstatSync','readFileSync','openSync','readSync','closeSync','statSync','copyFileSync'];
const original=Object.fromEntries(names.map(n=>[n,fs[n]]));
files.set(path.resolve(mockHumanFile),mockHumanBytes);
const handles=new Map();let nextHandle=100000,failRunReceipt=false,failCommandWrite=true;
try{
 fs.existsSync=p=>dirs.has(path.resolve(p))||files.has(path.resolve(p));
 fs.mkdirSync=p=>dirs.add(path.resolve(p));
 fs.writeFileSync=(p,value)=>{
  if(failCommandWrite&&String(p).includes('.command.json'))throw Error('fixture-command-write-failure');
  if(failRunReceipt&&path.resolve(p)===path.resolve(runDir,'apply-result.json.part'))throw Error('fixture-run-receipt-write-failure');
  files.set(path.resolve(p),value);
 };
 fs.renameSync=(a,b)=>{files.set(path.resolve(b),files.get(path.resolve(a)));files.delete(path.resolve(a));};
 fs.readdirSync=p=>{if(path.resolve(p)===path.resolve(runDir))throw Error('fixture-collect-read-failure');return [];};
 fs.lstatSync=()=>({isSymbolicLink:()=>false});
 fs.readFileSync=(p,encoding)=>files.has(path.resolve(p))?(encoding?String(files.get(path.resolve(p))):Buffer.from(files.get(path.resolve(p)))):original.readFileSync(p,encoding);
 fs.openSync=(p,flags)=>{if(files.has(path.resolve(p))){const fd=nextHandle++;handles.set(fd,{data:Buffer.from(files.get(path.resolve(p))),position:0});return fd;}return original.openSync(p,flags);};
 fs.readSync=(fd,buffer,offset,length,position)=>{if(!handles.has(fd))return original.readSync(fd,buffer,offset,length,position);const h=handles.get(fd),size=Math.min(length,h.data.length-h.position);h.data.copy(buffer,offset,h.position,h.position+size);h.position+=size;return size;};
 fs.closeSync=fd=>handles.has(fd)?handles.delete(fd):original.closeSync(fd);
 fs.statSync=p=>files.has(path.resolve(p))?{size:Buffer.byteLength(files.get(path.resolve(p)))}:original.statSync(p);
 fs.copyFileSync=(a,b)=>{assert(files.has(path.resolve(a)),'mock_copy_source');files.set(path.resolve(b),files.get(path.resolve(a)));};
 const receipt=await applyPlan(mockPacket,{digest:mockDigest,attempt,confirm:true,confirmHuman:true});
 assert(receipt.errors.some(e=>e.includes('collect-run')),'collect_failure_recorded');
 assert(receipt.phase==='failed_closed'&&files.has(path.resolve(backup,'apply-result.json')),'E_receipt_survives_collection_failure');
 assert(files.get(path.resolve(backup,'apply-result.json'))===files.get(path.resolve(runDir,'apply-result.json')),'identical_receipt_copies');
 cases.push('collection-failure-still-records-E-receipt-without-spawn');
 dirs.clear();files.clear();handles.clear();files.set(path.resolve(mockHumanFile),mockHumanBytes);failRunReceipt=true;
 const deliveryFailure=await applyPlan(mockPacket,{digest:mockDigest,attempt,confirm:true,confirmHuman:true});
 const originalReceiptBytes=files.get(path.resolve(backup,'apply-result.json'));
 const originalReceipt=JSON.parse(originalReceiptBytes),supplement=JSON.parse(files.get(path.resolve(backup,'receipt-write-failure.json')));
 assert(deliveryFailure.receipt_delivery_failed&&supplement.errors.some(e=>e.includes('receipt-write')),'receipt_delivery_failure_recorded');
 assert(originalReceipt.errors.every(e=>!e.includes('receipt-write')),'original_receipt_immutable');
 assert(supplement.original_receipt_sha256===createHash('sha256').update(originalReceiptBytes).digest('hex'),'supplement_binds_original_receipt');
 assert(files.get(path.resolve(backup,'receipt-write-failure.json'))===files.get(path.resolve(runDir,'receipt-write-failure.json')),'identical_failure_supplement_copies');
 cases.push('receipt-delivery-failure-preserves-identical-original-and-separate-supplement');
 dirs.clear();files.clear();handles.clear();files.set(path.resolve(mockHumanFile),mockHumanBytes);failRunReceipt=false;failCommandWrite=false;
 let childCalls=0;
 const unknown=await applyPlan(mockPacket,{digest:mockDigest,attempt,confirm:true,confirmHuman:true,
  runChild:async()=>{childCalls++;return {exit:124,writer_quiescence:false,watchdog:{owned_pid:123456,stop_error:'mock-partial-tree-stop-failure'}};}});
 assert(childCalls===1&&unknown.writer_quiescence===false&&unknown.mutable_output_backup_skipped,'unknown_skips_collection');
 assert(unknown.phase==='failed-closed committed'&&!unknown.errors.some(e=>e.includes('collect-run')),'no_mutable_directory_read');
 assert(unknown.copied.some(r=>r.backup.endsWith(path.join('run','plan.json')))&&unknown.copied.some(r=>r.backup.endsWith('offset-1000.command.json')),'immutable_prelaunch_files_backed_up');
 assert(unknown.copied.every(r=>!r.backup.includes(path.sep+'candidates'+path.sep))&&unknown.owned_process_recovery[0].owned_pid===123456,'no_candidate_copy_and_exact_recovery_pid');
 cases.push('unknown-writer-skips-mutable-backup-and-keeps-immutable-recovery-evidence');
 // A concurrent parent's output is not ours merely because the job ID matches.
 dirs.clear();files.clear();handles.clear();files.set(path.resolve(mockHumanFile),mockHumanBytes);
 const raceJob=c.batches[0].jobs[0],raceContract={...mockContract,batches:[{offset:1000,jobs:[raceJob]}]};
 const raceDigest=createHash('sha256').update(stable(raceContract)).digest('hex');
 const racePacket={...mockPacket,contract:raceContract,plan_digest:raceDigest};
 const racing=await applyPlan(racePacket,{digest:raceDigest,attempt,confirm:true,confirmHuman:true,
  runChild:async()=>{files.set(path.resolve(raceJob.output),'other-parent-live-wave');return {exit:1,writer_quiescence:true,watchdog:{owned_pid:123456}};}});
 assert(racing.uncollected_outputs.some(r=>r.reason.includes('ownership_unverified')),'missing_our_manifest_is_unknown');
 assert(racing.copied.every(r=>r.file!==path.resolve(raceJob.output))&&files.get(path.resolve(raceJob.output))==='other-parent-live-wave','other_parent_output_untouched');
 cases.push('concurrent-parent-output-not-collected-without-our-manifest');
 const ownedDir=path.join(path.dirname(raceJob.output),'attempts','20260909T000000000000Z-'+raceJob.job_id);
 const ownedWav=path.join(ownedDir,raceJob.job_id+'.wav'),ownedWavBytes='in-memory-owned-wave';
 const ownedManifest=path.join(runDir,'owned-manifest-fixture.json');
 const manifestFixture={schema:'donggrol.qwen_generation_batch.v1',seed_offset:1000,clone_mode:'xvec',selector:c.remaining_ordinals.join(','),jobs:12,
  attempts:[{job:raceJob,attempt_dir:ownedDir,attempt_wav:ownedWav,metrics:{sha256:createHash('sha256').update(ownedWavBytes).digest('hex')}}]};
 files.set(path.resolve(ownedWav),ownedWavBytes);files.set(path.resolve(ownedManifest),JSON.stringify(manifestFixture));
 assert(ownedGenerationAttempts(raceContract,{offset:1000,generation:ownedManifest}).attempts.length===1,'valid_ownership_manifest');cases.push('owned-manifest-validates-exact-attempt-wave-hash');
 const badOwner=structuredClone(manifestFixture);badOwner.attempts[0].attempt_dir=path.join(runDir,'foreign-attempt');files.set(path.resolve(ownedManifest),JSON.stringify(badOwner));
 rejects('owned-manifest-rejects-foreign-attempt-path',()=>ownedGenerationAttempts(raceContract,{offset:1000,generation:ownedManifest}),'owned_attempt_path');
}finally{for(const name of names)fs[name]=original[name];}
console.log(JSON.stringify({pass:true,cases,count:cases.length,plan_digest:first.plan_digest,real_human_selection_present:false,
 model_loads:0,generation_calls:0,apply_mutations:0,writes:0},null,2));
