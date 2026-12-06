#!/usr/bin/env bash
# B2 promotion + seal chain + gates + build + preview deploy + readback (production deploy stays a separate user step).
# Mirrors seal_r128_voice_b.sh (steps 1-6) and voice_finalize.sh (gates/build/deploy) with source = production-b2.
#   bash tools/local-tts-orchestrator/v2/b2_finalize.sh <APPROVAL_REF> [verified-by]
#   verified-by: user-batch-approval+machine-asr (default: approved on the scorecard) | user-human-listening (every line heard)
#   P1_SKIP_PROMOTE=1           skip promotion + index repair (release without voice changes)
#   P1_KINDS=narration,system   promote only these cue kinds (use with assemble_b2.sh --current-dialogue so dialogue cues stay byte-identical)
#   P1_SOURCE=<dir> P1_CHAPTERS="CH01 CH05" P1_PARTIAL=1   partial promotion from another source tree (e.g. production-oh: six 오태식 lines, every other cue untouched)
set -u
REF=$1; VB=${2:-user-batch-approval+machine-asr}; KINDS=${P1_KINDS:+--kinds=$P1_KINDS}
cd "$(dirname "$0")/../../.."
T=${P1_SOURCE:-F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator/production-b2}; PART=${P1_PARTIAL:+--allow-partial}
DAY=$(date +%Y-%m-%d); O=G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/$DAY/${P1_LANE:-lane-voice-b2}; mkdir -p "$O"
fail(){ echo "[FAIL] $1" | tee -a "$O/chain.log"; exit 1; }
step(){ echo "[$(date +%H:%M:%S)] $1" | tee -a "$O/chain.log"; }
aid(){ node -e 'console.log(new Date().toISOString().replace(/[-:.]/g,"")+"-"+require("crypto").randomBytes(4).toString("hex"))'; }
digest(){ node -p 'require(process.argv[1]).plan_digest' "$1"; }
if [ -z "${P1_SKIP_PROMOTE:-}" ]; then   # P1_SKIP_PROMOTE=1: UI/CSS-only release, voice cues stay as promoted
for CH in ${P1_CHAPTERS:-CH01 CH02 CH03 CH04 CH05}; do
  node scripts/promote-part1-voice-v2.mjs --chapter=$CH --source=$T/$CH $KINDS $PART --plan > "$O/promote.$CH.plan.json" 2>&1 || fail "promote plan $CH: $(tail -c 300 "$O/promote.$CH.plan.json")"
  grep -q '"takes_missing"' "$O/promote.$CH.plan.json" && fail "promote $CH: takes missing (run assemble_b2.sh first)"
  node scripts/promote-part1-voice-v2.mjs --chapter=$CH --source=$T/$CH $KINDS $PART --apply --approval-ref="$REF" --verified-by=$VB > "$O/promote.$CH.json" 2>&1 || fail "promote $CH: $(tail -c 300 "$O/promote.$CH.json")"
  grep -q '"promoted"' "$O/promote.$CH.json" || fail "promote $CH refused: $(head -c 300 "$O/promote.$CH.json")"
  step "promoted $CH"
done
# immutable index: TTS rows follow the manifest (remove unreferenced, add new, fix bytes/sha)
node -e '
const fs=require("fs"),crypto=require("crypto");const ip="packages/app-runtime/src/assets/part1ImmutableMediaIndex.json";const idx=JSON.parse(fs.readFileSync(ip,"utf8"));const man=JSON.parse(fs.readFileSync("apps/part1/src/content/approvedVoiceManifest.json","utf8"));
const cues=new Map(man.cues.map(c=>[c.runtimePath,c]));let removed=0,added=0,fixed=0;
idx.rows=idx.rows.filter(r=>{if(!r.runtime_path.startsWith("/generated/audio/tts/P1/"))return true;if(cues.has(r.runtime_path))return true;removed++;return false});
for(const [p,c] of cues){const b=fs.readFileSync("public"+p);const sha=crypto.createHash("sha256").update(b).digest("hex");if(sha!==c.sha256||b.length!==c.bytes)throw new Error("manifest_file_mismatch:"+p);
 let r=idx.rows.find(r=>r.runtime_path===p);if(!r){r={runtime_path:p,object_key:idx.object_prefix+p,bytes:b.length,sha256:sha,mime:"audio/mpeg"};idx.rows.push(r);added++}else if(r.bytes!==b.length||r.sha256!==sha){r.bytes=b.length;r.sha256=sha;fixed++}}
idx.files=idx.rows.length;idx.bytes=idx.rows.reduce((s,r)=>s+r.bytes,0);fs.writeFileSync(ip,JSON.stringify(idx,null,2)+"\n");console.log(JSON.stringify({removed,added,fixed,rows:idx.rows.length}))' > "$O/index-repair.json" 2>&1 || fail "index repair: $(cat "$O/index-repair.json")"
step "index repair $(cat "$O/index-repair.json")"
fi
node scripts/audit-part1-voice-direction.mjs > "$O/voice-direction.json" 2>&1 || fail "voice-direction audit"
node scripts/ops-part1-cloudflare-handoff.mjs --apply --confirm-part1-cloudflare-handoff > "$O/handoff.json" 2>&1 || fail "handoff: $(tail -c 400 "$O/handoff.json")"
step "handoff ok"
export P1_HANDOFF_DAY=$(node -e 'console.log(new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Seoul",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date()))')
node scripts/refresh-part1-media-closure-v12.mjs --plan > "$O/media.plan.json" 2>&1 || grep -q '"plan-rejected"' "$O/media.plan.json" || fail "media plan: $(tail -c 400 "$O/media.plan.json")"
if grep -q '"plan-rejected"' "$O/media.plan.json"; then step "media closure no drift"; else
node scripts/refresh-part1-media-closure-v12.mjs --apply --confirm-part1-media-closure-v12 --plan-digest=$(digest "$O/media.plan.json") --attempt-id=$(aid) > "$O/media.apply.json" 2>&1 || fail "media apply: $(tail -c 400 "$O/media.apply.json")"; step "media closure v12 ok"; fi
node scripts/refresh-part1-9500-quality-contract-authority.mjs --plan > "$O/c9500.plan.json" 2>&1 || grep -q '"plan-rejected"' "$O/c9500.plan.json" || fail "9500 plan: $(tail -c 400 "$O/c9500.plan.json")"
if grep -q '"plan-rejected"' "$O/c9500.plan.json"; then step "9500 no drift"; else
node scripts/refresh-part1-9500-quality-contract-authority.mjs --apply --confirm-part1-9500-quality-contract-authority --plan-digest=$(digest "$O/c9500.plan.json") --attempt-id=$(aid) > "$O/c9500.apply.json" 2>&1 || fail "9500 apply: $(tail -c 400 "$O/c9500.apply.json")"; step "9500 ok"; fi
node scripts/refresh-part1-step02-toolchain-source.mjs --plan > "$O/step02.plan.json" 2>&1 || grep -q '"plan-rejected"' "$O/step02.plan.json" || fail "step02 plan: $(tail -c 400 "$O/step02.plan.json")"
if grep -q '"plan-rejected"' "$O/step02.plan.json"; then step "step02 no drift"; else
node scripts/refresh-part1-step02-toolchain-source.mjs --apply --confirm-part1-step02-toolchain-source --plan-digest=$(digest "$O/step02.plan.json") --attempt-id=$(aid) > "$O/step02.apply.json" 2>&1 || fail "step02 apply: $(tail -c 400 "$O/step02.apply.json")"; step "step02 ok"; fi
step "gates"; for s in qa:part1:runtime-atomic-closure qa:part1:web-media-deploy-closure qa:part1:9500-quality-contract qa:part1:step02-toolchain qa:part1:voice-direction qa:part1:cinematic-prologue; do npm run -s $s > /dev/null 2>&1 < /dev/null && step "  $s ok" || fail "gate $s"; done
npx tsx scripts/test-part1-immutable-media-index.ts > /dev/null 2>&1 < /dev/null && step "  immutable-media-index ok" || fail "immutable-media-index"
step "content guard"; npm run qa:part1:content-guard < /dev/null > "$O/content-guard.log" 2>&1; echo "exit=$?" >> "$O/content-guard.log"; tail -1 "$O/content-guard.log" | grep -q "exit=0" || fail "content-guard (see $O/content-guard.log)"
LOCK=$(node -p 'require("./docs/ops/PART1_STEP02_TOOLCHAIN_LOCK.json").observed.source.sha256'); B="F:/DonggriPlatform_Asset/staging/DonggrolGameBook/p1-production-builds/$(date +%Y%m%d-%H%M)-lane-voice-b2/p1/${LOCK:0:11}"
[ -e "$B" ] && fail "build dir exists: $B"
step "build $B"; VITE_PART1_ASSET_DELIVERY=same-origin-pages VITE_PART1_STAGING_OUT_DIR="$(cygpath -w "$B")" node node_modules/vite/bin/vite.js build --config apps/part1/vite.config.ts > "$O/build.log" 2>&1 || fail "build (see $O/build.log)"
echo "$B" > "$O/build-root.txt"
step "preview deploy"; npx wrangler pages deploy "$B" --project-name=donggrolgamebook --branch=preview-260914 --commit-dirty=true > "$O/deploy-preview.log" 2>&1 || fail "preview deploy (if it fails twice: npx wrangler whoami must show wlflaqk@gmail.com / fcee50a7…)"
URL=$(sed 's/\x1b\[[0-9;]*m//g' "$O/deploy-preview.log" | grep -o "https://[0-9a-f]\{8\}\.donggrolgamebook\.pages\.dev" | head -1); echo "preview $URL" | tee "$O/preview-url.txt"
node -e '
const fs=require("fs"),path=require("path"),c=require("crypto");const [B,base]=process.argv.slice(1);
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const files=walk(B).map(f=>path.relative(B,f).split(path.sep).join("/"));const pick=["index.html",...files.filter(f=>/\.js$/.test(f)).slice(0,8),...files.filter(f=>/tts\/P1\/CH0[1-5]\//.test(f)).filter((_,i)=>i%80===0)];
(async()=>{let ok=0;for(const f of pick){const r=await fetch(base+"/"+(f==="index.html"?"":f),{cache:"no-store"});const b=Buffer.from(await r.arrayBuffer());ok+=c.createHash("sha256").update(b).digest("hex")===c.createHash("sha256").update(fs.readFileSync(path.join(B,f))).digest("hex")}console.log("readback",ok,"/",pick.length)})()' "$B" "$URL" | tee -a "$O/preview-url.txt"
step "DONE evidence=$O build=$B"
echo "production (user): npx wrangler pages deploy \"$B\" --project-name=donggrolgamebook --branch=main --commit-dirty=true"
