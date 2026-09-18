import rawIndex from "./part1ImmutableMediaIndex.json";

export interface Part1ImmutableMediaEntry {
  runtimePath: string;
  objectKey: string;
  bytes: number;
  sha256: string;
  mime: string;
}

export interface Part1ImmutableMediaIndexMetadata {
  schema: "donggrol.p1_immutable_media_index.v1";
  status: "provisional-local-not-uploaded";
  sourceManifestSha256: string;
  objectPrefix: string;
  closureSha256: string;
  files: number;
  bytes: number;
}

if (rawIndex.schema !== "donggrol.p1_immutable_media_index.v1") {
  throw new Error("part1_immutable_media_index_schema_mismatch");
}
if (rawIndex.status !== "provisional-local-not-uploaded") {
  throw new Error("part1_immutable_media_index_status_mismatch");
}

const metadata: Part1ImmutableMediaIndexMetadata = Object.freeze({
  schema: "donggrol.p1_immutable_media_index.v1",
  status: "provisional-local-not-uploaded",
  sourceManifestSha256: rawIndex.source_manifest_sha256,
  objectPrefix: rawIndex.object_prefix,
  closureSha256: rawIndex.closure_sha256,
  files: rawIndex.files,
  bytes: rawIndex.bytes,
});

const entries = Object.freeze(
  rawIndex.rows.map((row) => Object.freeze({
    runtimePath: row.runtime_path,
    objectKey: row.object_key,
    bytes: row.bytes,
    sha256: row.sha256,
    mime: row.mime,
  })),
) as readonly Part1ImmutableMediaEntry[];

if (entries.length !== metadata.files) {
  throw new Error("part1_immutable_media_index_count_mismatch");
}

const byRuntimePath = new Map(entries.map((entry) => [entry.runtimePath, entry]));
if (byRuntimePath.size !== entries.length) {
  throw new Error("part1_immutable_media_index_duplicate_path");
}

export const PART1_IMMUTABLE_MEDIA_INDEX_METADATA = metadata;
export const PART1_IMMUTABLE_MEDIA_INDEX = entries;

export function part1ImmutableMediaEntry(path: string): Part1ImmutableMediaEntry | null {
  return byRuntimePath.get(path) ?? null;
}

export function assertPart1ImmutableMediaPath(path: string): Part1ImmutableMediaEntry {
  const entry = part1ImmutableMediaEntry(path);
  if (!entry) {
    throw new Error(`part1_media_not_in_immutable_index:${path}`);
  }
  return entry;
}
