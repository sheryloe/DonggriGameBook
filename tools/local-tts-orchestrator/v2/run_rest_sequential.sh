#!/usr/bin/env bash
# One job at a time: for each remaining chapter, narration (CPU) then dialogue (GPU, waits until GPU is free), then assemble.
cd "$(dirname "$0")/../../.."
T=F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator
D=$T/directions-v2/directions-p1-754.json
SP=F:/DonggriPlatform_Asset/tools/voice/Supertonic3-Audition-v1/.venv/Scripts/python.exe
CP=F:/DonggriPlatform_Asset/tools/voice/CosyVoice3-P1-v1/venv/Scripts/python.exe
for CH in CH03 CH04 CH05; do
  echo "[SEQ] $CH narration $(date +%H:%M)"
  PYTHONUTF8=1 $SP -u tools/local-tts-orchestrator/v2/narration_supertonic.py $D $T/production-supertonic/M2/$CH $CH M2 > $T/production-supertonic/M2.$CH.log 2>&1
  echo "[SEQ] $CH narration done lines=$(ls $T/production-supertonic/M2/$CH/lines | wc -l)"
  until [ "$(nvidia-smi --query-gpu=memory.used --format=csv,noheader,nounits)" -lt 1500 ]; do sleep 60; done
  echo "[SEQ] $CH dialogue $(date +%H:%M)"
  mkdir -p $T/production-v2/$CH
  for i in 1 2 3; do PYTHONUTF8=1 $CP -u tools/local-tts-orchestrator/v2/dialogue_whole_cosy.py $D $T/production-v2/$CH $CH 4 >> $T/production-v2/$CH/dialogue.log 2>&1; tail -2 $T/production-v2/$CH/dialogue.log | grep -q "^\[DONE\]" && break; done
  echo "[SEQ] $CH dialogue done lines=$(grep -c '^\[LINE\]' $T/production-v2/$CH/dialogue.log)"
  bash tools/local-tts-orchestrator/v2/assemble_final.sh $CH M2
done
echo "[SEQ-DONE]"
