#!/usr/bin/env bash
# Records CH01..CH05 in order (one GPU). Waits until the GPU is free (<1.5 GB used) before each chapter.
cd "$(dirname "$0")"
for CH in CH01 CH02 CH03 CH04 CH05; do
  until [ "$(nvidia-smi --query-gpu=memory.used --format=csv,noheader,nounits)" -lt 1500 ]; do sleep 30; done
  echo "[ALL] $CH start $(date +%m-%d_%H:%M)"; bash run_chapter.sh "$CH"; echo "[ALL] $CH end $(date +%m-%d_%H:%M)"
done
echo "[ALL-DONE]"
