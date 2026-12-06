#!/usr/bin/env bash
# Phonetic retake round: regenerate the lines with syllable-phonetic CER > 0.10 (6 takes), re-measure, keep the new take
# only if its phonetic CER is not worse; otherwise restore the previous file.
set -u
D="$(cd "$(dirname "$0")" && pwd)"; R=F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator; S=$R/scorecard-r128; ROUND=$1
SP=F:/DonggriPlatform_Asset/tools/voice/Supertonic3-Audition-v1/.venv/Scripts/python.exe; CP=F:/DonggriPlatform_Asset/tools/voice/CosyVoice3-P1-v1/venv/Scripts/python.exe
export P1_NPC_REFS=$R/refs-v5/reference-manifest-v5.json P1_RETAKE_TAKES=6
node -e 'const fs=require("fs");const S=process.argv[1];const r=JSON.parse(fs.readFileSync(S+"/metrics.json","utf8"));const ids=r.filter(x=>x.spcer>0.10).map(x=>x.id);fs.writeFileSync(S+"/spcer-ids.json",JSON.stringify({ids}));fs.writeFileSync(S+"/spcer-before.json",JSON.stringify(Object.fromEntries(r.filter(x=>ids.includes(x.id)).map(x=>[x.id,x]))));console.log("retake",ids.length)' $S
export P1_RETAKE_IDS=$S/spcer-ids.json
for CH in CH01 CH02 CH03 CH04 CH05; do
  node "$D/cer_retake.mjs" $R/production-v4b $CH narration $ROUND 0.10 narration_whole_cosy_moodref.py >> $R/production-v4/queue-cer.log 2>&1
  node "$D/cer_retake.mjs" $R/production-v4 $CH dialogue $ROUND 0.10 >> $R/production-v4/queue-cer.log 2>&1
done
node -e 'const fs=require("fs");const S=process.argv[1];const ids=new Set(JSON.parse(fs.readFileSync(S+"/spcer-ids.json","utf8")).ids);const p=S+"/metrics.json";fs.writeFileSync(p,JSON.stringify(JSON.parse(fs.readFileSync(p,"utf8")).filter(x=>!ids.has(x.id)),null,1))' $S
PYTHONUTF8=1 $CP -u "$D/prosody_metrics.py" $S/items.json $S/metrics.json >> $S/metrics.log 2>&1
PYTHONUTF8=1 $SP "$D/phonetic_rescore.py" $S/metrics.json > $S/phonetic-r$ROUND.json 2>&1
node -e '
const fs=require("fs");const [S,R,ROUND]=process.argv.slice(1);const before=JSON.parse(fs.readFileSync(S+"/spcer-before.json","utf8"));const p=S+"/metrics.json";const rows=JSON.parse(fs.readFileSync(p,"utf8"));const items=Object.fromEntries(JSON.parse(fs.readFileSync(S+"/items.json","utf8")).map(i=>[i.id,i]));let kept=0,restored=0;
for(const [id,old] of Object.entries(before)){const i=rows.findIndex(x=>x.id===id);const now=rows[i];const file=items[id].file;const dir=file.replace(/\/lines\/[^/]+$/,"");const ret=`${dir}/retired/${id}.r${ROUND}.wav`;
 if(now&&now.spcer<=old.spcer){kept++;continue}
 if(fs.existsSync(ret)){fs.renameSync(file,`${dir}/retired/${id}.r${ROUND}.phonetic-lost.wav`);fs.renameSync(ret,file);rows[i]=old;restored++}}
fs.writeFileSync(p,JSON.stringify(rows,null,1));const v=rows.map(x=>x.spcer);console.log(JSON.stringify({round:+ROUND,kept,restored,mean_spcer:+(v.reduce((a,b)=>a+b,0)/v.length).toFixed(4),gt010:v.filter(x=>x>0.10).length,gt015:v.filter(x=>x>0.15).length}))' $S $R $ROUND | tee $S/spcer-round-$ROUND.json
