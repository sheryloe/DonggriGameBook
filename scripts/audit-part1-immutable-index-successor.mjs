import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";

const manifestPath = process.argv[2];
if (!manifestPath) throw new Error("manifest_path_required");
const indexPath =
  process.argv[3] ??
  "packages/app-runtime/src/assets/part1ImmutableMediaIndex.json";
const sha256 = (bytes) =>
  createHash("sha256").update(bytes).digest("hex");
const manifestBytes = fs.readFileSync(manifestPath);
const manifest = JSON.parse(manifestBytes);
const index = JSON.parse(fs.readFileSync(indexPath));

assert.equal(index.schema, "donggrol.p1_immutable_media_index.v1");
assert.equal(index.status, "provisional-local-not-uploaded");
assert.equal(index.source_manifest_sha256, sha256(manifestBytes));
assert.equal(index.source_manifest_schema, manifest.schema);
assert.equal(index.source_deploy_status, manifest.deploy_status);
assert.equal(index.object_prefix, manifest.object_prefix);
assert.equal(index.closure_sha256, manifest.closure_sha256);
assert.equal(index.files, manifest.files);
assert.equal(index.bytes, manifest.bytes);
assert.equal(index.rows.length, manifest.rows.length);
assert.equal(new Set(index.rows.map((row) => row.runtime_path)).size, index.files);
assert.equal(new Set(index.rows.map((row) => row.object_key)).size, index.files);
assert.deepEqual(
  index.rows.map(({ runtime_path, object_key, bytes, sha256 }) => ({
    runtime_path,
    object_key,
    bytes,
    sha256,
  })),
  manifest.rows.map((row) => ({
    runtime_path: `/${row.source_path.replaceAll("\\", "/").slice(7)}`,
    object_key: row.object_key,
    bytes: row.bytes,
    sha256: row.sha256,
  })),
);
assert.ok(index.rows.every((row) => /^(audio|image)\//u.test(row.mime)));

console.log(
  JSON.stringify(
    {
      pass: true,
      files: index.files,
      bytes: index.bytes,
      object_prefix: index.object_prefix,
      closure_sha256: index.closure_sha256,
      source_manifest_sha256: index.source_manifest_sha256,
      index_sha256: sha256(fs.readFileSync(indexPath)),
      mime_types: [...new Set(index.rows.map((row) => row.mime))].sort(),
    },
    null,
    2,
  ),
);
