import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BACKUP_PARENT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-17\p1-mobile-node-fixture-path-correction`;
const APPLY = process.argv.includes("--apply");
if (APPLY && !process.argv.includes("--confirm-part1-mobile-node-fixture-path-correction")) throw new Error("missing_confirmation");
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const paths = ["scripts/lib/part1ContentFetchFixture.ts", "scripts/templates/part1-mobile-bootstrap/part1ContentFetchFixture.ts"];
const outputs = paths.map((relative) => {
  const absolute = path.join(ROOT, relative); const before = readFileSync(absolute); const actual = sha256(before);
  if (actual !== "1bb67a5be7eb33b806cb0178fe58e9f49bce4c4069d2f834d818d143dcf2cc2e") throw new Error(`preimage_drift:${relative}:${actual}`);
  const source = before.toString("utf8"); const needle = '...route.split("/").filter(Boolean).slice(1)';
  if (source.split(needle).length - 1 !== 1) throw new Error(`replace_cardinality:${relative}`);
  const body = source.replace(needle, '...route.split("/").filter(Boolean)');
  return { relative, absolute, before, before_sha256: actual, body, after_sha256: sha256(Buffer.from(body)) };
});
const report = { schema: "donggrol.p1_mobile_node_fixture_path_correction.v1", mode: APPLY ? "apply" : "plan", status: APPLY ? "committed-preverification" : "planned", outputs: outputs.map(({ absolute, before, body, ...row }) => row), backup_dir: null, writes_performed: false, pass: true };
if (APPLY) {
  mkdirSync(BACKUP_PARENT,{recursive:true}); const id=`${new Date().toISOString().replace(/[-:.]/gu,"")}-${randomUUID().slice(0,8)}`; const dir=path.join(BACKUP_PARENT,id); if(existsSync(dir)) throw new Error("backup_exists"); mkdirSync(dir);
  const files=[]; for(const o of outputs){const backup=path.join(dir,"files",o.relative);mkdirSync(path.dirname(backup),{recursive:true});copyFileSync(o.absolute,backup);if(sha256(readFileSync(backup))!==o.before_sha256)throw new Error("backup_hash");files.push({relative:o.relative,backup,bytes:o.before.length,sha256:o.before_sha256});}
  const manifest=`${JSON.stringify({schema:"donggrol.p1_mobile_node_fixture_path_correction_backup.v1",attempt_id:id,files},null,2)}\n`;writeFileSync(path.join(dir,"prechange-manifest.json"),manifest);for(const o of outputs)writeFileSync(o.absolute,o.body);report.backup_dir=dir;report.prechange_manifest_sha256=sha256(Buffer.from(manifest));report.writes_performed=true;writeFileSync(path.join(dir,"result.json"),`${JSON.stringify(report,null,2)}\n`);
}
console.log(JSON.stringify(report,null,2));
