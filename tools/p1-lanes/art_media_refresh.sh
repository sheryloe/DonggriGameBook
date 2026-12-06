#!/usr/bin/env bash
# Media-closure part of tools/local-tts-orchestrator/v2/b2_finalize.sh (handoff -> closure v12 -> 9500 contract -> STEP-02), same commands,
# so a swapped image shows up in the DEV server before the full release chain runs. Safe to repeat: no drift -> "no drift".
#   bash tools/p1-lanes/art_media_refresh.sh <evidence dir>
set -u
O=$1; mkdir -p "$O"
cd "$(dirname "$0")/../.."
fail(){ echo "[FAIL] $1" | tee -a "$O/media-refresh.log"; exit 1; }
step(){ echo "[$(date +%H:%M:%S)] $1" | tee -a "$O/media-refresh.log"; }
aid(){ node -e 'console.log(new Date().toISOString().replace(/[-:.]/g,"")+"-"+require("crypto").randomBytes(4).toString("hex"))'; }
digest(){ node -p 'require(process.argv[1]).plan_digest' "$1"; }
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
step "refresh done"
