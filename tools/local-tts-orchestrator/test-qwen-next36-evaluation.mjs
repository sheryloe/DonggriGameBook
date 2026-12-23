import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {evaluateNext36,renderDashboard,SCHEMA,canonicalNormalize,legacyApproxNormalize} from './evaluate-qwen-next36.mjs';
import {editDistance} from './evaluate-qwen-pilot.mjs';

const ordinals=[1,3,23,29,31,36,38,68,80,136,141,161],offsets=[1000,2000,3000],files=new Map();
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const jobs=offsets.map(offset=>({offset,jobs:ordinals.map(ordinal=>{
 const job_id=`job-${ordinal}-${offset}`,output=`C:\\virtual\\${job_id}.wav`,result=`C:\\virtual\\${job_id}.json`,text='판매 불가',spoken_text='판매 불가';
 const wav=Buffer.from(job_id);files.set(output,wav);
 const transcript=offset===1000?'판매 불가':offset===2000?'판매 불과':'완전히 다름';
 const expectedNormalized=legacyApproxNormalize(text),heardNormalized=legacyApproxNormalize(transcript);
 const distance=editDistance(expectedNormalized,heardNormalized),cer=distance/expectedNormalized.length;
 files.set(result,{schema:'donggrol.qwen_clone_result.v1',job_id,ordinal,seed_offset:offset,seed:51000+ordinal+offset,text_sha256:`text-${ordinal}`,pointer:`P${ordinal}`,clone_mode:'xvec',runtime_promotion_authorized:false,human_listening_approved:false,
  audio:{path:output,sha256:sha(wav),duration_seconds:1.4+offset/10000,channels:1,clipped_samples:0,leading_silence_seconds:.1,trailing_silence_seconds:.1,passed:true},
  asr:{transcript,strict_exact_match:text===transcript,normalized_exact_match:canonicalNormalize(text)===canonicalNormalize(transcript),legacy_normalized_exact_match:distance===0,
   approximation_policy:'legacy-numeral-and-punctuation-v1',normalized_edit_distance:distance,normalized_reference_characters:expectedNormalized.length,normalized_cer:cer,approximate_threshold:.15,approximate_pass:cer<=.15}});
 return {job_id,ordinal,seed_offset:offset,seed:51000+ordinal+offset,text_sha256:`text-${ordinal}`,pointer:`P${ordinal}`,clone_mode:'xvec',speaker_label:'화자',text,spoken_text,output,result};})}));
const plan={schema:'donggrol.p1.qwen_next36_packet.v1',status:'ready_for_exact_apply_confirmation',plan_digest:'plan-digest',contract:{approval:'APR-DGB-QUEST-011',automatic_retries:0,runtime_promotion_authorized:false,offsets,remaining_ordinals:ordinals,batches:jobs}};
const apply={schema:'donggrol.p1.qwen_next36_receipt.v1',plan_digest:'plan-digest',attempt:'attempt',phase:'candidate-generated-pending-human',errors:[],automatic_retries:0,runtime_promotion_authorized:false,writer_quiescence:true,results:offsets.map(offset=>({offset,exit:0,writer_quiescence:true}))};
const io={exists:file=>files.has(file),readJson:file=>structuredClone(files.get(file)),hashFile:file=>sha(files.get(file))};
const cases=[],check=(name,fn)=>{fn();cases.push(name);};
const first=evaluateNext36(plan,apply,io),second=evaluateNext36(structuredClone(plan),structuredClone(apply),io);
check('schema-and-deterministic-digest',()=>{assert.equal(first.schema,SCHEMA);assert.equal(first.receipt_digest,second.receipt_digest);});
check('all-36-scored',()=>assert.equal(first.rows.flatMap(row=>row.candidates).length,36));
check('one-selection-per-ordinal',()=>{assert.equal(first.selected_count,12);assert(first.selected_ids.every(id=>id.endsWith('-1000')));});
check('candidate-and-runtime-boundaries',()=>{assert.equal(first.candidate_files_modified,0);assert.equal(first.runtime_promotion_authorized,false);assert.equal(first.human_receipt_created,false);});
check('all-metrics-present',()=>{for(const c of first.rows.flatMap(row=>row.candidates)){assert.equal(typeof c.transcript.raw.cer,'number');assert.equal(typeof c.transcript.canonical.exact,'boolean');assert.equal(typeof c.transcript.legacy.cer,'number');assert.equal(typeof c.acoustic.effective_cps,'number');}});
check('approximate-failure-reason',()=>assert(first.rows.flatMap(row=>row.candidates).filter(c=>c.offset===3000).every(c=>c.reject_reasons.includes('approximate_transcript_required'))));
check('all-rejected-supported',()=>{const changed=structuredClone(files.get('C:\\virtual\\job-1-1000.json'));changed.audio.passed=false;files.set('C:\\virtual\\job-1-1000.json',changed);for(const offset of [2000,3000]){const key=`C:\\virtual\\job-1-${offset}.json`,row=structuredClone(files.get(key));row.asr.approximate_pass=false;files.set(key,row);}const result=evaluateNext36(plan,apply,io);assert.deepEqual(result.rejected_all_ordinals,[1]);});
check('apply-errors-fail-closed',()=>assert.throws(()=>evaluateNext36(plan,{...apply,errors:['failure']},io),/apply_errors/));
check('audio-hash-drift-fail-closed',()=>{const key='C:\\virtual\\job-3-1000.wav',original=files.get(key);files.set(key,Buffer.from('drift'));assert.throws(()=>evaluateNext36(plan,apply,io),/candidate_audio_hash/);files.set(key,original);});
check('dashboard-summary',()=>assert(renderDashboard(first).includes('12/12 추천')));
console.log(JSON.stringify({pass:true,count:cases.length,cases,selected_count:first.selected_count,candidate_files_modified:0,runtime_promotion_authorized:false},null,2));
