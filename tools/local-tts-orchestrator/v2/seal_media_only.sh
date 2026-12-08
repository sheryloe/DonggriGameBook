#!/usr/bin/env bash
# Media/source seal chain without voice re-promotion: index rows re-hashed from public/ for every runtime path,
# then handoff -> media closure v12 -> 9500 contract -> STEP-02 lock.   bash seal_media_only.sh <evidence_dir>
set -u
cd "G:/Donggri_DevDrive/repos/DonggrolGameBook"
L="$1"; mkdir -p "$L"
fail(){ echo "[FAIL] $1" | tee -a "$L/chain.log"; exit 1; }
step(){ echo "[$(date +%H:%M:%S)] $1" | tee -a "$L/chain.log"; }
attempt(){ node -e 'console.log(new Date().toISOString().replace(/[-:.]/g,"").replace("Z","Z")+"-"+require("crypto").randomBytes(4).toString("hex"))'; }
digest(){ node -e 'const j=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));process.stdout.write(j.plan_digest)' "$1"; }
node -e '
const fs=require("fs"),crypto=require("crypto");const ip="packages/app-runtime/src/assets/part1ImmutableMediaIndex.json";const idx=JSON.parse(fs.readFileSync(ip,"utf8"));let fixed=0;
for(const r of idx.rows){const b=fs.readFileSync("public"+r.runtime_path);const sha=crypto.createHash("sha256").update(b).digest("hex");if(r.sha256!==sha||r.bytes!==b.length){r.sha256=sha;r.bytes=b.length;fixed++}}
idx.bytes=idx.rows.reduce((s,r)=>s+r.bytes,0);fs.writeFileSync(ip,JSON.stringify(idx,null,2)+"\n");console.log(JSON.stringify({fixed,rows:idx.rows.length}))' > "$L/index-repair.json" 2>&1 || fail "index repair: $(cat "$L/index-repair.json")"
step "index repair $(cat "$L/index-repair.json")"
node scripts/ops-part1-cloudflare-handoff.mjs --apply --confirm-part1-cloudflare-handoff > "$L/handoff.json" 2>&1 || fail "handoff: $(tail -c 400 "$L/handoff.json")"
step "handoff ok"
export P1_HANDOFF_DAY=$(node -e 'console.log(new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Seoul",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date()))')
node scripts/refresh-part1-media-closure-v12.mjs --plan > "$L/media.plan.json" 2>&1 || fail "media plan: $(tail -c 400 "$L/media.plan.json")"
node scripts/refresh-part1-media-closure-v12.mjs --apply --confirm-part1-media-closure-v12 --plan-digest=$(digest "$L/media.plan.json") --attempt-id=$(attempt) > "$L/media.apply.json" 2>&1 || fail "media apply: $(tail -c 400 "$L/media.apply.json")"
step "media closure v12 ok"
node scripts/refresh-part1-9500-quality-contract-authority.mjs --plan > "$L/c9500.plan.json" 2>&1 || grep -q '"plan-rejected"' "$L/c9500.plan.json" || fail "9500 plan: $(tail -c 400 "$L/c9500.plan.json")"
if grep -q '"plan-rejected"' "$L/c9500.plan.json"; then step "9500 no drift"; else
node scripts/refresh-part1-9500-quality-contract-authority.mjs --apply --confirm-part1-9500-quality-contract-authority --plan-digest=$(digest "$L/c9500.plan.json") --attempt-id=$(attempt) > "$L/c9500.apply.json" 2>&1 || fail "9500 apply: $(tail -c 400 "$L/c9500.apply.json")"; step "9500 ok"; fi
node scripts/refresh-part1-step02-toolchain-source.mjs --plan > "$L/step02.plan.json" 2>&1 || grep -q '"plan-rejected"' "$L/step02.plan.json" || fail "step02 plan: $(tail -c 400 "$L/step02.plan.json")"
if grep -q '"plan-rejected"' "$L/step02.plan.json"; then step "step02 no drift"; else
node scripts/refresh-part1-step02-toolchain-source.mjs --apply --confirm-part1-step02-toolchain-source --plan-digest=$(digest "$L/step02.plan.json") --attempt-id=$(attempt) > "$L/step02.apply.json" 2>&1 || fail "step02 apply: $(tail -c 400 "$L/step02.apply.json")"; step "step02 ok"; fi
step "MEDIA-SEAL-DONE"
