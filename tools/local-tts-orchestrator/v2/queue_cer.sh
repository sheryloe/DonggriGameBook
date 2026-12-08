#!/usr/bin/env bash
# Machine CER gate over both candidate sets (A: production-v4 narration+dialogue, B: production-v4b narration).
D="$(cd "$(dirname "$0")" && pwd)"; R=F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator; LOG=$R/production-v4/queue-cer.log
export P1_NPC_REFS=$R/refs-v5/reference-manifest-v5.json
for CH in CH01 CH02 CH03 CH04 CH05; do
  node "$D/cer_retake.mjs" $R/production-v4 $CH narration 11 0.1 >> $LOG 2>&1
  node "$D/cer_retake.mjs" $R/production-v4 $CH dialogue 11 0.1 >> $LOG 2>&1
  node "$D/cer_retake.mjs" $R/production-v4b $CH narration 11 0.1 narration_whole_cosy_moodref.py >> $LOG 2>&1
done
echo "[$(date +%H:%M)] QUEUE-CER-DONE" >> $LOG
