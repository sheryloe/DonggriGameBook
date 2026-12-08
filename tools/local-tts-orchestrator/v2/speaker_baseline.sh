#!/bin/bash
# Speaker-similarity baseline from the current production set (all 754 lines, CAM++ vs each speaker's reference):
# threshold = min(similarity over that speaker's current lines) - 0.05, floored at 0.50.
# Writes F:/.../tts-orchestrator/speaker-baseline.json. Run once; decide_b2.mjs uses it for the voice gate.
#   bash speaker_baseline.sh
set -u
D=$(cd "$(dirname "$0")" && pwd); cd "$D"
R=F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator
CP=F:/DonggriPlatform_Asset/tools/voice/CosyVoice3-P1-v1/venv/Scripts/python.exe
export PYTHONUTF8=1 OMP_NUM_THREADS=4
node -e '
const fs=require("fs");const R=process.argv[1];const all=JSON.parse(fs.readFileSync(R+"/directions-v2/directions-p1-754.json","utf8"));
const items=all.map(l=>({id:"C|"+l.id,file:`${R}/${l.kind==="dialogue"?"production-v4":"production-v4b"}/${l.chapter}/lines/${l.id}.wav`,speaker:l.kind==="dialogue"?l.speaker:"narrator"})).filter(i=>fs.existsSync(i.file));
fs.writeFileSync(R+"/baseline-items.json",JSON.stringify(items));console.log("baseline items",items.length)' $R
$CP voice_sanity.py $R/baseline-items.json $R/baseline-sanity.json > $R/baseline-sanity.log 2>&1 || { echo "voice_sanity failed (see $R/baseline-sanity.log)"; exit 1; }
node -e '
const fs=require("fs");const R=process.argv[1];const S=JSON.parse(fs.readFileSync(R+"/baseline-sanity.json","utf8"));const by={};
for(const s of S)(by[s.speaker]??=[]).push(s.spk_sim);const out={};
for(const [sp,v] of Object.entries(by)){v.sort((a,b)=>a-b);out[sp]={n:v.length,min:v[0],median:v[v.length>>1],threshold:Math.max(0.5,Number((v[0]-0.05).toFixed(3)))}}
fs.writeFileSync(R+"/speaker-baseline.json",JSON.stringify({generated:new Date().toISOString(),source:"current production (production-v4 dialogue, production-v4b narration/system)",speakers:undefined,...out},null,1));
console.log(JSON.stringify(out))' $R
