import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BACKUP_PARENT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-17\p1-mobile-preload-cancellation-correction`;
const APPLY = process.argv.includes("--apply");
if (APPLY && !process.argv.includes("--confirm-part1-mobile-preload-cancellation-correction")) throw new Error("missing_confirmation");
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const specs = [
  ["apps/part1/src/loaders/contentLoader.ts", "bf35d574329691674e14259d7a88a2309743caf2ce14925fa4381c9d98e5c5f7", "loader"],
  ["scripts/templates/part1-mobile-bootstrap/contentLoader.ts", "bf35d574329691674e14259d7a88a2309743caf2ce14925fa4381c9d98e5c5f7", "loader"],
  ["apps/part1/src/loaders/runtimeLoadPolicy.ts", "35873ab357407ef915637edde045ee49077d90765d1366a4b066f7f620d4b91e", "policy"],
  ["scripts/templates/part1-mobile-bootstrap/runtimeLoadPolicy.ts", "35873ab357407ef915637edde045ee49077d90765d1366a4b066f7f620d4b91e", "policy"],
  ["scripts/test-part1-mobile-bootstrap.ts", "3a61bb6663a08eb65d7b76ea34612898fe713631401dcf55d33e99a4aeade235", "test"],
  ["scripts/templates/part1-mobile-bootstrap/test-part1-mobile-bootstrap.ts", "3a61bb6663a08eb65d7b76ea34612898fe713631401dcf55d33e99a4aeade235", "test"],
];
function replaceOnce(value, before, after, label) {
  const hits = value.split(before).length - 1;
  if (hits !== 1) throw new Error(`replace_cardinality:${label}:${hits}`);
  return value.replace(before, after);
}
function transformLoader(source) {
  let value = source;
  value = replaceOnce(value, "  private mediaController: AbortController | null = null;", "  private mediaControllers = new Set<AbortController>();", "media-set-field");
  value = replaceOnce(value,
    "    this.mediaController?.abort();\n    const controller = new AbortController();\n    this.mediaController = controller;",
    "    const controller = new AbortController();\n    this.mediaControllers.add(controller);",
    "event-no-abort");
  value = replaceOnce(value,
    "    await Promise.allSettled([\n      ...[...images].map(async (url) => { try { await preloadPart1Image(url, controller.signal); } catch (error) { if (!controller.signal.aborted) this.failedMedia.image.add(url); throw error; } }),\n      ...[...audio].map(async (url) => { try { await preloadPart1Audio(url, controller.signal); } catch (error) { if (!controller.signal.aborted) this.failedMedia.audio.add(url); throw error; } }),\n    ]);",
    "    try {\n      await Promise.allSettled([\n        ...[...images].map(async (url) => { try { await preloadPart1Image(url, controller.signal); } catch (error) { if (!controller.signal.aborted) this.failedMedia.image.add(url); throw error; } }),\n        ...[...audio].map(async (url) => { try { await preloadPart1Audio(url, controller.signal); } catch (error) { if (!controller.signal.aborted) this.failedMedia.audio.add(url); throw error; } }),\n      ]);\n    } finally {\n      this.mediaControllers.delete(controller);\n    }",
    "event-controller-finally");
  value = replaceOnce(value,
    "    const controller = new AbortController();\n    this.mediaController?.abort();\n    this.mediaController = controller;\n    const preload = kind === \"image\" ? preloadPart1Image : preloadPart1Audio;\n    const results = await Promise.allSettled(urls.map((url) => preload(url, controller.signal)));\n    urls.forEach((url, index) => { if (results[index].status === \"fulfilled\") this.failedMedia[kind].delete(url); });",
    "    const controller = new AbortController();\n    this.mediaControllers.add(controller);\n    const preload = kind === \"image\" ? preloadPart1Image : preloadPart1Audio;\n    try {\n      const results = await Promise.allSettled(urls.map((url) => preload(url, controller.signal)));\n      urls.forEach((url, index) => { if (results[index].status === \"fulfilled\") this.failedMedia[kind].delete(url); });\n    } finally {\n      this.mediaControllers.delete(controller);\n    }",
    "retry-no-abort");
  value = replaceOnce(value,
    "    this.mediaController?.abort(reason);\n    this.chapterPromises.clear();",
    "    for (const controller of this.mediaControllers) controller.abort(reason);\n    this.mediaControllers.clear();\n    this.chapterPromises.clear();",
    "cancel-all-media");
  return value;
}
function transformPolicy(source) {
  return replaceOnce(source,
    "          if (media instanceof HTMLAudioElement) {\n            media.onloadedmetadata = null;\n            media.src = \"\";\n          }",
    "          if (media instanceof HTMLAudioElement) {\n            media.onloadedmetadata = null;\n            if (error) media.src = \"\";\n          }",
    "audio-success-keeps-src");
}
function transformTest(source) {
  return replaceOnce(source,
    'assert(loader.includes("current.next_event_id") && loader.includes("choice.next_event_id"), "one_hop_preload_contract");',
    'assert(loader.includes("current.next_event_id") && loader.includes("choice.next_event_id"), "one_hop_preload_contract");\nconst preloadBody = loader.slice(loader.indexOf("async preloadEventMedia"), loader.indexOf("async preloadChapterEntryMedia"));\nconst cancelBody = loader.slice(loader.indexOf("cancelPending("), loader.indexOf("reportValidationFailure("));\nassert(loader.includes("mediaControllers = new Set<AbortController>()"), "media_controller_set_contract");\nassert(!preloadBody.includes(".abort("), "per_event_abort_forbidden");\nassert(cancelBody.includes("for (const controller of this.mediaControllers) controller.abort(reason)") && cancelBody.includes("this.mediaControllers.clear()"), "cancel_pending_all_media");\nassert(policy.includes(\'if (error) media.src = "";\') && !policy.includes(\'media.onloadedmetadata = null;\\n            media.src = "";\'), "audio_success_src_preserved");',
    "test-cancellation-contract");
}
const outputs = specs.map(([relative, expected, kind]) => {
  const absolute = path.join(ROOT, relative); const before = readFileSync(absolute); const actual = sha256(before);
  if (actual !== expected) throw new Error(`preimage_drift:${relative}:${actual}`);
  const source = before.toString("utf8"); const body = kind === "loader" ? transformLoader(source) : kind === "policy" ? transformPolicy(source) : transformTest(source);
  return { relative, absolute, before, expected, body, bytes: Buffer.byteLength(body), sha256: sha256(Buffer.from(body)) };
});
const report = { schema: "donggrol.p1_mobile_preload_cancellation_correction.v1", mode: APPLY ? "apply" : "plan", status: APPLY ? "committed-preverification" : "planned", cause: "per_event_abort_and_audio_src_clear", outputs: outputs.map(({ absolute, before, body, expected, ...row }) => row), writes_performed: false, backup_dir: null, pass: true };
if (APPLY) {
  mkdirSync(BACKUP_PARENT, { recursive: true }); const id = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`; const backupDir = path.join(BACKUP_PARENT, id);
  if (existsSync(backupDir)) throw new Error("backup_exists"); mkdirSync(backupDir, { recursive: false }); const files = [];
  for (const output of outputs) { const backup = path.join(backupDir, "files", output.relative); mkdirSync(path.dirname(backup), { recursive: true }); copyFileSync(output.absolute, backup); if (sha256(readFileSync(backup)) !== output.expected) throw new Error(`backup_hash_mismatch:${output.relative}`); files.push({ relative: output.relative, backup, bytes: output.before.length, sha256: output.expected }); }
  const manifest = `${JSON.stringify({ schema: "donggrol.p1_mobile_preload_cancellation_correction_backup.v1", attempt_id: id, files }, null, 2)}\n`; writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifest);
  for (const output of outputs) writeFileSync(output.absolute, output.body); for (const output of outputs) if (sha256(readFileSync(output.absolute)) !== output.sha256) throw new Error(`postwrite_mismatch:${output.relative}`);
  report.writes_performed = true; report.backup_dir = backupDir; report.prechange_manifest_sha256 = sha256(Buffer.from(manifest)); writeFileSync(path.join(backupDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`);
}
console.log(JSON.stringify(report, null, 2));
