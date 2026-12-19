import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const host = "127.0.0.1";
const port = 4177;
const selfTest = process.argv.includes("--self-test");
const consolePath = path.join(root, "docs", "ops", "P4_VOICEBOX_SIX_LINE_CANARY_LISTENING_CONSOLE.html");
const templatePath = path.join(root, "docs", "ops", "P4_VOICEBOX_SIX_LINE_CANARY_LISTENING_EXPORT.template.json");
const allowedAudioPrefix = "public/generated/audio/tts/wave12/p4-canary/v01/";

function sha256(buffer) {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

function fail(message) {
  throw new Error(message);
}

function readAuthority() {
  const template = JSON.parse(fs.readFileSync(templatePath, "utf8"));
  const rows = Array.isArray(template.rows) ? template.rows : [];
  if (rows.length !== 6) fail(`expected exactly 6 authority rows, got ${rows.length}`);

  const routes = new Map();
  const files = [];
  for (const row of rows) {
    const repoFile = String(row.repo_file ?? "").replaceAll("\\", "/");
    const expectedBytes = Number(row.expected_bytes);
    const expectedSha256 = String(row.expected_sha256 ?? "").toLowerCase();
    if (!repoFile.startsWith(allowedAudioPrefix) || repoFile.includes("..")) fail(`audio path outside frozen prefix: ${repoFile}`);
    if (!Number.isSafeInteger(expectedBytes) || expectedBytes <= 44) fail(`invalid expected bytes: ${repoFile}`);
    if (!/^[a-f0-9]{64}$/.test(expectedSha256)) fail(`invalid expected SHA256: ${repoFile}`);

    const absolutePath = path.resolve(root, ...repoFile.split("/"));
    const prefixPath = path.resolve(root, ...allowedAudioPrefix.split("/").filter(Boolean));
    if (absolutePath !== prefixPath && !absolutePath.startsWith(`${prefixPath}${path.sep}`)) fail(`resolved audio path escaped prefix: ${repoFile}`);
    const buffer = fs.readFileSync(absolutePath);
    if (buffer.byteLength !== expectedBytes) fail(`byte drift: ${repoFile}`);
    if (sha256(buffer) !== expectedSha256) fail(`SHA256 drift: ${repoFile}`);

    const route = `/${repoFile}`;
    if (routes.has(route)) fail(`duplicate audio route: ${route}`);
    const item = { route, repoFile, absolutePath, expectedBytes, expectedSha256 };
    routes.set(route, item);
    files.push(item);
  }
  return { routes, files };
}

function resolveRoute(rawUrl, authority) {
  let url;
  try {
    url = new URL(rawUrl, `http://${host}:${port}`);
  } catch {
    return { kind: "reject", status: 400 };
  }
  if (url.search || url.hash) return { kind: "reject", status: 404 };
  if (url.pathname === "/" || url.pathname === "/console") return { kind: "console" };
  if (url.pathname === "/health") return { kind: "health" };
  const audio = authority.routes.get(url.pathname);
  return audio ? { kind: "audio", audio } : { kind: "reject", status: 404 };
}

function securityHeaders(contentType) {
  return {
    "Cache-Control": "no-store, max-age=0",
    "Content-Security-Policy": "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; media-src 'self' blob:; connect-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    "Content-Type": contentType,
    "Cross-Origin-Resource-Policy": "same-origin",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY"
  };
}

function runSelfTest(authority) {
  const html = fs.readFileSync(consolePath, "utf8");
  const checks = {
    authority_six_exact_files: authority.files.length === 6,
    console_has_autoload_control: html.includes('id="autoload"'),
    console_fetches_frozen_repo_file: html.includes("fetch('/'+expected.repo_file"),
    console_preserves_human_gate: html.includes("human_listening_approved=false") && html.includes("next_batch_allowed=false"),
    root_allowed: resolveRoute("/", authority).kind === "console",
    health_allowed: resolveRoute("/health", authority).kind === "health",
    exact_audio_allowed: authority.files.every((item) => resolveRoute(item.route, authority).kind === "audio"),
    traversal_rejected: resolveRoute("/../package.json", authority).kind === "reject",
    encoded_traversal_rejected: resolveRoute("/%2e%2e/package.json", authority).kind === "reject",
    unknown_file_rejected: resolveRoute("/public/generated/audio/tts/wave12/p4-canary/v01/not-authorized.wav", authority).kind === "reject",
    query_variant_rejected: resolveRoute(`${authority.files[0].route}?download=1`, authority).kind === "reject"
  };
  const pass = Object.values(checks).every(Boolean);
  console.log(JSON.stringify({
    schema: "donggrol.apr029.p4_listening_local_server_self_test.v1",
    pass,
    host,
    port,
    audio_count: authority.files.length,
    checks,
    human_listening_approved: false,
    next_batch_allowed: false
  }, null, 2));
  process.exitCode = pass ? 0 : 1;
}

const authority = readAuthority();
if (selfTest) {
  runSelfTest(authority);
} else {
  const server = http.createServer((request, response) => {
    if (request.method !== "GET" && request.method !== "HEAD") {
      response.writeHead(405, { ...securityHeaders("text/plain; charset=utf-8"), Allow: "GET, HEAD" });
      response.end("Method Not Allowed\n");
      return;
    }

    const route = resolveRoute(request.url ?? "/", authority);
    if (route.kind === "reject") {
      response.writeHead(route.status, securityHeaders("text/plain; charset=utf-8"));
      response.end("Not Found\n");
      return;
    }

    if (route.kind === "health") {
      const body = Buffer.from(`${JSON.stringify({ schema: "donggrol.apr029.p4_listening_local_server_health.v1", status: "ready", host, port, exact_audio_count: authority.files.length, human_listening_approved: false, next_batch_allowed: false })}\n`, "utf8");
      response.writeHead(200, { ...securityHeaders("application/json; charset=utf-8"), "Content-Length": body.byteLength });
      if (request.method === "GET") response.end(body);
      else response.end();
      return;
    }

    const absolutePath = route.kind === "console" ? consolePath : route.audio.absolutePath;
    const contentType = route.kind === "console" ? "text/html; charset=utf-8" : "audio/wav";
    const stat = fs.statSync(absolutePath);
    response.writeHead(200, { ...securityHeaders(contentType), "Content-Length": stat.size, "Accept-Ranges": "none" });
    if (request.method === "HEAD") response.end();
    else fs.createReadStream(absolutePath).pipe(response);
  });

  server.requestTimeout = 15_000;
  server.headersTimeout = 10_000;
  server.keepAliveTimeout = 5_000;
  server.listen(port, host, () => {
    console.log(`[APR-029] P4 실제 청취 콘솔: http://${host}:${port}/`);
    console.log(`[APR-029] exact-hash WAV ${authority.files.length}/6만 노출합니다.`);
    console.log("[APR-029] 자동 승인은 없습니다. 6개 전곡 청취와 실제 평가 후 JSON을 내보내세요.");
  });

  const close = () => server.close(() => process.exit(0));
  process.on("SIGINT", close);
  process.on("SIGTERM", close);
}
