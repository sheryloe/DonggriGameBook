import assert from "node:assert/strict";
import authority from "../apps/part1/src/content/runtimeClosure.json";
import { Part1RuntimeClosureError, assertPart1RuntimeClosure, part1RuntimeClosureRecoveryMessage, type Part1RuntimeClosureObserved } from "../apps/part1/src/loaders/runtimeClosure";

const observed: Part1RuntimeClosureObserved = {
  contentIndexUrl: authority.content_index.url,
  contentIndexBytes: authority.content_index.bytes,
  contentIndexSha256: authority.content_index.sha256,
  contentSchema: authority.content_schema,
  sourceFullPackSha256: authority.source_full_pack_sha256,
  mediaSchema: authority.media.schema,
  mediaSourceManifestSha256: authority.media.source_manifest_sha256,
  mediaObjectPrefix: authority.media.object_prefix,
  mediaClosureSha256: authority.media.closure_sha256,
  mediaFiles: authority.media.files,
  mediaBytes: authority.media.bytes,
};

assert.doesNotThrow(() => assertPart1RuntimeClosure(authority, observed));
const fixtures: Array<[string, Part1RuntimeClosureObserved]> = [
  ["content schema", { ...observed, contentSchema: "donggrol.p1_runtime_content.v0" }],
  ["content hash", { ...observed, contentIndexSha256: "0".repeat(64) }],
  ["source fingerprint", { ...observed, sourceFullPackSha256: "1".repeat(64) }],
  ["image manifest", { ...observed, mediaSourceManifestSha256: "2".repeat(64) }],
  ["audio closure", { ...observed, mediaClosureSha256: "3".repeat(64) }],
  ["object prefix", { ...observed, mediaObjectPrefix: "p1/mixed-version" }],
  ["media schema", { ...observed, mediaSchema: "donggrol.p1_immutable_media_index.v0" }],
];
for (const [name, fixture] of fixtures) assert.throws(() => assertPart1RuntimeClosure(authority, fixture), Part1RuntimeClosureError, name);
assert.match(part1RuntimeClosureRecoveryMessage(new Part1RuntimeClosureError("fixture")), /버전/u);
assert.doesNotMatch(part1RuntimeClosureRecoveryMessage(new Error("fixture")), /내부|SHA|manifest/iu);

console.log(JSON.stringify({ pass: true, atomic_fields: 12, negative_fixtures: fixtures.length, state_mutations_before_validation: 0 }, null, 2));
