import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BACKUP_PARENT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-17\p1-mobile-audio-origin-boundary-correction`;
const APPLY = process.argv.includes("--apply");
if (APPLY && !process.argv.includes("--confirm-part1-mobile-audio-origin-boundary-correction")) throw new Error("missing_confirmation");
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const specs = [
  ["apps/part1/src/loaders/runtimeLoadPolicy.ts", "8e477362809a0ac074fbc25e80a3c424c35a4ec33c64477dc60d63ac782d467b", "policy"],
  ["scripts/templates/part1-mobile-bootstrap/runtimeLoadPolicy.ts", "8e477362809a0ac074fbc25e80a3c424c35a4ec33c64477dc60d63ac782d467b", "policy"],
  ["scripts/test-part1-mobile-bootstrap.ts", "a57357d08239ea87663f9c63f8f08e529a8c7921105f3d65ecfdf6645534bfae", "test"],
  ["scripts/templates/part1-mobile-bootstrap/test-part1-mobile-bootstrap.ts", "a57357d08239ea87663f9c63f8f08e529a8c7921105f3d65ecfdf6645534bfae", "test"],
];
function replaceOnce(value, before, after, label) { const hits = value.split(before).length - 1; if (hits !== 1) throw new Error(`replace_cardinality:${label}:${hits}`); return value.replace(before, after); }
function transformPolicy(source) {
  const mediaStart = source.indexOf('async function preloadElement(kind: "image" | "audio"');
  if (mediaStart < 0) throw new Error("media_preload_boundary_missing");
  const prefix = source.slice(0, mediaStart);
  let value = replaceOnce(source.slice(mediaStart),
    "    if (signal?.aborted) throw abortError();\n    if (typeof navigator !== \"undefined\" && !navigator.onLine) {",
    "    if (signal?.aborted) throw abortError();\n    const resolvedAudioUrl = kind === \"audio\" ? new URL(resourceId, window.location.href) : null;\n    if (resolvedAudioUrl?.origin === window.location.origin) return;\n    if (typeof navigator !== \"undefined\" && !navigator.onLine) {",
    "same-origin-before-state");
  value = replaceOnce(value,
`          const headResponse = await fetch(resourceId, { method: "HEAD", signal: controller.signal, cache: "force-cache" });
          if (!headResponse.ok) throw new Error(\`audio_head_http_\${headResponse.status}\`);
          const mime = headResponse.headers.get("content-type")?.toLowerCase() ?? "";
          const length = Number(headResponse.headers.get("content-length") ?? 0);
          if (!mime.startsWith("audio/") || !Number.isFinite(length) || length <= 0) throw new Error("audio_head_contract_invalid");
          const acceptRanges = headResponse.headers.get("accept-ranges") ?? "";
          if (/\\bbytes\\b/iu.test(acceptRanges)) {
            const rangeResponse = await fetch(resourceId, { method: "GET", signal: controller.signal, cache: "force-cache", headers: { Range: "bytes=0-65535" } });
            if (rangeResponse.status !== 206) throw new Error(\`audio_range_status_\${rangeResponse.status}\`);
            const rangeBytes = await rangeResponse.arrayBuffer();
            if (rangeBytes.byteLength <= 0 || rangeBytes.byteLength > 65_536) throw new Error("audio_range_length_invalid");
          }`,
`          const rangeResponse = await fetch(resolvedAudioUrl!.href, { method: "GET", signal: controller.signal, cache: "force-cache", headers: { Range: "bytes=0-65535" } });
          if (rangeResponse.status !== 206) throw new Error(\`audio_range_status_\${rangeResponse.status}\`);
          const rangeBytes = await rangeResponse.arrayBuffer();
          if (rangeBytes.byteLength <= 0 || rangeBytes.byteLength > 65_536) throw new Error("audio_range_length_invalid");`,
    "cross-origin-range-only");
  return `${prefix}${value}`;
}
function transformTest(source) {
  return replaceOnce(source,
`const headIndex = policy.indexOf('method: "HEAD"');
const rangeIndex = policy.indexOf('Range: "bytes=0-65535"');
assert(headIndex >= 0 && rangeIndex > headIndex, "audio_head_before_range");
assert(policy.includes('/\\\\bbytes\\\\b/iu.test(acceptRanges)'), "audio_range_conditional");
assert(policy.includes("rangeResponse.status !== 206") && policy.includes("await rangeResponse.arrayBuffer()"), "audio_range_206_consumed");
assert(!policy.includes("new Audio()") && !policy.includes('preload = "metadata"'), "audio_element_preload_forbidden");
assert(policy.includes("const image = new Image()") && policy.includes("image.onload = () => finish()"), "image_preload_preserved");`,
`const sameOriginBoundary = 'if (resolvedAudioUrl?.origin === window.location.origin) return;';
const sameOriginIndex = policy.indexOf(sameOriginBoundary);
const loadingEmitIndex = policy.indexOf('status: "loading"', sameOriginIndex);
const rangeIndex = policy.indexOf('Range: "bytes=0-65535"');
const audioBranch = policy.slice(policy.indexOf('if (kind === "audio")'), policy.indexOf('} else {', policy.indexOf('if (kind === "audio")')));
assert(sameOriginIndex >= 0 && loadingEmitIndex > sameOriginIndex, "same_origin_zero_network_before_state");
assert(rangeIndex > sameOriginIndex && policy.includes("resolvedAudioUrl!.href"), "cross_origin_range_contract");
assert(policy.includes("rangeResponse.status !== 206") && policy.includes("await rangeResponse.arrayBuffer()"), "audio_range_206_consumed");
assert(!audioBranch.includes(".ok") && !policy.includes('method: "HEAD"'), "audio_no_head_or_200_fallback");
assert(!policy.includes("new Audio()") && !policy.includes('preload = "metadata"'), "audio_element_preload_forbidden");
assert(policy.includes("const image = new Image()") && policy.includes("image.onload = () => finish()"), "image_preload_preserved");`,
    "origin-boundary-test");
}
const outputs = specs.map(([relative, expected, kind]) => { const absolute = path.join(ROOT, relative); const before = readFileSync(absolute); const actual = sha256(before); if (actual !== expected) throw new Error(`preimage_drift:${relative}:${actual}`); const source = before.toString("utf8"); const body = kind === "policy" ? transformPolicy(source) : transformTest(source); return { relative, absolute, before, expected, body, bytes: Buffer.byteLength(body), sha256: sha256(Buffer.from(body)) }; });
const report = { schema: "donggrol.p1_mobile_audio_origin_boundary_correction.v1", mode: APPLY ? "apply" : "plan", status: APPLY ? "committed-preverification" : "planned", contract: "same-origin zero-network; cross-origin Range 0-65535 status 206; no HEAD/full fallback", outputs: outputs.map(({ absolute, before, body, expected, ...row }) => row), writes_performed: false, backup_dir: null, pass: true };
if (APPLY) {
  mkdirSync(BACKUP_PARENT, { recursive: true }); const id = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`; const backupDir = path.join(BACKUP_PARENT, id); if (existsSync(backupDir)) throw new Error("backup_exists"); mkdirSync(backupDir, { recursive: false }); const files = [];
  for (const output of outputs) { const backup = path.join(backupDir, "files", output.relative); mkdirSync(path.dirname(backup), { recursive: true }); copyFileSync(output.absolute, backup); if (sha256(readFileSync(backup)) !== output.expected) throw new Error(`backup_hash_mismatch:${output.relative}`); files.push({ relative: output.relative, backup, bytes: output.before.length, sha256: output.expected }); }
  const manifest = `${JSON.stringify({ schema: "donggrol.p1_mobile_audio_origin_boundary_correction_backup.v1", attempt_id: id, files }, null, 2)}\n`; writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifest); for (const output of outputs) writeFileSync(output.absolute, output.body); for (const output of outputs) if (sha256(readFileSync(output.absolute)) !== output.sha256) throw new Error(`postwrite_mismatch:${output.relative}`);
  report.writes_performed = true; report.backup_dir = backupDir; report.prechange_manifest_sha256 = sha256(Buffer.from(manifest)); writeFileSync(path.join(backupDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`);
}
console.log(JSON.stringify(report, null, 2));
