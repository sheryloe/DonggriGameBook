import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {editDistance,TARGET_CPS} from './evaluate-qwen-pilot.mjs';

export const SCHEMA='donggrol.p1.qwen_next36_machine_evaluation.v1';
const OFFSETS=[1000,2000,3000];
const EXPECTED_ORDINALS=[1,3,23,29,31,36,38,68,80,136,141,161];
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const stable=value=>JSON.stringify(value,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
const assert=(ok,message)=>{if(!ok)throw Error(message);};
const round=value=>Math.round(value*10000)/10000;
const defaultHash=file=>sha(fs.readFileSync(file));

export function canonicalNormalize(text){return String(text).toLowerCase().replace(/[^0-9a-z가-힣]/g,'');}
export function legacyApproxNormalize(text){
 let value=String(text);
 for(const [source,target] of [['하나','1'],['둘','2'],['셋','3'],['넷','4'],['다섯','5'],['여섯','6'],['일곱','7'],['여덟','8'],['아홉','9'],['열여덟','18'],['열','10']])value=value.replaceAll(source,target);
 return value.replace(/[\s.,!?…·"'“”‘’]/g,'');
}
function transcriptMetrics(expected,heard,threshold){
 const expectedCanonical=canonicalNormalize(expected),heardCanonical=canonicalNormalize(heard);
 const expectedLegacy=legacyApproxNormalize(expected),heardLegacy=legacyApproxNormalize(heard);
 const rawDistance=editDistance(expected,heard),legacyDistance=editDistance(expectedLegacy,heardLegacy);
 const legacyCer=expectedLegacy.length?legacyDistance/expectedLegacy.length:(heardLegacy.length?null:0);
 return {raw:{expected,heard,strict_exact:expected===heard,edit_distance:rawDistance,cer:round(rawDistance/Math.max(Array.from(expected).length,1))},
  canonical:{expected_normalized:expectedCanonical,heard_normalized:heardCanonical,exact:expectedCanonical===heardCanonical},
  legacy:{policy:'legacy-numeral-and-punctuation-v1',expected_normalized:expectedLegacy,heard_normalized:heardLegacy,exact:expectedLegacy===heardLegacy,
   edit_distance:legacyDistance,reference_characters:expectedLegacy.length,cer:legacyCer===null?null:round(legacyCer),threshold,approximate_pass:legacyCer!==null&&legacyCer<=threshold}};
}

function compare(left,right){
 if(left.eligible!==right.eligible)return left.eligible?-1:1;
 if(left.transcript.canonical.exact!==right.transcript.canonical.exact)return left.transcript.canonical.exact?-1:1;
 if(left.transcript.legacy.cer!==right.transcript.legacy.cer)return left.transcript.legacy.cer-right.transcript.legacy.cer;
 if(left.acoustic.target_distance!==right.acoustic.target_distance)return left.acoustic.target_distance-right.acoustic.target_distance;
 if(left.acoustic.leading_silence_seconds!==right.acoustic.leading_silence_seconds)return left.acoustic.leading_silence_seconds-right.acoustic.leading_silence_seconds;
 return left.job_id.localeCompare(right.job_id,'en');
}

export function evaluateNext36(plan,applyReceipt,{readJson=file=>JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,'')),exists=fs.existsSync,hashFile=defaultHash,targetCps=TARGET_CPS}={}){
 assert(plan?.schema==='donggrol.p1.qwen_next36_packet.v1','plan_schema');
 assert(plan.status==='ready_for_exact_apply_confirmation','plan_not_authorized');
 const contract=plan.contract;
 assert(contract.approval==='APR-DGB-QUEST-011','approval');
 assert(contract.automatic_retries===0&&contract.runtime_promotion_authorized===false,'plan_safety_contract');
 assert(JSON.stringify(contract.offsets)===JSON.stringify(OFFSETS),'offset_contract');
 assert(JSON.stringify(contract.remaining_ordinals)===JSON.stringify(EXPECTED_ORDINALS),'ordinal_contract');
 assert(contract.batches.length===3&&contract.batches.every(batch=>batch.jobs.length===12),'batch_contract');
 assert(applyReceipt?.schema==='donggrol.p1.qwen_next36_receipt.v1','apply_receipt_schema');
 assert(applyReceipt.plan_digest===plan.plan_digest,'apply_plan_digest');
 assert(applyReceipt.phase==='candidate-generated-pending-human','apply_not_complete');
 assert(Array.isArray(applyReceipt.errors)&&applyReceipt.errors.length===0,'apply_errors');
 assert(applyReceipt.automatic_retries===0&&applyReceipt.runtime_promotion_authorized===false,'apply_safety_contract');
 assert(applyReceipt.writer_quiescence===true,'writer_quiescence');
 assert(OFFSETS.every(offset=>applyReceipt.results.some(row=>row.offset===offset&&row.exit===0&&row.writer_quiescence===true)),'apply_batch_results');
 const jobs=contract.batches.flatMap(batch=>batch.jobs.map(job=>({...job,offset:batch.offset})));
 assert(jobs.length===36&&new Set(jobs.map(job=>job.job_id)).size===36,'job_count_or_duplicate');
 const evaluated=jobs.map(job=>{
  assert(exists(job.output)&&exists(job.result),'candidate_missing:'+job.job_id);
  const result=readJson(job.result);
  assert(result.schema==='donggrol.qwen_clone_result.v1'&&result.job_id===job.job_id,'result_identity:'+job.job_id);
  assert(result.ordinal===job.ordinal&&result.seed_offset===job.offset&&result.seed===job.seed,'result_seed_identity:'+job.job_id);
  assert(result.text_sha256===job.text_sha256&&result.pointer===job.pointer&&result.clone_mode==='xvec','result_text_identity:'+job.job_id);
  assert(result.runtime_promotion_authorized===false&&result.human_listening_approved===false,'candidate_authority_drift:'+job.job_id);
  assert(path.resolve(result.audio.path)===path.resolve(job.output)&&result.audio.sha256===hashFile(job.output),'candidate_audio_hash:'+job.job_id);
  const threshold=Number(result.asr.approximate_threshold);
  const transcript=transcriptMetrics(job.spoken_text,result.asr.transcript,threshold);
  assert(result.asr.strict_exact_match===transcript.raw.strict_exact,'asr_strict_exact_drift:'+job.job_id);
  assert(result.asr.normalized_exact_match===transcript.canonical.exact,'asr_canonical_exact_drift:'+job.job_id);
  assert(result.asr.legacy_normalized_exact_match===transcript.legacy.exact,'asr_legacy_exact_drift:'+job.job_id);
  assert(result.asr.approximation_policy===transcript.legacy.policy,'asr_legacy_policy_drift:'+job.job_id);
  assert(result.asr.normalized_edit_distance===transcript.legacy.edit_distance,'asr_legacy_edit_distance_drift:'+job.job_id);
  assert(result.asr.normalized_reference_characters===transcript.legacy.reference_characters,'asr_legacy_reference_length_drift:'+job.job_id);
  assert((result.asr.normalized_cer===null&&transcript.legacy.cer===null)||round(result.asr.normalized_cer)===transcript.legacy.cer,'asr_legacy_cer_drift:'+job.job_id);
  assert(result.asr.approximate_pass===transcript.legacy.approximate_pass,'asr_approximate_pass_drift:'+job.job_id);
  const mechanical=result.audio.passed===true&&result.audio.channels===1&&result.audio.clipped_samples===0;
  const approximate=result.asr.approximate_pass===true;
  const active=Number(result.audio.duration_seconds)-Number(result.audio.leading_silence_seconds)-Number(result.audio.trailing_silence_seconds);
  const cps=active>0?Array.from(transcript.canonical.expected_normalized).length/active:null;
  const reject=[];
  if(!mechanical)reject.push('mechanical_required');
  if(!approximate)reject.push('approximate_transcript_required');
  if(cps===null||!Number.isFinite(cps))reject.push('effective_cps_unavailable');
  return {ordinal:job.ordinal,speaker:job.speaker_label,text:job.text,id:`${job.ordinal}-${job.offset}`,offset:job.offset,job_id:job.job_id,
   wav:path.resolve(job.output),wav_sha256:result.audio.sha256,transcript,approximate_pass:approximate,mechanical_pass:mechanical,
   acoustic:{duration_seconds:result.audio.duration_seconds,active_seconds:round(active),effective_cps:cps===null?null:round(cps),target_cps:targetCps,
    target_distance:cps===null?Number.POSITIVE_INFINITY:round(Math.abs(cps-targetCps)),leading_silence_seconds:result.audio.leading_silence_seconds,
    trailing_silence_seconds:result.audio.trailing_silence_seconds,clipped_samples:result.audio.clipped_samples},
   eligible:reject.length===0,reject_reasons:reject};
 });
 const rows=EXPECTED_ORDINALS.map(ordinal=>{
  const candidates=evaluated.filter(row=>row.ordinal===ordinal).sort(compare).map((row,index)=>({...row,rank:index+1}));
  assert(candidates.length===3,'ordinal_candidate_count:'+ordinal);
  const winner=candidates.find(row=>row.eligible)??null;
  return {ordinal,speaker:candidates[0].speaker,text:candidates[0].text,status:winner?'machine_selected':'machine_rejected_all',
   selected:winner?{id:winner.id,offset:winner.offset,job_id:winner.job_id,wav_sha256:winner.wav_sha256}:null,candidates};
 });
 const body={approval_id:'APR-DGB-QUEST-011',source_plan_digest:plan.plan_digest,source_apply_attempt:applyReceipt.attempt,
  policy:{eligibility:['mechanical_pass','approximate_pass','effective_cps_available'],ranking:['normalized_exact_desc','normalized_cer_asc','effective_cps_target_distance_asc','leading_silence_asc','job_id_asc'],
   canonical_normalization:'lowercase then retain only 0-9, a-z, and Hangul syllables',legacy_approximation:'ordered Korean numeral substitution then legacy punctuation/whitespace removal',effective_cps:'canonical normalized expected characters / (duration - leading silence - trailing silence)',target_cps:targetCps},
  rows,selected_ids:rows.map(row=>row.selected?.id??null),selected_count:rows.filter(row=>row.selected).length,rejected_all_ordinals:rows.filter(row=>!row.selected).map(row=>row.ordinal),
  candidate_files_modified:0,human_receipt_created:false,human_listening_approved:false,runtime_promotion_authorized:false};
 return {...body,schema:SCHEMA,receipt_digest:sha(Buffer.from(stable(body)))};
}

const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function renderDashboard(receipt){
 const cards=receipt.rows.map(row=>`<section><h2>${row.ordinal}. ${escape(row.speaker)} <b>${escape(row.selected?.id??'모두 거부')}</b></h2><p>${escape(row.text)}</p><table><thead><tr><th>순위</th><th>후보</th><th>적격</th><th>원문 일치</th><th>정규 일치</th><th>Legacy CER</th><th>CPS</th><th>목표 거리</th><th>앞 침묵</th><th>인식문</th><th>거부 사유</th></tr></thead><tbody>${row.candidates.map(c=>`<tr class="${c.eligible?'pass':'fail'}"><td>${c.rank}</td><td>${escape(c.id)}</td><td>${c.eligible?'통과':'거부'}</td><td>${c.transcript.raw.strict_exact?'예':'아니오'}</td><td>${c.transcript.canonical.exact?'예':'아니오'}</td><td>${c.transcript.legacy.cer}</td><td>${c.acoustic.effective_cps??'-'}</td><td>${Number.isFinite(c.acoustic.target_distance)?c.acoustic.target_distance:'-'}</td><td>${c.acoustic.leading_silence_seconds}</td><td>${escape(c.transcript.raw.heard)}</td><td>${escape(c.reject_reasons.join(', ')||'-')}</td></tr>`).join('')}</tbody></table></section>`).join('');
 return `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Qwen next36 machine evaluation</title><style>body{font-family:system-ui,sans-serif;margin:24px;background:#111827;color:#e5e7eb}section{margin:20px 0;padding:16px;background:#1f2937;border-radius:12px;overflow:auto}b{color:#86efac}table{border-collapse:collapse;width:100%;font-size:14px}th,td{padding:8px;border-bottom:1px solid #374151;text-align:left}.pass{background:#052e16}.fail{opacity:.68}</style><h1>Qwen next36 기계 평가</h1><p>${receipt.selected_count}/12 추천 · 모두 거부 ${receipt.rejected_all_ordinals.length} · 후보 파일 변경 0 · 런타임 반영 금지</p>${cards}</html>`;
}

function args(values){const out={};for(const arg of values){const match=/^--(plan|apply-result|output|dashboard)=(.+)$/.exec(arg);assert(match,'unknown_argument:'+arg);assert(!out[match[1]],'duplicate_argument:'+match[1]);out[match[1]]=path.resolve(match[2]);}assert(out.plan&&out['apply-result'],'plan_and_apply_result_required');return out;}
function writeExclusive(file,bytes){assert(!fs.existsSync(file),'output_exists:'+file);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,bytes,{flag:'wx'});}
function main(){const input=args(process.argv.slice(2)),receipt=evaluateNext36(JSON.parse(fs.readFileSync(input.plan,'utf8')),JSON.parse(fs.readFileSync(input['apply-result'],'utf8'))),json=JSON.stringify(receipt,null,2)+'\n';if(input.output)writeExclusive(input.output,json);if(input.dashboard)writeExclusive(input.dashboard,renderDashboard(receipt));if(!input.output)process.stdout.write(json);}
const self=fileURLToPath(import.meta.url);if(process.argv[1]&&path.resolve(process.argv[1])===path.resolve(self)){try{main();}catch(error){console.error(JSON.stringify({status:'failed_closed',error:String(error),candidate_files_modified:0,runtime_promotion_authorized:false}));process.exitCode=1;}}
