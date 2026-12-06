import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const CONFIRM = "--confirm-p1-web-noads-step15-public-serving-retry-002";
const args = new Set(process.argv.slice(2));
const json = (value) => `${JSON.stringify(value, null, 2)}\n`;
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const configFile = path.join(ROOT, "apps/shared/createGameViteConfig.ts");
const fontTestFile = path.join(ROOT, "scripts/test-part1-toss-font-policy.mjs");
const packageFile = path.join(ROOT, "package.json");

const configBefore = await readFile(configFile, "utf8");
const copyFilesBefore = '["manifest.json", "robots.txt", "_headers", "_redirects"]';
const copyFilesAfter = '["manifest.json", "robots.txt", "_headers", "_redirects", "service-info.html", "third-party-notices.json", "media-rights.json"]';
const serveFilesBefore = '["/manifest.json", "/robots.txt", "/_headers", "/_redirects"]';
const serveFilesAfter = '["/manifest.json", "/robots.txt", "/_headers", "/_redirects", "/service-info.html", "/third-party-notices.json", "/media-rights.json"]';
const configAfter = configBefore.replace(copyFilesBefore, copyFilesAfter).replace(serveFilesBefore, serveFilesAfter);
if (configAfter === configBefore || !configBefore.includes(copyFilesBefore) || !configBefore.includes(serveFilesBefore)) {
  throw new Error("vite_public_file_contract_preimage_mismatch");
}

const fontTestBefore = await readFile(fontTestFile, "utf8");
const oldFontAssertion = 'const web=fs.readFileSync(path.join(root,"apps/part1/index.html"),"utf8");assert.ok(web.includes("fonts.googleapis.com"));console.log(JSON.stringify({pass:true,toss_external_font_requests:0,bundled_fonts:0,korean_stack:policy.korean_stack,web_later_unchanged:true},null,2));';
const newFontAssertion = 'const web=fs.readFileSync(path.join(root,"apps/part1/index.html"),"utf8"),webCss=fs.readFileSync(path.join(root,"apps/part1/src/styles.css"),"utf8");assert.equal(/fonts\\.(?:googleapis|gstatic)\\.com|@import\\s+url/iu.test(`${web}\\n${webCss}`),false);for(const token of ["Malgun Gothic","맑은 고딕","Apple SD Gothic Neo","Segoe UI"])assert.ok(webCss.includes(token),token);console.log(JSON.stringify({pass:true,toss_external_font_requests:0,web_external_font_requests:0,bundled_fonts:0,korean_stack:policy.korean_stack,web_system_font_stack:true},null,2));';
const fontTestAfter = fontTestBefore.replace(oldFontAssertion, newFontAssertion);
if (fontTestAfter === fontTestBefore) throw new Error("font_policy_test_preimage_mismatch");

const packageBefore = await readFile(packageFile, "utf8");
const packageJson = JSON.parse(packageBefore);
packageJson.scripts["ops:part1:web-noads-step15-public-serving-retry-002"] = "scripts\\ops-part1-web-noads-step15-public-serving-retry-002.bat";
const packageAfter = json(packageJson);

const outputs = [
  [configFile, configAfter],
  [fontTestFile, fontTestAfter],
  [packageFile, packageAfter],
];
if (!args.has("--apply") || !args.has(CONFIRM)) {
  console.log(json({ pass: true, mode: "plan", outputs: outputs.map(([file]) => path.relative(ROOT, file).replaceAll("\\", "/")) }));
  process.exit(0);
}

const attemptId = `${new Date().toISOString().replace(/[-:.]/g, "")}-${process.pid.toString(16)}`;
const backupRoot = `E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-08-22/p1-web-noads-step15-public-serving-retry-002/${attemptId}`;
const rows = [];
for (const [file] of outputs) {
  const before = await readFile(file);
  const destination = path.join(backupRoot, "files", path.relative(ROOT, file));
  await mkdir(path.dirname(destination), { recursive: true });
  await copyFile(file, destination);
  const copied = await readFile(destination);
  if (sha256(before) !== sha256(copied)) throw new Error(`backup_hash_mismatch:${file}`);
  rows.push({ path: path.relative(ROOT, file).replaceAll("\\", "/"), bytes: before.length, sha256: sha256(before), backup_path: destination.replaceAll("\\", "/") });
}
await writeFile(path.join(backupRoot, "manifest.json"), json({ schema: "donggrol.p1_step15_public_serving_backup.v1", rows }));
for (const [file, content] of outputs) await writeFile(file, content);

const evidence = {
  schema: "donggrol.p1_web_noads_step15_public_serving_retry.v1",
  status: "committed-preverification",
  attempt_id: attemptId,
  recovery_authority: backupRoot,
  public_files: ["service-info.html", "third-party-notices.json", "media-rights.json"],
  font_policy: "web-and-toss-system-fonts-external-requests-zero",
};
const evidenceRoot = "G:/Donggri_DevDrive/storage/codex-control/specs/20260821-donggrolgamebook-p1-web-noads-public-v1/evidence/DonggrolGameBook/2026-08-22/step-15-public-disclosures";
await mkdir(evidenceRoot, { recursive: true });
await writeFile(path.join(evidenceRoot, `${attemptId}-public-serving-retry-002.json`), json(evidence));
console.log(json(evidence));
