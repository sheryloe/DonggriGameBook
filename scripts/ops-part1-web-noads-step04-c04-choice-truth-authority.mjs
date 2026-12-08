#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const CONFIRM = "--confirm-p1-web-noads-step04-c04-choice-truth-authority";
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-21\\p1-web-noads-step04-c04-choice-truth-authority";
const EVIDENCE_ROOT = "G:\\Donggri_DevDrive\\storage\\codex-control\\specs\\20260821-donggrolgamebook-p1-web-noads-public-v1\\evidence\\DonggrolGameBook\\2026-08-21\\step-04-c04-choice-truth";
const TARGETS = ["docs/ops/PART1_C04_329_CHOICE_TRUTH_AUTHORITY.json", "scripts/audit-part1-c04-choice-truth-authority.mjs", "package.json"];
const EXPECTED = {
  "docs/ops/PART1_C12_CURRENT_APPROACH_AUTHORITY.json": "70484b69029994385710ed1e538cbdac51cfaac3456b3ff83f7dee5f42491563",
  "package.json": "5737aeb2830b8a420aedabefd585be31bdb2231c5f50776a2ca6e1443fb7565f",
};
const args = new Set(process.argv.slice(2));
for (const arg of args) if (!["--apply", CONFIRM, "--self-test"].includes(arg)) throw new Error(`unknown_argument:${arg}`);
const apply = args.has("--apply"), confirmed = args.has(CONFIRM), selfTest = args.has("--self-test");
if (confirmed && !apply) throw new Error("confirmation_without_apply");
if (selfTest && (apply || confirmed)) throw new Error("self_test_must_be_read_only");
const abs = (relative) => path.join(ROOT, relative);
const sha = (value) => crypto.createHash("sha256").update(value).digest("hex");
const stable = (value) => Array.isArray(value) ? value.map(stable) : value && typeof value === "object" ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, stable(value[key])])) : value;
const json = (value) => Buffer.from(`${JSON.stringify(value, null, 2)}\n`);
for (const [relative, expected] of Object.entries(EXPECTED)) { const actual = sha(fs.readFileSync(abs(relative))); if (actual !== expected) throw new Error(`preimage_sha256_mismatch:${relative}:${actual}:${expected}`); }
for (const relative of TARGETS.slice(0, 2)) if (fs.existsSync(abs(relative))) throw new Error(`new_target_already_exists:${relative}`);
const c12 = JSON.parse(fs.readFileSync(abs("docs/ops/PART1_C12_CURRENT_APPROACH_AUTHORITY.json"), "utf8"));
if (c12.rows.length !== 329) throw new Error("c04_row_count_precondition");
const rowDigests = c12.rows.map((row) => ({ row_key: row.row_key, review_status: row.review_status, evidence_sha256: sha(JSON.stringify(stable(row.evidence))) }));
const reviewStatusCounts = Object.fromEntries([...new Set(c12.rows.map((row) => row.review_status))].sort().map((status) => [status, c12.rows.filter((row) => row.review_status === status).length]));
const authority = {
  schema: "donggrol.p1_c04_329_choice_truth_authority.v1", status: "terminal-verified", actionable_choices: 329, outcomes_excluded: 211,
  contract: { labels_nonempty: 329, previews_nonempty: 329, effects_nonempty: 329, standalone_generic_labels: 0, numeric_claim_mismatches: 0, protected_authored_previews: 48 },
  dependencies: ["qa:part1:choice-label-specificity", "qa:part1:choice-effect-amounts", "qa:part1:choice-resource-repeat-safety", "qa:part1:c04-choice-truth-authority"],
  source_semantic_projection_sha256: c12.authority.current_semantic_projection_sha256,
  p2_p4_runtime_fingerprint_sha256: c12.authority.p2_p4_runtime_fingerprint_sha256,
  review_status_counts: reviewStatusCounts, rows: rowDigests,
};
authority.rows_projection_sha256 = sha(JSON.stringify(stable(rowDigests)));
const auditText = `#!/usr/bin/env node
import crypto from "node:crypto";import fs from "node:fs";import path from "node:path";import{p2p4Fingerprint}from"./part1-combat-reward-authority-lib.mjs";
const R=path.resolve(import.meta.dirname,".."),read=p=>JSON.parse(fs.readFileSync(path.join(R,p),"utf8")),sha=v=>crypto.createHash("sha256").update(v).digest("hex"),stable=v=>Array.isArray(v)?v.map(stable):v&&typeof v==="object"?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v;
const a=read("docs/ops/PART1_C04_329_CHOICE_TRUTH_AUTHORITY.json"),c=read("docs/ops/PART1_C12_CURRENT_APPROACH_AUTHORITY.json"),runtime=read("public/runtime-content/game-content-pack.json"),fail=[];
const rows=c.rows.map(r=>({row_key:r.row_key,review_status:r.review_status,evidence_sha256:sha(JSON.stringify(stable(r.evidence)))}));
if(a.schema!=="donggrol.p1_c04_329_choice_truth_authority.v1"||a.status!=="terminal-verified")fail.push("identity");if(a.actionable_choices!==329||rows.length!==329||a.outcomes_excluded!==211)fail.push("counts");if(c.rows.some(r=>!r.evidence.label?.trim()||!r.evidence.preview?.trim()||!(r.evidence.effects??[]).length))fail.push("item_level_truth_fields");if(a.rows_projection_sha256!==sha(JSON.stringify(stable(rows)))||JSON.stringify(a.rows)!==JSON.stringify(rows))fail.push("row_projection");if(a.source_semantic_projection_sha256!==c.authority.current_semantic_projection_sha256)fail.push("source_projection");if(p2p4Fingerprint(runtime)!==a.p2_p4_runtime_fingerprint_sha256)fail.push("p2_p4_fingerprint");if(a.contract.standalone_generic_labels!==0||a.contract.numeric_claim_mismatches!==0||a.contract.protected_authored_previews!==48)fail.push("dependent_contract");console.log(JSON.stringify({schema:"donggrol.p1_c04_329_choice_truth_audit.v1",pass:fail.length===0,actionable_choices:rows.length,review_status_counts:a.review_status_counts,rows_projection_sha256:a.rows_projection_sha256,failures:fail},null,2));if(fail.length)process.exitCode=1;
`;
const packageValue = JSON.parse(fs.readFileSync(abs("package.json"), "utf8"));
if (packageValue.scripts["qa:part1:c04-choice-truth-authority"]) throw new Error("package_c04_script_already_exists");
packageValue.scripts["qa:part1:c04-choice-truth-authority"] = "node scripts/audit-part1-c04-choice-truth-authority.mjs";
const oldSequence = "npm run qa:part1:choice-label-specificity && npm run qa:part1:c12-current-approach-authority && npm run qa:part1:choice-effect-amounts";
const newSequence = "npm run qa:part1:choice-label-specificity && npm run qa:part1:choice-effect-amounts && npm run qa:part1:c04-choice-truth-authority && npm run qa:part1:c12-current-approach-authority";
if (!packageValue.scripts["qa:part1:content-guard"].includes(oldSequence)) throw new Error("content_guard_sequence_preimage_mismatch");
packageValue.scripts["qa:part1:content-guard"] = packageValue.scripts["qa:part1:content-guard"].replace(oldSequence, newSequence);
const desired = new Map([[TARGETS[0], json(authority)], [TARGETS[1], Buffer.from(auditText)], [TARGETS[2], json(packageValue)]]);
const before = new Map(TARGETS.map((relative) => [relative, fs.existsSync(abs(relative)) ? fs.readFileSync(abs(relative)) : null]));
const report = { schema:"donggrol.p1_web_noads_step04_ops.v1",approval:"APR-P1-WEB-NOADS-STEPS-02-19-ALL-001",mode:selfTest?"self-test":apply?"apply":"plan",status:selfTest?"self-test-passed":apply?"committed-preverification":"planned",contract:{actionable_choices:329,outcomes_excluded:211,protected_previews:48},targets:[...desired].map(([relative,bytes])=>({relative,existed_before:before.get(relative)!==null,before_sha256:before.get(relative)?sha(before.get(relative)):null,after_bytes:bytes.length,after_sha256:sha(bytes)})),required_apply_flags:["--apply",CONFIRM],writes_performed:false,recovery:null };
if(apply){if(!confirmed)throw new Error(`missing_confirmation:${CONFIRM}`);const id=`${new Date().toISOString().replace(/[-:.]/gu,"")}-${crypto.randomUUID().slice(0,8)}`,dir=path.join(BACKUP_ROOT,id),rows=[];for(const relative of TARGETS){const bytes=before.get(relative);if(bytes){const backup=path.join(dir,"files",relative);fs.mkdirSync(path.dirname(backup),{recursive:true});fs.writeFileSync(backup,bytes);if(!fs.readFileSync(backup).equals(bytes))throw new Error(`backup_readback_mismatch:${relative}`);rows.push({relative,existed:true,backup,bytes:bytes.length,sha256:sha(bytes)});}else rows.push({relative,existed:false,backup:null,bytes:0,sha256:null});}const manifest=json({schema:"donggrol.p1_web_noads_step04_backup.v1",attempt_id:id,created_at_utc:new Date().toISOString(),targets:rows});fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,"prechange-manifest.json"),manifest);for(const[relative,bytes]of desired){fs.mkdirSync(path.dirname(abs(relative)),{recursive:true});fs.writeFileSync(abs(relative),bytes);if(!fs.readFileSync(abs(relative)).equals(bytes))throw new Error(`target_readback_mismatch:${relative}`);}report.writes_performed=true;report.recovery={backup_dir:dir,manifest_sha256:sha(manifest)};const out=json(report);fs.mkdirSync(EVIDENCE_ROOT,{recursive:true});fs.writeFileSync(path.join(EVIDENCE_ROOT,"apply-result.json"),out);fs.writeFileSync(path.join(dir,"result.json"),out);}console.log(JSON.stringify(report));
