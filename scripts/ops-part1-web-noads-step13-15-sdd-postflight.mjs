import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const SPEC = "G:/Donggri_DevDrive/storage/codex-control/specs/20260821-donggrolgamebook-p1-web-noads-public-v1";
const CONFIRM = "--confirm-p1-web-noads-step13-15-sdd-postflight";
const args = new Set(process.argv.slice(2));
const json = (v) => `${JSON.stringify(v, null, 2)}\n`;
const sha = (b) => createHash("sha256").update(b).digest("hex");
const files = ["tasks.md", "evidence.md", "handoff.md"].map((name) => path.join(SPEC, name));
const before = new Map(await Promise.all(files.map(async (file) => [file, await readFile(file, "utf8")])));
let tasks = before.get(files[0]);
for (const [step, detail] of [
  ["13", "(`terminal-verified`; 360/390/430/1440 Web viewport, external font requests 0, browser cinematic routes pass)"],
  ["14", "(`terminal-verified`; keyboard-only, 200% zoom, reduced motion, atomic/degraded local-save recovery pass)"],
  ["15", "(`terminal-verified`; public service info, warning, OSS/SBOM, media-rights and actual serving pass; Local Product Complete)"],
]) tasks = tasks.replace(new RegExp(`- \\[ \\] STEP-${step}[^\\n]*`), `- [x] STEP-${step} ${step === "13" ? "Desktop/mobile Web UI closure." : step === "14" ? "Accessibility and local-save recovery closure." : "Public policy/content warning/licenses/rights closure and Local Product Complete gate."} ${detail}`);
if (tasks === before.get(files[0])) throw new Error("tasks_preimage_mismatch");
const heading = "## STEP-13~15 Web Local Product Complete — 2026-08-22";
const section = `${heading}\n\n- STEP-13: 360/390/430/1440 viewports show zero horizontal overflow, system Korean font stack, 54px entry control, external requests/page errors zero; desktop/mobile/landscape cinematic browser evidence passes.\n- STEP-14: keyboard-only entry, modal focus, reduced motion, 200% zoom, atomic local-save and corrupt/quota/disabled recovery gates pass.\n- STEP-15: visible service information links free/no-ad/no-account/no-payment/local-storage/privacy boundary/content warning/support, 2,129 OSS rows and exact 164-file media-rights closure. Dev server returns correct HTML/JSON MIME and browser navigation passes.\n- Full npm run qa:part1:content-guard exits 0 after the external-font policy correction. P2-P4 invariance remains passing.\n- STEP-15 retry-002 is preserved as failed-closed committed due to the stale CSS path; retry-003 passes with apps/part1/src/index.css.\n- State boundary: Local Product Complete. Public Release Candidate remains pending STEP-16~19.\n`;
let evidence = before.get(files[1]);
let handoff = before.get(files[2]);
if (!evidence.includes(heading)) evidence += `\n${section}`;
if (!handoff.includes(heading)) handoff += `\n${section}\n- Next safe action: STEP-16 fail-closed same-origin Pages core production build.\n`;
const outputs = [[files[0], tasks], [files[1], evidence], [files[2], handoff]];
if (!args.has("--apply") || !args.has(CONFIRM)) { console.log(json({pass:true,mode:"plan",outputs:outputs.map(([f])=>f)})); process.exit(0); }
const attemptId = `${new Date().toISOString().replace(/[-:.]/g, "")}-${process.pid.toString(16)}`;
const backup = `E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-08-22/p1-web-noads-step13-15-sdd-postflight/${attemptId}`;
const rows=[];
for(const [file] of outputs){const b=await readFile(file);const dest=path.join(backup,path.basename(file));await mkdir(path.dirname(dest),{recursive:true});await copyFile(file,dest);if(sha(b)!==sha(await readFile(dest)))throw new Error(`backup_hash_mismatch:${file}`);rows.push({path:file,bytes:b.length,sha256:sha(b),backup_path:dest});}
await writeFile(path.join(backup,"manifest.json"),json({schema:"donggrol.p1_step13_15_sdd_backup.v1",rows}));
for(const [file,data] of outputs)await writeFile(file,data);
console.log(json({schema:"donggrol.p1_step13_15_sdd_postflight.v1",status:"terminal-verified",attempt_id:attemptId,recovery_authority:backup,local_product_complete:true,content_guard_exit:0}));
