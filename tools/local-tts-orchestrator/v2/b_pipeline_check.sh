#!/bin/bash
# Check + judge for one run dir (chapter root or its r<N> rounds): Whisper/prosody (GPU, CPU fallback) -> standard-pronunciation
# spcer -> CAM++ speaker similarity -> machine-only decision (writes machine-ok.json) -> agy blind judge (only takes that passed
# the machine gates; P1_JUDGE_PASSES passes, default 2; three sweeps so gaps get filled) -> final decision. Resumable at every step.
# Nothing here generates audio.     bash b_pipeline_check.sh <run_dir>
# Exit: 0 = machine checks done and agy judged everything it could | 9 = machine checks done, agy unavailable (quota / down):
#       judging is pending, call again later. agy quota is intermittent, so this never waits for it.
set -u
X=$1; D=$(cd "$(dirname "$0")" && pwd); cd "$D"
R=F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator
CP=F:/DonggriPlatform_Asset/tools/voice/CosyVoice3-P1-v1/venv/Scripts/python.exe
SP=F:/DonggriPlatform_Asset/tools/voice/Supertonic3-Audition-v1/.venv/Scripts/python.exe
export PYTHONUTF8=1 OMP_NUM_THREADS=4 MKL_NUM_THREADS=4
[ -f $R/speaker-baseline.json ] || bash speaker_baseline.sh >> $R/b2.log 2>&1
node -e '
const fs=require("fs"),X=process.argv[1];const L=JSON.parse(fs.readFileSync(X+"/lines.json","utf8"));
const ov=JSON.parse(fs.readFileSync("tts-text-overrides.json","utf8")).overrides;const it=[];
for(const r of L)for(let t=1;t<=9;t++){const f=`${X}/B/${r.id}.t${t}.wav`;if(fs.existsSync(f))it.push({id:`B|${r.id}|t${t}`,file:f,text:ov[r.id]?ov[r.id].tts:r.text,speaker:r.kind==="dialogue"?r.speaker:"narrator"})}
fs.writeFileSync(X+"/b-items.json",JSON.stringify(it,null,1));console.log("items",it.length)' $X >> $X/m.log
items=$(node -p 'require(process.argv[1]).length' $X/b-items.json)
P1_ASR_GPU=1 $CP -u prosody_metrics.py $X/b-items.json $X/b-metrics.json >> $X/m.log 2>&1
rows=$(node -p 'try{require(process.argv[1]).length}catch{0}' $X/b-metrics.json)
if [ "$rows" -lt "$items" ]; then echo "[CHECK] whisper GPU run incomplete ($rows/$items), retrying on CPU" >> $X/m.log; P1_ASR_GPU=0 $CP -u prosody_metrics.py $X/b-items.json $X/b-metrics.json >> $X/m.log 2>&1; fi
$SP phonetic_rescore.py $X/b-metrics.json > $X/p.log 2>&1
$CP voice_sanity.py $X/b-items.json $X/b-sanity.json > $X/s.log 2>&1
node decide_b2.mjs $X > $X/decide.log 2>&1          # machine-only decision first: refreshes machine-ok.json for the judge
[ -f $R/JUDGE_READY ] || { echo "judging switched off until rubric v2 is validated (no $R/JUDGE_READY)" > $X/agy-probe.log; echo "[CHECK] judging off (rubric v2 not validated yet)" >> $X/m.log; exit 9; }
node agy_probe.mjs > $X/agy-probe.log 2>&1 || { echo "[CHECK] agy unavailable ($(cat $X/agy-probe.log)) - judging pending" >> $X/m.log; exit 9; }
P=${P1_JUDGE_PASSES:-2}; agy_rc=0
export P1_JUDGE_PASS2_ONLY_FLAGGED=1   # safety-net rule: pass 2 only where pass 1 called a take bad
for sweep in 1 2 3; do
  for pass in $(seq 1 $P); do
    node agy_mood_judge.mjs $X $pass >> $X/judge$pass.log 2>&1; rc=$?
    if [ $rc -eq 7 ] || [ $rc -eq 8 ]; then agy_rc=9; break 2; fi
  done
done
node decide_b2.mjs $X > $X/decide.log 2>&1   # lines the judge could not answer stay "unjudged" (b2_run.sh decides what to do with stuck ones)
exit $agy_rc
