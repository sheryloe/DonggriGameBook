import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  PART1_AUDIO_PRELOAD_POLICY,
  PART1_BOOTSTRAP_FETCH_TIMEOUT_MS,
  PART1_CONTENT_FETCH_POLICY,
  PART1_IMAGE_PRELOAD_POLICY,
} from "../apps/part1/src/loaders/runtimeLoadPolicy";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (relative: string) => readFileSync(path.join(root, relative));
const json = <T>(relative: string): T => JSON.parse(read(relative).toString("utf8")) as T;
const sha256 = (value: Buffer) => createHash("sha256").update(value).digest("hex");
const assert = (condition: unknown, message: string): asserts condition => { if (!condition) throw new Error(message); };

type Descriptor = { chapter_id: string | null; url: string; bytes: number; sha256: string };
type Index = { schema: string; source_full_pack: { bytes: number; sha256: string }; chapter_order: string[]; bootstrap: Descriptor; chapters: Record<string, Descriptor> };

const fullPack = read("public/runtime-content/game-content-pack.json");
const index = json<Index>("public/runtime-content/part1/content-index.json");
const bootstrapBytes = read("public/runtime-content/part1/bootstrap.json");
const bootstrap = JSON.parse(bootstrapBytes.toString("utf8")) as Record<string, any>;

assert(index.schema === "donggrol.p1_runtime_content.v1", "index_schema");
const assertFullPackBinding = (candidate: Index): void => {
  assert(candidate.source_full_pack.bytes === fullPack.length, "full_pack_bytes");
  assert(candidate.source_full_pack.sha256 === sha256(fullPack), "full_pack_sha256");
};
if (process.argv.includes("--self-test-stale-index")) {
  const stale = structuredClone(index);
  stale.source_full_pack.bytes -= 1;
  let rejected = false;
  try { assertFullPackBinding(stale); } catch (error) { rejected = error instanceof Error && error.message === "full_pack_bytes"; }
  assert(rejected, "stale_index_not_rejected");
  console.log("[part1-mobile-bootstrap] SELF-TEST PASS rejected=stale-index");
  process.exit(0);
}
assertFullPackBinding(index);
assert(index.chapter_order.join(",") === "CH01,CH02,CH03,CH04,CH05", "chapter_order");
assert(index.bootstrap.bytes === bootstrapBytes.length && index.bootstrap.sha256 === sha256(bootstrapBytes), "bootstrap_integrity");
assert(Object.keys(bootstrap.chapters).join(",") === "CH01", "bootstrap_ch01_only");
assert(Object.keys(bootstrap.ui_flows).join(",") === "CH01", "bootstrap_ui_ch01_only");
assert(!JSON.stringify({ chapters: bootstrap.chapters, ui_flows: bootstrap.ui_flows }).match(/CH(?:0[6-9]|1\d|20)/u), "bootstrap_p2_p4_body");
assert((bootstrap.legacy_reconciliation_chapters ?? []).map((entry: any) => entry.chapter_id).join(",") === "CH01,CH02,CH03,CH04,CH05", "reconciliation_authority");

for (const chapterId of ["CH02", "CH03", "CH04", "CH05"]) {
  const descriptor = index.chapters[chapterId];
  assert(Boolean(descriptor), `descriptor_missing:${chapterId}`);
  const relative = `public/runtime-content/part1/chapters/${chapterId.toLowerCase()}.json`;
  const bytes = read(relative);
  const chunk = JSON.parse(bytes.toString("utf8"));
  assert(descriptor.bytes === bytes.length && descriptor.sha256 === sha256(bytes), `chunk_integrity:${chapterId}`);
  assert(chunk.chapter_id === chapterId && chunk.chapter.chapter_id === chapterId && chunk.ui_flow.chapter_id === chapterId, `chunk_identity:${chapterId}`);
}

const loader = read("apps/part1/src/loaders/contentLoader.ts").toString("utf8");
const runner = read("apps/part1/src/engine/eventRunner.ts").toString("utf8");
const app = read("apps/part1/src/App.tsx").toString("utf8");
const policy = read("apps/part1/src/loaders/runtimeLoadPolicy.ts").toString("utf8");
assert(!loader.includes("/runtime-content/game-content-pack.json"), "loader_full_pack_fetch");
assert(!loader.includes("/runtime-content/runtime-asset-manifest.json"), "loader_p2_p4_asset_manifest_fetch");
assert(loader.includes("current.next_event_id") && loader.includes("choice.next_event_id"), "one_hop_preload_contract");
const preloadBody = loader.slice(loader.indexOf("async preloadEventMedia"), loader.indexOf("async preloadChapterEntryMedia"));
const cancelBody = loader.slice(loader.indexOf("cancelPending("), loader.indexOf("reportValidationFailure("));
assert(loader.includes("mediaControllers = new Set<AbortController>()"), "media_controller_set_contract");
assert(!preloadBody.includes(".abort("), "per_event_abort_forbidden");
assert(cancelBody.includes("for (const controller of this.mediaControllers) controller.abort(reason)") && cancelBody.includes("this.mediaControllers.clear()"), "cancel_pending_all_media");
const sameOriginBoundary = 'if (resolvedAudioUrl?.origin === window.location.origin) return;';
const sameOriginIndex = policy.indexOf(sameOriginBoundary);
const loadingEmitIndex = policy.indexOf('status: "loading"', sameOriginIndex);
const rangeIndex = policy.indexOf('Range: "bytes=0-65535"');
const audioBranch = policy.slice(policy.indexOf('if (kind === "audio")'), policy.indexOf('} else {', policy.indexOf('if (kind === "audio")')));
assert(policy.includes('if (typeof window === "undefined") return;'), "node_preload_zero_network");
assert(policy.split('typeof window !== "undefined" && typeof navigator !== "undefined" && !navigator.onLine').length - 1 === 2, "offline_browser_only");
assert(sameOriginIndex >= 0 && loadingEmitIndex > sameOriginIndex, "same_origin_zero_network_before_state");
assert(rangeIndex > sameOriginIndex && policy.includes("resolvedAudioUrl!.href"), "cross_origin_range_contract");
assert(policy.includes("rangeResponse.status !== 206") && policy.includes("await rangeResponse.arrayBuffer()"), "audio_range_206_consumed");
assert(!audioBranch.includes(".ok") && !policy.includes('method: "HEAD"'), "audio_no_head_or_200_fallback");
assert(!policy.includes("new Audio()") && !policy.includes('preload = "metadata"'), "audio_element_preload_forbidden");
assert(policy.includes("const image = new Image()") && policy.includes("image.onload = () => finish()"), "image_preload_preserved");
assert(runner.includes("await contentLoader.ensureChapter(chapterId)"), "chapter_deferred_load_contract");
assert(app.includes("getQuestReconciliationChapters"), "legacy_reconciliation_contract");
assert(`${app}\n${policy}`.includes("장면 이미지 연결") && `${app}\n${policy}`.includes("음성·배경음 연결") && `${app}\n${policy}`.includes("작전 기록"), "distinct_recovery_copy");
assert(PART1_CONTENT_FETCH_POLICY.timeoutMs === 8_000 && PART1_CONTENT_FETCH_POLICY.maxAttempts === 3, "content_policy");
assert(PART1_BOOTSTRAP_FETCH_TIMEOUT_MS === 30_000, "bootstrap_timeout_policy");
assert(policy.includes("timeoutMs: number = PART1_CONTENT_FETCH_POLICY.timeoutMs"), "timeout_parameter_number_contract");
assert(loader.includes("fetchPart1Text(index.bootstrap.url, signal, PART1_BOOTSTRAP_FETCH_TIMEOUT_MS)"), "bootstrap_timeout_call_contract");
assert(PART1_CONTENT_FETCH_POLICY.backoffMs.join(",") === "0,500,1500", "content_backoff");
assert(PART1_IMAGE_PRELOAD_POLICY.timeoutMs === 5_000 && PART1_IMAGE_PRELOAD_POLICY.maxAttempts === 2, "image_policy");
assert(PART1_AUDIO_PRELOAD_POLICY.timeoutMs === 6_000 && PART1_AUDIO_PRELOAD_POLICY.maxAttempts === 2, "audio_policy");

console.log(JSON.stringify({
  pass: true,
  schema: index.schema,
  full_pack: index.source_full_pack,
  initial_content_bytes: index.bootstrap.bytes,
  deferred_chapters: Object.fromEntries(Object.entries(index.chapters).map(([key, value]) => [key, value.bytes])),
  loaded_first_screen_chapters: ["CH01"],
  p2_p4_fetchable_paths: 0,
  policies: { content: PART1_CONTENT_FETCH_POLICY, image: PART1_IMAGE_PRELOAD_POLICY, audio: PART1_AUDIO_PRELOAD_POLICY },
}, null, 2));
