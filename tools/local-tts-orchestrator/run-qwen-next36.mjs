// Dedicated P1 continuation: plan/read-only, then exactly 12 lines x 3 fixed offsets.
// No listening choices, retries, runtime promotion, or output replacement are synthesized here.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync,spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {evaluatePilot,SCHEMA as MACHINE_SCHEMA} from './evaluate-qwen-pilot.mjs';

export const ROOT='G:/Donggri_DevDrive/repos/DonggrolGameBook';
export const SPEC='G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1';
const OLD=SPEC+'/evidence/DonggrolGameBook/2026-09-08/codex-takeover';
const CURRENT=SPEC+'/evidence/DonggrolGameBook/2026-09-09/p1-completion-ui-tts';
const TOOL=ROOT+'/tools/local-tts-orchestrator';
const FROOT='F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator';
const EROOT='E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-09-09/p1-qwen-next36';
const ASR='E:/DonggriPlatform_Asset/models/asr/openai-whisper-small/973afd24965f72e36ca33b3055d56a652f456b4d';
export const PILOT_MAP_SHA='616c0efa3c5189807d42a673fa2fd9a44840b2f5484de73dcbb96aa3e8eed5fc';
const SELF=fileURLToPath(import.meta.url);
const OFFSETS=[1000,2000,3000], PILOT=[50,63,69];
export const REMAINING=[1,3,23,29,31,36,38,68,80,136,141,161];
const APPROVAL='APR-DGB-QUEST-011';
export const BATCH_TIMEOUT_MS=8*60*60*1000;
const read=p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));
const sha=b=>createHash('sha256').update(b).digest('hex');
const hash=p=>{
 const digest=createHash('sha256'),fd=fs.openSync(p,'r'),chunk=Buffer.alloc(4*1024*1024);
 try{for(let bytes;(bytes=fs.readSync(fd,chunk,0,chunk.length,null))>0;)digest.update(chunk.subarray(0,bytes));}
 finally{fs.closeSync(fd);}return digest.digest('hex');
};
const stable=value=>JSON.stringify(value,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
const assert=(ok,message)=>{if(!ok)throw Error(message);};
const same=(a,b)=>stable(a)===stable(b);
const key=r=>[r.text_sha256??r.transcript_sha256,r.speaker_id,r.pointer].join('|');
const absolute=p=>path.resolve(p);
const bounded=(file,base)=>{const rel=path.relative(absolute(base),absolute(file));return rel!==''&&!rel.startsWith('..')&&!path.isAbsolute(rel);};
function noReparse(file,base){
 assert(bounded(file,base),'path_boundary:'+file);
 for(let part=absolute(file);;part=path.dirname(part)){
  if(fs.existsSync(part))assert(!fs.lstatSync(part).isSymbolicLink(),'reparse_boundary:'+part);
  if(part===path.parse(part).root)break;
  assert(part!==path.dirname(part),'path_ancestor_boundary');
 }
}
const statFile=p=>({file:absolute(p),bytes:fs.statSync(p).size,sha256:hash(p)});
function jsonExclusive(file,value){
 assert(!fs.existsSync(file),'evidence_exists:'+file);
 const partial=file+'.part';fs.writeFileSync(partial,JSON.stringify(value,null,2)+'\n',{flag:'wx'});fs.renameSync(partial,file);
}
function existsAny(job){return [job.output,job.result,job.output+'.part',job.result+'.part'].some(fs.existsSync);}
function previousAttempt(job){
 const dir=path.join(path.dirname(job.output),'attempts');
 return fs.existsSync(dir)&&fs.readdirSync(dir).some(name=>name.endsWith('-'+job.job_id));
}
export function humanReceipt(selection,mapping,mappingSha){
 assert(mappingSha===PILOT_MAP_SHA,'immutable_pilot_mapping_hash_drift');
 if(!selection)return {ready:false,reason:'human_pilot_selection_missing',selection:null};
 assert(selection.schema==='donggrol.human_pilot_selection.v1','human_selection_schema');
 assert(selection.runtime_promotion_authorized===false,'human_selection_must_not_promote');
 assert(typeof selection.selected_at==='string'&&Number.isFinite(Date.parse(selection.selected_at)),'human_selection_timestamp');
 assert(Array.isArray(selection.rows)&&selection.rows.length===3,'human_selection_count');
 assert(new Set(selection.rows.map(r=>r.ordinal)).size===3,'human_selection_duplicate');
 assert(same(selection.rows.map(r=>r.ordinal).sort((a,b)=>a-b),PILOT),'human_selection_ordinals');
 const choices=selection.rows.map(row=>{
  assert(['A','B','C','NONE'].includes(row.choice),'human_selection_choice');
  if(row.choice==='NONE')return {ordinal:row.ordinal,choice:'NONE',note:row.note??''};
  const matches=mapping.filter(m=>m.ordinal===row.ordinal&&m.label===row.choice);
  assert(matches.length===1,'human_selection_mapping');
  const match=matches[0];
  return {ordinal:row.ordinal,choice:row.choice,job_id:match.job_id,wav:absolute(match.file),wav_sha256:match.sha256,note:row.note??''};
 }).sort((a,b)=>a.ordinal-b.ordinal);
 return {ready:choices.every(r=>r.choice!=='NONE'),reason:choices.some(r=>r.choice==='NONE')?'human_pilot_all_bad_requires_review':null,
         mapping_sha256:mappingSha,selected_at:selection.selected_at,choices,runtime_promotion_authorized:false};
}

export function machineReceipt(receipt,report,mapping){
 if(!receipt)return {ready:false,reason:'machine_evaluation_missing',receipt:null};
 assert(receipt.schema===MACHINE_SCHEMA,'machine_evaluation_schema');
 assert(receipt.approval_id===APPROVAL,'machine_evaluation_approval');
 assert(receipt.human_receipt_created===false&&receipt.human_listening_approved===false,'machine_must_not_claim_human_authority');
 assert(receipt.runtime_promotion_authorized===false,'machine_must_not_promote');
 assert(receipt.next36_generation_authorized===false,'machine_receipt_must_start_unconfirmed');
 const {schema,receipt_digest,...contract}=receipt;
 assert(receipt_digest===sha(Buffer.from(stable(contract))),'machine_evaluation_digest');
 const independentlyEvaluated=evaluatePilot(report,mapping);
 assert(same(receipt,independentlyEvaluated),'machine_evaluation_revalidation');
 assert(receipt.all_rows_selected===true&&same(receipt.selected_ids,['63-C','50-A','69-B']),'machine_evaluation_expected_selection');
 return {ready:true,reason:null,schema,receipt_digest,selected_ids:receipt.selected_ids,
  source_report_sha256:receipt.source_report_sha256,mapping_sha256:receipt.mapping_sha256,
  human_receipt_created:false,human_listening_approved:false,next36_generation_authorized:true,runtime_promotion_authorized:false};
}

export function buildPlan({humanSelection=null,machineEvaluation=null}={}){
 const configPath=TOOL+'/config.json',lockPath=ROOT+'/docs/ops/PART1_TTS_DIALOGUE_LINE_LOCK.json';
 const historyPath=OLD+'/tts-historical-19-reconciliation.json',ledgerPath=CURRENT+'/tts/reconciliation.json';
 const mappingPath=OLD+'/listening-seed-map.json',listeningReportPath=OLD+'/listening-report.json',referencePath=TOOL+'/reference-manifest.json';
 const config=read(configPath),lock=read(lockPath),history=read(historyPath),ledger=read(ledgerPath),mapping=read(mappingPath),refs=read(referencePath).references;
 assert(hash(mappingPath)===PILOT_MAP_SHA,'immutable_pilot_mapping_hash_drift');
 assert(lock.entries.length===167&&new Set(lock.entries.map(r=>r.ordinal)).size===167,'current_lock_count_or_duplicates'); // 2026-09-16 lane 6: 166→167 (WI-105 split)
 const byOrdinal=new Map(lock.entries.map(r=>[r.ordinal,r]));
 for(const row of lock.entries)assert(sha(Buffer.from(row.transcript,'utf8'))===row.transcript_sha256,'lock_text_hash');
 assert(history.total_prior_bad===19&&history.current_retry_ordinals.length===15,'historical_19_to_15_contract');
 for(const historical of history.rows.filter(r=>r.disposition==='regenerate')){
  const entry=byOrdinal.get(historical.current_ordinal);assert(entry&&key(entry)===key(historical),'historical_identity_drift');
 }
 assert(same(history.current_retry_ordinals.filter(x=>!PILOT.includes(x)).sort((a,b)=>a-b),REMAINING),'remaining_identity_count');
 assert(same(ledger.summary.no_machine_eligible_xvec_ordinals,REMAINING),'current_reconciliation_remaining_drift');
 assert(ledger.rows.length===166&&ledger.summary.missing_ordinals.length===0,'reconciliation_coverage');
 for(const row of ledger.rows)assert(key(row)===key(byOrdinal.get(row.ordinal)),'reconciliation_identity_drift');
 assert(mapping.length===9&&new Set(mapping.map(m=>m.id)).size===9,'pilot_mapping_count');
 for(const ordinal of PILOT){
  const rows=mapping.filter(m=>m.ordinal===ordinal);assert(rows.length===3&&same(rows.map(m=>m.label).sort(),['A','B','C']),'pilot_mapping_labels');
  assert(same(rows.map(m=>m.offset).sort((a,b)=>a-b),OFFSETS),'pilot_mapping_offsets');
 }
 const engine=config.engines.find(e=>e.id==='qwen3-tts-0.6b-base');assert(engine,'qwen_engine_missing');
 assert(engine.model_id==='Qwen/Qwen3-TTS-12Hz-0.6B-Base'&&absolute(engine.model_root)===absolute('E:/DonggriPlatform_Asset/models/tts/Qwen3-TTS-12Hz-0.6B-Base/model'),'fixed_qwen06b_model_contract');
 assert(absolute(engine.python)===absolute('F:/DonggriPlatform_Asset/tools/voice/Qwen3TTS06B/.venv/Scripts/python.exe'),'dedicated_qwen_python_contract');
 const python=absolute(engine.python),candidateRoot=absolute(config.candidate_root);
 assert(bounded(candidateRoot,FROOT),'candidate_root_boundary');noReparse(candidateRoot,FROOT);
 const generator=TOOL+'/generate-qwen-clone.py',runner=TOOL+'/run-qwen-sequential.py';
 assert(!(humanSelection&&machineEvaluation),'single_pilot_authority_required');
 const sourcePaths=[SELF,TOOL+'/evaluate-qwen-pilot.mjs',generator,runner,configPath,lockPath,historyPath,ledgerPath,mappingPath,listeningReportPath,referencePath,
  TOOL+'/speaker-profiles.json',TOOL+'/spoken-text-overrides.json',engine.model_root+'/config.json',engine.model_root+'/generation_config.json'];
 for(const name of ['config.json','generation_config.json','preprocessor_config.json','tokenizer_config.json','normalizer.json','tokenizer.json','vocab.json','merges.txt','special_tokens_map.json','added_tokens.json'])sourcePaths.push(ASR+'/'+name);
 if(humanSelection){assert(path.isAbsolute(humanSelection),'absolute_human_selection_required');sourcePaths.push(humanSelection);}
 if(machineEvaluation){assert(path.isAbsolute(machineEvaluation),'absolute_machine_evaluation_required');sourcePaths.push(machineEvaluation);}
 for(const chapter of lock.chapter_sources){const file=ROOT+'/'+chapter.path;assert(hash(file)===chapter.sha256,'chapter_source_drift');sourcePaths.push(file);}
 for(const ordinal of [...PILOT,...REMAINING]){
  const entry=byOrdinal.get(ordinal),ref=refs[entry.speaker_id];assert(ref?.status==='prepared','reference_not_prepared');
  const source=ROOT+'/'+ref.source;noReparse(source,ROOT);noReparse(ref.slice,candidateRoot);
  assert(hash(source)===ref.source_sha256&&hash(ref.slice)===ref.slice_sha256,'current_reference_hash_drift');
  sourcePaths.push(source,ref.slice);
 }
 for(const row of mapping){
  assert(bounded(row.file,candidateRoot)&&bounded(row.result,candidateRoot),'pilot_path_boundary');
  noReparse(row.file,candidateRoot);noReparse(row.result,candidateRoot);
  assert(hash(row.file)===row.sha256,'pilot_audio_hash_drift');
  const result=read(row.result),entry=byOrdinal.get(row.ordinal);
  assert(result.job_id===row.job_id&&key(result)===key(entry)&&result.seed===row.seed&&result.seed_offset===row.offset,'pilot_identity_drift');
  assert(result.audio.sha256===row.sha256,'pilot_result_audio_hash');
  sourcePaths.push(row.file,row.result);
 }
 const human=humanReceipt(humanSelection?read(humanSelection):null,mapping,hash(mappingPath));
 const machine=machineReceipt(machineEvaluation?read(machineEvaluation):null,read(listeningReportPath),mapping);
 const generationAuthorized=human.ready||machine.ready;
 const batches=OFFSETS.map(offset=>{
  const command=['-B','-X','utf8',generator,'--plan','--jobs',REMAINING.join(','),'--clone-mode','xvec','--seed-offset',String(offset)];
  const plan=JSON.parse(execFileSync(python,command,{cwd:ROOT,encoding:'utf8',timeout:60000,maxBuffer:4*1024*1024,windowsHide:true}));
  assert(plan.jobs===12&&plan.rows.length===12&&same(plan.rows.map(j=>j.ordinal),REMAINING),'generator_job_set');
  for(const job of plan.rows){
   assert(path.isAbsolute(job.output)&&path.isAbsolute(job.result),'generator_output_must_be_absolute');
   assert(key(job)===key(byOrdinal.get(job.ordinal))&&job.clone_mode==='xvec'&&job.seed_offset===offset&&job.seed===51000+job.ordinal+offset,'generator_identity_seed');
   const expected=sha(Buffer.from(`qwen3-tts-0.6b-base|xvec|${job.pointer}|${job.text_sha256}|${job.seed}|${job.reference_slice_sha256}`)).slice(0,20);
   assert(job.job_id===expected,'generator_job_id');
   const expectedDirectory=path.join(candidateRoot,job.chapter_id.toLowerCase(),job.speaker_id.replace('npc_',''),String(job.ordinal).padStart(3,'0'),'qwen3-tts-0.6b-base-xvec');
   assert(absolute(job.output)===path.join(expectedDirectory,expected+'.wav')&&absolute(job.result)===path.join(expectedDirectory,expected+'.result.json'),'generator_output_path');
   noReparse(job.output,candidateRoot);noReparse(job.result,candidateRoot);
   assert(!existsAny(job)&&!previousAttempt(job),'output_or_attempt_collision:'+job.ordinal+':'+offset);
   assert(hash(job.reference_slice)===job.reference_slice_sha256,'job_reference_hash');
  }
  return {offset,jobs:plan.rows.map(({collision,...job})=>job)};
 });
 assert(new Set(batches.flatMap(b=>b.jobs.map(j=>j.job_id))).size===36,'unique_36_jobs');
 const protectedPaths=new Set();
 for(const candidate of ledger.candidates){
  for(const row of [candidate.result,candidate.audio]){
   assert(bounded(row.path,candidateRoot),'historical_candidate_boundary');
   noReparse(row.path,candidateRoot);
   assert(hash(row.path)===row.sha256,'historical_candidate_drift');protectedPaths.add(absolute(row.path));
  }
 }
 const externalModelFiles=[...walkFiles(engine.model_root),...walkFiles(ASR)].filter(p=>/\.(safetensors|bin)$|\.index\.json$/i.test(p));
 const modelRoles={qwen_main:absolute(engine.model_root+'/model.safetensors'),
  qwen_speech_tokenizer:absolute(engine.model_root+'/speech_tokenizer/model.safetensors'),whisper_small:absolute(ASR+'/model.safetensors')};
 assert(Object.values(modelRoles).every(file=>externalModelFiles.map(absolute).includes(file)),'exact_model_role_weights_missing');
 const modelInputNames=new Set(['config.json','generation_config.json','configuration.json','preprocessor_config.json','processor_config.json',
  'tokenizer_config.json','tokenizer.json','vocab.json','merges.txt','special_tokens_map.json','added_tokens.json','normalizer.json']);
 const qwenInputs=walkFiles(engine.model_root).filter(file=>modelInputNames.has(path.basename(file))&&!path.relative(engine.model_root,file).split(path.sep).includes('.cache'));
 assert(qwenInputs.some(file=>file.endsWith(path.join('speech_tokenizer','config.json')))&&qwenInputs.some(file=>path.basename(file)==='vocab.json'),'qwen_processor_inputs_missing');
 sourcePaths.push(...qwenInputs);
 assert(externalModelFiles.some(p=>p.endsWith('model.safetensors'))&&externalModelFiles.length>=3,'model_weight_files_missing');
 for(const file of externalModelFiles){assert(bounded(file,'E:/DonggriPlatform_Asset/models'),'model_weight_boundary');noReparse(file,'E:/DonggriPlatform_Asset/models');}
 const externalSet=new Set(externalModelFiles.map(absolute));
 const dependencies=[...new Set([...sourcePaths,...externalModelFiles].map(absolute))].sort().map(file=>({...statFile(file),backup_policy:externalSet.has(file)?'reference-existing-E-model-authority':'copy-independent-E-input'}));
 const protectedFiles=[...protectedPaths].sort().map(statFile);
 const contract={schema:'donggrol.p1.qwen_next36_plan.v1',approval:APPROVAL,python,runner:absolute(runner),candidate_root:candidateRoot,
  remaining_ordinals:REMAINING,pilot_ordinals:PILOT,offsets:OFFSETS,new_candidates:36,preserved_pilot_candidates:9,total_candidates_in_approved_retry_lane:45,
  historical_maximum:57,human_receipt:human,human_selection_file:humanSelection?absolute(humanSelection):null,
  machine_receipt:machine,machine_evaluation_file:machineEvaluation?absolute(machineEvaluation):null,
  dependencies,protected_files:protectedFiles,batches,
  expected_absent_paths:batches.flatMap(b=>b.jobs.flatMap(j=>[j.output,j.result,j.output+'.part',j.result+'.part'])),
  attempt_output_scopes:batches.flatMap(b=>b.jobs.map(j=>({directory:path.join(path.dirname(j.output),'attempts'),name_suffix:'-'+j.job_id}))),
  attempt_root:FROOT+'/p1-next36-attempts',backup_root:EROOT,
  cpu_threads:2,asr_device:'cpu',asr_model:ASR,model_weight_roles:modelRoles,
  batch_timeout_seconds:BATCH_TIMEOUT_MS/1000,batch_timeout_basis:'202 historical result timestamps: maximum 1759.663s (includes generation/ASR/waiting, not isolated inference). Twelve times this observed maximum is 5.866h; fixed 8h adds 2.134h margin. This is a watchdog bound, not a latency prediction.',
  model_weights_full_hash_verified:Object.values(modelRoles).every(file=>dependencies.some(row=>row.file===file&&/^[a-f0-9]{64}$/.test(row.sha256))),
  model_weight_backup_policy:'existing-E-read-authorities-no-duplicate-weight-copy',clone_mode:'xvec',automatic_retries:0,runtime_promotion_authorized:false};
 return {schema:'donggrol.p1.qwen_next36_packet.v1',status:generationAuthorized?'ready_for_exact_apply_confirmation':'hold_human_pilot',plan_digest:sha(Buffer.from(stable(contract))),contract,writes:0};
}

function verifyFiles(rows,{includeModelWeights=false}={}){
 for(const row of rows){
  if(row.backup_policy==='reference-existing-E-model-authority'&&!includeModelWeights)continue;
  assert(fs.existsSync(row.file)&&hash(row.file)===row.sha256,'preapply_hash_drift:'+row.file);
 }
}
function preserve(file,destination,records){
 fs.mkdirSync(path.dirname(destination),{recursive:true});fs.copyFileSync(file,destination,fs.constants.COPYFILE_EXCL);
 const recorded=statFile(file);assert(hash(destination)===recorded.sha256,'backup_hash_mismatch');records.push({...recorded,backup:absolute(destination)});
}
function walkFiles(dir){
 if(!fs.existsSync(dir))return [];
 return fs.readdirSync(dir,{withFileTypes:true}).flatMap(entry=>{
  const file=path.join(dir,entry.name);assert(!entry.isSymbolicLink(),'attempt_reparse');
  return entry.isDirectory()?walkFiles(file):entry.isFile()?[file]:[];
 });
}
export function ownedGenerationAttempts(c,result){
 const batch=c.batches.find(b=>b.offset===result.offset);assert(batch,'owned_batch_offset');
 const manifest=read(result.generation);
 assert(manifest.schema==='donggrol.qwen_generation_batch.v1'&&manifest.seed_offset===batch.offset&&manifest.clone_mode==='xvec','owned_manifest_identity');
 assert(manifest.selector===c.remaining_ordinals.join(',')&&manifest.jobs===12&&Array.isArray(manifest.attempts),'owned_manifest_job_set');
 const seen=new Set();
 const attempts=manifest.attempts.map(row=>{
  const job=batch.jobs.find(j=>j.job_id===row.job?.job_id);assert(job&&!seen.has(job.job_id),'owned_manifest_job_identity');seen.add(job.job_id);
  assert(key(row.job)===key(job)&&row.job.seed===job.seed&&row.job.seed_offset===batch.offset,'owned_manifest_text_seed');
  assert(absolute(row.job.output)===absolute(job.output)&&absolute(row.job.result)===absolute(job.result),'owned_manifest_output_paths');
  const directory=absolute(row.attempt_dir),expectedParent=path.join(path.dirname(job.output),'attempts');
  assert(path.dirname(directory)===expectedParent&&new RegExp('^\\d{8}T\\d{12}Z-'+job.job_id+'$').test(path.basename(directory)),'owned_attempt_path');
  noReparse(directory,c.candidate_root);
  if(row.attempt_wav){
   assert(absolute(row.attempt_wav)===path.join(directory,job.job_id+'.wav'),'owned_attempt_wav_path');
   assert(row.metrics?.sha256&&hash(row.attempt_wav)===row.metrics.sha256,'owned_attempt_wav_sha');
  }
  return {...row,job,attempt_dir:directory};
 });
 return {manifest:statFile(result.generation),attempts};
}
export function stopOwnedTree(proc,run=execFileSync){
 assert(Number.isInteger(proc.pid)&&proc.pid>0&&proc.exitCode===null,'owned_process_must_still_be_live');
 return run('C:/Windows/System32/taskkill.exe',['/PID',String(proc.pid),'/T','/F'],{encoding:'utf8',timeout:20000,windowsHide:true});
}
export async function child(command,logFile,{spawnProcess=spawn,stopTree=stopOwnedTree,armTimeout=setTimeout,cancelTimeout=clearTimeout}={}){
 const fd=fs.openSync(logFile,'wx');
 try{
  const proc=spawnProcess(command[0],command.slice(1),{cwd:ROOT,windowsHide:true,stdio:['ignore',fd,fd],env:{...process.env,PYTHONIOENCODING:'utf-8',OMP_NUM_THREADS:'2',MKL_NUM_THREADS:'2'}});
  console.error(JSON.stringify({phase:'running-one-fixed-batch',pid:proc.pid,log:logFile}));
  const watchdog={timeout_seconds:BATCH_TIMEOUT_MS/1000,fired:false,owned_pid:proc.pid??null,termination_requested:false};
  return await new Promise(resolve=>{
   let settled=false,timer;
   const finish=outcome=>{if(settled)return;settled=true;cancelTimeout(timer);resolve(outcome);};
   timer=armTimeout(()=>{
    if(proc.exitCode!==null)return;
    watchdog.fired=true;
    console.error(JSON.stringify({phase:'owned-batch-timeout',pid:proc.pid,scope:'this-runner-and-its-children-only'}));
    try{
     stopTree(proc);watchdog.termination_requested=true;
     finish({exit:124,writer_quiescence:true,watchdog});
    }catch(error){
     watchdog.stop_error=String(error);
     console.error(JSON.stringify({phase:'owned-stop-failed-quiescence-unknown',pid:proc.pid,error:String(error),mutable_output_backup_allowed:false}));
     finish({exit:124,writer_quiescence:false,watchdog});
    }
    // A failed stop may leave this owned tree alive. Do not wait forever or read its outputs.
    proc.unref();
   },BATCH_TIMEOUT_MS);
   proc.on('error',()=>finish({exit:-1,writer_quiescence:!proc.pid,watchdog}));
   proc.on('close',code=>finish({exit:watchdog.fired?124:code??-1,writer_quiescence:!watchdog.stop_error,watchdog}));
  });
 }finally{fs.closeSync(fd);}
}
export async function applyPlan(packet,{digest,attempt,confirm=false,confirmHuman=false,confirmMachine=false,runChild=child}){
 const c=packet.contract;
 assert(confirm,'explicit_apply_confirmation_required');
 const humanReady=c.human_receipt.ready===true,machineReady=c.machine_receipt?.ready===true;
 assert(humanReady||machineReady,'human_pilot_hold_or_machine_evaluation_required');
 assert((humanReady&&confirmHuman)||(machineReady&&confirmMachine),'explicit_pilot_authority_confirmation_required');
 assert((humanReady||machineReady)&&packet.status==='ready_for_exact_apply_confirmation','pilot_authority_hold');
 assert(digest===packet.plan_digest,'plan_digest_mismatch');
 assert(digest===sha(Buffer.from(stable(c))),'plan_contract_digest_mismatch');
 const pilotMapPath=OLD+'/listening-seed-map.json';
 if(humanReady){
  assert(c.human_selection_file&&path.isAbsolute(c.human_selection_file),'human_selection_file_required');
  const selectionAuthority=c.dependencies.find(row=>row.file===absolute(c.human_selection_file));
  assert(selectionAuthority&&hash(c.human_selection_file)===selectionAuthority.sha256,'human_selection_dependency_hash');
  const independentlyRead=humanReceipt(read(c.human_selection_file),read(pilotMapPath),hash(pilotMapPath));
  assert(independentlyRead.ready&&same(independentlyRead,c.human_receipt),'human_selection_receipt_revalidation');
 }
 if(machineReady){
  assert(c.machine_evaluation_file&&path.isAbsolute(c.machine_evaluation_file),'machine_evaluation_file_required');
  const machineAuthority=c.dependencies.find(row=>row.file===absolute(c.machine_evaluation_file));
  assert(machineAuthority&&hash(c.machine_evaluation_file)===machineAuthority.sha256,'machine_evaluation_dependency_hash');
  const independentlyRead=machineReceipt(read(c.machine_evaluation_file),read(OLD+'/listening-report.json'),read(pilotMapPath));
  assert(independentlyRead.ready&&same(independentlyRead,c.machine_receipt),'machine_evaluation_receipt_revalidation');
 }
 assert(/^\d{8}T\d{9}Z-[a-f0-9]{8}$/.test(attempt??''),'attempt_id');
 const runDir=path.join(c.attempt_root,attempt),backup=path.join(c.backup_root,attempt);
 noReparse(runDir,FROOT);noReparse(backup,EROOT);
 assert(!fs.existsSync(runDir)&&!fs.existsSync(backup),'attempt_already_exists_no_retry');
 verifyFiles(c.dependencies,{includeModelWeights:true});verifyFiles(c.protected_files);
 for(const job of c.batches.flatMap(b=>b.jobs))assert(!existsAny(job)&&!previousAttempt(job),'output_collision_before_backup');
 fs.mkdirSync(path.dirname(backup),{recursive:true});fs.mkdirSync(backup);
 const copied=[],results=[],errors=[],ownershipAuthorities=[],uncollectedOutputs=[];
 let phase='preflight',runCreated=false,writerQuiescence=true;
 try{
  for(const [index,row]of c.dependencies.entries())if(row.backup_policy!=='reference-existing-E-model-authority')preserve(row.file,path.join(backup,'inputs',`${index}-${path.basename(row.file)}`),copied);
  jsonExclusive(path.join(backup,'prechange-manifest.json'),{attempt,plan_digest:digest,contract:c,backups:copied});
  verifyFiles(c.dependencies);verifyFiles(c.protected_files);
  fs.mkdirSync(path.dirname(runDir),{recursive:true});fs.mkdirSync(runDir);runCreated=true;
  jsonExclusive(path.join(runDir,'plan.json'),packet);
  preserve(path.join(runDir,'plan.json'),path.join(backup,'run','plan.json'),copied);
  phase='applying';
  for(const batch of c.batches){
   verifyFiles(c.dependencies,{includeModelWeights:true});verifyFiles(c.protected_files);
   for(const job of batch.jobs)assert(!existsAny(job)&&!previousAttempt(job),'output_collision_before_batch');
   const generation=path.join(runDir,`offset-${batch.offset}.generation.json`),qa=path.join(runDir,`offset-${batch.offset}.qa.json`),log=path.join(runDir,`offset-${batch.offset}.log`);
   const command=[c.python,'-B','-X','utf8',c.runner,'--apply','--jobs',c.remaining_ordinals.join(','),'--seed-offset',String(batch.offset),
    '--approval',c.approval,'--confirm-qwen-generate','--generation-manifest',generation,'--batch-out',qa,'--cpu-threads','2'];
   jsonExclusive(path.join(runDir,`offset-${batch.offset}.command.json`),{command,phase:'authorized_predetermined_candidates',automatic_retry:false});
   preserve(path.join(runDir,`offset-${batch.offset}.command.json`),path.join(backup,'run',`offset-${batch.offset}.command.json`),copied);
   const outcome=await runChild(command,log);results.push({offset:batch.offset,...outcome,qa,generation});
   writerQuiescence=outcome.writer_quiescence===true;
   assert(writerQuiescence,'owned_writer_quiescence_unknown_no_mutable_backup');
   assert(outcome.exit===0,'child_failed_no_retry:'+batch.offset+':'+outcome.exit);
   const owned=ownedGenerationAttempts(c,results.at(-1));ownershipAuthorities.push(owned.manifest);
   assert(owned.attempts.length===12,'owned_complete_job_count');
   const report=read(qa);assert(report.jobs===12&&report.results.length===12&&!report.failed_closed&&!report.not_started,'qa_incomplete_no_retry');
   for(const job of batch.jobs){
    assert(fs.existsSync(job.output)&&fs.existsSync(job.result)&&!fs.existsSync(job.output+'.part')&&!fs.existsSync(job.result+'.part'),'candidate_incomplete');
    const result=read(job.result);assert(result.job_id===job.job_id&&key(result)===key(job)&&result.seed===job.seed,'output_identity');
    const owner=owned.attempts.find(row=>row.job.job_id===job.job_id);
    assert(absolute(result.attempt_dir)===owner.attempt_dir&&result.audio.sha256===owner.metrics.sha256,'output_attempt_ownership');
    assert(hash(job.output)===result.audio.sha256&&!result.human_listening_approved&&!result.runtime_promotion_authorized,'output_sha_or_promotion');
   }
   verifyFiles(c.dependencies);verifyFiles(c.protected_files);
   // Back up each completed batch before proceeding to the next fixed offset.
   for(const job of batch.jobs)for(const file of [job.output,job.result])preserve(file,path.join(backup,'candidates',String(job.ordinal),path.basename(file)),copied);
  }
  phase='candidate-generated-pending-human';
 }catch(error){errors.push(String(error));phase=results.length?'failed-closed committed':'failed_closed';}
 finally{
  const already=new Set(copied.map(r=>r.file));
  const recover=[];
  if(writerQuiescence){
  for(const execution of results){
   try{
    // Only this unique parent's manifest proves ownership. Never enumerate sibling attempts by suffix.
    const owned=ownedGenerationAttempts(c,execution);ownershipAuthorities.push(owned.manifest);
    for(const owner of owned.attempts){
     const job=owner.job;
     for(const file of [job.output,job.result,job.output+'.part',job.result+'.part']){
      if(!fs.existsSync(file)||already.has(absolute(file)))continue;
      try{
       if(file===job.output||file===job.output+'.part')assert(owner.metrics?.sha256&&hash(file)===owner.metrics.sha256,'candidate_owned_wav_sha');
       else{const content=read(file);assert(content.job_id===job.job_id&&key(content)===key(job)&&absolute(content.attempt_dir)===owner.attempt_dir&&content.audio.sha256===owner.metrics?.sha256,'candidate_owned_result_identity');}
       recover.push({file,dest:path.join(backup,'candidates',String(job.ordinal),path.basename(file))});
      }catch(error){uncollectedOutputs.push({file,reason:String(error)});}
     }
     try{for(const file of walkFiles(owner.attempt_dir))recover.push({file,dest:path.join(backup,'generation-attempts',path.basename(owner.attempt_dir),path.relative(owner.attempt_dir,file))});}
     catch(error){errors.push('collect-owned-attempt:'+String(error));}
    }
   }catch(error){uncollectedOutputs.push({offset:execution.offset,generation_manifest:execution.generation,reason:'ownership_unverified:'+String(error)});}
  }
  try{for(const file of walkFiles(runDir))if(!already.has(absolute(file)))recover.push({file,dest:path.join(backup,'run',path.relative(runDir,file))});}
  catch(error){errors.push('collect-run:'+String(error));}
  for(const row of recover)try{preserve(row.file,row.dest,copied);}catch(error){errors.push('preserve:'+String(error));}
  try{verifyFiles(c.dependencies,{includeModelWeights:true});verifyFiles(c.protected_files);}catch(error){errors.push(String(error));}
  }else{
   errors.push('mutable-output-collection-skipped-owned-writer-quiescence-unknown');
   uncollectedOutputs.push(...c.batches.flatMap(b=>b.jobs.map(job=>({ordinal:job.ordinal,offset:b.offset,output:job.output,result:job.result,attempt_parent:path.join(path.dirname(job.output),'attempts'),reason:'writer_quiescence_unknown_do_not_read_or_copy'}))));
  }
  const generatedEvidence=!writerQuiescence||recover.some(r=>!bounded(r.file,runDir))||copied.some(r=>r.backup.includes(path.sep+'candidates'+path.sep));
  if(errors.length)phase=generatedEvidence?'failed-closed committed':'failed_closed';
  const receipt={schema:'donggrol.p1.qwen_next36_receipt.v1',attempt,phase,plan_digest:digest,backup,run_dir:runDir,results,errors:[...errors],copied,
   writer_quiescence:writerQuiescence,mutable_output_backup_skipped:!writerQuiescence,
   parent_pid:process.pid,ownership_authorities:ownershipAuthorities,uncollected_outputs:uncollectedOutputs,
   owned_process_recovery:results.filter(r=>r.writer_quiescence===false).map(r=>({offset:r.offset,...r.watchdog,
    instruction:'Check the recorded owned PID identity and descendants before any recovery; do not terminate unrelated TTS processes or treat parent close as child-tree exit.'})),
   preserved_existing_files:c.protected_files.length,pilot_candidates_preserved:9,new_candidate_cap:36,total_retry_lane_cap:45,
   automatic_retries:0,runtime_promotion_authorized:false,at_utc:new Date().toISOString()};
  const destinations=[backup,...runCreated?[runDir]:[]],writeErrors=[];
  for(const dir of destinations)try{jsonExclusive(path.join(dir,'apply-result.json'),receipt);}catch(error){writeErrors.push('receipt-write:'+String(error));}
  if(!writeErrors.length)return receipt;
  // Original receipt bytes are immutable and identical. Delivery failures are separate evidence.
  const failedReceipt={...receipt,phase:generatedEvidence?'failed-closed committed':'failed_closed',errors:[...receipt.errors,...writeErrors],
   original_receipt_sha256:sha(Buffer.from(JSON.stringify(receipt,null,2)+'\n')),receipt_delivery_failed:true};
  for(const dir of destinations)try{jsonExclusive(path.join(dir,'receipt-write-failure.json'),failedReceipt);}catch(error){console.error(JSON.stringify({phase:'failure-receipt-unavailable',directory:dir,error:String(error)}));}
  return failedReceipt;
 }
}

async function main(){
 const args=process.argv.slice(2),value=name=>args.find(x=>x.startsWith(name+'='))?.slice(name.length+1);
 assert(args.filter(x=>x==='--plan'||x==='--apply').length===1,'exactly_one_mode');
 const known=['--plan','--apply','--confirm-next36','--confirm-human-pilot-listened','--confirm-machine-evaluation'];
 for(const arg of args)assert(known.includes(arg)||['--human-selection=','--machine-evaluation=','--plan-digest=','--attempt-id='].some(prefix=>arg.startsWith(prefix)),'unknown_argument');
 for(const prefix of ['--human-selection=','--machine-evaluation=','--plan-digest=','--attempt-id='])assert(args.filter(x=>x.startsWith(prefix)).length<=1,'duplicate_argument');
 const packet=buildPlan({humanSelection:value('--human-selection')??null,machineEvaluation:value('--machine-evaluation')??null});
 if(args.includes('--plan'))return console.log(JSON.stringify(packet,null,2));
 const result=await applyPlan(packet,{digest:value('--plan-digest'),attempt:value('--attempt-id'),confirm:args.includes('--confirm-next36'),confirmHuman:args.includes('--confirm-human-pilot-listened'),confirmMachine:args.includes('--confirm-machine-evaluation')});
 console.log(JSON.stringify(result,null,2));if(result.errors.length)process.exitCode=1;
}
if(process.argv[1]&&absolute(process.argv[1])===absolute(SELF))main().catch(error=>{console.error(JSON.stringify({phase:'failed_closed',error:String(error),automatic_retries:0}));process.exitCode=1;});
