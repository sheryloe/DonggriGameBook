#!/usr/bin/env bash
# Variant B narration/system for all chapters into production-v4b (dialogue stays production-v4 v5). Crash-retry per chapter.
D="$(cd "$(dirname "$0")" && pwd)"; R=F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator; DIR=$R/directions-v2/directions-p1-754.json
CPY=F:/DonggriPlatform_Asset/tools/voice/CosyVoice3-P1-v1/venv/Scripts/python.exe
for CH in CH01 CH02 CH03 CH04 CH05; do OUT=$R/production-v4b/$CH; mkdir -p $OUT
  for i in 1 2 3 4 5 6 7 8; do PYTHONUTF8=1 $CPY -u "$D/narration_whole_cosy_moodref.py" $DIR $OUT $CH 2 >> $OUT/narration.log 2>&1; echo "[RUN] exit=$?" >> $OUT/narration.log; tail -2 $OUT/narration.log | grep -q "^\[DONE\]" && break; done
  echo "[$(date +%H:%M)] $CH narration-B done $(ls $OUT/lines | wc -l)" >> $R/production-v4b/queue.log
done
echo "[$(date +%H:%M)] V4B-DONE" >> $R/production-v4b/queue.log
