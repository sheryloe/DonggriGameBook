import assert from "node:assert/strict";
import { normalizePart1AssetBaseUrl, resolvePart1AssetUrl, resolvePart1ObjectUrl } from "../packages/app-runtime/src/assets/part1AssetBaseUrl";

const immutableBase = "https://assets.example/p1/f284";
assert.equal(normalizePart1AssetBaseUrl("https://assets.example/p1/f284/"), immutableBase);
assert.equal(normalizePart1AssetBaseUrl(" assets.example/p1/f284/// "), immutableBase);
assert.equal(normalizePart1AssetBaseUrl("https://assets.example/"), "https://assets.example");

for (const unsafeBase of [
  "ftp://assets.example/p1/hash",
  "file:///p1/hash",
  "javascript:alert(1)",
  "//assets.example/p1/hash",
  "http://assets.example/p1/hash",
  "https://user:pass@assets.example/p1/hash",
  "https://assets.example/p1/hash?q=1",
  "https://assets.example/p1/hash#fragment",
  "https://assets.example/p1/../escape",
  "https://assets.example/p1/%2e%2e/escape",
  "https://assets.example/p1/%252e%252e/escape",
  "",
]) {
  assert.equal(normalizePart1AssetBaseUrl(unsafeBase), null, unsafeBase);
}

assert.equal(resolvePart1AssetUrl(immutableBase, "/generated/images/a.jpg"), immutableBase + "/generated/images/a.jpg");
assert.equal(resolvePart1AssetUrl(immutableBase, "generated/audio/a.mp3"), immutableBase + "/generated/audio/a.mp3");
assert.equal(resolvePart1AssetUrl(null, "generated/images/a.webp"), "/generated/images/a.webp");
assert.equal(resolvePart1ObjectUrl("https://assets.example", "p1/0123456789abcdef/generated/images/a.webp"), "https://assets.example/p1/0123456789abcdef/generated/images/a.webp");
assert.throws(() => resolvePart1ObjectUrl("https://assets.example/p1/0123456789abcdef", "p1/0123456789abcdef/generated/images/a.webp"), /part1_object_base_url_must_be_origin/u);
assert.throws(() => resolvePart1ObjectUrl("https://assets.example", "generated/images/a.webp"), /part1_object_key_invalid/u);

for (const unsafePath of [
  "https://other.example/a.jpg",
  "http://other.example/a.jpg",
  "//other.example/a.jpg",
  "data:image/png;base64,AA==",
  "javascript:alert(1)",
  "../escape.jpg",
  "generated/../escape.jpg",
  "generated/%2e%2e/escape.jpg",
  "generated/%252e%252e/escape.jpg",
  "generated/%2fescape.jpg",
  "generated\\escape.jpg",
  "generated/a.jpg?q=1",
  "generated/a.jpg#fragment",
  " generated/a.jpg",
  "",
]) {
  assert.throws(() => resolvePart1AssetUrl(immutableBase, unsafePath), undefined, unsafePath);
}
assert.throws(() => resolvePart1AssetUrl("https://assets.example/p1/f284/", "generated/a.jpg"), /part1_asset_base_url_invalid/u);

console.log(JSON.stringify({ pass: true, positive_cases: 6, unsafe_bases: 12, unsafe_paths: 16 }, null, 2));
