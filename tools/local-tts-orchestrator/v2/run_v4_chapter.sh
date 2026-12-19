#!/usr/bin/env bash
# P1 voice v4 chapter run (CosyVoice zero-shot for everything): narration clone -> dialogue zero-shot, each retried on native crash.
CH=$1; D="$(cd "$(dirname "$0")" && pwd)"
DIR=F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator/directions-v2/directions-p1-754.json
OUT=F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator/${P1_VOICE_OUT_ROOT:-production-v4}/$CH; mkdir -p $OUT
CPY=F:/DonggriPlatform_Asset/tools/voice/CosyVoice3-P1-v1/venv/Scripts/python.exe
for i in 1 2 3 4 5 6 7 8; do PYTHONUTF8=1 $CPY -u "$D/narration_whole_cosy_clone.py" $DIR $OUT $CH 2 >> $OUT/narration.log 2>&1; echo "[RUN] narr exit=$?" >> $OUT/narration.log; tail -2 $OUT/narration.log | grep -q "^\[DONE\]" && break; done
echo "[STAGE] narration done $(ls $OUT/lines | wc -l)" >> $OUT/stages.log
for i in 1 2 3 4 5 6 7 8; do PYTHONUTF8=1 $CPY -u "$D/dialogue_whole_cosy_zeroshot.py" $DIR $OUT $CH 3 >> $OUT/dialogue.log 2>&1; echo "[RUN] dia exit=$?" >> $OUT/dialogue.log; tail -2 $OUT/dialogue.log | grep -q "^\[DONE\]" && break; done
echo "[STAGE] $CH complete $(ls $OUT/lines | wc -l)" >> $OUT/stages.log
