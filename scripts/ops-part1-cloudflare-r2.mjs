import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { spawnSync } from "node:child_process";

const root = process.cwd();
const controlRoot = path.resolve(root, "..", "..", "storage", "codex-control");
const docsJson = path.join(root, "docs", "ops", "PART1_CLOUDFLARE_R2_PLAN.json");
const docsMd = path.join(root, "docs", "ops", "PART1_CLOUDFLARE_R2_PLAN.md");
const bucket = "donggrolgamebook-p1-media";
const tossOrigins = [
  "https://donggrolgamebook.apps.tossmini.com",
  "https://donggrolgamebook.private-apps.tossmini.com",
];
const localhostOrigins = ["http://127.0.0.1:5171", "http://localhost:5171"];
const args = new Map(process.argv.slice(2).map((arg) => {
  const split = arg.indexOf("=");
  return split < 0 ? [arg, true] : [arg.slice(0, split), arg.slice(split + 1)];
}));
// The manifest to upload comes from the plan authority, not a pinned date: the media closure moves, and a
// hardcoded path silently uploads a stale object set. `--manifest=` overrides it for a one-off run.
const plannedManifestPath = existsSync(docsJson) ? JSON.parse(readFileSync(docsJson, "utf8"))?.manifest?.path : null;
const manifestPath = String(args.get("--manifest=") ?? args.get("--manifest") ?? plannedManifestPath
  ?? path.join(controlRoot, "reports", "DonggrolGameBook", "2026-08-13", "p1-cloudflare-staging-handoff", "upload-manifest.json"));
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const now = new Date();
const attemptId = now.toISOString().replace(/[-:.]/gu, "");
const runDate = now.toISOString().slice(0, 10);
const evidenceRoot = path.resolve(`E:/DonggriPlatform_Asset/backups/DonggrolGameBook/${runDate}/p1-cloudflare-r2`, attemptId);
const remoteAuditRoot = path.resolve(`F:/DonggriPlatform_Asset/operational-backups/DonggrolGameBook/${runDate}/p1-cloudflare-r2`, attemptId);

function exactOrigin(value, label) {
  if (!value) throw new Error(`missing_${label}`);
  const parsed = new URL(String(value));
  if (!/^https?:$/u.test(parsed.protocol) || parsed.origin !== value || parsed.pathname !== "/") {
    throw new Error(`invalid_exact_origin:${label}:${value}`);
  }
  return parsed.origin;
}

function exactHostname(value, label) {
  if (!value || !/^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/u.test(String(value))) throw new Error(`invalid_hostname:${label}`);
  return String(value);
}

function exactId(value, label) {
  if (!value || !/^[a-f0-9]{32}$/iu.test(String(value))) throw new Error(`invalid_${label}`);
  return String(value);
}

function mimeFor(file) {
  const ext = path.extname(file).toLowerCase();
  const mimes = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".png": "image/png", ".svg": "image/svg+xml", ".mp3": "audio/mpeg", ".json": "application/json" };
  if (!mimes[ext]) throw new Error(`unsupported_mime:${file}`);
  return mimes[ext];
}

function runWrangler(commandArgs, { allowMissing = false } = {}) {
  const result = spawnSync(process.execPath, [path.join(root, "node_modules", "wrangler", "bin", "wrangler.js"), ...commandArgs], {
    cwd: root,
    encoding: "utf8",
    env: process.env,
    windowsHide: true,
  });
  if (result.status === 0) return { ok: true, stdout: result.stdout, stderr: result.stderr };
  const combined = `${result.stdout ?? ""}\n${result.stderr ?? ""}`;
  if (allowMissing && /NoSuchKey|object[^\n]*not found|not found|does not exist|10006|10007/iu.test(combined)) return { ok: false, missing: true, stdout: result.stdout, stderr: result.stderr };
  throw new Error(`wrangler_failed:${commandArgs.slice(0, 4).join(" ")}:${combined.slice(0, 1200)}`);
}

async function cloudflareApi(method, apiPath, body) {
  const token = process.env.CLOUDFLARE_API_TOKEN;
  if (!token) throw new Error("missing_CLOUDFLARE_API_TOKEN");
  const response = await fetch(`https://api.cloudflare.com/client/v4${apiPath}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await response.json();
  if (!response.ok || json.success !== true) throw new Error(`cloudflare_api_failed:${method}:${apiPath}:${response.status}:${JSON.stringify(json.errors ?? []).slice(0, 800)}`);
  return json.result;
}

async function loadAndVerifyManifest() {
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  if (manifest.bucket_default !== bucket || manifest.files !== manifest.rows.length || manifest.files <= 0 || manifest.bytes <= 0) {
    throw new Error("upload_manifest_contract_drift");
  }
  let bytes = 0;
  for (const row of manifest.rows) {
    if (!row.object_key.startsWith(`${manifest.object_prefix}/`) || !row.source_path.startsWith("public/")) throw new Error(`manifest_path_boundary:${row.object_key}`);
    const source = path.resolve(root, ...row.source_path.split("/"));
    if (!source.startsWith(`${path.resolve(root, "public")}${path.sep}`) || !existsSync(source)) throw new Error(`source_missing:${row.source_path}`);
    const data = await readFile(source);
    if (data.byteLength !== row.bytes || sha256(data) !== row.sha256) throw new Error(`source_integrity_mismatch:${row.source_path}`);
    mimeFor(row.source_path);
    bytes += data.byteLength;
  }
  if (bytes !== manifest.bytes) throw new Error("manifest_byte_sum_mismatch");
  return manifest;
}

function buildCors(webOrigin) {
  const origins = [...localhostOrigins, ...tossOrigins];
  if (webOrigin) origins.push(exactOrigin(webOrigin, "web_origin"));
  return {
    rules: [{
      allowed: { origins: [...new Set(origins)], methods: ["GET", "HEAD"] },
      exposeHeaders: ["Content-Length", "Content-Type", "Cache-Control", "ETag", "cf-cache-status"],
      maxAgeSeconds: 7200,
    }],
  };
}

async function writePlan(manifest) {
  if (!args.has("--confirm-part1-cloudflare-plan")) throw new Error("missing_confirmation:--confirm-part1-cloudflare-plan");
  await mkdir(evidenceRoot, { recursive: true });
  for (const file of [docsJson, docsMd]) if (existsSync(file)) await cp(file, path.join(evidenceRoot, path.basename(file)), { errorOnExist: true });
  const plan = {
    schema: "donggrol.part1.cloudflare_r2_plan.v2",
    generated_at: now.toISOString(),
    state: "local-tooling-only",
    wrangler: "4.122.0",
    bucket,
    manifest: { path: manifestPath, prefix: manifest.object_prefix, files: manifest.files, bytes: manifest.bytes, closure_sha256: manifest.closure_sha256 },
    origins: { localhost: localhostOrigins, toss: tossOrigins, web: "required-at-stage-apply" },
    stages: {
      staging: ["preflight authority", "bucket create-if-absent", "GET/HEAD CORS", "r2.dev enable", "immutable-prefix collision audit", "upload missing objects only", "remote bytes/SHA-256 audit"],
      production: ["custom domain add", "cache-everything rule append", "tiered caching on", "smart topology on", "r2.dev disable", "custom-domain GET/HEAD/CORS/cache audit"],
    },
    safety: { overwrite: false, delete: false, purge: false, double_confirmation: true, fresh_evidence_per_attempt: true },
  };
  await mkdir(path.dirname(docsJson), { recursive: true });
  await writeFile(docsJson, `${JSON.stringify(plan, null, 2)}\n`, "utf8");
  await writeFile(docsMd, `# P1 Cloudflare R2 실행 계획\n\n- Wrangler: \`4.122.0\`\n- Bucket: \`${bucket}\`\n- Immutable prefix: \`${manifest.object_prefix}\`\n- Closure: ${manifest.files} files / ${manifest.bytes} bytes / \`${manifest.closure_sha256}\`\n- Staging: exact Web origin과 Cloudflare 인증을 받은 뒤 bucket/CORS/r2.dev/upload/remote SHA-256 audit\n- Production: exact custom domain과 zone ID를 받은 뒤 domain/cache rule/tiered cache/r2.dev disable/실URL audit\n- 금지: 기존 object 덮어쓰기, 삭제, purge, manifest 밖 업로드, 토큰 기록\n`, "utf8");
  await writeFile(path.join(evidenceRoot, "attempt.json"), `${JSON.stringify({ phase: "write-plan", files: [docsJson, docsMd], completed_at: new Date().toISOString() }, null, 2)}\n`, "utf8");
  return plan;
}

async function capturePreflight(phase, cors) {
  await mkdir(evidenceRoot, { recursive: true });
  const preflight = { phase, attempted_at: now.toISOString(), bucket, cors, account_id_present: Boolean(process.env.CLOUDFLARE_ACCOUNT_ID), token_present: Boolean(process.env.CLOUDFLARE_API_TOKEN) };
  await writeFile(path.join(evidenceRoot, "preflight.json"), `${JSON.stringify(preflight, null, 2)}\n`, "utf8");
  await writeFile(path.join(evidenceRoot, "cors.json"), `${JSON.stringify(cors, null, 2)}\n`, "utf8");
  runWrangler(["whoami"]);
  const buckets = runWrangler(["r2", "bucket", "list"]);
  await writeFile(path.join(evidenceRoot, "bucket-list.before.txt"), `${buckets.stdout}${buckets.stderr}`, "utf8");
}

async function captureBucketState() {
  for (const [name, command] of [
    ["bucket-info.before.txt", ["r2", "bucket", "info", bucket]],
    ["cors.before.txt", ["r2", "bucket", "cors", "list", bucket]],
    ["dev-url.before.txt", ["r2", "bucket", "dev-url", "get", bucket]],
    ["domains.before.txt", ["r2", "bucket", "domain", "list", bucket]],
  ]) {
    const result = runWrangler(command, { allowMissing: true });
    await writeFile(path.join(evidenceRoot, name), result.missing ? "MISSING\n" : `${result.stdout}${result.stderr}`, "utf8");
  }
}

async function auditRemoteObject(row, targetRoot) {
  const target = path.join(targetRoot, ...row.object_key.split("/"));
  await mkdir(path.dirname(target), { recursive: true });
  const result = runWrangler(["r2", "object", "get", `${bucket}/${row.object_key}`, "--remote", "--file", target], { allowMissing: true });
  if (result.missing) return { state: "missing", target };
  const data = await readFile(target);
  if (data.byteLength !== row.bytes || sha256(data) !== row.sha256) throw new Error(`remote_integrity_mismatch:${row.object_key}`);
  return { state: "matching", target };
}

async function stage(manifest) {
  if (!args.has("--confirm-part1-cloudflare-stage") || args.get("--confirm-upload-manifest") !== manifest.closure_sha256) throw new Error("missing_exact_stage_confirmation");
  const webOrigin = exactOrigin(args.get("--web-origin"), "web_origin");
  const cors = buildCors(webOrigin);
  await capturePreflight("staging", cors);
  const bucketInfo = runWrangler(["r2", "bucket", "info", bucket], { allowMissing: true });
  if (bucketInfo.missing) runWrangler(["r2", "bucket", "create", bucket]);
  await captureBucketState();
  runWrangler(["r2", "bucket", "cors", "set", bucket, "--file", path.join(evidenceRoot, "cors.json"), "--force"]);
  runWrangler(["r2", "bucket", "dev-url", "enable", bucket, "--force"]);
  const initial = [];
  for (const row of manifest.rows) initial.push({ row, ...(await auditRemoteObject(row, path.join(remoteAuditRoot, "before"))) });
  for (const item of initial) {
    if (item.state !== "missing") continue;
    runWrangler(["r2", "object", "put", `${bucket}/${item.row.object_key}`, "--remote", "--file", path.resolve(root, ...item.row.source_path.split("/")), "--content-type", mimeFor(item.row.source_path), "--cache-control", "public, max-age=31536000, immutable"]);
  }
  const verified = [];
  for (const row of manifest.rows) verified.push(await auditRemoteObject(row, path.join(remoteAuditRoot, "after")));
  const result = { phase: "staging", bucket, uploaded: initial.filter((item) => item.state === "missing").length, preserved: initial.filter((item) => item.state === "matching").length, verified: verified.length, files: manifest.files, bytes: manifest.bytes, evidence_root: evidenceRoot, remote_audit_root: remoteAuditRoot };
  await writeFile(path.join(evidenceRoot, "result.json"), `${JSON.stringify(result, null, 2)}\n`, "utf8");
  return result;
}

async function ensureCacheRule(zoneId, assetDomain) {
  const rulesets = await cloudflareApi("GET", `/zones/${zoneId}/rulesets`);
  let ruleset = rulesets.find((row) => row.phase === "http_request_cache_settings" && row.kind === "zone");
  if (!ruleset) ruleset = await cloudflareApi("POST", `/zones/${zoneId}/rulesets`, { name: "default", description: "Zone cache rules", kind: "zone", phase: "http_request_cache_settings", rules: [] });
  const current = await cloudflareApi("GET", `/zones/${zoneId}/rulesets/${ruleset.id}`);
  const description = "DonggrolGameBook P1 immutable R2 media";
  const existing = current.rules?.find((rule) => rule.description === description);
  if (existing && (existing.expression !== `(http.host eq "${assetDomain}")` || existing.action !== "set_cache_settings" || existing.action_parameters?.cache !== true)) {
    throw new Error("existing_cache_rule_contract_mismatch");
  }
  if (!existing) {
    await cloudflareApi("POST", `/zones/${zoneId}/rulesets/${ruleset.id}/rules`, { action: "set_cache_settings", action_parameters: { cache: true, edge_ttl: { mode: "override_origin", default: 31536000 }, browser_ttl: { mode: "respect_origin" } }, expression: `(http.host eq "${assetDomain}")`, description, enabled: true });
  }
}

async function production(manifest) {
  if (!args.has("--confirm-part1-cloudflare-production") || args.get("--confirm-upload-manifest") !== manifest.closure_sha256) throw new Error("missing_exact_production_confirmation");
  const assetDomain = exactHostname(args.get("--asset-domain"), "asset_domain");
  const zoneId = exactId(args.get("--zone-id"), "zone_id");
  const webOrigin = exactOrigin(args.get("--web-origin"), "web_origin");
  await capturePreflight("production", buildCors(webOrigin));
  await captureBucketState();
  const domain = runWrangler(["r2", "bucket", "domain", "get", bucket, "--domain", assetDomain], { allowMissing: true });
  if (domain.missing) runWrangler(["r2", "bucket", "domain", "add", bucket, "--domain", assetDomain, "--zone-id", zoneId, "--force"]);
  const beforeRulesets = await cloudflareApi("GET", `/zones/${zoneId}/rulesets`);
  const beforeTiered = await cloudflareApi("GET", `/zones/${zoneId}/cache/tiered_cache_smart_topology_enable`);
  await writeFile(path.join(evidenceRoot, "zone-cache.before.json"), `${JSON.stringify({ rulesets: beforeRulesets, smart_tiered: beforeTiered }, null, 2)}\n`, "utf8");
  await ensureCacheRule(zoneId, assetDomain);
  await cloudflareApi("PATCH", `/zones/${zoneId}/argo/tiered_caching`, { value: "on" });
  await cloudflareApi("PATCH", `/zones/${zoneId}/cache/tiered_cache_smart_topology_enable`, { value: "on" });
  runWrangler(["r2", "bucket", "dev-url", "disable", bucket, "--force"]);
  const failures = [];
  for (const row of manifest.rows) {
    const url = `https://${assetDomain}/${row.object_key}`;
    const head = await fetch(url, { method: "HEAD", headers: { Origin: webOrigin } });
    const response = await fetch(url, { headers: { Origin: webOrigin } });
    const data = new Uint8Array(await response.arrayBuffer());
    if (!head.ok || !response.ok || Number(head.headers.get("content-length")) !== row.bytes || data.byteLength !== row.bytes || sha256(data) !== row.sha256 || head.headers.get("access-control-allow-origin") !== webOrigin || response.headers.get("access-control-allow-origin") !== webOrigin) failures.push({ object_key: row.object_key, head_status: head.status, status: response.status, bytes: data.byteLength });
  }
  if (failures.length) throw new Error(`production_http_audit_failed:${JSON.stringify(failures.slice(0, 5))}`);
  const result = { phase: "production", asset_domain: assetDomain, zone_id: zoneId, verified: manifest.files, bytes: manifest.bytes, r2_dev_disabled: true, failures: 0 };
  await writeFile(path.join(evidenceRoot, "result.json"), `${JSON.stringify(result, null, 2)}\n`, "utf8");
  return result;
}

const manifest = await loadAndVerifyManifest();
if (args.has("--self-test")) {
  if (mimeFor("x.jpg") !== "image/jpeg" || mimeFor("x.mp3") !== "audio/mpeg") throw new Error("mime_self_test_failed");
  const cors = buildCors("https://game.example.com");
  if (!cors.rules[0].allowed.methods.includes("HEAD") || cors.rules[0].allowed.origins.length !== 5) throw new Error("cors_self_test_failed");
  let rejected = false;
  try { exactOrigin("https://game.example.com/path", "self_test"); } catch { rejected = true; }
  if (!rejected) throw new Error("origin_negative_self_test_failed");
  console.log(JSON.stringify({ pass: true, manifest_files: manifest.files, manifest_bytes: manifest.bytes, wrangler: "4.122.0", negative_tests: 1 }, null, 2));
} else if (args.has("--write-plan")) {
  console.log(JSON.stringify(await writePlan(manifest), null, 2));
} else if (args.has("--stage")) {
  console.log(JSON.stringify(await stage(manifest), null, 2));
} else if (args.has("--production")) {
  console.log(JSON.stringify(await production(manifest), null, 2));
} else {
  console.log(JSON.stringify({ mode: "plan", bucket, manifest: manifestPath, files: manifest.files, bytes: manifest.bytes, closure_sha256: manifest.closure_sha256, commands: { self_test: "npm run qa:part1:cloudflare-r2", write_plan: "npm run ops:part1:cloudflare-r2 -- --write-plan --confirm-part1-cloudflare-plan", staging: "... --stage --web-origin=<exact-origin> --confirm-part1-cloudflare-stage --confirm-upload-manifest=<sha256>", production: "... --production --web-origin=<exact-origin> --asset-domain=<hostname> --zone-id=<32hex> --confirm-part1-cloudflare-production --confirm-upload-manifest=<sha256>" }, excluded_without_confirmation: ["bucket mutation", "upload", "domain", "cache rule", "tiered cache", "r2.dev mutation"] }, null, 2));
}
