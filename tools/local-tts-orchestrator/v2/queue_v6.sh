#!/usr/bin/env bash
# GPU retake queue: CH01 narration r2 + dialogue r1 now; CH02..CH05 narration/dialogue r1 as soon as that chapter is judged; then r2 for all.
D="$(cd "$(dirname "$0")" && pwd)"; P=F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator/production-v4
export P1_NPC_REFS=F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator/refs-v5/reference-manifest-v5.json
LOG=$P/queue6.log; log(){ echo "[$(date +%H:%M)] $*" >> $LOG; }
rt(){ node "$D/retake_loop.mjs" $1 $2 $3 7 $4 >> $P/$1/retake-$2.log 2>&1; log "$1 $2 r$3: $(grep RETAKE-DONE $P/$1/retake-$2.log | tail -1)"; }
rt CH01 narration 2
rt CH01 dialogue 1 $P/judge/ch01-dia-v5-results.json
for CH in CH02 CH03 CH04 CH05; do
  while [ ! -f $P/judge/$CH.judged ]; do sleep 120; done
  rt $CH narration 1 $P/judge/$CH-narration-results.json
  rt $CH dialogue 1 $P/judge/$CH-dialogue-results.json
done
for CH in CH02 CH03 CH04 CH05; do rt $CH narration 2; rt $CH dialogue 2; done
rt CH01 narration 3; rt CH01 dialogue 2
log "QUEUE6-DONE"
