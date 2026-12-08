import fs from "node:fs";
import path from "node:path";

const filePath = path.join(process.cwd(), "apps", "toss", "src", "toss-shell.test.mjs");
let source = fs.readFileSync(filePath, "utf8");
function once(from, to, label) {
  const count = source.split(from).length - 1;
  if (count !== 1) throw new Error(`${label}: expected one match, got ${count}`);
  source = source.replace(from, to);
}

once(
  '  describeP1RuntimeAssetClosure,\n  expectedTossTechnicalOutRoot,',
  '  describeP1RuntimeAssetClosure,\n  describeRuntimeAssetClosure,\n  expectedTossEvidenceSourceFingerprint,\n  expectedTossTechnicalOutRoot,',
  "evidence helper imports"
);

const marker = 'test("technical build output is a fresh fingerprinted F staging path only", () => {';
const testBlock = `test("pre-seal evidence build is test-ad-only, source-bound, and never release eligible", () => {
  const contract = resolveTossBuildContract({
    TOSS_BUILD_PURPOSE: "evidence_only",
    TOSS_AD_MODE: "test",
    TOSS_RELEASE_PARTS: "P1,P2"
  });
  assert.equal(contract.evidenceOnly, true);
  assert.equal(contract.adGroupId, TOSS_AD_TEST_BANNER_ID);
  assert.equal(contract.requiresReleaseManifest, false);
  assert.throws(
    () => resolveTossBuildContract({ TOSS_BUILD_PURPOSE: "evidence_only", TOSS_AD_MODE: "disabled", TOSS_RELEASE_PARTS: "P1" }),
    /toss_evidence_build_requires_test_ad/u
  );
  assert.throws(
    () => resolveTossBuildContract({ TOSS_BUILD_PURPOSE: "evidence_only", TOSS_AD_MODE: "production", TOSS_BANNER_AD_GROUP_ID: "prod", TOSS_RELEASE_PARTS: "P1" }),
    /toss_evidence_build_requires_test_ad/u
  );

  const seal = (partId, suffix) => ({
    part_id: partId,
    seal_state: "draft",
    go_status: "NO_GO",
    source_fingerprint: { sha256: suffix.repeat(64) },
    manifest_hashes: { content: "1".repeat(64), image: "2".repeat(64), voice: "3".repeat(64), bgm: "4".repeat(64) },
    automatic_qa_hash: "5".repeat(64),
    bundle_path: null,
    bundle_hash: null,
    bundle_bytes: 0,
    blockers: ["human_evidence_pending"]
  });
  const registry = {
    schema: "donggrol.part_completion_seal_registry.v1",
    bundle_generation_allowed_parts: [],
    seals: [seal("P1", "a"), seal("P2", "b")]
  };
  const fingerprint = expectedTossEvidenceSourceFingerprint(registry, contract);
  assert.match(expectedTossTechnicalOutRoot(contract, fingerprint), /evidence-builds[\\\\/]P2[\\\\/][a-f0-9]{64}[\\\\/]toss-web$/u);
  assert.equal(validateTossTechnicalBundleAuthority(registry, contract, fingerprint).part_id, "P2");
  assert.throws(
    () => validateTossTechnicalBundleAuthority(registry, contract, "f".repeat(64)),
    /toss_evidence_source_fingerprint_mismatch/u
  );
});

test("generic runtime asset closure supports cumulative P1-P2 inspection but complete audio stays fail-closed", async () => {
  const closure = await describeRuntimeAssetClosure(workspaceRoot, ["P1", "P2"], { requireCompleteAudio: false });
  assert.equal(closure.schema, "donggrol.toss_runtime_asset_closure.v2");
  assert.deepEqual(closure.allowed_parts, ["P1", "P2"]);
  assert.ok(closure.files > 0);
  await assert.rejects(
    describeRuntimeAssetClosure(workspaceRoot, ["P1", "P2"], { requireCompleteAudio: true }),
    /toss_evidence_audio_incomplete/u
  );
});

${marker}`;
once(marker, testBlock, "evidence build tests");
fs.writeFileSync(filePath, source, "utf8");
console.log("[apr028-toss-evidence] updated toss-shell tests");
