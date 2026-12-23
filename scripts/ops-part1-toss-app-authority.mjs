import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-17\p1-toss-app-authority`;
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes("--confirm-part1-toss-app-authority");
if (APPLY !== CONFIRMED) throw new Error("double_confirmation_required:--apply:--confirm-part1-toss-app-authority");

const sha = (value) => createHash("sha256").update(value).digest("hex");
const read = (relative) => readFileSync(resolve(ROOT, relative), "utf8");
const expected = {
  "package.json": "0cc7bbbcf6df376f6fc7d3c5f294275e07571299e52985408abc193f68150c97",
  "scripts/audit-part1-toss-inapp-feasibility.mjs": "3f89f491072167c39f0d3875491d2a21112e1dd5ad2be31fde95354651e79986",
  "apps/toss/granite.config.ts": "e497ffd3c031c49f0539b040b570fdd16cad43501b096d32e4275aba75261134",
  "apps/toss/.granite/app.json": "98e50df738c3fe38fce191129ff67f0eb4a5cbd9832c1241ac8d051dc8a6f950"
};
for (const [relative, digest] of Object.entries(expected)) {
  const actual = sha(readFileSync(resolve(ROOT, relative)));
  if (actual !== digest) throw new Error(`preimage_drift:${relative}:${actual}`);
}

const authority = `${JSON.stringify({
  schema: "donggrol.toss_app_authority.v1",
  app_name: "donggrolgamebook",
  candidate_root: "apps/toss",
  granite_config: "apps/toss/granite.config.ts",
  ait_entry: "apps/toss/.granite/app.json",
  ait_archive_basename: "donggrolgamebook.ait",
  console: { expected_app_name: "donggrolgamebook", readback_status: "external_pending", owner_gate: "K-02" },
  excluded_legacy_authorities: ["apps/part1/granite.config.ts"],
  p2_p4_write_allowed: false
}, null, 2)}\n`;

const library = `export const CANONICAL_TOSS_APP_NAME = "donggrolgamebook";\n\nexport function validateTossAppAuthority(input) {\n  const failures = [];\n  const names = [input.graniteAppName, input.aitEntryAppName, input.archiveBasename?.replace(/\\.ait$/u, ""), input.consoleExpectedAppName];\n  if (names.some((value) => value !== CANONICAL_TOSS_APP_NAME)) failures.push(\`identity_mismatch:\${JSON.stringify(names)}\`);\n  if (input.authorityPaths.length !== new Set(input.authorityPaths).size) failures.push("duplicate_authority_path");\n  if (input.authorityPaths.some((path) => input.excludedLegacyAuthorities.includes(path))) failures.push("legacy_authority_reintroduced");\n  if (input.auditSource.includes("apps/part1/granite.config.ts")) failures.push("legacy_audit_authority_reintroduced");\n  if (!input.auditSource.includes("apps/toss/granite.config.ts")) failures.push("canonical_audit_authority_missing");\n  return { pass: failures.length === 0, failures, names };\n}\n`;

const test = `import assert from "node:assert/strict";\nimport { existsSync, readFileSync } from "node:fs";\nimport { resolve } from "node:path";\nimport { validateTossAppAuthority } from "./lib/part1-toss-app-authority.mjs";\nconst root=process.cwd(), authority=JSON.parse(readFileSync(resolve(root,"apps/toss/app-authority.json"),"utf8")), granite=readFileSync(resolve(root,authority.granite_config),"utf8"), ait=JSON.parse(readFileSync(resolve(root,authority.ait_entry),"utf8")), audit=readFileSync(resolve(root,"scripts/audit-part1-toss-inapp-feasibility.mjs"),"utf8");\nconst match=granite.match(/appName:\\s*["']([^"']+)["']/gu)??[];assert.equal(match.length,1);const graniteAppName=match[0].match(/["']([^"']+)["']/u)[1];\nconst input={graniteAppName,aitEntryAppName:ait.appName,archiveBasename:authority.ait_archive_basename,consoleExpectedAppName:authority.console.expected_app_name,authorityPaths:[authority.granite_config,authority.ait_entry],excludedLegacyAuthorities:authority.excluded_legacy_authorities,auditSource:audit};\nif(process.argv.includes("--self-test-dual-identity")){input.authorityPaths.push("apps/part1/granite.config.ts");input.auditSource+='\\napps/part1/granite.config.ts';const rejected=validateTossAppAuthority(input);assert.equal(rejected.pass,false);assert.ok(rejected.failures.includes("legacy_authority_reintroduced"));assert.ok(rejected.failures.includes("legacy_audit_authority_reintroduced"));console.log(JSON.stringify({pass:true,expected_rejected:true,failures:rejected.failures},null,2));process.exit(0);}\nconst result=validateTossAppAuthority(input);assert.equal(result.pass,true,result.failures.join("|"));assert.equal(authority.candidate_root,"apps/toss");assert.equal(authority.console.readback_status,"external_pending");assert.equal(authority.console.owner_gate,"K-02");assert.equal(existsSync(resolve(root,"apps/toss",authority.ait_archive_basename)),true);console.log(JSON.stringify({pass:true,app_name:graniteAppName,authority_paths:input.authorityPaths,ait_archive:authority.ait_archive_basename,legacy_excluded:true,console_readback:"external_pending:K-02"},null,2));\n`;

let feasibility = read("scripts/audit-part1-toss-inapp-feasibility.mjs");
feasibility = feasibility.replace('readText("apps/part1/granite.config.ts", false),', 'readText("apps/toss/granite.config.ts", false),');
feasibility = feasibility.replace('readText("apps/part1/vite.config.ts", false),', 'readText("apps/toss/vite.config.ts", false),');
const oldGranite = `  vite_commands: graniteSource.includes("vite --config apps/part1/vite.config.ts"),\n  outdir_part1: graniteSource.includes('outdir: "dist/part1"') || graniteSource.includes("outdir: 'dist/part1'"),`;
const newGranite = `  vite_commands: graniteSource.includes("vite --config vite.config.ts") && graniteSource.includes("node build.mjs"),\n  outdir_part1: graniteSource.includes('outdir: "../../dist/toss"') || graniteSource.includes("outdir: '../../dist/toss'"),`;
if (!feasibility.includes(oldGranite)) throw new Error("feasibility_granite_anchor_missing");
feasibility = feasibility.replace(oldGranite, newGranite);
const oldVite = `  uses_shared_game_config: effectiveViteSource.includes("createGameViteConfig"),\n  part_id_p1: /partId:\\s*["']P1["']/u.test(effectiveViteSource),\n  app_id_p1: /appId:\\s*["']donggrolgamebook-p1["']/u.test(effectiveViteSource),\n  out_dir_part1: /outDirName:\\s*["']part1["']/u.test(effectiveViteSource),\n  shared_factory_present: sharedViteSource.includes("export function createGameViteConfig"),\n  shared_factory_define_config: sharedViteSource.includes("defineConfig"),\n  shared_factory_react_plugin: sharedViteSource.includes("@vitejs/plugin-react") && sharedViteSource.includes("react()"),`;
const newVite = `  uses_shared_game_config: effectiveViteSource.includes("resolveTossBuildContract"),\n  part_id_p1: effectiveViteSource.includes("transformTossDevIndexHtml"),\n  app_id_p1: graniteSource.includes('appName: "donggrolgamebook"'),\n  out_dir_part1: graniteSource.includes('outdir: "../../dist/toss"'),\n  shared_factory_present: sharedViteSource.includes("export function createGameViteConfig"),\n  shared_factory_define_config: effectiveViteSource.includes("defineConfig"),\n  shared_factory_react_plugin: effectiveViteSource.includes("@vitejs/plugin-react") && effectiveViteSource.includes("react()"),`;
if (!feasibility.includes(oldVite)) throw new Error("feasibility_vite_anchor_missing");
feasibility = feasibility.replace(oldVite, newVite);
if (feasibility.includes("apps/part1/granite.config.ts")) throw new Error("legacy_audit_path_remains");

let pkg = read("package.json");
const commandAnchor = '    "ops:part1:brand-icon": "scripts\\\\ops-part1-brand-icon.bat",';
if (!pkg.includes(commandAnchor)) throw new Error("package_command_anchor_missing");
pkg = pkg.replace(commandAnchor, `${commandAnchor}\n    "ops:part1:toss-app-authority": "scripts\\\\ops-part1-toss-app-authority.bat",\n    "qa:part1:toss-app-authority": "node scripts/test-part1-toss-app-authority.mjs && node scripts/test-part1-toss-app-authority.mjs --self-test-dual-identity",`);
const guardAnchor = "npm run qa:part1:toss-font-policy && npm run qa:part1:toss-locked-stub-navigation";
if (!pkg.includes(guardAnchor)) throw new Error("package_guard_anchor_missing");
pkg = pkg.replace(guardAnchor, "npm run qa:part1:toss-font-policy && npm run qa:part1:toss-app-authority && npm run qa:part1:toss-locked-stub-navigation");

const outputs = new Map([
  ["apps/toss/app-authority.json", authority],
  ["scripts/lib/part1-toss-app-authority.mjs", library],
  ["scripts/test-part1-toss-app-authority.mjs", test],
  ["scripts/audit-part1-toss-inapp-feasibility.mjs", feasibility],
  ["package.json", pkg]
]);
const report = { schema: "donggrol.p1_toss_app_authority_ops.v1", mode: APPLY ? "apply" : "plan", changed: [], recovery: null, pass: true };
for (const [relative, body] of outputs) {
  const before = existsSync(resolve(ROOT, relative)) ? readFileSync(resolve(ROOT, relative)) : null;
  report.changed.push({ path: relative, existed: before !== null, before_sha256: before ? sha(before) : null, after_sha256: sha(Buffer.from(body)) });
}
if (APPLY) {
  const id = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const dir = join(BACKUP_ROOT, id);
  mkdirSync(BACKUP_ROOT, { recursive: true });
  mkdirSync(dir, { recursive: false });
  const files = [];
  for (const relative of [...outputs.keys(), "apps/toss/granite.config.ts", "apps/toss/.granite/app.json"]) {
    const absolute = resolve(ROOT, relative);
    if (!existsSync(absolute)) { files.push({ path: relative, existed: false }); continue; }
    const backup = join(dir, "files", relative);
    mkdirSync(dirname(backup), { recursive: true });
    copyFileSync(absolute, backup);
    const bytes = statSync(absolute).size, digest = sha(readFileSync(absolute));
    if (sha(readFileSync(backup)) !== digest) throw new Error(`backup_hash_mismatch:${relative}`);
    files.push({ path: relative, existed: true, bytes, sha256: digest });
  }
  const manifest = `${JSON.stringify({ schema: "donggrol.p1_toss_app_authority_backup.v1", attempt_id: id, files }, null, 2)}\n`;
  writeFileSync(join(dir, "prechange-manifest.json"), manifest);
  for (const [relative, body] of outputs) {
    const absolute = resolve(ROOT, relative);
    mkdirSync(dirname(absolute), { recursive: true });
    writeFileSync(absolute, body, "utf8");
  }
  report.recovery = { path: dir, manifest_sha256: sha(Buffer.from(manifest)) };
  writeFileSync(join(dir, "result.json"), `${JSON.stringify(report, null, 2)}\n`);
}
console.log(JSON.stringify(report, null, 2));
