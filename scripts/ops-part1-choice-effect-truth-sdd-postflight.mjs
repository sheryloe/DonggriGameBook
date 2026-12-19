#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = "G:\\Donggri_DevDrive";
const SPEC = path.join(ROOT, "storage", "codex-control", "specs", "20260815-donggrolgamebook-p1-toss-mobile-completion-v1");
const TARGETS = ["approvals.md", "checklist.md", "evidence.md", "handoff.md"].map((name) => path.join(SPEC, name));
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-choice-effect-truth-sdd-postflight";
const CONFIRM = "--confirm-part1-choice-effect-truth-sdd-postflight";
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

replaceOnce("checklist.md", "- [ ] C-09 `TODO` Reconcile effect previews against actual effects; mismatch count must be zero.", "- [x] C-09 `PASS` Reconcile effect previews against actual effects; all 329 actionable choices and 929 explicit numeric claims are source/runtime-equal with mismatch count zero, and wrong-amount, missing-effect, and runtime-drift fixtures fail closed.", "C09");
replaceOnce("checklist.md", "plus the protected 47+1 preview digest.", "plus the protected 39+9 preview digest.", "C01-preview-authority");
replaceOnce("checklist.md", "Report raw graph 37 nodes/370 events/539 choices", "Report raw graph 37 nodes/370 events/540 choices", "D06-choice-count");

appendOnce("approvals.md", "## APR-P1-CHOICE-EFFECT-TRUTH-001", `## APR-P1-CHOICE-EFFECT-TRUTH-001 and attributed authority refreshes

- Approver: user under active \`APR-P1-LOCAL-CONTINUATION-002\` and the 2026-08-17 direction to continue toward 9500+.
- Scope: repair only proven player-visible amount claims in CH04-CH05, keep 48 authored previews protected with exact exceptions, synchronize runtime derivatives, and refresh only attributed source/runtime hash authorities.
- Consumed approvals: \`APR-P1-CHOICE-EFFECT-TRUTH-001\`, \`APR-P1-RUNTIME-CLOSURE-CONTENT-REFRESH-001\`, \`APR-P1-FIVE-ENDING-EVIDENCE-REFRESH-001\`, \`APR-P1-SEMANTIC-PATH-AUTHORITY-RETRY-003\`, \`APR-P1-ENCOUNTER-COPY-AUTHORITY-REFRESH-002\`, \`APR-P1-CANON-PREVIEW-AUTHORITY-REFRESH-003\`, \`APR-P1-COMBAT-REWARD-AUTHORITY-REFRESH-002\`.
- Excluded and not performed: commit, push, delete, deploy, upload, Cloudflare/Toss Console/secrets mutation, TTS regeneration, and P2-P4 writes.
- Status: consumed; local stage terminal-verified on 2026-08-17.`);

appendOnce("evidence.md", "## C-09 choice/effect truth terminal verification — 2026-08-17 KST", `## C-09 choice/effect truth terminal verification — 2026-08-17 KST

| ID | Status | Evidence path/hash | Observed result | Reviewer |
| --- | --- | --- | --- | --- |
| C-09 | PASS | \`scripts/audit-part1-choice-effect-amounts.mjs\`; full pack \`f6c3abd7ce201eda49733c2e1535c5cf06d0270d614b5ae9c35ca7927cac02eb\` | 329 actionable choices, 929 explicit numeric claims, mismatch 0; wrong amount, missing effect, and runtime drift rejected. Protected authored previews remain exact at 48 = 39 historical hashes + 9 truth-repair exceptions. | REVIEW/CONTROL |

- Primary product recovery: \`E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-choice-effect-truth\\20260817T142635761Z-7488988d\`; manifest \`c8bc54edf4076c18a18ae297cd14d80b25aa059ccdd1c038c81f94a60bd7d73d\`.
- Attributed recovery authorities: runtime closure \`...\\p1-runtime-closure-content-refresh\\20260817T142802169Z-1433c285\` (\`cf613ad57d1adb230b7b2b501a2fcf07f647d7911ad65caf09b9d91c1d0ef7bc\`); five-ending evidence \`...\\p1-five-ending-evidence-refresh\\20260817T143001353Z-51b150d9\` (\`c0055d144cb3b5f2e6aedbf2117b168f48b66a47423ab16c34dc8a2a40bbeff9\`); bounded reachability \`...\\p1-d07-bounded-reachability\\20260817T143316189Z-eb53a10e\` (\`d03c3062bb237d2209e7cc9ca9edd36f446176d9634bc420b38f583ae64b34da\`); semantic authority \`...\\p1-semantic-path-authority-refresh-retry-003\\20260817T143507282Z-c2633b64\` (\`c8cf9f93d996088acf5b404b3a17f020491bb22036360764f1c25e60909df5db\`); encounter copy \`...\\p1-encounter-copy-authority-refresh-002\\20260817T143751014Z-748097d3\` (\`4d616e630c42d8e9cefd2ff79666c4e7100caa10a77dc5243003e637c38ca4e6\`); canon preview \`...\\p1-canon-preview-authority-refresh-003\\20260817T144137614Z-bf9106da\` (\`74a5df1ed307b901863d2b67f9b673095c55a25ce8aa70031307148cd87873cb\`); combat reward \`...\\p1-combat-reward-authority-refresh-002\\20260817T144534528Z-0c6da3b1\` (\`37488f8537c578b08c4079d110daa121d161ab39918ff150a028ad1147f03f66\`).
- Full \`npm run qa:part1:content-guard\` exited 0 after all refreshes. TypeScript passes 4/4. Production build with the non-deploying \`https://assets.invalid/donggrolgamebook-p1\` base is 28 files / 9,715,431 bytes / media binaries 0.
- Immutable media closure remains 125 files / 44,537,035 bytes / \`f284197203d5ebdd7578e154f36c83a2aa5ef8ebad42ec26a74ed7894efa4e01\`. P2-P4 narrative/runtime fingerprints remain \`471f8fc2040cb14633bbab7272142c369b48cd5ec1c6cd845e9097a4e0a6b45d\` / \`5849e5e4322afaec9463801a05acfd24c9272f33aed82212a7a28459111c621c\`.`);

appendOnce("handoff.md", "## C-09 choice/effect truth closeout — 2026-08-17", `## C-09 choice/effect truth closeout — 2026-08-17

- C-09 is PASS: all 329 actionable choices and 929 player-visible numeric claims match executable effects in source and runtime; mismatch count is zero and three negative fixtures fail closed.
- The 48 authored-preview authority is now exact at 39 historical-hash rows plus 9 narrowly attributed truth-repair exceptions. No broad preview rewrite occurred; all 211 effectless outcome previews remain empty.
- Full content guard, five real endings, three long routes, P1 TypeScript, production build, zero-media dist, and P2-P4 invariance pass. Current dist is 9,715,431 bytes, well below 60 MiB.
- Overall spec remains \`applying\`, not release-complete. Next local high-value sequence is C-02C/C-03 parameterized outcome DOM/a11y closure, then C-04/C-12 actionable-choice method/target/intent/risk and approach-balance closure. Human D-13/D-14/B-08/B-09/B-10 and external device/Cloudflare/Toss gates remain open.`);

const after = new Map([...desired].map(([target, text]) => [target, Buffer.from(text)]));
const changed = [...after].filter(([target, bytes]) => !before.get(target).equals(bytes));
const report = { schema: "donggrol.p1_choice_effect_truth_sdd_postflight.v1", approval: "APR-P1-LOCAL-CONTINUATION-002", mode: selfTest ? "self-test" : apply ? "apply" : "plan", status: selfTest ? "self-test-passed" : changed.length ? apply ? "committed-preverification" : "planned" : "already-applied-no-write", targets: changed.map(([target, bytes]) => ({ path: target, before_sha256: sha(before.get(target)), after_sha256: sha(bytes), before_bytes: before.get(target).length, after_bytes: bytes.length })), required_apply_flags: ["--apply", CONFIRM], writes_performed: false, recovery: null };
if (apply) {
  if (!confirmed) throw new Error(`missing_confirmation:${CONFIRM}`);
  if (changed.length) {
    const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${crypto.randomUUID().slice(0, 8)}`, backupDir = path.join(BACKUP_ROOT, attemptId);
    for (const [target] of changed) { const relative = path.relative(ROOT, target); const backup = path.join(backupDir, "files", relative); fs.mkdirSync(path.dirname(backup), { recursive: true }); fs.copyFileSync(target, backup); if (!fs.readFileSync(backup).equals(before.get(target))) throw new Error(`backup_readback_mismatch:${relative}`); }
    const manifest = Buffer.from(`${JSON.stringify({ schema: "donggrol.p1_choice_effect_truth_sdd_postflight_backup.v1", attempt_id: attemptId, created_at_utc: new Date().toISOString(), targets: changed.map(([target]) => ({ path: target, bytes: before.get(target).length, sha256: sha(before.get(target)) })) }, null, 2)}\n`);
    fs.writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifest);
    for (const [target, bytes] of changed) { fs.writeFileSync(target, bytes); if (!fs.readFileSync(target).equals(bytes)) throw new Error(`target_readback_mismatch:${target}`); }
    report.writes_performed = true; report.recovery = { backup_dir: backupDir, manifest_sha256: sha(manifest) };
    fs.writeFileSync(path.join(backupDir, "result.json"), Buffer.from(`${JSON.stringify(report, null, 2)}\n`));
  }
}
console.log(JSON.stringify(report, null, 2));
