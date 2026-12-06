#!/bin/bash
# Does the model tier change the verdict under rubric v2?  Same 12 lines (36 clips) judged by: low x2, high x1, medium x1, high x1.
# Sequential; outputs <dir>/judge-v2-<tier>-<a|b>.json; analysis: node rubric_agreement.mjs <dir>.  Stops on agy quota (exit 7).
#   bash rubric_calibrate.sh <calib_dir>
set -u
C=$1; D=$(cd "$(dirname "$0")" && pwd); cd "$D"
while ! grep -q "calib-done" $C/judge1.log 2>/dev/null; do sleep 20; done   # the old-rubric low pass finishes first (one agy call at a time)
lines_done(){ node -p 'try{new Set(JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")).map(r=>r.line)).size}catch{0}' "$1"; }
run(){ # tier tag pass
  [ "$(lines_done $C/judge-v2-$1-$2.json)" -ge 12 ] && return 0
  for t in 1 2 3; do
    P1_JUDGE_MODEL=gemini-3.8-flash-$1 P1_JUDGE_OUT=judge-v2-$1-$2.json node agy_mood_judge.mjs $C $3 >> $C/v2-$1-$2.log 2>&1; rc=$?
    [ $rc -eq 7 ] && { echo "[calib] quota at $1-$2 $(date +%H:%M)" >> $C/v2.log; return 7; }
    [ $rc -eq 8 ] && { echo "[calib] agy down at $1-$2" >> $C/v2.log; return 8; }
    [ "$(lines_done $C/judge-v2-$1-$2.json)" -ge 12 ] && break
  done
  echo "[calib] done $1-$2 lines=$(lines_done $C/judge-v2-$1-$2.json) $(date +%H:%M)" >> $C/v2.log
}
run low a 1 || exit $?
run low b 2 || exit $?
run high a 1 || exit $?
run medium a 1 || exit $?
run high b 2 || exit $?
echo "[calib] ALL DONE $(date +%H:%M)" >> $C/v2.log
