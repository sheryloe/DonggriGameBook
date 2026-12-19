import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runVisualPayloadAudit } from "./audit-part1-visual-payload.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CONTROL_REPORT = path.resolve(ROOT, "..", "..", "storage", "codex-control", "reports", "DonggrolGameBook", "2026-08-14");
const T009 = path.join(CONTROL_REPORT, "t009-video-free-cinematic", "terminal-evidence.json");
const T009_BROWSER = path.join(CONTROL_REPORT, "t009-video-free-cinematic", "browser", "report.json");
const T010 = path.join(CONTROL_REPORT, "t010-visual-payload-closeout", "terminal-evidence.json");
const STATUS_PATH = path.join(ROOT, "docs", "ops", "PART1_WEB_LOCAL_TERMINAL_STATUS.json");
const HANDOFF_PATH = path.join(ROOT, "docs", "ops", "PART1_WEB_EXTERNAL_HANDOFF_CONTRACT.json");
const DIST_ROOT = path.join(ROOT, "dist", "part1");
const BASE_URL = process.argv.find((value) => value.startsWith("--base-url="))?.slice("--base-url=".length) ?? "http://127.0.0.1:5181/";
const PREREQUISITES_ONLY = process.argv.includes("--prerequisites-only");
const VOICE_MANIFEST_PATH = path.join(ROOT, "apps", "part1", "src", "content", "approvedVoiceManifest.ts");
const VOICE_ASSET_PATH = path.join(ROOT, "public", "generated", "audio", "tts", "P1", "CH01", "FIRST_SCREEN_CH01.mp3");
const EXPECTED_VOICE_ID = "p1_ch01_prologue_yoon_haein_cosyvoice3_medium_v003";
const EXPECTED_VOICE_BYTES = 100652;
const EXPECTED_VOICE_SHA256 = "40a747ba4c3dd7d57e0f6d62b63258c1344bcf12cd2b114e33dc16cfba0ece81";

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

async function walk(directory, base = directory) {
  if (!existsSync(directory)) return [];
  const rows = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const absolute = path.join(directory, entry.name);
    if (entry.isSymbolicLink()) throw new Error(`dist_symlink:${absolute}`);
    if (entry.isDirectory()) rows.push(...await walk(absolute, base));
    else if (entry.isFile()) {
      const bytes = await readFile(absolute);
      rows.push({ path: path.relative(base, absolute).replaceAll("\\", "/"), bytes: bytes.byteLength, sha256: sha256(bytes) });
    }
  }
  return rows.sort((left, right) => left.path.localeCompare(right.path));
}

export async function collectWebLocalPrerequisites() {
  const failures = [];
  const t009 = JSON.parse(await readFile(T009, "utf8"));
  const browser = JSON.parse(await readFile(T009_BROWSER, "utf8"));
  const t010 = JSON.parse(await readFile(T010, "utf8"));
  if (t009.status !== "terminal-verified" || t009.pass !== true) failures.push("t009_not_terminal");
  if (browser.pass !== true || browser.dataFallbackAccepted !== false || browser.captures.length !== 7) failures.push("t009_browser_contract");
  if (t010.status !== "terminal-verified" || t010.pass !== true) failures.push("t010_not_terminal");
  if (t010.content_guard?.pass !== true || t010.typecheck?.pass !== true || t010.p2_p4_invariance?.pass !== true) failures.push("t010_gate_contract");

  const visualPayload = await runVisualPayloadAudit();
  if (!visualPayload.pass) failures.push(...visualPayload.failures.map((failure) => `visual_payload:${failure}`));

  const distRows = await walk(DIST_ROOT);
  const distBytes = distRows.reduce((sum, row) => sum + row.bytes, 0);
  const media = distRows.filter((row) => /\.(?:png|jpe?g|webp|gif|svg|mp3|wav|ogg|m4a|aac|flac|mp4|webm|mov|mkv)$/iu.test(row.path));
  const index = distRows.find((row) => row.path === "index.html");
  if (!index || distRows.length === 0) failures.push("dist_fingerprint");
  if (media.length !== 0 || distBytes > 60 * 1024 * 1024) failures.push("dist_media_or_size");

  const voiceManifest = await readFile(VOICE_MANIFEST_PATH, "utf8");
  const voiceAsset = await readFile(VOICE_ASSET_PATH);
  for (const token of [EXPECTED_VOICE_ID, EXPECTED_VOICE_SHA256, "medium.v003", "user-human-listening", "referenceCommercialRuntimeRightsConfirmed: true"]) {
    if (!voiceManifest.includes(token)) failures.push(`tts_manifest_token:${token}`);
  }
  if (voiceAsset.byteLength !== EXPECTED_VOICE_BYTES || sha256(voiceAsset) !== EXPECTED_VOICE_SHA256) failures.push("tts_runtime_integrity");

  let httpStatus = 0;
  try {
    const response = await fetch(BASE_URL, { signal: AbortSignal.timeout(10_000) });
    httpStatus = response.status;
    if (!response.ok) failures.push(`local_http:${response.status}`);
  } catch (error) {
    failures.push(`local_http:${error?.message ?? String(error)}`);
  }

  return {
    pass: failures.length === 0,
    failures,
    authority: { head: t010.head, branch: t010.branch },
    t009: { pass: true, browser_captures: browser.captures.length, scenarios: browser.scenarios, data_fallback: browser.dataFallbackAccepted },
    t010: {
      pass: true,
      content_guard_seconds: t010.content_guard.duration_seconds,
      typecheck_parts: t010.typecheck.parts,
      typecheck_source_files: t010.typecheck.source_files,
      long_routes: t010.browser.long_routes,
    },
    visual_payload: {
      files: visualPayload.manifest.files,
      bytes: visualPayload.manifest.bytes,
      closure_sha256: visualPayload.manifest.closure_sha256,
      player_visible_files: visualPayload.visuals.total,
      portraits: visualPayload.visuals.portraits,
      busts: visualPayload.visuals.busts,
    },
    production: {
      files: distRows.length,
      bytes: distBytes,
      media_binaries: media.length,
      ceiling_bytes: 60 * 1024 * 1024,
      index_sha256: index?.sha256 ?? null,
    },
    local_browser: { url: BASE_URL, http_status: httpStatus },
    tts: { runtime_promoted: true, voice_id: EXPECTED_VOICE_ID, bytes: EXPECTED_VOICE_BYTES, sha256: EXPECTED_VOICE_SHA256, transcript_verification: "user-human-listening", automatic_asr_exact: false, commercial_runtime_rights_confirmed: true },
    p2_p4_invariance: t010.p2_p4_invariance,
  };
}

export async function runWebLocalCloseoutAudit({ requireDocuments = true } = {}) {
  const prerequisites = await collectWebLocalPrerequisites();
  const failures = [...prerequisites.failures];
  let status = null;
  let handoff = null;
  if (requireDocuments) {
    if (!existsSync(STATUS_PATH) || !existsSync(HANDOFF_PATH)) failures.push("closeout_documents_missing");
    else {
      status = JSON.parse(await readFile(STATUS_PATH, "utf8"));
      handoff = JSON.parse(await readFile(HANDOFF_PATH, "utf8"));
      if (status.schema !== "donggrol.p1_web_local_terminal_status.v1" || status.local_web_technical_candidate !== true || status.release_complete !== false || status.release_go_allowed !== false) failures.push("status_contract");
      if (status.gates?.content_guard !== "pass" || status.gates?.browser !== "pass" || status.gates?.visual_payload !== "pass" || status.gates?.production !== "pass") failures.push("status_gate_projection");
      if (!Array.isArray(status.external_gates) || status.external_gates.length !== 5 || status.external_gates.some((gate) => !["pending_external", "deferred", "satisfied_local"].includes(gate.status))) failures.push("status_external_boundary");
      if (handoff.schema !== "donggrol.p1_web_external_handoff_contract.v1" || handoff.release_complete !== false || handoff.cloudflare?.mutation_performed !== false || handoff.toss?.mutation_performed !== false || handoff.tts?.runtime_promoted !== true) failures.push("handoff_contract");
      if (handoff.cloudflare?.asset_manifest?.closure_sha256 !== prerequisites.visual_payload.closure_sha256 || handoff.cloudflare?.asset_manifest?.files !== prerequisites.visual_payload.files) failures.push("handoff_manifest_projection");
      if (handoff.tts?.voice_id !== prerequisites.tts.voice_id || handoff.tts?.sha256 !== prerequisites.tts.sha256) failures.push("handoff_tts_projection");
      if (handoff.production?.index_sha256 !== prerequisites.production.index_sha256 || handoff.production?.media_binaries !== 0) failures.push("handoff_production_projection");
    }
  }
  return {
    schema: "donggrol.p1_web_local_closeout_audit.v1",
    generated_at: new Date().toISOString(),
    pass: failures.length === 0,
    failures,
    local_web_technical_candidate: failures.length === 0,
    release_complete: false,
    release_go_allowed: false,
    prerequisites,
    documents: requireDocuments ? { status: STATUS_PATH, handoff: HANDOFF_PATH } : null,
  };
}

if (import.meta.url === `file:///${process.argv[1].replaceAll("\\", "/")}`) {
  const report = await runWebLocalCloseoutAudit({ requireDocuments: !PREREQUISITES_ONLY });
  console.log(JSON.stringify(report, null, 2));
  if (!report.pass) process.exitCode = 1;
}
