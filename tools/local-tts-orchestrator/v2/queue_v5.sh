#!/usr/bin/env bash
# Sequential GPU queue (one job at a time): NPC voice design -> pick -> CH01 dialogue v5 -> judge -> CH01 narration retake r1 -> CH02 dialogue -> CH03..CH05.
D="$(cd "$(dirname "$0")" && pwd)"; R=F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator; P=$R/production-v4
DIR=$R/directions-v2/directions-p1-754.json; QPY=F:/DonggriPlatform_Asset/tools/voice/Qwen3TTS06B/.venv/Scripts/python.exe; CPY=F:/DonggriPlatform_Asset/tools/voice/CosyVoice3-P1-v1/venv/Scripts/python.exe
LOG=$P/queue.log; log(){ echo "[$(date +%H:%M)] $*" >> $LOG; }
while ! grep -q "narration done" $P/CH02/stages.log 2>/dev/null; do sleep 60; done; log "CH02 narration done; GPU free"
export P1_NPC_REFS=$R/refs-v5/reference-manifest-v5.json
if [ ! -f $P1_NPC_REFS ]; then
  for i in 1 2 3 4; do PYTHONUTF8=1 $QPY -u "$D/npc_voice_design.py" $R/refs-v5/design 3 >> $R/refs-v5/design.log 2>&1; tail -1 $R/refs-v5/design.log | grep -q "^\[DONE\]" && break; done; log "design done"
  node "$D/pick_designs.mjs" $R/refs-v5/design $P1_NPC_REFS >> $R/refs-v5/pick.log 2>&1; log "pick done: $(grep -c PICK\] $R/refs-v5/pick.log)"
fi
[ -f $P1_NPC_REFS ] || { log "no refs-v5 manifest; abort"; exit 1; }
# CH01 dialogue v5 (park v4 try)
mkdir -p $P/CH01/try2-dialogue; node -e 'const fs=require("fs");const O=process.argv[1];if(fs.existsSync(O+"/dialogue-results.jsonl")){for(const l of fs.readFileSync(O+"/dialogue-results.jsonl","utf8").trim().split("\n")){const r=JSON.parse(l);if(fs.existsSync(`${O}/lines/${r.id}.wav`))fs.renameSync(`${O}/lines/${r.id}.wav`,`${O}/try2-dialogue/${r.id}.wav`)}fs.renameSync(O+"/dialogue-results.jsonl",O+"/try2-dialogue/dialogue-results.jsonl")}' $P/CH01
for i in 1 2 3 4 5 6; do PYTHONUTF8=1 $CPY -u "$D/dialogue_whole_cosy_zeroshot.py" $DIR $P/CH01 CH01 3 >> $P/CH01/dialogue-v5.log 2>&1; tail -2 $P/CH01/dialogue-v5.log | grep -q "^\[DONE\]" && break; done; log "CH01 dialogue v5 done $(grep -c '^\[LINE\]' $P/CH01/dialogue-v5.log)"
node -e 'const fs=require("fs");const V="'$P'/CH01";const rows=fs.readFileSync(V+"/dialogue-results.jsonl","utf8").trim().split("\n").map(JSON.parse);fs.writeFileSync("'$P'/judge/ch01-dia-v5-items.json",JSON.stringify(rows.map(r=>({id:r.id,file:`${V}/lines/${r.id}.wav`,text:r.text})),null,1))'
node "$D/gemini_judge.mjs" $P/judge/ch01-dia-v5-items.json $P/judge/ch01-dia-v5-results.json 6 >> $P/judge/queue-judge.log 2>&1; log "CH01 dialogue v5 judged"
node "$D/retake_loop.mjs" CH01 narration 1 7 $P/judge/ch01-narr-full-results.json >> $P/CH01/retake-narration.log 2>&1; log "CH01 narration retake r1: $(grep RETAKE-DONE $P/CH01/retake-narration.log | tail -1)"
rm -f F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator/production-v4/CH02/SKIP_DIALOGUE
for i in 1 2 3 4 5 6; do PYTHONUTF8=1 $CPY -u "$D/dialogue_whole_cosy_zeroshot.py" $DIR $P/CH02 CH02 3 >> $P/CH02/dialogue-v5.log 2>&1; tail -2 $P/CH02/dialogue-v5.log | grep -q "^\[DONE\]" && break; done; log "CH02 dialogue v5 done"
for CH in CH03 CH04 CH05; do bash "$D/run_v4_chapter.sh" $CH; log "$CH $(tail -1 $P/$CH/stages.log)"; done
log "QUEUE-DONE"
