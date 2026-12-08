import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative, resolve } from "node:path";
const root = process.cwd();
const sha = (value) => createHash("sha256").update(value).digest("hex");
const manifest = JSON.parse(readFileSync(join(root, "docs/ops/PART1_STEP02_TOOLCHAIN_LOCK.json"), "utf8"));
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const server = JSON.parse(readFileSync(join(root, "server/package.json"), "utf8"));
const lock = JSON.parse(readFileSync(join(root, "package-lock.json"), "utf8"));
function command(name, args) { const result = spawnSync("cmd.exe", ["/d", "/c", name, ...args], { cwd: root, encoding: "utf8", windowsHide: true }); return result.status === 0 ? String(result.stdout).trim() : null; }
function collect(directory, output) { if (!existsSync(directory)) return; for (const entry of readdirSync(directory, { withFileTypes: true })) { const absolute = join(directory, entry.name); if (entry.isDirectory() && entry.name !== "node_modules") collect(absolute, output); else if (/\.(?:ts|tsx|json)$/u.test(entry.name)) output.push(absolute); } }
function sourceFingerprint() { const files = [join(root, "package.json"), join(root, "tsconfig.json")]; for (const part of ["part1", "part2", "part3", "part4"]) files.push(join(root, "apps", part, "tsconfig.json")); for (const part of ["apps", "packages"]) collect(join(root, part), files); const unique = [...new Set(files.filter(existsSync))].sort((a, b) => a.localeCompare(b)); const hash = createHash("sha256"); for (const file of unique) { hash.update(relative(root, file).replaceAll("\\", "/")); hash.update("\0"); hash.update(readFileSync(file)); hash.update("\0"); } return { files: unique.length, sha256: hash.digest("hex") }; }
const observed = { node: process.versions.node, npm: command("npm", ["--version"]), corepack: command("corepack", ["--version"]), typescript: lock.packages["node_modules/typescript"]?.version ?? null, vite: lock.packages["node_modules/vite"]?.version ?? null, vite_plugin_react: lock.packages["node_modules/@vitejs/plugin-react"]?.version ?? null, tsx: lock.packages["node_modules/tsx"]?.version ?? null, package_lock_sha256: sha(readFileSync(join(root, "package-lock.json"))), source: sourceFingerprint(), binaries: Object.fromEntries(Object.entries(manifest.binaries).map(([key, row]) => [key, { path: row.path, bytes: readFileSync(resolve(root, row.path)).length, sha256: sha(readFileSync(resolve(root, row.path))) }])) };
const declarations = { package_manager: pkg.packageManager, node_engine: pkg.engines?.node, root_typescript: pkg.devDependencies?.typescript, root_vite: pkg.devDependencies?.vite, root_plugin_react: pkg.devDependencies?.["@vitejs/plugin-react"], root_tsx: pkg.devDependencies?.tsx, server_typescript: server.devDependencies?.typescript, server_tsx: server.devDependencies?.tsx };
const checks = { schema: manifest.schema === "donggrol.p1_step02_toolchain_lock.v1", observed: JSON.stringify(observed) === JSON.stringify(manifest.observed), declarations: JSON.stringify(declarations) === JSON.stringify(manifest.declarations) };
const pass = Object.values(checks).every(Boolean);
console.log(JSON.stringify({ schema: "donggrol.p1_step02_toolchain_audit.v1", pass, checks, observed, declarations }, null, 2));
if (!pass) process.exit(1);
