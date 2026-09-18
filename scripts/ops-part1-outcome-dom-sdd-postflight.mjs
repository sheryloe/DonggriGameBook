#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = "G:\\Donggri_DevDrive";
const SPEC = path.join(ROOT, "storage", "codex-control", "specs", "20260815-donggrolgamebook-p1-toss-mobile-completion-v1");
const TARGETS = ["approvals.md", "checklist.md", "evidence.md", "handoff.md"].map((name) => path.join(SPEC, name));
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-outcome-dom-sdd-postflight";
const CONFIRM = "--confirm-part1-outcome-dom-sdd-postflight";
const args = new Set(process.argv.slice(2));
for (const arg of args) if (!["--apply", CONFIRM, "--self-test"].includes(arg)) throw new Error(`unknown_argument:${arg}`);
const apply = args.has("--apply"), confirmed = args.has(CONFIRM), selfTest = args.has("--self-test");
if (confirmed && !apply) throw new Error("confirmation_without_apply");
if (selfTest && (apply || confirmed)) throw new Error("self_test_must_be_read_only");
const sha = (value) => crypto.createHash("sha256").update(value).digest("hex");
const before = new Map(TARGETS.map((target) => [target, fs.readFileSync(target)]));
const desired = new Map([...before].map(([target, bytes]) => [target, bytes.toString("utf8")]));
const appendOnce = (name, marker, block) => { const target = path.join(SPEC, name); let text = desired.get(target); if (!text.includes(marker)) text = `${text.trimEnd()}\n\n${block.trim()}\n`; desired.set(target, text); };
const replaceOnce = (name, oldText, newText, label) => { const target = path.join(SPEC, name); let text = desired.get(target); if (text.includes(newText)) return; const count = text.split(oldText).length - 1; if (count !== 1) throw new Error(`anchor_count:${label}:${count}`); desired.set(target, text.replace(oldText, newText)); };

replaceOnce("checklist.md", "- [ ] C-02C `TODO` Parameter-render all 211 outcome rows and assert by DOM/a11y query that each has exactly one enabled progression control, zero intent/condition/risk affordances, the correct accessible delta announcement, and no branch-state mutation beyond the authored receipt; manual spot checks alone cannot pass.", "- [x] C-02C `PASS` Parameter-render all 211 outcome rows and assert by DOM/a11y query that each has exactly one enabled progression control, zero intent/condition/risk affordances, the correct accessible delta announcement, and no branch-state mutation beyond the authored receipt; four negative fixtures fail closed.", "C02C");
replaceOnce("checklist.md", "- [ ] C-03 `TODO` Integrate redundant `계속` friction into the single C-02 progression control where state progression remains honest and accessible; never remove the only operable/announced progression control.", "- [x] C-03 `PASS` Integrate redundant `계속` friction into the single C-02 progression control: all 211 outcomes retain exactly one enabled, announced progression button, while duplicate or fake choice controls remain zero.", "C03");

appendOnce("approvals.md", "## APR-P1-OUTCOME-DOM-CONTRACT-001", `## APR-P1-OUTCOME-DOM-CONTRACT-001 and retry-002

- Approver: user under active \`APR-P1-LOCAL-CONTINUATION-002\` and the 2026-08-17 direction to resume after E-drive recovery.
- Scope: parameterized DOM/accessibility enforcement for all 211 P1 outcome receipts, one honest progression control, no branching affordance, and no extra branch mutation.
- Retry boundary: the primary apply committed the product change but its parser misclassified \`aria-disabled=\"false\"\` and segmented text; retry-002 changed only the component/test templates and exact accessible announcement/parser checks.
- Excluded and not performed: commit, push, delete, deploy, upload, Cloudflare/Toss Console/secrets mutation, TTS regeneration, and P2-P4 writes.
- Status: consumed; C-02C/C-03 local stage terminal-verified on 2026-08-17.`);

appendOnce("evidence.md", "## C-02C/C-03 outcome DOM and progression closure — 2026-08-17 KST", `## C-02C/C-03 outcome DOM and progression closure — 2026-08-17 KST

| ID | Status | Evidence path/hash | Observed result | Reviewer |
| --- | --- | --- | --- | --- |
| C-02C | PASS | \`scripts/test-part1-outcome-dom-contract.tsx\`; registered as \`qa:part1:outcome-dom-contract\` in the full content guard | 211/211 outcomes parameter-rendered; enabled progression controls 211; accessible delta announcements 211; forbidden intent/condition/risk/branch affordances 0; extra branch-state mutation rows 0; four negative fixtures rejected. | REVIEW/CONTROL |
| C-03 | PASS | \`apps/part1/src/components/OutcomePresentationControls.tsx\`; \`apps/part1/src/screens/EventScreen.tsx\` | Every outcome exposes exactly one operable progression control; redundant choice-card friction and disabled/fake controls are absent. | REVIEW/CONTROL |

- Primary product recovery: \`E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-outcome-dom-contract\\20260817T150029410Z-27ef8e00\`; manifest \`9b9ba5a3e27e4c30e32ef5d41f2cf8860ace045c4f7d9b5c23fec7906f8b90dc\`.
- Retry-002 recovery: \`E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-outcome-dom-contract-retry-002\\20260817T150134475Z-ebfbf46a\`; manifest \`8df456c0934bd73fa30f455c34d60ad6d29f572c8dd8a32d3710fea3a8758799\`.
- Fresh five-ending browser evidence recovery: \`E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-five-ending-evidence-refresh\\20260817T150302695Z-e6fd2b74\`; manifest \`ea693881bfd2e459bd2727ac278d744da2d7a0bdb84307eba014f06ee72de1b9\`.
- D-07 authority recovery: \`E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-d07-bounded-reachability\\20260817T150623500Z-c1782e66\`; manifest \`c7caefe07d2459177e20bf2ab6cc35696fbc2b08b3ee2852c698eea2425ddcf4\`.
- Full \`npm run qa:part1:content-guard\` exited 0. Actual browser long routes safe/balanced/risky all reached CH05 RESULT with soft locks 0, console/page/network failures 0. TypeScript passes 4/4.
- Production build with non-deploying \`https://assets.invalid/donggrolgamebook-p1\` base is 28 files / 9,715,969 bytes / media binaries 0. Immutable media closure remains 125 files / 44,537,035 bytes / \`f284197203d5ebdd7578e154f36c83a2aa5ef8ebad42ec26a74ed7894efa4e01\`.
- C-02 aggregate remains open because C-02B still requires one fresh post-compacting mobile outcome screenshot. No aggregate PASS is claimed.`);

appendOnce("handoff.md", "## C-02C/C-03 outcome DOM closeout — 2026-08-17", `## C-02C/C-03 outcome DOM closeout — 2026-08-17

- C-02C and C-03 are PASS: all 211 result receipts parameter-render with one enabled progression control and one polite accessible delta announcement, with forbidden decision framing and additional branch-state mutation both zero.
- Full content guard, five fresh real-browser endings, three real-browser long routes, P1 TypeScript 4/4, production build, zero-media dist, and visual/audio payload closure pass. Current dist is 9,715,969 bytes, well below 60 MiB.
- C-02 remains open only because C-02B requires one fresh mobile screenshot after compacting. This is a visual evidence boundary, not a known functional defect.
- Overall spec remains \`applying\`, not release-complete. Next local high-value sequence is C-04/C-12 actionable-choice method/target/intent/risk and approach-balance closure. Human D-13/D-14/B-08/B-09/B-10 and external device/Cloudflare/Toss gates remain open.`);

const after = new Map([...desired].map(([target, text]) => [target, Buffer.from(text)]));
const changed = [...after].filter(([target, bytes]) => !before.get(target).equals(bytes));
const report = { schema: "donggrol.p1_outcome_dom_sdd_postflight.v1", approval: "APR-P1-LOCAL-CONTINUATION-002", mode: selfTest ? "self-test" : apply ? "apply" : "plan", status: selfTest ? "self-test-passed" : changed.length ? apply ? "committed-preverification" : "planned" : "already-applied-no-write", targets: changed.map(([target, bytes]) => ({ path: target, before_sha256: sha(before.get(target)), after_sha256: sha(bytes), before_bytes: before.get(target).length, after_bytes: bytes.length })), required_apply_flags: ["--apply", CONFIRM], writes_performed: false, recovery: null };
if (apply) {
  if (!confirmed) throw new Error(`missing_confirmation:${CONFIRM}`);
  if (changed.length) {
    const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${crypto.randomUUID().slice(0, 8)}`, backupDir = path.join(BACKUP_ROOT, attemptId);
    for (const [target] of changed) { const relative = path.relative(ROOT, target); const backup = path.join(backupDir, "files", relative); fs.mkdirSync(path.dirname(backup), { recursive: true }); fs.copyFileSync(target, backup); if (!fs.readFileSync(backup).equals(before.get(target))) throw new Error(`backup_readback_mismatch:${relative}`); }
    const manifest = Buffer.from(`${JSON.stringify({ schema: "donggrol.p1_outcome_dom_sdd_postflight_backup.v1", attempt_id: attemptId, created_at_utc: new Date().toISOString(), targets: changed.map(([target]) => ({ path: target, bytes: before.get(target).length, sha256: sha(before.get(target)) })) }, null, 2)}\n`);
    fs.writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifest);
    for (const [target, bytes] of changed) { fs.writeFileSync(target, bytes); if (!fs.readFileSync(target).equals(bytes)) throw new Error(`target_readback_mismatch:${target}`); }
    report.writes_performed = true; report.recovery = { backup_dir: backupDir, manifest_sha256: sha(manifest) };
    fs.writeFileSync(path.join(backupDir, "result.json"), Buffer.from(`${JSON.stringify(report, null, 2)}\n`));
  }
}
console.log(JSON.stringify(report, null, 2));
