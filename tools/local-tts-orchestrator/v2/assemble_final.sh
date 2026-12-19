#!/usr/bin/env bash
# Assembles production-final/<CH>: narration/system lines from Supertonic style $STYLE, dialogue lines from production-v2
# (CosyVoice), then builds the listening page. Usage: bash assemble_final.sh CH01 [M2]
CH=$1; STYLE=${2:-M2}
T=F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator
F=$T/production-final/$CH; mkdir -p $F/lines
node -e '
const fs=require("fs");const [T,F,CH,STYLE]=process.argv.slice(1);
const lock=JSON.parse(fs.readFileSync("docs/ops/PART1_TTS_LINE_LOCK_V2.json","utf8"));let n=0,d=0,miss=[];
for(const e of lock.entries.filter(e=>e.chapter_id===CH)){const src=e.kind==="dialogue"?`${T}/production-v2/${CH}/lines/${e.id}.wav`:`${T}/production-supertonic/${STYLE}/${CH}/lines/${e.id}.wav`;
 if(!fs.existsSync(src)){miss.push(e.id);continue}fs.copyFileSync(src,`${F}/lines/${e.id}.wav`);e.kind==="dialogue"?d++:n++}
console.log(JSON.stringify({chapter:CH,narration_system:n,dialogue:d,missing:miss.length,sample:miss.slice(0,3)}))' "$T" "$F" "$CH" "$STYLE"
F:/DonggriPlatform_Asset/tools/voice/CosyVoice3-P1-v1/venv/Scripts/python.exe "$(dirname "$0")/trim_lines.py" $F/lines
cp $T/production-v2/$CH/dialogue-results.jsonl $F/ 2>/dev/null
cp $T/production-supertonic/$STYLE/$CH/narration-supertonic.jsonl $F/ 2>/dev/null
node "$(dirname "$0")/build_listen.mjs" $T/directions-v2/directions-p1-754.json $F $CH
