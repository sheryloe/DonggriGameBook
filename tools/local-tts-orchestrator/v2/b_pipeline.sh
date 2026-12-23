#!/bin/bash
# B voice pipeline for one experiment/chapter dir holding lines.json (resumable at every step):
#   Qwen performance (delivery-only designs) -> CosyVoice VC onto refs-v6 -> Whisper/prosody -> phonetic spcer
#   -> CAM++ speaker check -> agy Flash isolated blind judge x2 -> pilot_decide.mjs (decision.json)
#   bash b_pipeline.sh <dir> [takes=2] [seed0=97000]
set -u
X=$1; TAKES=${2:-2}; SEED0=${3:-97000}
D=$(cd "$(dirname "$0")" && pwd); cd "$D"
R=F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator
QP=F:/DonggriPlatform_Asset/tools/voice/Qwen3TTS06B/.venv/Scripts/python.exe
CP=F:/DonggriPlatform_Asset/tools/voice/CosyVoice3-P1-v1/venv/Scripts/python.exe
SP=F:/DonggriPlatform_Asset/tools/voice/Supertonic3-Audition-v1/.venv/Scripts/python.exe
export PYTHONUTF8=1 P1_PERF_DESIGNS=$R/perf-design-v1/designs.json P1_TAKES=$TAKES P1_SEED0=$SEED0 P1_SKIP_A=1
for a in 1 2 3; do $QP mood_exp_qwen.py $X >> $X/qwen.log 2>&1 && break; done
for a in 1 2 3; do $CP mood_exp_cosy.py $X >> $X/cosy.log 2>&1 && break; done
node -e '
const fs=require("fs"),X=process.argv[1];const L=JSON.parse(fs.readFileSync(X+"/lines.json","utf8"));
const ov=JSON.parse(fs.readFileSync("tts-text-overrides.json","utf8")).overrides;const it=[];
for(const r of L)for(let t=1;t<=9;t++){const f=`${X}/B/${r.id}.t${t}.wav`;if(fs.existsSync(f))it.push({id:`B|${r.id}|t${t}`,file:f,text:ov[r.id]?ov[r.id].tts:r.text,speaker:r.kind==="dialogue"?r.speaker:"narrator"})}
fs.writeFileSync(X+"/b-items.json",JSON.stringify(it,null,1))' $X
$CP -u prosody_metrics.py $X/b-items.json $X/b-metrics.json >> $X/m.log 2>&1
$SP phonetic_rescore.py $X/b-metrics.json > $X/p.log 2>&1
$CP voice_sanity.py $X/b-items.json $X/b-sanity.json > $X/s.log 2>&1
for r in 1 2 3; do node agy_mood_judge.mjs $X 1 >> $X/judge1.log 2>&1; node agy_mood_judge.mjs $X 2 >> $X/judge2.log 2>&1; done
node pilot_decide.mjs $X | tee $X/decide.log
echo "[PIPELINE-DONE] $X"
