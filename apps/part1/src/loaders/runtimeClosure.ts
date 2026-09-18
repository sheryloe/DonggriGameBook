export type Part1RuntimeClosureAuthority = {
  schema: string;
  content_version: string;
  content_schema: string;
  content_index: { url: string; bytes: number; sha256: string };
  source_full_pack_sha256: string;
  media: {
    schema: string;
    source_manifest_sha256: string;
    object_prefix: string;
    closure_sha256: string;
    files: number;
    bytes: number;
  };
};

export type Part1RuntimeClosureObserved = {
  contentIndexUrl: string;
  contentIndexBytes: number;
  contentIndexSha256: string;
  contentSchema: string;
  sourceFullPackSha256: string;
  mediaSchema: string;
  mediaSourceManifestSha256: string;
  mediaObjectPrefix: string;
  mediaClosureSha256: string;
  mediaFiles: number;
  mediaBytes: number;
};

export class Part1RuntimeClosureError extends Error {
  constructor(public readonly reason: string) {
    super(`part1_runtime_closure_mismatch:${reason}`);
  }
}

function exact(condition: boolean, reason: string): void {
  if (!condition) throw new Part1RuntimeClosureError(reason);
}

export function assertPart1RuntimeClosure(authority: Part1RuntimeClosureAuthority, observed: Part1RuntimeClosureObserved): void {
  exact(authority.schema === "donggrol.p1_runtime_closure.v1", "authority_schema");
  exact(authority.content_schema === observed.contentSchema, "content_schema");
  exact(authority.content_index.url === observed.contentIndexUrl, "content_index_url");
  exact(authority.content_index.bytes === observed.contentIndexBytes, "content_index_bytes");
  exact(authority.content_index.sha256 === observed.contentIndexSha256, "content_index_sha256");
  exact(authority.source_full_pack_sha256 === observed.sourceFullPackSha256, "source_full_pack_sha256");
  exact(authority.media.schema === observed.mediaSchema, "media_schema");
  exact(authority.media.source_manifest_sha256 === observed.mediaSourceManifestSha256, "media_source_manifest_sha256");
  exact(authority.media.object_prefix === observed.mediaObjectPrefix, "media_object_prefix");
  exact(authority.media.closure_sha256 === observed.mediaClosureSha256, "media_closure_sha256");
  exact(authority.media.files === observed.mediaFiles, "media_files");
  exact(authority.media.bytes === observed.mediaBytes, "media_bytes");
  exact(authority.media.object_prefix === `p1/${authority.media.closure_sha256.slice(0, 16)}`, "immutable_object_prefix");
  exact(authority.content_version === `p1-${authority.source_full_pack_sha256.slice(0, 16)}-${authority.media.closure_sha256.slice(0, 16)}`, "content_version");
}

export function part1RuntimeClosureRecoveryMessage(error: unknown): string {
  return error instanceof Part1RuntimeClosureError
    ? "게임 데이터 버전이 서로 맞지 않습니다. 새로고침한 뒤 다시 시도해 주세요."
    : "작전 기록을 복구하지 못했습니다. 다시 시도해 주세요.";
}
