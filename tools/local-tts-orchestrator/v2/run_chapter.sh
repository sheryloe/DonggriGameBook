#!/usr/bin/env bash
# P1 voice v2 chapter run: narration 1 take -> dialogue -> select -> retake failures (take 2, then 3) -> select -> listening page.
CH=$1
D="$(cd "$(dirname "$0")" && pwd)"
DIR=F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator/directions-v2/directions-p1-754.json
OUT=F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator/${P1_VOICE_OUT_ROOT:-production-v3}/$CH; mkdir -p $OUT
QPY=F:/DonggriPlatform_Asset/tools/voice/Qwen3TTS06B/.venv/Scripts/python.exe
CPY=F:/DonggriPlatform_Asset/tools/voice/CosyVoice3-P1-v1/venv/Scripts/python.exe
qwen() { for i in 1 2 3 4 5 6; do PYTHONUTF8=1 $QPY -u "$D/narration_whole_qwen.py" $DIR $OUT $CH "$@" >> $OUT/narration.log 2>&1; echo "[RUN] qwen exit=$?" >> $OUT/narration.log; tail -2 $OUT/narration.log | grep -q "^\[DONE\]" && return 0; done; return 1; }
qwen 1; echo "[STAGE] narration take1 done" >> $OUT/stages.log
for i in 1 2 3 4; do PYTHONUTF8=1 $CPY -u "$D/dialogue_whole_cosy.py" $DIR $OUT $CH 4 >> $OUT/dialogue.log 2>&1; echo "[RUN] cosy exit=$?" >> $OUT/dialogue.log; tail -2 $OUT/dialogue.log | grep -q "^\[DONE\]" && break; done; echo "[STAGE] dialogue done" >> $OUT/stages.log
for t in 2 3; do
  PYTHONUTF8=1 $CPY -u "$D/narration_select.py" $DIR $OUT $CH >> $OUT/select.log 2>&1
  n=$(node -p "require('$OUT/narration-selection.json').retake.length"); echo "[STAGE] select before take$t retake=$n" >> $OUT/stages.log
  [ "$n" = 0 ] && break
  qwen $t $OUT/narration-selection.json
done
PYTHONUTF8=1 $CPY -u "$D/narration_select.py" $DIR $OUT $CH >> $OUT/select.log 2>&1
node "$D/build_listen.mjs" $DIR $OUT $CH >> $OUT/stages.log 2>&1
echo "[STAGE] $CH complete $(tail -1 $OUT/select.log)" >> $OUT/stages.log
