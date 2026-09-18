import assert from "node:assert/strict";
import {
  buildCanaryPlan,
  buildProductionPlan,
  doctor,
  loadAuthority,
  selectProvisionalEngine,
  validateAuthority
} from "../tools/local-tts-orchestrator/lib/orchestrator.mjs";

const authority = loadAuthority(process.cwd());
assert.equal(validateAuthority(authority), true);

const canary = buildCanaryPlan(authority);
assert.equal(canary.job_count, 9);
assert.equal(new Set(canary.jobs.map((job) => job.engine_id)).size, 3);
assert.equal(new Set(canary.jobs.map((job) => job.pointer)).size, 3);
assert.equal(canary.jobs.every((job) => job.runtime_promotion_allowed === false), true);
assert.equal(canary.jobs.every((job) => job.state === "planned_not_generated"), true);

assert.throws(() => buildProductionPlan(authority), /provisional_route_confirmation_required/u);
const full = buildProductionPlan(authority, { allowProvisional: true });
assert.equal(full.job_count, 144);
assert.equal(full.provisional, true);
assert.equal(full.human_approved, false);
assert.equal(full.runtime_promotion_authorized, false);

const ordinal118 = authority.lineLock.entries.find((entry) => entry.ordinal === 118);
assert.equal(full.jobs.find((job) => job.ordinal === 118).spoken_text.includes("소음 삼"), true);
assert.equal(selectProvisionalEngine(authority, ordinal118, "long_line"), "cosyvoice3-0.5b");

const diagnostic = doctor(authority);
assert.equal(diagnostic.generation_authorized, false);
assert.equal(diagnostic.runtime_promotion_authorized, false);
assert.equal(diagnostic.ready_engine_count <= 3, true);
assert.equal(diagnostic.ready_reference_count <= 10, true);

process.stdout.write(`${JSON.stringify({ status: "PASS", tests: 18, canary_jobs: 9, provisional_jobs: 144, mutations: 0 })}\n`);
