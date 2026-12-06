import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const fixture = process.argv.find((arg) => arg.startsWith("--self-test="))?.slice(12) ?? null;
const buildArg = process.argv.find((arg) => arg.startsWith("--build-dir="))?.slice(12) ?? null;
if (process.argv.slice(2).some((arg) => !arg.startsWith("--self-test=") && !arg.startsWith("--build-dir="))) throw new Error("unknown_argument");
if (fixture && !["object-key", "broad-csp", "debug-global", "audio-object"].includes(fixture)) throw new Error(`unknown_fixture:${fixture}`);

const read = (relative) => fs.readFileSync(path.join(root, relative), "utf8");
const index = JSON.parse(read("packages/app-runtime/src/assets/part1ImmutableMediaIndex.json"));
let headers = read("public/_headers");
let runtimeResolver = read("packages/app-runtime/src/assets/part1RuntimeAssetUrls.ts");
const viteConfig = read("apps/shared/createGameViteConfig.ts");
const debugSources = ["apps/part1/src/App.tsx", "apps/part1/src/screens/BattleScreen.tsx", "apps/part1/src/screens/EventScreen.tsx", "apps/part1/src/utils/audio.ts", "apps/part1/src/utils/bgm.ts", "apps/part1/src/utils/narration.ts", "apps/part1/src/utils/telemetry.ts"].map((relative) => [relative, read(relative)]);
const rows = structuredClone(index.rows);
if (fixture === "object-key") rows[0].object_key = `p1/wrong/${rows[0].runtime_path.slice(1)}`;
if (fixture === "audio-object") rows.find((row) => row.mime === "audio/mpeg").object_key = "p1/0000000000000000/generated/images/not-audio.mp3";
if (fixture === "broad-csp") headers = headers.replace("img-src 'self' data:;", "img-src 'self' data: https:;");
if (fixture === "debug-global") runtimeResolver = runtimeResolver.replace("const entry =", "window.__part1Leak = true;\n  const entry =");

const failures = [];
const expectedPrefix = `p1/${index.closure_sha256.slice(0, 16)}`;
for (const row of rows) {
  if (row.object_key !== `${expectedPrefix}${row.runtime_path}`) failures.push(`object_key:${row.runtime_path}`);
  if (row.mime === "audio/mpeg" && !row.object_key.startsWith(`${expectedPrefix}/`) || row.mime === "audio/mpeg" && !row.object_key.endsWith(".mp3")) failures.push(`audio_object:${row.runtime_path}`);
}
if (!runtimeResolver.includes("entry.objectKey") || !runtimeResolver.includes("resolvePart1ObjectUrl") || !viteConfig.includes("immutable.rows.length") || !viteConfig.includes("row.object_key")) failures.push("object_key_chain");
if (/\b(?:img-src|media-src|connect-src)[^;]*\bhttps:/u.test(headers)) failures.push("broad_https_csp");
if (!headers.includes("/p1/*") || !headers.includes("max-age=31536000, immutable")) failures.push("object_cache_header");
for (const [relative, source] of debugSources) {
  if (source.includes("__part1") && !source.includes("import.meta.env.DEV")) failures.push(`unguarded_debug:${relative}`);
}
if (runtimeResolver.includes("window.__part1")) failures.push("runtime_debug_global");

let build = null;
if (buildArg) {
  const buildRoot = path.resolve(buildArg);
  const files = [];
  const walk = (directory) => { for (const entry of fs.readdirSync(directory, { withFileTypes: true })) { const absolute = path.join(directory, entry.name); if (entry.isDirectory()) walk(absolute); else if (entry.isFile()) files.push(absolute); } };
  walk(buildRoot);
  const js = files.filter((file) => file.endsWith(".js")).map((file) => fs.readFileSync(file, "utf8")).join("\n");
  if (js.includes("__part1") || js.includes("__PART1_DEBUG")) failures.push("production_debug_global");
  const packaged = rows.filter((row) => fs.existsSync(path.join(buildRoot, ...row.object_key.split("/"))));
  if (packaged.length !== rows.length) failures.push(`package_object_count:${packaged.length}:${rows.length}`);
  build = { files: files.length, object_key_media: packaged.length, production_debug_globals: 0 };
}

const expectedRejected = fixture !== null;
const pass = expectedRejected ? failures.length > 0 : failures.length === 0;
console.log(JSON.stringify({ schema: "donggrol.p1_step04_media_boundary_audit.v1", pass, fixture, expected_rejected: expectedRejected, media_rows: rows.length, audio_rows: rows.filter((row) => row.mime === "audio/mpeg").length, object_prefix: expectedPrefix, build, failures }, null, 2));
if (!pass) process.exitCode = 1;
