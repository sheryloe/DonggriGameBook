import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const SPEC = String.raw`G:\Donggri_DevDrive\storage\codex-control\specs\20260815-donggrolgamebook-p1-toss-mobile-completion-v1`;
const BACKUP = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-17\p1-k01-k01a-sdd-postflight`;
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes("--confirm-part1-k01-k01a-sdd-postflight");
if (APPLY !== CONFIRMED) throw new Error("double_confirmation_required");
const sha = (value) => createHash("sha256").update(value).digest("hex");
const expected = {
  "checklist.md": "ddfb1d5d0616296b8aebc67a65e4910212c45971ca5968eeec78bdae835c5eb2",
  "evidence.md": "304403f3b0c756e0efe22e1fdd26d5526aed89fd773502fd2cb622761444ea59",
  "handoff.md": "6e1d4c0711c754bc9ea189627edfc146f2a2e2e6d36e835542f2b4d1006dfaa2"
};
const before = Object.fromEntries(Object.keys(expected).map((name) => [name, readFileSync(join(SPEC, name), "utf8")]));
for (const [name, digest] of Object.entries(expected)) if (sha(Buffer.from(before[name])) !== digest) throw new Error(`preimage:${name}`);
const once = (text, from, to, label) => {
  const first = text.indexOf(from);
  if (first < 0 || text.indexOf(from, first + from.length) >= 0) throw new Error(`cardinality:${label}`);
  return text.slice(0, first) + to + text.slice(first + from.length);
};
let checklist = once(before["checklist.md"],
  "- [ ] K-01 `DOING` Replace placeholder Toss icon with approved 600x600 brand art. A painterly opaque source candidate exists and has passed source metadata inspection, but deterministic 600x600 staging, human approval, web favicon delivery, and separately approved Console URL binding remain open; the first staging-tool plan failed closed before candidate writes.",
  "- [ ] K-01 `DOING` Replace placeholder Toss icon with approved 600x600 brand art. Deterministic staging now passes: the opaque painterly 600x600 candidate and 96/48px previews are hash-sealed with a fresh E recovery authority. Human visual approval, web favicon delivery, and separately approved Console URL binding remain open.", "K01");
checklist = once(checklist,
  "- [ ] K-01A `TODO` Establish exactly one Toss app authority: `apps/toss/granite.config.ts`, AIT entry, local verification, and Console appName all resolve to `donggrolgamebook`; legacy `apps/part1/granite.config.ts` is excluded from candidate and audit authority, and a negative fixture that reintroduces dual identity must fail.",
  "- [x] K-01A `PASS` Exactly one local Toss app authority resolves Granite config, `.granite/app.json`, AIT basename, and the expected Console contract to `donggrolgamebook`; legacy `apps/part1/granite.config.ts` is excluded, and the dual-identity negative fixture fails. Actual Console readback remains K-02 `EXTERNAL`.", "K01A");
let evidence = once(before["evidence.md"],
  "| K-01 | DOING | checklist.md#K-01 | Identified; item-specific completion evidence absent, stale, failed, or incomplete | CONTROL |",
  "| K-01 | DOING | checklist.md#K-01 | 600px candidate `ab113a13...b890a8d`; 96/48px previews; E attempt `20260817T085955909Z-a9610047`; human/favicon/Console promotion open | CONTROL |", "evidence-K01");
evidence = once(evidence,
  "| K-01A | TODO | checklist.md#K-01A | Identified; item-specific completion evidence absent, stale, failed, or incomplete | CONTROL |",
  "| K-01A | PASS | checklist.md#K-01A | `donggrolgamebook` across Granite, `.granite/app.json`, AIT basename, expected Console contract; legacy excluded; dual-identity negative rejected | CONTROL |", "evidence-K01A");
evidence += `\n## K-01 / K-01A local identity closeout — 2026-08-17\n\n- K-01 source remains SHA-256 \`945d1d48aa5da8b81605aa916709a816fc9d08d62300285b608828920f117b20\`; deterministic 600x600 opaque PNG is 501,811 bytes / \`ab113a13d2a21568b8fe955f5590a742ee54309b66e096304cbb9f0f4b890a8d\`.\n- Candidate recovery authority: \`E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-15\\p1-brand-icon\\20260817T085955909Z-a9610047\`. Attempt 002 \`20260817T085933410Z-10c5cf26\` is preserved as failed-closed after E prechange backup and before repo candidate writes.\n- K-01A recovery authority: \`E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-toss-app-authority\\20260817T090458401Z-eaf94b6b\`; manifest SHA-256 \`103b7fad237b4407a1859b9163dbd1446af27a89918a3dcae8726831f18ed053\`.\n- \`qa:part1:toss-app-authority\` passes canonical and dual-identity negative fixtures. \`typecheck:apps:read-only\` passes 4/4, 192 sources. The post-stage full \`qa:part1:content-guard\` passes; P2-P4 narrative and runtime fingerprints remain \`471f8fc...a6b45d\` and \`5849e5e...c621c\`.\n- Console readback and icon URL binding were not performed. K-02 stays EXTERNAL; K-01 stays DOING until human approval/favicon/Console promotion.\n`;
let handoff = once(before["handoff.md"],
  "- Next safe action: measure the remaining J-12/J-12A performance/process-kill boundary without inventing physical evidence, then continue K-01/K-01A candidate identity. J-08 and all Cloudflare/Console/device checks remain EXTERNAL.",
  "- Next safe action: keep J-12/J-12A physical performance/process-kill evidence open, then continue the remaining local K release-contract gates. K-01 staging is complete but human/favicon/Console promotion remains open; K-01A local authority is PASS and K-02 Console readback remains EXTERNAL.", "handoff-next");
handoff += `\n## 2026-08-17 K-01 / K-01A transition\n\n- K-01 deterministic candidate staging is committed-prepromotion and recoverable; candidate SHA-256 is \`ab113a13d2a21568b8fe955f5590a742ee54309b66e096304cbb9f0f4b890a8d\`. No Console upload or runtime icon promotion occurred.\n- K-01A local single-authority contract is PASS: \`apps/toss/granite.config.ts\`, \`apps/toss/.granite/app.json\`, \`donggrolgamebook.ait\`, and expected Console name resolve to \`donggrolgamebook\`; actual Console readback is K-02 EXTERNAL.\n`;
const after = { "checklist.md": checklist, "evidence.md": evidence, "handoff.md": handoff };
const report = { schema: "donggrol.p1_k01_k01a_sdd_postflight.v1", mode: APPLY ? "apply" : "plan", pass: true, files: Object.entries(after).map(([path, body]) => ({ path, before_sha256: sha(Buffer.from(before[path])), after_sha256: sha(Buffer.from(body)) })), recovery: null };
if (APPLY) {
  mkdirSync(BACKUP, { recursive: true });
  const id = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`, dir = join(BACKUP, id);
  mkdirSync(dir);
  for (const name of Object.keys(after)) { const target = join(dir, name); mkdirSync(dirname(target), { recursive: true }); copyFileSync(join(SPEC, name), target); if (sha(readFileSync(target)) !== expected[name]) throw new Error(`backup:${name}`); }
  const manifest = `${JSON.stringify({ schema: "donggrol.p1_k01_k01a_sdd_backup.v1", attempt_id: id, files: Object.entries(expected).map(([path, digest]) => ({ path, sha256: digest })) }, null, 2)}\n`;
  writeFileSync(join(dir, "manifest.json"), manifest);
  for (const [name, body] of Object.entries(after)) writeFileSync(join(SPEC, name), body, "utf8");
  report.recovery = { path: dir, manifest_sha256: sha(Buffer.from(manifest)) };
  writeFileSync(join(dir, "result.json"), `${JSON.stringify(report, null, 2)}\n`);
}
console.log(JSON.stringify(report, null, 2));
