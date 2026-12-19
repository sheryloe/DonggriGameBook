import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const specRoot = String.raw`G:\Donggri_DevDrive\storage\codex-control\specs\20260815-donggrolgamebook-p1-toss-mobile-completion-v1`;
const backupRoot = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-17\p1-cd01-cd02-k10-sdd-postflight`;
const apply = process.argv.includes("--apply");
const confirm = process.argv.includes("--confirm-part1-cd01-cd02-k10-sdd-postflight");
if (apply !== confirm) throw new Error("double_confirmation_required");
const sha = (value) => createHash("sha256").update(value).digest("hex");
const paths = {
  checklist: join(specRoot, "checklist.md"),
  evidence: join(specRoot, "evidence.md"),
  handoff: join(specRoot, "handoff.md")
};
const expected = {
  checklist: "2e09479d7b4d797207e8d84416dfa8064a92b6d161f3fe56c38d193f3157aba4",
  evidence: "07ba64c192eb741520dafeb20f0f1b6ebe6aa8afc800f8135d6e50e8e80f3442",
  handoff: "31eae42be5c1bde9b6c90c6a65cb2608601f1b3b9e58e55f6524b7e0fd64422d"
};
const original = Object.fromEntries(Object.entries(paths).map(([key, file]) => [key, readFileSync(file, "utf8")]));
for (const key of Object.keys(paths)) {
  const actual = sha(Buffer.from(original[key]));
  if (actual !== expected[key]) throw new Error(`preimage:${key}:${actual}`);
}
const eol = (body, source) => source.includes("\r\n") ? body.replaceAll("\n", "\r\n") : body;
let checklist = original.checklist.replaceAll("\r\n", "\n");
for (const [from, to] of [
  ["- [ ] D-01 `TODO`", "- [x] D-01 `PASS`"],
  ["- [ ] D-03 `TODO`", "- [x] D-03 `PASS`"],
  ["- [ ] D-04 `TODO`", "- [x] D-04 `PASS`"],
  ["- [ ] D-04A `TODO`", "- [x] D-04A `PASS`"],
  ["- [ ] D-07 `TODO`", "- [ ] D-07 `VERIFY`"],
  ["- [ ] K-10 `TODO`", "- [x] K-10 `PASS`"]
]) {
  if (!checklist.includes(from)) throw new Error(`checklist_anchor:${from}`);
  checklist = checklist.replace(from, to);
}
const evidenceAppend = `

## 2026-08-17 CD-01 / CD-02 stage 1 / K-10 postflight

- D-01, D-03, D-04, and D-04A are PASS. CH05 \`ending_matrix\` is the only selector and title/summary/hint authority. \`part1Endings.ts\` is display-only metadata, runtime carry flags derive from actual state, the contradictory matrix fixture resolves \`matrix-wins\`, and the existing 21 ending tests remain green.
- CD-01 recovery authority: \`E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-ending-authority-consolidation\\20260817T092401267Z-4fae7816\`; manifest SHA-256 \`2484b7bbccb61ad4d992f0f2437d365c30232a9c1b5bfa39b560b3c49c710759\`.
- D-07 advances to VERIFY, not PASS. \`node.event_ids\` is now the sole direct node activation allowlist; chain-only events and 211 outcomes cannot surface early. Safehouse shows every eligible authored event through the shared runner eligibility authority. Static authored dispatch is 37/37 nodes, 370/370 events, and 539 choices with four negative fixtures, but bounded condition-state/browser witnesses remain before terminal PASS.
- CD-02 stage-1 recovery authority: \`E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-executable-state-graph\\20260817T093545638Z-8fa0547d\`; manifest SHA-256 \`14b588a07aa4cd5f2b7385d2e84eccf6b7e09bc9025e5c3473556e87c24400a2\`.
- K-10 is PASS. \`PART1_TOSS_RELEASE_OPERATIONS.md/json\` covers rollback, kill-switch, outage notices, FAQ, support SLA, and data-safe support. The focused gate reports \`NO_GO_LOCAL_ONLY\`, P0 acknowledgement 15 minutes, and mutation authority false.
- After both material stages, \`npm run qa:part1:content-guard\` exited 0. Typecheck remains 4/4 over 192 sources. P2-P4 narrative SHA-256 remains \`471f8fc2040cb14633bbab7272142c369b48cd5ec1c6cd845e9097a4e0a6b45d\`; runtime fingerprint remains \`5849e5e4322afaec9463801a05acfd24c9272f33aed82212a7a28459111c621c\`.
`;
const handoffAppend = `

## 2026-08-17 current continuation boundary

- Completed locally: CD-01 ending authority consolidation; CD-02 stage 1 direct-node/event dispatch authority and safehouse event closure; K-10 release operations runbook.
- Exact static graph evidence: 37/37 nodes, 370/370 active events, 539 choices; direct node roots are governed only by \`node.event_ids\`; chain-only and outcome events require incoming authored edges.
- Next safe stage: CD-03 five no-fallback CH01-CH05 ending witnesses using normal node dispatcher, choices, battles, chapter transitions, exact ending IDs, and save/hydrate signatures. Existing long-route direct \`triggerEvent/completeChapter\` evidence is retained only as a smoke test and is not accepted as D-02 proof.
- Still external/physical: real-device process-kill/soak, Toss Console readback, Cloudflare/upload/deploy, and K-01 human brand-icon approval. No commit, push, delete, deploy, upload, secret, or P2-P4 content mutation is authorized.
`;
const outputs = {
  checklist: eol(checklist, original.checklist),
  evidence: eol(original.evidence.replaceAll("\r\n", "\n") + evidenceAppend, original.evidence),
  handoff: eol(original.handoff.replaceAll("\r\n", "\n") + handoffAppend, original.handoff)
};
const report = { schema: "donggrol.p1_cd01_cd02_k10_sdd_postflight.v1", mode: apply ? "apply" : "plan", pass: true, outputs: {}, recovery: null };
for (const key of Object.keys(paths)) report.outputs[key] = { before_sha256: expected[key], after_sha256: sha(Buffer.from(outputs[key])) };
if (apply) {
  mkdirSync(backupRoot, { recursive: true });
  const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const attemptDir = join(backupRoot, attemptId);
  mkdirSync(attemptDir);
  const files = [];
  for (const [key, source] of Object.entries(paths)) {
    const backup = join(attemptDir, "files", `${key}.md`);
    mkdirSync(dirname(backup), { recursive: true });
    copyFileSync(source, backup);
    if (sha(readFileSync(backup)) !== expected[key]) throw new Error(`backup_hash:${key}`);
    files.push({ key, path: source, bytes: statSync(source).size, sha256: expected[key] });
  }
  const manifest = `${JSON.stringify({ schema: "donggrol.p1_cd01_cd02_k10_sdd_backup.v1", attempt_id: attemptId, files }, null, 2)}\n`;
  writeFileSync(join(attemptDir, "manifest.json"), manifest);
  for (const [key, target] of Object.entries(paths)) writeFileSync(target, outputs[key], "utf8");
  report.recovery = { path: attemptDir, manifest_sha256: sha(Buffer.from(manifest)) };
  writeFileSync(join(attemptDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`);
}
console.log(JSON.stringify(report, null, 2));
