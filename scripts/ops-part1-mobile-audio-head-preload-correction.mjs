import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BACKUP_PARENT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-17\p1-mobile-audio-head-preload-correction`;
const APPLY = process.argv.includes("--apply");
if (APPLY && !process.argv.includes("--confirm-part1-mobile-audio-head-preload-correction")) throw new Error("missing_confirmation");
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const specs = [
  ["apps/part1/src/loaders/runtimeLoadPolicy.ts", "b75edaff842f2540a07577e3dc00af0c7b28961ea83629e09979681c2c1fadeb", "policy"],
  ["scripts/templates/part1-mobile-bootstrap/runtimeLoadPolicy.ts", "b75edaff842f2540a07577e3dc00af0c7b28961ea83629e09979681c2c1fadeb", "policy"],
  ["scripts/test-part1-mobile-bootstrap.ts", "9e365b8900d6ee6837fda0a9f9fa0261400b60f73fecad044a4ad4550a352bfe", "test"],
  ["scripts/templates/part1-mobile-bootstrap/test-part1-mobile-bootstrap.ts", "9e365b8900d6ee6837fda0a9f9fa0261400b60f73fecad044a4ad4550a352bfe", "test"],
];
function replaceOnce(value, before, after, label) {
  const hits = value.split(before).length - 1;
  if (hits !== 1) throw new Error(`replace_cardinality:${label}:${hits}`);
  return value.replace(before, after);
}
function transformPolicy(source) {
  return replaceOnce(source,
`      await new Promise<void>((resolve, reject) => {
        const media = kind === "image" ? new Image() : new Audio();
        const timer = window.setTimeout(() => finish(new Error(\`${"${kind}"}_timeout\`)), policy.timeoutMs);
        const aborted = () => finish(abortError());
        const finish = (error?: unknown) => {
          window.clearTimeout(timer);
          signal?.removeEventListener("abort", aborted);
          media.onload = null;
          media.onerror = null;
          if (media instanceof HTMLAudioElement) {
            media.onloadedmetadata = null;
            if (error) media.src = "";
          }
          error ? reject(error) : resolve();
        };
        signal?.addEventListener("abort", aborted, { once: true });
        media.onerror = () => finish(new Error(\`${"${kind}"}_load_failed\`));
        if (media instanceof HTMLImageElement) media.onload = () => finish();
        else {
          media.preload = "metadata";
          media.onloadedmetadata = () => finish();
        }
        media.src = resourceId;
      });`,
`      if (kind === "audio") {
        const controller = new AbortController();
        const abort = () => controller.abort();
        signal?.addEventListener("abort", abort, { once: true });
        const timer = window.setTimeout(() => controller.abort(), policy.timeoutMs);
        try {
          const headResponse = await fetch(resourceId, { method: "HEAD", signal: controller.signal, cache: "force-cache" });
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
          }
        } finally {
          window.clearTimeout(timer);
          signal?.removeEventListener("abort", abort);
        }
      } else {
        await new Promise<void>((resolve, reject) => {
          const image = new Image();
          const timer = window.setTimeout(() => finish(new Error("image_timeout")), policy.timeoutMs);
          const aborted = () => finish(abortError());
          const finish = (error?: unknown) => {
            window.clearTimeout(timer);
            signal?.removeEventListener("abort", aborted);
            image.onload = null;
            image.onerror = null;
            error ? reject(error) : resolve();
          };
          signal?.addEventListener("abort", aborted, { once: true });
          image.onerror = () => finish(new Error("image_load_failed"));
          image.onload = () => finish();
          image.src = resourceId;
        });
      }`,
  "head-first-audio-preload");
}
function transformTest(source) {
  return replaceOnce(source,
    'assert(policy.includes(\'if (error) media.src = "";\') && !policy.includes(\'media.onloadedmetadata = null;\\n            media.src = "";\'), "audio_success_src_preserved");',
    'const headIndex = policy.indexOf(\'method: "HEAD"\');\nconst rangeIndex = policy.indexOf(\'Range: "bytes=0-65535"\');\nassert(headIndex >= 0 && rangeIndex > headIndex, "audio_head_before_range");\nassert(policy.includes(\'/\\\\bbytes\\\\b/iu.test(acceptRanges)\'), "audio_range_conditional");\nassert(policy.includes("rangeResponse.status !== 206") && policy.includes("await rangeResponse.arrayBuffer()"), "audio_range_206_consumed");\nassert(!policy.includes("new Audio()") && !policy.includes(\'preload = "metadata"\'), "audio_element_preload_forbidden");\nassert(policy.includes("const image = new Image()") && policy.includes("image.onload = () => finish()"), "image_preload_preserved");',
    "head-first-test-contract");
}
const outputs = specs.map(([relative, expected, kind]) => {
  const absolute = path.join(ROOT, relative); const before = readFileSync(absolute); const actual = sha256(before);
  if (actual !== expected) throw new Error(`preimage_drift:${relative}:${actual}`);
  const source = before.toString("utf8"); const body = kind === "policy" ? transformPolicy(source) : transformTest(source);
  return { relative, absolute, before, expected, body, bytes: Buffer.byteLength(body), sha256: sha256(Buffer.from(body)) };
});
const report = { schema: "donggrol.p1_mobile_audio_head_preload_correction.v1", mode: APPLY ? "apply" : "plan", status: APPLY ? "committed-preverification" : "planned", contract: "HEAD-first; conditional 64KiB Range; no full-body fallback", outputs: outputs.map(({ absolute, before, body, expected, ...row }) => row), writes_performed: false, backup_dir: null, pass: true };
if (APPLY) {
  mkdirSync(BACKUP_PARENT, { recursive: true }); const id = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`; const backupDir = path.join(BACKUP_PARENT, id);
  if (existsSync(backupDir)) throw new Error("backup_exists"); mkdirSync(backupDir, { recursive: false }); const files = [];
  for (const output of outputs) { const backup = path.join(backupDir, "files", output.relative); mkdirSync(path.dirname(backup), { recursive: true }); copyFileSync(output.absolute, backup); if (sha256(readFileSync(backup)) !== output.expected) throw new Error(`backup_hash_mismatch:${output.relative}`); files.push({ relative: output.relative, backup, bytes: output.before.length, sha256: output.expected }); }
  const manifest = `${JSON.stringify({ schema: "donggrol.p1_mobile_audio_head_preload_correction_backup.v1", attempt_id: id, files }, null, 2)}\n`; writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifest);
  for (const output of outputs) writeFileSync(output.absolute, output.body); for (const output of outputs) if (sha256(readFileSync(output.absolute)) !== output.sha256) throw new Error(`postwrite_mismatch:${output.relative}`);
  report.writes_performed = true; report.backup_dir = backupDir; report.prechange_manifest_sha256 = sha256(Buffer.from(manifest)); writeFileSync(path.join(backupDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`);
}
console.log(JSON.stringify(report, null, 2));
