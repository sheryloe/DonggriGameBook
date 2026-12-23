#!/usr/bin/env bash
# After the user approves the listening pages: promote CH01..CH05, reseal, verify, build, deploy preview, read back.
#   bash tools/local-tts-orchestrator/v2/voice_finalize.sh <APPROVAL_REF> [verified-by]
set -u
REF=$1; VB=${2:-user-human-listening}
cd "$(dirname "$0")/../../.."
T=F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator/production-final
DAY=$(date +%Y-%m-%d); O=G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/$DAY/lane-voice-final; mkdir -p $O
aid(){ node -e 'const d=new Date().toISOString().replace(/[-:.]/g,"");console.log(d.slice(0,8)+"T"+d.slice(9,18)+"Z-"+require("crypto").randomUUID().slice(0,8))'; }
step(){ echo "[$(date +%H:%M)] $*"; }
for CH in CH01 CH02 CH03 CH04 CH05; do
  step "promote $CH"; node scripts/promote-part1-voice-v2.mjs --chapter=$CH --source=$T/$CH --apply --approval-ref="$REF" --verified-by=$VB > $O/promote.$CH.json 2>&1 || { echo "promote $CH FAILED"; tail -5 $O/promote.$CH.json; exit 1; }
done
node scripts/audit-part1-voice-direction.mjs > $O/voice-direction.json 2>&1 || { echo "voice-direction FAILED"; exit 1; }
step "handoff"; node scripts/ops-part1-cloudflare-handoff.mjs --apply --confirm-part1-cloudflare-handoff > $O/handoff.json 2>&1 || { echo "handoff FAILED"; tail -3 $O/handoff.json; exit 1; }
step "media closure v12"; node scripts/refresh-part1-media-closure-v12.mjs --plan > $O/media.plan.json 2>&1 || { echo "media plan FAILED"; tail -3 $O/media.plan.json; exit 1; }
node scripts/refresh-part1-media-closure-v12.mjs --apply --confirm-part1-media-closure-v12 --plan-digest=$(node -p 'require(process.argv[1]).plan_digest' $O/media.plan.json) --attempt-id=$(aid) > $O/media.apply.json 2>&1 || { echo "media apply FAILED"; exit 1; }
step "9500 authority"; node scripts/refresh-part1-9500-quality-contract-authority.mjs --plan > $O/c9500.plan.json 2>&1 && node scripts/refresh-part1-9500-quality-contract-authority.mjs --apply --confirm-part1-9500-quality-contract-authority --plan-digest=$(node -p 'require(process.argv[1]).plan_digest' $O/c9500.plan.json) --attempt-id=$(aid) > $O/c9500.apply.json 2>&1 || echo "9500 authority: no drift or failed (see $O/c9500.*)"
step "STEP-02"; node scripts/refresh-part1-step02-toolchain-source.mjs --plan > $O/step02.plan.json 2>&1 && node scripts/refresh-part1-step02-toolchain-source.mjs --apply --confirm-part1-step02-toolchain-source --plan-digest=$(node -p 'require(process.argv[1]).plan_digest' $O/step02.plan.json) --attempt-id=$(aid) > $O/step02.apply.json 2>&1 || echo "STEP-02: no drift or failed (see $O/step02.*)"
step "gates"; for s in qa:part1:runtime-atomic-closure qa:part1:web-media-deploy-closure qa:part1:9500-quality-contract qa:part1:step02-toolchain qa:part1:voice-direction qa:part1:cinematic-prologue; do npm run -s $s > /dev/null 2>&1 && echo "  $s ok" || { echo "  $s FAILED"; exit 1; }; done
npx tsx scripts/test-part1-immutable-media-index.ts > /dev/null 2>&1 && echo "  immutable-media-index ok" || { echo "  immutable-media-index FAILED"; exit 1; }
step "content guard"; npm run qa:part1:content-guard < /dev/null > $O/content-guard.log 2>&1; echo "exit=$?" >> $O/content-guard.log; tail -1 $O/content-guard.log | grep -q "exit=0" || { echo "content-guard FAILED (see $O/content-guard.log)"; exit 1; }
LOCK=$(node -p 'require("./docs/ops/PART1_STEP02_TOOLCHAIN_LOCK.json").observed.source.sha256'); B="F:/DonggriPlatform_Asset/staging/DonggrolGameBook/p1-production-builds/$(date +%Y%m%d)-lane-voice-final/p1/${LOCK:0:11}"
step "build $B"; VITE_PART1_ASSET_DELIVERY=same-origin-pages VITE_PART1_STAGING_OUT_DIR="$(cygpath -w "$B")" node node_modules/vite/bin/vite.js build --config apps/part1/vite.config.ts > $O/build.log 2>&1 || { echo "build FAILED"; exit 1; }
echo "$B" > $O/build-root.txt
step "preview deploy"; npx wrangler pages deploy "$B" --project-name=donggrolgamebook --branch=preview-260914 --commit-dirty=true > $O/deploy-preview.log 2>&1 || { echo "deploy FAILED"; exit 1; }
URL=$(sed 's/\x1b\[[0-9;]*m//g' $O/deploy-preview.log | grep -o "https://[0-9a-f]\{8\}\.donggrolgamebook\.pages\.dev" | head -1); echo "preview $URL" | tee $O/preview-url.txt
node -e '
const fs=require("fs"),path=require("path"),c=require("crypto");const [B,base]=process.argv.slice(1);
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const files=walk(B).map(f=>path.relative(B,f).split(path.sep).join("/"));const pick=["index.html",...files.filter(f=>/\.js$/.test(f)).slice(0,8),...files.filter(f=>/tts\/P1\/CH0[1-5]\//.test(f)).filter((_,i)=>i%80===0)];
(async()=>{let ok=0;for(const f of pick){const r=await fetch(base+"/"+(f==="index.html"?"":f),{cache:"no-store"});const b=Buffer.from(await r.arrayBuffer());ok+=c.createHash("sha256").update(b).digest("hex")===c.createHash("sha256").update(fs.readFileSync(path.join(B,f))).digest("hex")}console.log("readback",ok,"/",pick.length)})()' "$B" "$URL" | tee -a $O/preview-url.txt
echo "[DONE] evidence: $O"
