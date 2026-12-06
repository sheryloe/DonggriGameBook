#!/bin/bash
# Assemble production-b2/<CH>/ for promotion from the B2 decisions (pilot-b2-ch01 = 50 CH01 lines, b2-CH01..CH05 = the rest):
#   lines/<id>.wav          accepted / fallback B take, or the current production take for keep_current / current_better
#   narration-cosyclone.jsonl  engine sidecar for narration+system lines (promote_part1_voice reads cue engine from it)
#   dialogue-results.jsonl     engine/take/cer sidecar for dialogue lines
#   b2-assembly.json           where every line came from
# Refuses while any line is still "retake" or "unjudged" unless --allow-incomplete (those copy the current take, labelled so).
# Trims lead/tail silence to 0.10 s pads (trim_lines.py) after copying.
#   bash assemble_b2.sh [--allow-incomplete] [--out=<dir>] [--current-dialogue] [--current-speakers=a,b,c]
#     --current-dialogue        every dialogue line keeps the current production take (only narration+system lines come from B2)
#     --current-speakers=...    dialogue lines of these speakers (ids as in decision.json, e.g. npc_kim_ara,npc_han_yeji) keep the current take
#     --overlay=<dir>           after trimming, copy <dir>/<CH>/lines/*.wav over the assembled lines (used for the silence-shortened narration, gapfix.py)
#   (default out: F:/.../tts-orchestrator/production-b2)
set -u
D=$(cd "$(dirname "$0")" && pwd); cd "$D"
R=F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator
CP=F:/DonggriPlatform_Asset/tools/voice/CosyVoice3-P1-v1/venv/Scripts/python.exe
ALLOW=""; OUT=$R/production-b2; CURD=""; CURS=""; OVERLAY=""
for a in "$@"; do case $a in --allow-incomplete) ALLOW=1;; --out=*) OUT=${a#--out=};; --current-dialogue) CURD=1;; --current-speakers=*) CURS=${a#--current-speakers=};; --overlay=*) OVERLAY=${a#--overlay=};; esac; done
rm -rf "$OUT"; mkdir -p "$OUT"
node -e '
const fs=require("fs");const [R,allow,OUT,curD,curS]=process.argv.slice(1);const keepCur=new Set(curS.split(",").filter(Boolean));const forceCur=l=>l.kind==="dialogue"&&(curD==="1"||keepCur.has(l.speaker));
const all=JSON.parse(fs.readFileSync(R+"/directions-v2/directions-p1-754.json","utf8"));
const rows={};for(const d of ["pilot-b2-ch01","b2-CH01","b2-CH02","b2-CH03","b2-CH04","b2-CH05"]){const f=`${R}/${d}/decision.json`;if(!fs.existsSync(f))continue;const J=JSON.parse(fs.readFileSync(f,"utf8"));if(!Array.isArray(J.rows)||(J.rows[0]&&typeof J.rows[0].pick==="string"))throw new Error("stale decision format in "+d+" - rerun decide_b2.mjs");for(const r of J.rows)rows[r.id]={...r,dir:d}}
const rd=f=>fs.existsSync(f)?fs.readFileSync(f,"utf8").trim().split(/\r?\n/).filter(Boolean).map(l=>JSON.parse(l)):[];
const curSide={};for(const ch of ["CH01","CH02","CH03","CH04","CH05"]){for(const r of rd(`${R}/production-v4b/${ch}/narration-cosyclone.jsonl`))curSide[r.id]=r;for(const r of rd(`${R}/production-v4/${ch}/dialogue-results.jsonl`))curSide[r.id]=r}
const cur=l=>`${R}/${l.kind==="dialogue"?"production-v4":"production-v4b"}/${l.chapter}/lines/${l.id}.wav`;
const ENGINE="qwen3-1.7b-voicedesign-performance+cosyvoice3-vc-refs-v6";
const out={},side={};const bad=[];
for(const l of all){const r=rows[l.id];const o=(out[l.chapter]??={lines:0,b2:0,current:0,incomplete:0,map:{}});o.lines++;
 let src=null,how=null,sc=null;
 if(r&&r.pick&&!forceCur(l)){const t=r.takes.find(t=>t.run===r.pick.run&&t.take===r.pick.take);src=r.pick.file;how=`${r.status}:${r.dir}/${r.pick.run}/t${r.pick.take}`;o.b2++;
  sc=l.kind==="dialogue"?{id:l.id,speaker:l.speaker,tone:l.tone,engine:ENGINE,text:l.text,take:r.pick.take,round:r.pick.run==="root"?0:Number(r.pick.run.slice(1)),cer:t?.cer??null,spcer:t?.spcer??null,asr:t?.asr??null,seconds:t?.seconds??null,too_long:false}
   :{id:l.id,kind:l.kind,engine:ENGINE,style:l.tone,text:l.text,take:r.pick.take,round:r.pick.run==="root"?0:Number(r.pick.run.slice(1)),cer:t?.cer??null,spcer:t?.spcer??null,asr:t?.asr??null,seconds:t?.seconds??null,too_long:false}}
 else if(r&&(r.status==="keep_current"||r.status==="current_better")){src=cur(l);how=r.status;o.current++;sc=curSide[l.id]??null}
 else if(forceCur(l)){src=cur(l);how="user_choice:current";o.current++;sc=curSide[l.id]??null}
 else if(allow){src=cur(l);how=(r?r.status:"no_decision")+"->current";o.incomplete++;sc=curSide[l.id]??null}
 else{bad.push(l.id+" "+(r?r.status:"no_decision"));o.incomplete++;continue}
 const ch=l.chapter;fs.mkdirSync(`${OUT}/${ch}/lines`,{recursive:true});fs.copyFileSync(src,`${OUT}/${ch}/lines/${l.id}.wav`);o.map[l.id]={source:src,how};
 if(sc)(side[ch]??={n:[],d:[]})[l.kind==="dialogue"?"d":"n"].push(sc)}
if(bad.length){console.log("NOT READY:",bad.length,"lines\n"+bad.slice(0,20).join("\n"));process.exit(2)}
for(const [ch,o] of Object.entries(out)){const s=side[ch]??{n:[],d:[]};fs.writeFileSync(`${OUT}/${ch}/narration-cosyclone.jsonl`,s.n.map(x=>JSON.stringify(x)).join("\n")+"\n");fs.writeFileSync(`${OUT}/${ch}/dialogue-results.jsonl`,s.d.map(x=>JSON.stringify(x)).join("\n")+"\n");
 fs.writeFileSync(`${OUT}/${ch}/b2-assembly.json`,JSON.stringify({chapter:ch,...o},null,1));console.log(ch,JSON.stringify({lines:o.lines,b2:o.b2,current:o.current,incomplete:o.incomplete,sidecar_narr:s.n.length,sidecar_dia:s.d.length}))}' $R "$ALLOW" "$OUT" "$CURD" "$CURS" || exit $?
for CH in CH01 CH02 CH03 CH04 CH05; do [ -d $OUT/$CH/lines ] && { PYTHONUTF8=1 $CP trim_lines.py $OUT/$CH/lines > /dev/null 2>&1 || { echo "trim $CH failed"; exit 1; }; }; done
if [ -n "$OVERLAY" ]; then
  n=0; for CH in CH01 CH02 CH03 CH04 CH05; do for f in "$OVERLAY/$CH/lines/"*.wav; do [ -f "$f" ] || continue; cp "$f" "$OUT/$CH/lines/" && n=$((n+1)); done; done
  echo "{\"overlay\":\"$OVERLAY\",\"files\":$n}" > "$OUT/b2-overlay.json"; echo "[OVERLAY] $n files from $OVERLAY"
fi
echo "[ASSEMBLED] $OUT"
