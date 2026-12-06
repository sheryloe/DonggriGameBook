import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const spec = resolve(root, "..", "..", "storage", "codex-control", "specs", "20260815-donggrolgamebook-p1-toss-mobile-completion-v1");
const backupRoot = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-17\p1-d02-five-ending-sdd-postflight`;
const apply = process.argv.includes("--apply");
const confirm = process.argv.includes("--confirm-part1-d02-five-ending-sdd-postflight");
if (apply !== confirm) throw new Error("double_confirmation_required");
const sha = (value) => createHash("sha256").update(value).digest("hex");
const expected = {
  "checklist.md": "d8283eed7fe1637f0d59255d4c5e5de4e5b549711441b81ab1dc8290fb8eb781",
  "evidence.md": "65f9ab9e6082ec48595cd313363fe326b4512cdc485e580aaf3daebc2687ad34",
  "handoff.md": "a32ccfd6e520815b7aab595041627fa8027837a97dfcea30a7b38a0a512eac1b"
};
const read = (name) => readFileSync(resolve(spec, name), "utf8");
for (const [name, digest] of Object.entries(expected)) {
  const actual = sha(readFileSync(resolve(spec, name)));
  if (actual !== digest) throw new Error(`preimage:${name}:${actual}`);
}
const keepEol = (name, body) => read(name).includes("\r\n") ? body.replaceAll("\n", "\r\n") : body;

let checklist = read("checklist.md").replaceAll("\r\n", "\n");
const todo = "- [ ] D-02 `TODO` Produce one no-fallback executable CH01-CH05 witness for each of five endings.";
const pass = "- [x] D-02 `PASS` Produce one no-fallback executable CH01-CH05 witness for each of five endings.";
if (!checklist.includes(todo)) throw new Error("checklist_d02_anchor_missing");
checklist = checklist.replace(todo, pass);

const evidenceSection = `

## 2026-08-17 D-02 five-ending browser dispatcher closure

| ID | Status | Evidence path/hash | Observed result | Reviewer |
| --- | --- | --- | --- | --- |
| D-02 | PASS | \`output/part1-five-ending-dispatch/P1_END_MIRROR_WITNESS/result.json\` \`17476675385cfe5e13b76e5f5f48e92ba3dd74a6c7d5e694899fcfa6c29a8260\`; Signal \`c79edccd117498d50acfbebd8e3115aa5ce70adc502856e824804043b56ff31f\`; Smuggler \`d274179564e8dc2cd6b5356708ef8ee426257ddc2c72ed71c149ef57de543e84\`; Controlled \`9e9733a5c0d3570e4196a563457bbd095d60b8a4d3df7f4c65a45d0ceaf4fa29\`; Ashen \`810dea60ea31a86b3d73ec9590d6369663b886fb68bce891248b58cb7445563c\` | Five isolated 390x844 Chromium routes traversed CH01-CH05 through node dispatch, public choice execution, authored outcomes, and battle completion. Actual ending IDs match all five; direct \`triggerEvent\` and direct \`completeChapter\` calls are absent; each RESULT save rehydrates to the same semantic SHA-256. | REVIEW/CONTROL |

- Combined rerun: PASS; trace steps Mirror/Signal/Smuggler/Controlled/Ashen = 272/272/272/272/269, planned-choice witnesses = 14 each.
- Registration recovery authority: \`E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-five-ending-dispatch\\20260817T101110300Z-4187e3d4\`; manifest SHA-256 \`8f65a988731b004656914c0b786723d327c241a81fdd3ce58c162b7386e9f441\`.
- Post-registration \`npm run qa:part1:content-guard\` exited 0. P2-P4 narrative/runtime fingerprints remain \`471f8fc2040cb14633bbab7272142c369b48cd5ec1c6cd845e9097a4e0a6b45d\` / \`5849e5e4322afaec9463801a05acfd24c9272f33aed82212a7a28459111c621c\`.
- D-07 remains VERIFY: these five high-value witnesses do not yet enumerate every bounded condition state or prove every possible soft-lock path absent.
`;
let evidence = read("evidence.md").replaceAll("\r\n", "\n");
if (evidence.includes("## 2026-08-17 D-02 five-ending browser dispatcher closure")) throw new Error("evidence_section_exists");
evidence += evidenceSection;

const handoffSection = `

## D-02 five-ending dispatcher closeout — 2026-08-17

- D-02 is PASS. Five isolated 390x844 Chromium runs reached all authored endings through node dispatch, normal choice effects/outcomes, and battle completion without direct event or chapter-completion shortcuts.
- Mirror/Signal/Smuggler/Controlled/Ashen each persisted RESULT and rehydrated to the same semantic SHA-256. The combined gate is registered as \`qa:part1:five-ending-dispatch\` and intentionally remains separate from the ordinary content guard because it requires the live local Web server and is long-running.
- D-07 remains VERIFY until bounded condition-state enumeration closes every orphan/unreachable/soft-lock claim. D-02A closing-scene prose remains a separate creative task.
- Recovery authority: \`E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-five-ending-dispatch\\20260817T101110300Z-4187e3d4\`, manifest \`8f65a988731b004656914c0b786723d327c241a81fdd3ce58c162b7386e9f441\`.
`;
let handoff = read("handoff.md").replaceAll("\r\n", "\n");
if (handoff.includes("## D-02 five-ending dispatcher closeout")) throw new Error("handoff_section_exists");
handoff += handoffSection;

const outputs = new Map([
  ["checklist.md", keepEol("checklist.md", checklist)],
  ["evidence.md", keepEol("evidence.md", evidence)],
  ["handoff.md", keepEol("handoff.md", handoff)]
]);
const report = { schema: "donggrol.p1_d02_five_ending_sdd_postflight.v1", mode: apply ? "apply" : "plan", pass: true, outputs: [], recovery: null };
for (const [name, body] of outputs) report.outputs.push({ path: name, before_sha256: expected[name], after_sha256: sha(Buffer.from(body)) });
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
  const manifest = `${JSON.stringify({ schema: "donggrol.p1_d02_five_ending_sdd_backup.v1", attempt_id: attemptId, files }, null, 2)}\n`;
  writeFileSync(join(attemptDir, "manifest.json"), manifest);
  for (const [name, body] of outputs) writeFileSync(resolve(spec, name), body, "utf8");
  report.recovery = { path: attemptDir, manifest_sha256: sha(Buffer.from(manifest)) };
  writeFileSync(join(attemptDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`);
}
console.log(JSON.stringify(report, null, 2));
