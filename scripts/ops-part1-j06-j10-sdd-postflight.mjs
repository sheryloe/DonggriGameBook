#!/usr/bin/env node

import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const SPEC = String.raw`G:\Donggri_DevDrive\storage\codex-control\specs\20260815-donggrolgamebook-p1-toss-mobile-completion-v1`;
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-17\p1-j06-j10-sdd-postflight`;
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes("--confirm-part1-j06-j10-sdd-postflight");
if (APPLY !== CONFIRMED) throw new Error("apply_requires_exact_confirmation");

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const id = () => `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
const paths = {
  checklist: join(SPEC, "checklist.md"),
  evidence: join(SPEC, "evidence.md"),
  handoff: join(SPEC, "handoff.md"),
};

function replaceExact(source, before, after) {
  if (source.split(before).length - 1 !== 1) throw new Error(`authority_drift:${before.slice(0, 40)}`);
  return source.replace(before, after);
}

const originals = Object.fromEntries(Object.entries(paths).map(([key, file]) => [key, readFileSync(file, "utf8")]));
let checklist = originals.checklist;
for (const [idValue, before, after] of [
  ["J-06", "VERIFY", "PASS"],
  ["J-07", "VERIFY", "PASS"],
  ["J-08", "TODO", "EXTERNAL"],
  ["J-08A", "TODO", "PASS"],
  ["J-09", "TODO", "PASS"],
  ["J-10", "TODO", "PASS"],
]) {
  checklist = replaceExact(checklist, `- [ ] ${idValue} \`${before}\``, `- [x] ${idValue} \`${after}\``);
}

let evidence = originals.evidence;
for (const [idValue, before, after, result] of [
  ["J-06", "VERIFY", "PASS", "Fresh F-staging negative builds reject missing base and cross-drive output before creation"],
  ["J-07", "VERIFY", "PASS", "Current production is 28 files / 9,676,951 bytes / media binaries 0"],
  ["J-08", "TODO", "EXTERNAL", "Local 125-object bytes/hash/MIME closure passes; reachable URL awaits approved R2 upload"],
  ["J-08A", "TODO", "PASS", "12-field atomic closure and seven mixed-version negatives pass before state mutation"],
  ["J-09", "TODO", "PASS", "JPEG/WebP dimensions and all 16 MP3 role profiles pass"],
  ["J-10", "TODO", "PASS", "Chromium slow/offline/retry/partial-failure/cache matrix passes"],
]) {
  const pattern = new RegExp(`^\\| ${idValue} \\| ${before} \\| checklist\\.md#${idValue} \\| .* \\| CONTROL \\|$`, "mu");
  if (!pattern.test(evidence)) throw new Error(`evidence_row_drift:${idValue}`);
  evidence = evidence.replace(pattern, `| ${idValue} | ${after} | checklist.md#${idValue} | ${result} | CONTROL |`);
}

const evidenceHeading = "## 2026-08-17 T-010 J-06/J-07/J-08A/J-09/J-10 runtime production closure";
if (!evidence.includes(evidenceHeading)) evidence += `\n\n${evidenceHeading}\n\n` +
  "- J-06/J-07 PASS: production without `VITE_PUBLIC_ASSET_BASE_URL` exits nonzero without creating output; an output outside the approved F staging root is also rejected. Current fresh build: 28 files / 9,676,951 bytes / media binaries 0 / ceiling 62,914,560. Inventory SHA-256 `9829dd7274796bad9f55cf2f92d4e0c3bed7ab3eedea265be834422da73a8f80`.\n" +
  "- Current production report: `F:/DonggriPlatform_Asset/staging/DonggrolGameBook/p1-production-builds/20260817T084016229Z-cabab0eb/report.json`, SHA-256 `f447f676aa9621026548632eb7925f9db8bb1ece9551921fb5474f8544abb293`. Recovery authority: `E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-08-17/p1-staging-production-verification/20260817T084016230Z-ac3fddb1`, manifest `4511d2b973e9bacc1f129443259aa3f68f7915a25de00d702bfa6a5ffc1c1409`.\n" +
  "- The first boundary fixture exposed a Windows cross-drive absolute-relative bug and is preserved as failed-closed committed. Its non-media output remains at `G:/Donggri_DevDrive/repos/DonggrolGameBook/dist/forbidden-899104e8` (28 files / 9,674,526 bytes); no deletion was authorized. Correction recovery: `E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-08-17/p1-j06-j10-cross-drive-boundary-correction/20260817T082043835Z-610fa11b`, manifest `c8f6a77357a5d801cee1cd74c00ace695d7c15131090fd939f8c2b514e950545`.\n" +
  "- J-08 remains EXTERNAL: the provisional immutable manifest is locally exact at 125 files / 44,537,035 bytes / closure `f284197203d5ebdd7578e154f36c83a2aa5ef8ebad42ec26a74ed7894efa4e01`, but `source_deploy_status` is still `not_uploaded`; reachable public URLs cannot be claimed before approved Cloudflare work.\n" +
  "- J-08A PASS: `runtimeClosure.json` binds content schema/version, 1,395-byte content-index SHA, full-pack SHA, media schema/source manifest, object prefix, closure SHA, count, and bytes. Seven mixed content/image/audio fixtures fail before gameplay-state mutation and show a player-safe version recovery message.\n" +
  "- J-09 PASS: player-visible art 85, JPEG targets 7 at max width 1280, WebP targets 46 at max long edge 1280, portraits 20, busts/mappings 10/10. Audio is TTS/BGM/SFX 1/9/6; decode/channel/rate/bitrate profiles pass, including the approved 128kbps TTS exception.\n" +
  "- J-10 PASS: self-host Chromium proves slow response, offline-to-online continuation, HTTP retry, partial image failure, bounded audio Range retry, content no-store refetch, and immutable image cache reuse. Latest observed slow response 194ms, retry requests 2, content requests 2, cached image requests 1, recovery events 22.\n" +
  "- Final focused typecheck passes P1-P4 with 189 sources. Full `npm run qa:part1:content-guard`, including atomic closure and network/cache browser tests, exits 0; safe/balanced/risky reach CH05 RESULT. P2-P4 narrative/runtime fingerprints remain `471f8fc2040cb14633bbab7272142c369b48cd5ec1c6cd845e9097a4e0a6b45d` / `5849e5e4322afaec9463801a05acfd24c9272f33aed82212a7a28459111c621c`.\n" +
  "- No commit, push, delete, deploy, upload, Cloudflare/Console/secrets, TTS regeneration, or P2-P4 mutation occurred.\n";

let handoff = originals.handoff;
handoff = replaceExact(
  handoff,
  "- Next safe action: continue T-010 J-06 through J-10 production fail-closed, zero-binary/size, immutable object, codec, and network/cache verification. J-02/J-03/J-04/J-05/J-05A/J-13/J-14/J-15 are terminal-verified; ordinary Web and physical-device-only gates remain explicit HOLD/VERIFY.",
  "- Next safe action: continue the remaining local J-12/J-12A/J-12B/J-12C persistence/performance gates, then K-01/K-01A candidate identity. J-08 reachable URLs and all Cloudflare/Console/device checks remain explicit EXTERNAL.",
);
const handoffHeading = "## T-010 J-06/J-07/J-08A/J-09/J-10 terminal handoff";
if (!handoff.includes(handoffHeading)) handoff += `\n\n${handoffHeading}\n\n` +
  "- J-06/J-07/J-08A/J-09/J-10 are PASS on current local bytes. The current clean F-staging production is 9,676,951 bytes with zero image/audio binaries; mixed manifest versions fail before state mutation; codec and Chromium recovery/cache matrices pass.\n" +
  "- J-08 alone is EXTERNAL because the exact 125-object manifest is still not uploaded. Local integrity is complete, public URL reachability is not claimed.\n" +
  "- The failed cross-drive fixture output is preserved and requires a separate exact delete approval if cleanup is later desired.\n" +
  "- Next local sequence is J-12 persistence/performance, then K-01/K-01A. Commit, push, delete, deploy, upload, Cloudflare, Toss Console, secrets, TTS regeneration, and P2-P4 writes remain excluded.\n";

const next = { checklist, evidence, handoff };
const changes = Object.keys(next).filter((key) => next[key] !== originals[key]);
const report = { schema: "donggrol.p1_j06_j10_sdd_postflight.v1", mode: APPLY ? "apply" : "plan", pass: true, changes, backup: null };
if (APPLY) {
  const backup = join(BACKUP_ROOT, id());
  const rows = [];
  for (const [key, file] of Object.entries(paths)) {
    const bytes = readFileSync(file);
    const target = join(backup, "files", `${key}.md`);
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(file, target);
    if (!bytes.equals(readFileSync(target))) throw new Error(`backup_failed:${key}`);
    rows.push({ path: file, bytes: bytes.length, sha256: sha256(bytes) });
  }
  mkdirSync(backup, { recursive: true });
  const manifest = join(backup, "manifest.json");
  writeFileSync(manifest, `${JSON.stringify({ schema: "donggrol.p1_j06_j10_sdd_postflight_backup.v1", created_at: new Date().toISOString(), files: rows }, null, 2)}\n`);
  for (const key of changes) writeFileSync(paths[key], next[key], "utf8");
  report.backup = { directory: backup, manifest_sha256: sha256(readFileSync(manifest)) };
  report.after = Object.fromEntries(Object.entries(paths).map(([key, file]) => [key, sha256(readFileSync(file))]));
}
console.log(JSON.stringify(report, null, 2));
