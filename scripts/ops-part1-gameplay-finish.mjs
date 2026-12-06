#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";

const repoRoot = path.resolve(import.meta.dirname, "..");
const backupRoot = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-14\\p1-gameplay-finish";
const apply = process.argv.includes("--apply");
const confirmed = process.argv.includes("--confirm-part1-gameplay-finish");
const selfTest = process.argv.includes("--self-test");
const stageArg = process.argv.find((arg) => arg.startsWith("--stage="));
const stage = stageArg?.slice("--stage=".length) ?? null;
const allowedStages = new Set(["ch03-hook", "trust-ui", "observation-variety"]);

const targetsByStage = {
  "ch03-hook": [
    "private/content/data/chapters/ch03.json",
    "public/runtime-content/game-content-pack.json",
  ],
  "trust-ui": [
    "apps/part1/src/screens/EventScreen.tsx",
  ],
  "observation-variety": [
    "apps/part1/src/utils/encounterResolver.ts",
    "scripts/test-part1-encounter-pattern-contract.ts",
    "package.json",
  ],
};

function sha256(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function attemptId() {
  return `${new Date().toISOString().replace(/[-:.TZ]/gu, "").slice(0, 17)}-${crypto.randomBytes(4).toString("hex")}`;
}

function gitFingerprint() {
  const status = spawnSync("git", ["status", "--porcelain=v1"], { cwd: repoRoot, encoding: "utf8" });
  if (status.status !== 0) throw new Error(`git_status_failed:${status.stderr}`);
  const rows = status.stdout.split(/\r?\n/u).filter(Boolean);
  const readGit = (args) => spawnSync("git", args, { cwd: repoRoot, encoding: "utf8" }).stdout.trim();
  return {
    branch: readGit(["branch", "--show-current"]),
    head: readGit(["rev-parse", "HEAD"]),
    entries: rows.length,
    tracked: rows.filter((row) => !row.startsWith("??")).length,
    untracked: rows.filter((row) => row.startsWith("??")).length,
    digest: sha256(Buffer.from(rows.join("\n"), "utf8")),
  };
}

function targetRows(selectedStage) {
  return targetsByStage[selectedStage].map((relativePath) => {
    const absolutePath = path.resolve(repoRoot, relativePath);
    if (!absolutePath.startsWith(`${repoRoot}${path.sep}`)) throw new Error(`path_boundary_failed:${relativePath}`);
    const value = fs.readFileSync(absolutePath);
    return { relative_path: relativePath, bytes: value.length, sha256: sha256(value) };
  });
}

function writeBackup(selectedStage) {
  const attempt = attemptId();
  const attemptRoot = path.join(backupRoot, selectedStage, attempt);
  const rows = targetRows(selectedStage);
  fs.mkdirSync(attemptRoot, { recursive: true });
  for (const row of rows) {
    const source = path.resolve(repoRoot, row.relative_path);
    const destination = path.resolve(attemptRoot, "files", row.relative_path);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.copyFileSync(source, destination, fs.constants.COPYFILE_EXCL);
    const copy = fs.readFileSync(destination);
    if (copy.length !== row.bytes || sha256(copy) !== row.sha256) throw new Error(`backup_readback_failed:${row.relative_path}`);
  }
  const manifest = {
    schema: "donggrol.p1.gameplay_finish_backup.v1",
    attempt_id: attempt,
    stage: selectedStage,
    created_at_utc: new Date().toISOString(),
    repo_root: repoRoot,
    fingerprint: gitFingerprint(),
    targets: rows,
  };
  const manifestPath = path.join(attemptRoot, "manifest.prechange.json");
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  return { ...manifest, attempt_root: attemptRoot, manifest_sha256: sha256(fs.readFileSync(manifestPath)) };
}

function replaceOnceOrKeep(source, before, after, label) {
  if (source.includes(after)) return source;
  const count = source.split(before).length - 1;
  if (count !== 1) throw new Error(`replace_contract_failed:${label}:count=${count}`);
  return source.replace(before, after);
}

function chapterProjection(pack, first, last) {
  const rows = [];
  for (let value = first; value <= last; value += 1) {
    const chapterId = `CH${String(value).padStart(2, "0")}`;
    rows.push([chapterId, pack.chapters?.[chapterId] ?? null]);
  }
  return sha256(Buffer.from(JSON.stringify(rows), "utf8"));
}

function findEvent(chapter, eventId) {
  const events = chapter.events ?? Object.values(chapter.events_by_id ?? {});
  return events.find((entry) => entry.event_id === eventId) ?? null;
}

function applyCh03Hook() {
  const sourcePath = path.join(repoRoot, "private/content/data/chapters/ch03.json");
  const runtimePath = path.join(repoRoot, "public/runtime-content/game-content-pack.json");
  const beforePack = JSON.parse(fs.readFileSync(runtimePath, "utf8"));
  const beforeP2P4 = chapterProjection(beforePack, 6, 20);
  const beforeP1 = chapterProjection(beforePack, 1, 5);
  const sourceChapter = JSON.parse(fs.readFileSync(sourcePath, "utf8"));
  const sourceEvent = findEvent(sourceChapter, "EV_CH03_SERVICE_AMBUSH");
  if (!sourceEvent?.combat?.victory_effects) throw new Error("ch03_service_ambush_combat_contract_missing");
  const existingGrants = sourceEvent.combat.victory_effects.filter((effect) => effect.op === "grant_item" && effect.target === "item:itm_climbing_hook");
  if (existingGrants.length > 1 || (existingGrants.length === 1 && existingGrants[0].value !== 1)) throw new Error("ch03_hook_grant_contract_drift");
  if (existingGrants.length === 0) {
    sourceEvent.combat.victory_effects.unshift({ op: "grant_item", target: "item:itm_climbing_hook", value: 1 });
    fs.writeFileSync(sourcePath, `${JSON.stringify(sourceChapter, null, 2)}\n`, "utf8");
  }

  const exportResult = spawnSync("cmd.exe", ["/d", "/c", "scripts\\ops-part1-narrative-export.bat", "--apply", "--confirm-part1-narrative-export"], {
    cwd: repoRoot,
    encoding: "utf8",
    windowsHide: true,
  });
  if (exportResult.status !== 0) throw new Error(`narrative_export_failed:${exportResult.status}:${exportResult.stderr || exportResult.stdout}`);

  const afterPack = JSON.parse(fs.readFileSync(runtimePath, "utf8"));
  const afterSourceChapter = JSON.parse(fs.readFileSync(sourcePath, "utf8"));
  const afterSourceEvent = findEvent(afterSourceChapter, "EV_CH03_SERVICE_AMBUSH");
  const runtimeEvent = findEvent(afterPack.chapters.CH03, "EV_CH03_SERVICE_AMBUSH");
  const hasOneGrant = (event) => (event?.combat?.victory_effects ?? []).filter((effect) => effect.op === "grant_item" && effect.target === "item:itm_climbing_hook" && effect.value === 1).length === 1;
  if (!hasOneGrant(afterSourceEvent) || !hasOneGrant(runtimeEvent)) throw new Error("ch03_hook_reward_parity_failed");
  if (chapterProjection(afterPack, 6, 20) !== beforeP2P4) throw new Error("p2_p4_projection_changed");
  return {
    before_p1_projection: beforeP1,
    after_p1_projection: chapterProjection(afterPack, 1, 5),
    before_p2_p4_projection: beforeP2P4,
    after_p2_p4_projection: chapterProjection(afterPack, 6, 20),
    narrative_export_stdout: exportResult.stdout.trim(),
  };
}

function applyTrustUi() {
  const eventPath = path.join(repoRoot, "apps/part1/src/screens/EventScreen.tsx");
  let source = fs.readFileSync(eventPath, "utf8");
  source = replaceOnceOrKeep(
    source,
    "  const trustValue = Number(stats[`trust.${firstNpcId}`] ?? stats[`trust_${firstNpcId}`] ?? 50);",
    `  const trustDelta = firstNpcId ? Number(stats[\`trust.\${firstNpcId}\`] ?? stats[\`trust_\${firstNpcId}\`] ?? 0) : 0;\n  const trustValue = Math.max(0, Math.min(100, 50 + trustDelta * 10));\n  const trustBand = trustValue >= 80 ? "동맹" : trustValue >= 60 ? "협력" : trustValue >= 40 ? "중립" : trustValue >= 20 ? "경계" : "반발";`,
    "trust-neutral-baseline",
  );
  source = replaceOnceOrKeep(
    source,
    `<div className="trust-indicator" title="상호 신뢰">\n                  <span className="eyebrow">상호 신뢰</span>`,
    `<div className="trust-indicator" title={\`상호 신뢰: \${trustBand} (변화 \${trustDelta >= 0 ? "+" : ""}\${trustDelta})\`}>\n                  <span className="eyebrow">상호 신뢰 · {trustBand}</span>`,
    "trust-readable-band",
  );
  fs.writeFileSync(eventPath, source, "utf8");
  return { neutral: 50, point_scale: 10, bands: ["반발", "경계", "중립", "협력", "동맹"] };
}

function applyObservationVariety() {
  const resolverPath = path.join(repoRoot, "apps/part1/src/utils/encounterResolver.ts");
  const testPath = path.join(repoRoot, "scripts/test-part1-encounter-pattern-contract.ts");
  const packagePath = path.join(repoRoot, "package.json");
  let resolver = fs.readFileSync(resolverPath, "utf8");
  if (!resolver.includes("const observationSeed =")) {
    resolver = replaceOnceOrKeep(
      resolver,
      `  if (!isObserved) {\n    for (const observationId of BASE_OBSERVATION_PATTERN_IDS) {\n      const observation = pool.find((pattern) => pattern.id === observationId);\n      if (observation) selected.push(observation);\n    }\n    pool = pool.filter((pattern) => !BASE_OBSERVATION_PATTERN_SET.has(pattern.id));\n  }`,
      `  if (!isObserved) {\n    const observationSeed = [...\`\${chapterId ?? ""}:\${contextKey}\`].reduce((sum, character) => sum + character.codePointAt(0), 0);\n    const observationId = BASE_OBSERVATION_PATTERN_IDS[observationSeed % BASE_OBSERVATION_PATTERN_IDS.length];\n    const observation = pool.find((pattern) => pattern.id === observationId);\n    if (observation) selected.push(observation);\n    pool = pool.filter((pattern) => !BASE_OBSERVATION_PATTERN_SET.has(pattern.id));\n  }`,
      "single-context-observation",
    );
  }
  resolver = replaceOnceOrKeep(
    resolver,
    `    const observationId = BASE_OBSERVATION_PATTERN_IDS[observationSeed % BASE_OBSERVATION_PATTERN_IDS.length];`,
    `    const observationId = BASE_OBSERVATION_PATTERN_IDS[observationSeed % BASE_OBSERVATION_PATTERN_IDS.length] ?? "watch_cycle";`,
    "single-context-observation-defined",
  );
  resolver = replaceOnceOrKeep(
    resolver,
    `    const observationSeed = [...\`\${chapterId ?? ""}:\${contextKey}\`].reduce((sum, character) => sum + character.codePointAt(0), 0);`,
    `    const observationSeed = [...\`\${chapterId ?? ""}:\${contextKey}\`].reduce((sum, character) => sum + (character.codePointAt(0) ?? 0), 0);`,
    "single-context-observation-codepoint",
  );
  fs.writeFileSync(resolverPath, resolver, "utf8");

  let test = fs.readFileSync(testPath, "utf8");
  test = replaceOnceOrKeep(
    test,
    `  for (const observationId of BASE_OBSERVATION_PATTERN_IDS) assert.ok(before.includes(observationId), chapterId + " must offer " + observationId + " before observation");`,
    `  assert.equal(before.filter((id) => BASE_OBSERVATION_PATTERN_IDS.includes(id as typeof BASE_OBSERVATION_PATTERN_IDS[number])).length, 1, chapterId + " must offer exactly one context observation before observation");`,
    "observation-test-cardinality",
  );
  test = replaceOnceOrKeep(
    test,
    `console.log("[part1-encounter-pattern-contract] PASS patterns=28 base-observation=2 boss-after-observation=5 truth-gaps=2 quest-sacrifice=blocked");`,
    `console.log("[part1-encounter-pattern-contract] PASS patterns=28 base-observation-per-encounter=1 boss-after-observation=5 truth-gaps=2 quest-sacrifice=blocked");`,
    "observation-test-report",
  );
  fs.writeFileSync(testPath, test, "utf8");

  const packageJson = JSON.parse(fs.readFileSync(packagePath, "utf8"));
  packageJson.scripts["ops:part1:gameplay-finish"] = "scripts\\ops-part1-gameplay-finish.bat";
  packageJson.scripts["qa:part1:gameplay-finish"] = "node scripts/audit-part1-gameplay-finish.mjs && node scripts/audit-part1-gameplay-finish.mjs --self-test-hook-regression && node scripts/audit-part1-gameplay-finish.mjs --self-test-trust-regression && node scripts/audit-part1-gameplay-finish.mjs --self-test-observation-regression";
  packageJson.scripts["qa:part1:content-guard"] = packageJson.scripts["qa:part1:content-guard"].includes("qa:part1:gameplay-finish")
    ? packageJson.scripts["qa:part1:content-guard"]
    : `${packageJson.scripts["qa:part1:content-guard"]} && npm run qa:part1:gameplay-finish`;
  fs.writeFileSync(packagePath, `${JSON.stringify(packageJson, null, 2)}\n`, "utf8");
  return { base_observations_per_unobserved_encounter: 1, boss_response_requires_observation: true };
}

function applyStage(selectedStage) {
  if (selectedStage === "ch03-hook") return applyCh03Hook();
  if (selectedStage === "trust-ui") return applyTrustUi();
  if (selectedStage === "observation-variety") return applyObservationVariety();
  throw new Error(`unknown_stage:${selectedStage}`);
}

function plan() {
  const selectedStages = stage ? [stage] : [...allowedStages];
  return {
    schema: "donggrol.p1.gameplay_finish_ops.v1",
    mode: selfTest ? "self-test" : apply ? "apply" : "plan",
    repo_root: repoRoot,
    backup_root: backupRoot,
    fingerprint: gitFingerprint(),
    stages: selectedStages.map((value) => ({ stage: value, targets: targetRows(value) })),
    required_apply_flags: ["--stage=<exact-stage>", "--apply", "--confirm-part1-gameplay-finish"],
    excluded: ["P2-P4 mutation", "audio generation", "audio promotion", "Toss", "Cloudflare", "git", "delete", "deploy"],
    writes_performed: false,
  };
}

try {
  if (stage && !allowedStages.has(stage)) throw new Error(`invalid_stage:${stage}`);
  if (selfTest && (apply || confirmed)) throw new Error("self_test_must_be_read_only");
  if (apply && !stage) throw new Error("apply_requires_exact_stage");
  if (apply && !confirmed) throw new Error("missing_confirmation:--confirm-part1-gameplay-finish");
  const before = plan();
  if (!apply) {
    process.stdout.write(`${JSON.stringify(before, null, 2)}\n`);
  } else {
    const backup = writeBackup(stage);
    const result = applyStage(stage);
    const afterTargets = targetRows(stage);
    const manifest = {
      schema: "donggrol.p1.gameplay_finish_apply.v1",
      stage,
      applied_at_utc: new Date().toISOString(),
      backup,
      result,
      after_targets: afterTargets,
    };
    const manifestPath = path.join(backup.attempt_root, "manifest.json");
    fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
    process.stdout.write(`${JSON.stringify({ ...before, writes_performed: true, backup, result, after_targets: afterTargets, manifest_sha256: sha256(fs.readFileSync(manifestPath)) }, null, 2)}\n`);
  }
} catch (error) {
  process.stderr.write(`${JSON.stringify({ pass: false, error: error instanceof Error ? error.message : String(error) })}\n`);
  process.exitCode = 1;
}
