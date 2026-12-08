#!/usr/bin/env bash
# Gemini listening judge for every generated line of the given chapters (narration + dialogue), one chapter at a time.
D="$(cd "$(dirname "$0")" && pwd -W 2>/dev/null || pwd)"; P=F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator/production-v4; mkdir -p $P/judge
for CH in "$@"; do
  for K in narration dialogue; do
    node -e 'const fs=require("fs");const [P,CH,K]=process.argv.slice(1);const V=`${P}/${CH}`;const ov=JSON.parse(fs.readFileSync("'$D'/tts-text-overrides.json","utf8")).overrides;
      const src=K==="narration"?`${V}/narration-cosyclone.jsonl`:`${V}/dialogue-results.jsonl`;const seen=new Map();for(const l of fs.readFileSync(src,"utf8").trim().split("\n")){const r=JSON.parse(l);seen.set(r.id,r)}
      const items=[...seen.values()].map(r=>({id:r.id,file:`${V}/lines/${r.id}.wav`,text:r.tts_text??ov[r.id]?.tts??r.text}));fs.writeFileSync(`${P}/judge/${CH}-${K}-items.json`,JSON.stringify(items,null,1));console.log(CH,K,items.length)' $P $CH $K >> $P/judge/judge_all.log 2>&1
    node "$D/gemini_judge.mjs" $P/judge/$CH-$K-items.json $P/judge/$CH-$K-results.json 6 >> $P/judge/judge_all.log 2>&1
    echo "[$(date +%H:%M)] judged $CH $K" >> $P/judge/judge_all.log
  done
  touch $P/judge/$CH.judged
done
echo "[JUDGE-ALL-DONE]" >> $P/judge/judge_all.log
