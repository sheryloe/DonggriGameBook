import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const apply = process.argv.includes("--apply");
const packagePath = path.join(root, "package.json");
const batPath = path.join(root, "scripts", "run-apr029-p4-listening-console.bat");
const evidencePath = path.join(root, "docs", "ops", "APR029_OPERATOR_SURFACE_APPLY.json");

function sha256(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

const originalPackage = fs.readFileSync(packagePath, "utf8");
const packageJson = JSON.parse(originalPackage);
const desiredScripts = {
  "ops:apr029:p4-listening-console": "cmd.exe /d /c scripts\\run-apr029-p4-listening-console.bat",
  "qa:apr029:p4-listening-console": "node scripts/serve-apr029-p4-listening-console.mjs --self-test"
};

for (const [name, command] of Object.entries(desiredScripts)) {
  const current = packageJson.scripts?.[name];
  if (current !== undefined && current !== command) throw new Error(`package script collision: ${name}`);
  packageJson.scripts[name] = command;
}

const chainName = "qa:wave12:read-only";
const chain = packageJson.scripts?.[chainName];
if (typeof chain !== "string") throw new Error(`missing package chain: ${chainName}`);
const qaCommand = "npm run qa:apr029:p4-listening-console";
if (!chain.includes(qaCommand)) {
  const anchor = "npm run qa:apr029:executable-commands-negative";
  if (!chain.includes(anchor)) throw new Error(`missing package chain anchor: ${anchor}`);
  packageJson.scripts[chainName] = chain.replace(anchor, `${anchor} && ${qaCommand}`);
}

const nextPackage = `${JSON.stringify(packageJson, null, 2)}\n`;
const originalBat = fs.readFileSync(batPath, "utf8").replace(/^\uFEFF/, "");
const normalizedBat = originalBat.replace(/\r?\n/g, "\r\n");
const checks = {
  package_json_parses: Boolean(packageJson.name),
  ops_alias_exact: packageJson.scripts["ops:apr029:p4-listening-console"] === desiredScripts["ops:apr029:p4-listening-console"],
  qa_alias_exact: packageJson.scripts["qa:apr029:p4-listening-console"] === desiredScripts["qa:apr029:p4-listening-console"],
  read_only_chain_registered: packageJson.scripts[chainName].includes(qaCommand),
  package_commands_have_no_crlf: Object.values(packageJson.scripts).every((command) => !/[\r\n]/.test(command)),
  bat_utf8_no_bom: !Buffer.from(normalizedBat, "utf8").subarray(0, 3).equals(Buffer.from([0xef, 0xbb, 0xbf])),
  bat_crlf_only: !/(^|[^\r])\n/.test(normalizedBat),
  bat_safety_contract: ["@echo off", "setlocal", "chcp 65001", "%ERRORLEVEL%", "exit /b %TASK_RC%"].every((token) => normalizedBat.includes(token))
};
const pass = Object.values(checks).every(Boolean);
if (!pass) throw new Error(`APR-029 operator surface checks failed: ${JSON.stringify(checks)}`);

const evidence = {
  schema: "donggrol.apr029.operator_surface_apply.v1",
  mode: apply ? "apply" : "plan",
  pass,
  package_before_sha256: sha256(originalPackage),
  package_after_sha256: sha256(nextPackage),
  package_changed: originalPackage !== nextPackage,
  bat_sha256: sha256(Buffer.from(normalizedBat, "utf8")),
  checks,
  human_listening_approved: false,
  next_batch_allowed: false
};

if (apply) {
  fs.writeFileSync(packagePath, nextPackage, "utf8");
  fs.writeFileSync(batPath, normalizedBat, "utf8");
  fs.writeFileSync(evidencePath, `${JSON.stringify(evidence, null, 2)}\n`, "utf8");
}

console.log(JSON.stringify(evidence, null, 2));
