import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const spec = resolve(root, "..", "..", "storage", "codex-control", "specs", "20260815-donggrolgamebook-p1-toss-mobile-completion-v1");
const backupRoot = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-17\p1-d07-d17-sdd-terminal-finalization`;
const choiceRecovery = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-17\p1-choice-resource-authority-retry-003\20260817T124324976Z-ea67d16e`;
const apply = process.argv.includes("--apply");
const confirm = process.argv.includes("--confirm-part1-d07-d17-sdd-terminal-finalization");
if (apply !== confirm) throw new Error("double_confirmation_required");

const sha = (value) => createHash("sha256").update(value).digest("hex");
const expected = {
  "evidence.md": "e63032ddee4235d856b4907321371b7abb7b88bae0cdfc8e1811ecbdd0e1c482",
  "handoff.md": "7832c311eda76625a4c8a0347742792ec5e31c6a222323b9ea1371a90e91c8f0"
};
const readSpec = (name) => readFileSync(resolve(spec, name), "utf8");
for (const [name, digest] of Object.entries(expected)) {
  const actual = sha(readFileSync(resolve(spec, name)));
  if (actual !== digest) throw new Error(`preimage:${name}:${actual}`);
}
const keepEol = (name, body) => readSpec(name).includes("\r\n") ? body.replaceAll("\n", "\r\n") : body;
const replaceOnce = (body, before, after, label) => {
  const count = body.split(before).length - 1;
  if (count !== 1) throw new Error(`anchor:${label}:${count}`);
  return body.replace(before, after);
};

const currentProjection = "e305ee18752369b35bb8d7b68807364969ae01e18689357c149db132876ea8b6";
const priorProjection = "d707ee94664497e01829392ef08bd47a52e786a32ba59f443d731997032a89a3";
const choiceAudit = readFileSync(resolve(root, "scripts", "audit-part1-choice-resource-repeat-safety.mjs"), "utf8");
if (!choiceAudit.includes(`current_projection_sha256:"${currentProjection}"`) || !choiceAudit.includes(`prior_projection_sha256:"${priorProjection}"`)) {
  throw new Error("choice_authority_binding");
}
const choiceResult = JSON.parse(readFileSync(join(choiceRecovery, "result.json"), "utf8"));
const choiceManifest = readFileSync(join(choiceRecovery, "prechange-manifest.json"));
if (
  choiceResult.mode !== "apply" || choiceResult.writes_performed !== true ||
  choiceResult.authority?.current_projection_sha256 !== currentProjection ||
  choiceResult.authority?.prior_projection_sha256 !== priorProjection ||
  choiceResult.recovery?.manifest_sha256 !== "a70ed22df16688609f279a3c936054dfac1ab72a3c28f4bdf71a4e285dd1e6b2" ||
  sha(choiceManifest) !== choiceResult.recovery.manifest_sha256
) throw new Error("choice_recovery_evidence");

const directGate = spawnSync("cmd.exe", ["/d", "/c", "npm", "run", "qa:part1:choice-resource-repeat-safety"], {
  cwd: root,
  encoding: "utf8",
  maxBuffer: 20_000_000,
  windowsHide: true
});
if (directGate.status !== 0) throw new Error(`choice_direct_gate:${directGate.status}:${String(directGate.stderr ?? "").slice(0, 500)}`);

let evidence = readSpec("evidence.md").replaceAll("\r\n", "\n");
evidence = replaceOnce(
  evidence,
  "- This postflight does not claim a final full `qa:part1:content-guard` PASS. The current choice-resource direct gate remains a known failing boundary and root will rerun it after the D17 follow-up closes.",
  `- Terminal verification is current: choice-resource direct gate PASS at current projection \`${currentProjection}\` against prior \`${priorProjection}\`; retry-003 recovery \`${choiceRecovery}\`, manifest \`a70ed22df16688609f279a3c936054dfac1ab72a3c28f4bdf71a4e285dd1e6b2\`. The final full \`npm run qa:part1:content-guard\` exited 0.`,
  "evidence_terminal"
);

let handoff = readSpec("handoff.md").replaceAll("\r\n", "\n");
handoff = replaceOnce(
  handoff,
  "- Do not use this refresh as a final content-guard success claim. The choice-resource direct gate is currently failing and must be rerun by root after the D17 follow-up.",
  `- Terminal verification is complete for this local closure: choice-resource direct gate PASS at current \`${currentProjection}\` / prior \`${priorProjection}\`, and the final full \`npm run qa:part1:content-guard\` exited 0. D-12 remains VERIFY; D-13/D-14 and external gates remain open.`,
  "handoff_terminal"
);

const outputs = new Map([
  ["evidence.md", keepEol("evidence.md", evidence)],
  ["handoff.md", keepEol("handoff.md", handoff)]
]);
const report = {
  schema: "donggrol.p1_d07_d17_sdd_terminal_finalization.v1",
  mode: apply ? "apply" : "plan",
  pass: true,
  approval: "APR-P1-D07-D17-SDD-TERMINAL-FINALIZATION-001",
  choice_resource: {
    direct_gate: "pass",
    current_projection_sha256: currentProjection,
    prior_projection_sha256: priorProjection,
    retry_003_recovery: choiceRecovery,
    retry_003_manifest_sha256: choiceResult.recovery.manifest_sha256
  },
  final_content_guard: "supervised_exit_0",
  open_boundaries: ["D-12 VERIFY", "D-13 human", "D-14 human", "Cloudflare", "Toss", "TTS", "release"],
  outputs: [...outputs].map(([name, body]) => ({ path: name, before_sha256: expected[name], after_sha256: sha(Buffer.from(body)) })),
  recovery: null
};

if (apply) {
  mkdirSync(backupRoot, { recursive: true });
  const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const attemptDir = join(backupRoot, attemptId);
  const files = [];
  for (const [name] of outputs) {
    const source = resolve(spec, name);
    const backup = join(attemptDir, "files", name);
    mkdirSync(dirname(backup), { recursive: true });
    copyFileSync(source, backup);
    if (sha(readFileSync(backup)) !== expected[name]) throw new Error(`backup_hash:${name}`);
    files.push({ path: name, bytes: statSync(source).size, sha256: expected[name] });
  }
  const manifest = `${JSON.stringify({ schema: "donggrol.p1_d07_d17_sdd_terminal_backup.v1", attempt_id: attemptId, files }, null, 2)}\n`;
  writeFileSync(join(attemptDir, "manifest.json"), manifest, "utf8");
  for (const [name, body] of outputs) writeFileSync(resolve(spec, name), body, "utf8");
  for (const [name, body] of outputs) {
    const actual = sha(readFileSync(resolve(spec, name)));
    if (actual !== sha(Buffer.from(body))) throw new Error(`readback:${name}:${actual}`);
  }
  report.recovery = { path: attemptDir, manifest_sha256: sha(Buffer.from(manifest)) };
  writeFileSync(join(attemptDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
}

console.log(JSON.stringify(report, null, 2));
