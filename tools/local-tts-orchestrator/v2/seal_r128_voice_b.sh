#!/usr/bin/env bash
# r128 voice-B promotion + seal chain (steps 1-6). Dispatch/guard/build/deploy follow interactively.
# Approval: USER-20261010-P1-VOICE-B-GO (user: 「B로 가」, batch approval + machine ASR; no human listening).
set -u
cd "G:/Donggri_DevDrive/repos/DonggrolGameBook"
R=F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator
L="G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/2026-10-12/lane-voice-b-r129"; mkdir -p "$L"
REF=USER-20261010-P1-VOICE-B-GO; VB="--verified-by=user-batch-approval+machine-asr"
fail(){ echo "[FAIL] $1" | tee -a "$L/chain.log"; exit 1; }
step(){ echo "[$(date +%H:%M:%S)] $1" | tee -a "$L/chain.log"; }
attempt(){ node -e 'console.log(new Date().toISOString().replace(/[-:.]/g,"").replace("Z","Z")+"-"+require("crypto").randomBytes(4).toString("hex"))'; }
digest(){ node -e 'const j=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));process.stdout.write(j.plan_digest)' "$1"; }
# 1. promote: narration+system from production-v4b, dialogue from production-v4 (v5 refs)
for CH in CH01 CH02 CH03 CH04 CH05; do
  node scripts/promote-part1-voice-v2.mjs --chapter=$CH --source=$R/production-v4b/$CH --kinds=narration,system --apply --approval-ref=$REF $VB > "$L/promote.$CH.narr.json" 2>&1 || fail "promote $CH narration"
  grep -q '"promoted"' "$L/promote.$CH.narr.json" || fail "promote $CH narration refused: $(head -c 300 "$L/promote.$CH.narr.json")"
  node scripts/promote-part1-voice-v2.mjs --chapter=$CH --source=$R/production-v4/$CH --kinds=dialogue --apply --approval-ref=$REF $VB > "$L/promote.$CH.dia.json" 2>&1 || fail "promote $CH dialogue"
  grep -q '"promoted"' "$L/promote.$CH.dia.json" || fail "promote $CH dialogue refused: $(head -c 300 "$L/promote.$CH.dia.json")"
  step "promoted $CH"
done
# 2. immutable index repair: TTS rows follow the manifest (remove unreferenced, add new, fix bytes/sha)
node -e '
const fs=require("fs"),crypto=require("crypto");const ip="packages/app-runtime/src/assets/part1ImmutableMediaIndex.json";const idx=JSON.parse(fs.readFileSync(ip,"utf8"));const man=JSON.parse(fs.readFileSync("apps/part1/src/content/approvedVoiceManifest.json","utf8"));
const cues=new Map(man.cues.map(c=>[c.runtimePath,c]));let removed=0,added=0,fixed=0;
idx.rows=idx.rows.filter(r=>{if(!r.runtime_path.startsWith("/generated/audio/tts/P1/"))return true;if(cues.has(r.runtime_path))return true;removed++;return false});
for(const [p,c] of cues){const b=fs.readFileSync("public"+p);const sha=crypto.createHash("sha256").update(b).digest("hex");if(sha!==c.sha256||b.length!==c.bytes)throw new Error("manifest_file_mismatch:"+p);
 let r=idx.rows.find(r=>r.runtime_path===p);if(!r){r={runtime_path:p,object_key:idx.object_prefix+p,bytes:b.length,sha256:sha,mime:"audio/mpeg"};idx.rows.push(r);added++}else if(r.bytes!==b.length||r.sha256!==sha){r.bytes=b.length;r.sha256=sha;fixed++}}
idx.files=idx.rows.length;idx.bytes=idx.rows.reduce((s,r)=>s+r.bytes,0);fs.writeFileSync(ip,JSON.stringify(idx,null,2)+"\n");console.log(JSON.stringify({removed,added,fixed,rows:idx.rows.length}))' > "$L/index-repair.json" 2>&1 || fail "index repair: $(cat "$L/index-repair.json")"
step "index repair $(cat "$L/index-repair.json")"
# 3. handoff (local manifest only)
node scripts/ops-part1-cloudflare-handoff.mjs --apply --confirm-part1-cloudflare-handoff > "$L/handoff.json" 2>&1 || fail "handoff: $(tail -c 400 "$L/handoff.json")"
step "handoff ok"
# 4. media closure v12
export P1_HANDOFF_DAY=$(node -e 'console.log(new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Seoul",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date()))')
node scripts/refresh-part1-media-closure-v12.mjs --plan > "$L/media.plan.json" 2>&1 || fail "media plan: $(tail -c 400 "$L/media.plan.json")"
node scripts/refresh-part1-media-closure-v12.mjs --apply --confirm-part1-media-closure-v12 --plan-digest=$(digest "$L/media.plan.json") --attempt-id=$(attempt) > "$L/media.apply.json" 2>&1 || fail "media apply: $(tail -c 400 "$L/media.apply.json")"
step "media closure v12 ok"
# 5. 9500 contract authority
node scripts/refresh-part1-9500-quality-contract-authority.mjs --plan > "$L/c9500.plan.json" 2>&1 || fail "9500 plan: $(tail -c 400 "$L/c9500.plan.json")"
node scripts/refresh-part1-9500-quality-contract-authority.mjs --apply --confirm-part1-9500-quality-contract-authority --plan-digest=$(digest "$L/c9500.plan.json") --attempt-id=$(attempt) > "$L/c9500.apply.json" 2>&1 || fail "9500 apply: $(tail -c 400 "$L/c9500.apply.json")"
step "9500 ok"
# 6. STEP-02 toolchain source lock
node scripts/refresh-part1-step02-toolchain-source.mjs --plan > "$L/step02.plan.json" 2>&1 || fail "step02 plan: $(tail -c 400 "$L/step02.plan.json")"
node scripts/refresh-part1-step02-toolchain-source.mjs --apply --confirm-part1-step02-toolchain-source --plan-digest=$(digest "$L/step02.plan.json") --attempt-id=$(attempt) > "$L/step02.apply.json" 2>&1 || fail "step02 apply: $(tail -c 400 "$L/step02.apply.json")"
step "step02 ok"
step "CHAIN-1-6-DONE"
