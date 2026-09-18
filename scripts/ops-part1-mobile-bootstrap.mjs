import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TEMPLATE_ROOT = path.join(ROOT, "scripts", "templates", "part1-mobile-bootstrap");
const BACKUP_PARENT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-17\p1-mobile-bootstrap`;
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes("--confirm-part1-mobile-bootstrap");
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const toLf = (value) => value.replace(/\r\n/gu, "\n");
const withEol = (value, before) => before.includes("\r\n") ? value.replace(/\n/gu, "\r\n") : value;

const EXPECTED = Object.freeze({
  privateExport: "c366d82ceae8a301d3523df762b9bd7356f076dde9deacb2380344b88757c0a4",
  contentLoader: "a0902b9d631d05be2d8c5d434e38722a596d739619921d2ffe700daeb190a5ed",
  app: "a6cf0aedc5ba137f3402556c66136604dd611de2865c71449e292e7e3e2b7585",
  eventRunner: "14b160ab3c18662856af54ee2cd8fcbc7b46511bb4cc0eeab110c2e5f4b6acce",
  css: "6adb228a5f3fde46a9ec7675c63f3e6b6d04de5837e7fd2ca82110a31d239777",
  packageJson: "9170cd08a8f4fbc468a5b94c5aab10fc26c609c5d1d0e144b721591beeb287bd",
  fullPack: "1622ca352124b367beb4632e0e5688f15b6942eab150eb29fdfdc1b147655892",
  splitTemplate: "9aefd2df4b044c8593a409f4b0d7538932540a753f6287d9913573b0c0139ee0",
  policyTemplate: "35873ab357407ef915637edde045ee49077d90765d1366a4b066f7f620d4b91e",
  loaderTemplate: "bf35d574329691674e14259d7a88a2309743caf2ce14925fa4381c9d98e5c5f7",
  testTemplate: "759f69541b35e868a9cdfb4b987d3b1d1c3f9a4a360bce3d86fc02b72b6c1ffa",
});

if (APPLY && !CONFIRMED) throw new Error("missing_confirmation:--confirm-part1-mobile-bootstrap");

function assertInside(parent, child, label) {
  const relative = path.relative(path.resolve(parent), path.resolve(child));
  if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) throw new Error(`path_boundary:${label}:${child}`);
}

function replaceOnce(value, before, after, label) {
  const first = value.indexOf(before);
  if (first < 0 || value.indexOf(before, first + before.length) >= 0) throw new Error(`replace_cardinality:${label}`);
  return `${value.slice(0, first)}${after}${value.slice(first + before.length)}`;
}

function replaceExactCount(value, before, after, count, label) {
  const hits = value.split(before).length - 1;
  if (hits !== count) throw new Error(`replace_cardinality:${label}:${hits}:${count}`);
  return value.split(before).join(after);
}

const existingTargets = [
  ["privateExport", "scripts/private-export.mjs", EXPECTED.privateExport],
  ["contentLoader", "apps/part1/src/loaders/contentLoader.ts", EXPECTED.contentLoader],
  ["app", "apps/part1/src/App.tsx", EXPECTED.app],
  ["eventRunner", "apps/part1/src/engine/eventRunner.ts", EXPECTED.eventRunner],
  ["css", "apps/part1/src/index.css", EXPECTED.css],
  ["packageJson", "package.json", EXPECTED.packageJson],
  ["fullPack", "public/runtime-content/game-content-pack.json", EXPECTED.fullPack],
];
const newTargets = [
  "scripts/lib/part1-runtime-content-split.mjs",
  "apps/part1/src/loaders/runtimeLoadPolicy.ts",
  "scripts/test-part1-mobile-bootstrap.ts",
  "public/runtime-content/part1/content-index.json",
  "public/runtime-content/part1/bootstrap.json",
  "public/runtime-content/part1/chapters/ch02.json",
  "public/runtime-content/part1/chapters/ch03.json",
  "public/runtime-content/part1/chapters/ch04.json",
  "public/runtime-content/part1/chapters/ch05.json",
];

const current = new Map();
for (const [label, relative, expected] of existingTargets) {
  const absolute = path.join(ROOT, relative);
  assertInside(ROOT, absolute, label);
  const bytes = readFileSync(absolute);
  const actual = sha256(bytes);
  if (actual !== expected) throw new Error(`preimage_drift:${label}:${actual}`);
  current.set(label, { label, relative, absolute, bytes, raw: bytes.toString("utf8"), sha256: actual });
}
for (const relative of newTargets) {
  const absolute = path.join(ROOT, relative);
  assertInside(ROOT, absolute, relative);
  if (existsSync(absolute)) throw new Error(`new_path_exists:${relative}`);
}
const templateSpecs = [
  ["part1-runtime-content-split.mjs", EXPECTED.splitTemplate],
  ["runtimeLoadPolicy.ts", EXPECTED.policyTemplate],
  ["contentLoader.ts", EXPECTED.loaderTemplate],
  ["test-part1-mobile-bootstrap.ts", EXPECTED.testTemplate],
];
for (const [name, expected] of templateSpecs) {
  const actual = sha256(readFileSync(path.join(TEMPLATE_ROOT, name)));
  if (actual !== expected) throw new Error(`template_drift:${name}:${actual}`);
}

const privateBefore = current.get("privateExport").raw;
let privateExport = toLf(privateBefore);
privateExport = replaceOnce(privateExport,
  'import { lintPart1Korean } from "./lint-part1-korean.mjs";',
  'import { lintPart1Korean } from "./lint-part1-korean.mjs";\nimport { writePart1RuntimeContentFiles } from "./lib/part1-runtime-content-split.mjs";',
  "private-export-import");
privateExport = replaceOnce(privateExport,
  "async function main() {",
  `async function writeRuntimePackAndPart1Split(pack) {\n  const packText = \`${"${JSON.stringify(pack, null, 2)}"}\\n\`;\n  const packBytes = Buffer.from(packText, "utf8");\n  await fs.writeFile(path.join(PUBLIC_RUNTIME_CONTENT_ROOT, "game-content-pack.json"), packBytes);\n  return writePart1RuntimeContentFiles(REPO_ROOT, pack, packBytes);\n}\n\nasync function main() {`,
  "private-export-helper");
privateExport = replaceExactCount(privateExport,
  `    await fs.writeFile(\n      path.join(PUBLIC_RUNTIME_CONTENT_ROOT, "game-content-pack.json"),\n      \`${"${JSON.stringify(pack, null, 2)}"}\\n\`,\n      "utf8"\n    );`,
  "    await writeRuntimePackAndPart1Split(pack);",
  1,
  "private-export-content-only-write");
privateExport = replaceExactCount(privateExport,
  `  await fs.writeFile(\n    path.join(PUBLIC_RUNTIME_CONTENT_ROOT, "game-content-pack.json"),\n    \`${"${JSON.stringify(pack, null, 2)}"}\\n\`,\n    "utf8"\n  );`,
  "  await writeRuntimePackAndPart1Split(pack);",
  1,
  "private-export-main-write");
privateExport = withEol(privateExport, privateBefore);

const appBefore = current.get("app").raw;
let app = toLf(appBefore);
app = replaceOnce(app,
  'import { contentLoader } from "./loaders/contentLoader";',
  'import { contentLoader } from "./loaders/contentLoader";\nimport type { Part1ResourceKind, Part1ResourceStateDetail } from "./loaders/runtimeLoadPolicy";',
  "app-policy-import");
app = replaceOnce(app,
  "  const [audioWarning, setAudioWarning] = useState<string | null>(null);",
  "  const [audioWarning, setAudioWarning] = useState<string | null>(null);\n  const [resourceNotices, setResourceNotices] = useState<Partial<Record<Part1ResourceKind, Part1ResourceStateDetail>>>({});\n  const [bootRetryNonce, setBootRetryNonce] = useState(0);",
  "app-resource-state");
app = replaceOnce(app,
  "    const initGame = async () => {\n      try {",
  "    const initGame = async () => {\n      setLoading(true);\n      setError(null);\n      try {",
  "app-init-reset");
app = replaceOnce(app,
  "        await contentLoader.loadAll();\n        useGameStore.getState().reconcileQuestReceipts(\n          [\"CH01\", \"CH02\", \"CH03\", \"CH04\", \"CH05\"]\n            .map((chapterId) => contentLoader.getChapter(chapterId))\n            .filter((chapter): chapter is NonNullable<typeof chapter> => Boolean(chapter)),\n        );\n        useGameStore.getState().reconcileLastChoiceReceipt(\n          [\"CH01\", \"CH02\", \"CH03\", \"CH04\", \"CH05\"]\n            .map((chapterId) => contentLoader.getChapter(chapterId))\n            .filter((chapter): chapter is NonNullable<typeof chapter> => Boolean(chapter)),\n        );\n        useGameStore.getState().reconcileCombatRewardReceipt(\n          [\"CH01\", \"CH02\", \"CH03\", \"CH04\", \"CH05\"]\n            .map((chapterId) => contentLoader.getChapter(chapterId))\n            .filter((chapter): chapter is NonNullable<typeof chapter> => Boolean(chapter)),\n        );",
  "        await contentLoader.loadAll();\n        const hydratedChapterId = useGameStore.getState().currentChapterId;\n        if (hydratedChapterId && hydratedChapterId !== \"CH01\") {\n          await contentLoader.ensureChapter(hydratedChapterId);\n        }\n        const loadedCurrentChapter = contentLoader.getChapter(useGameStore.getState().currentChapterId ?? \"CH01\");\n        useGameStore.getState().reconcileQuestReceipts(contentLoader.getQuestReconciliationChapters());\n        useGameStore.getState().reconcileLastChoiceReceipt(loadedCurrentChapter ? [loadedCurrentChapter] : []);\n        useGameStore.getState().reconcileCombatRewardReceipt(loadedCurrentChapter ? [loadedCurrentChapter] : []);",
  "app-bootstrap-reconciliation");
app = replaceOnce(app,
  "  }, []);\n\n  useEffect(() => installPart1AudioLifecycleHandlers(), []);",
  "  }, [bootRetryNonce]);\n\n  useEffect(() => installPart1AudioLifecycleHandlers(), []);",
  "app-boot-retry-dependency");
app = replaceOnce(app,
  "  useEffect(() => {\n    if (typeof window === \"undefined\") return;\n    const handleAudioState = (event: Event) => {",
  `  useEffect(() => {\n    if (typeof window === "undefined") return;\n    const handleResourceState = (event: Event) => {\n      const detail = (event as CustomEvent<Part1ResourceStateDetail>).detail;\n      if (!detail) return;\n      if (detail.status === "error" || detail.status === "offline") {\n        setResourceNotices((current) => ({ ...current, [detail.kind]: detail }));\n      } else if (detail.kind === "content" && detail.status === "ready") {\n        setResourceNotices((current) => ({ ...current, content: undefined }));\n      }\n    };\n    const cancelOnPageHide = () => contentLoader.cancelPending("pagehide");\n    window.addEventListener("part1-resource-state", handleResourceState);\n    window.addEventListener("pagehide", cancelOnPageHide);\n    return () => {\n      window.removeEventListener("part1-resource-state", handleResourceState);\n      window.removeEventListener("pagehide", cancelOnPageHide);\n    };\n  }, []);\n\n  useEffect(() => {\n    if (typeof window === "undefined") return;\n    const handleAudioState = (event: Event) => {`,
  "app-resource-listener");
app = replaceOnce(app,
  "  const handleAbandonRun = () => {\n    stopStoryBgm();",
  "  const handleAbandonRun = () => {\n    contentLoader.cancelPending(\"reset-run\");\n    stopStoryBgm();",
  "app-reset-cancel");
app = replaceOnce(app,
  `  if (error) {\n    return (\n      <div\n        style={{\n          background: "#050708",\n          color: "red",\n          height: "100dvh",\n          display: "flex",\n          alignItems: "center",\n          justifyContent: "center",\n        }}\n      >\n        {error}\n      </div>\n    );\n  }`,
  `  if (error) {\n    return (\n      <main className="resource-boot-failure" data-part1-resource-kind="content" role="alert">\n        <section className="resource-recovery-card tactical-frame">\n          <p className="eyebrow">작전 기록 연결 실패</p>\n          <h1>{error}</h1>\n          <p>저장 데이터는 그대로 보존했습니다. 네트워크를 확인한 뒤 같은 기록을 다시 요청할 수 있습니다.</p>\n          <button type="button" className="primary-action tactical-frame" onClick={() => setBootRetryNonce((value) => value + 1)}>작전 기록 다시 받기</button>\n        </section>\n      </main>\n    );\n  }`,
  "app-boot-error-ui");
app = replaceOnce(app,
  "      {!showResumeGate && !isCinematicPrologue && audioWarning ? (",
  `      {!showResumeGate && !isCinematicPrologue ? (\n        <div className="resource-status-stack" aria-live="polite">\n          {(Object.entries(resourceNotices) as Array<[Part1ResourceKind, Part1ResourceStateDetail | undefined]>).map(([kind, notice]) => notice ? (\n            <section key={kind} className={\`resource-status-banner resource-status-\${kind} tactical-frame\`} data-part1-resource-kind={kind} data-part1-resource-status={notice.status} role={kind === "content" ? "alert" : "status"}>\n              <span>{notice.message}</span>\n              <div>\n                <button type="button" onClick={() => {\n                  void contentLoader.retryLastFailure(kind).then(() => {\n                    setResourceNotices((current) => ({ ...current, [kind]: undefined }));\n                    if (kind === "content") void eventRunner.nextChapter();\n                  });\n                }}>{kind === "content" ? "작전 기록 다시 받기" : kind === "image" ? "이미지 다시 받기" : "소리 다시 연결"}</button>\n                {kind === "content" ? <button type="button" onClick={() => setResourceNotices((current) => ({ ...current, content: undefined }))}>현재 화면에 머물기</button> : null}\n              </div>\n            </section>\n          ) : null)}\n        </div>\n      ) : null}\n      {!showResumeGate && !isCinematicPrologue && audioWarning ? (`,
  "app-resource-banner");
app = withEol(app, appBefore);

const runnerBefore = current.get("eventRunner").raw;
let eventRunner = toLf(runnerBefore);
eventRunner = replaceOnce(eventRunner,
  "  async enterChapter(chapterId: string) {\n    const chapter = contentLoader.getChapter(chapterId);\n    if (!chapter) throw new Error(`Chapter ${chapterId} not found`);",
  "  async enterChapter(chapterId: string) {\n    const chapter = await contentLoader.ensureChapter(chapterId);",
  "runner-deferred-chapter");
eventRunner = replaceOnce(eventRunner,
  "    void contentLoader.preloadChapterAssets(chapterId);",
  "    void contentLoader.preloadChapterEntryMedia(chapterId);",
  "runner-entry-media");
eventRunner = replaceOnce(eventRunner,
  "    store.setEvent(eventId);\n    const wasRepeatAttempt",
  "    store.setEvent(eventId);\n    void contentLoader.preloadEventMedia(chapter.chapter_id, eventId);\n    const wasRepeatAttempt",
  "runner-event-media");
eventRunner = replaceOnce(eventRunner,
  "    store.setScreen(\"RESULT\");\n  }\n\n  nextChapter() {",
  "    store.setScreen(\"RESULT\");\n    const nextId = this.getNextChapterId(store.currentChapterId ?? \"\");\n    if (nextId) void contentLoader.ensureChapter(nextId).catch(() => undefined);\n  }\n\n  async nextChapter() {",
  "runner-result-prewarm");
eventRunner = replaceOnce(eventRunner,
  "    if (nextId) {\n      void this.enterChapter(nextId);\n      return;\n    }",
  "    if (nextId) {\n      try { await this.enterChapter(nextId); } catch { /* recovery UI owns the retry */ }\n      return;\n    }",
  "runner-next-await");
eventRunner = withEol(eventRunner, runnerBefore);

const cssBefore = current.get("css").raw;
const cssAppend = `\n\n/* P1 bounded resource recovery: content blocks transitions; media remains playable. */\n.resource-boot-failure { min-height: 100dvh; display: grid; place-items: center; padding: 24px; background: #050708; color: var(--text-main); }\n.resource-recovery-card { width: min(560px, 100%); padding: 28px; background: rgba(5, 7, 8, 0.96); }\n.resource-status-stack { position: fixed; inset: auto max(12px, env(safe-area-inset-right)) max(72px, calc(env(safe-area-inset-bottom) + 64px)) max(12px, env(safe-area-inset-left)); z-index: 80; display: grid; gap: 8px; pointer-events: none; }\n.resource-status-banner { pointer-events: auto; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 14px; background: rgba(5, 7, 8, 0.96); border-left: 4px solid var(--accent-color); }\n.resource-status-content { border-left-color: #ffb06e; }\n.resource-status-image { border-left-color: #9ccfd6; }\n.resource-status-audio { border-left-color: #d8b4fe; }\n.resource-status-banner > div { display: flex; flex-wrap: wrap; gap: 8px; }\n.resource-status-banner button { min-height: 44px; padding: 8px 12px; }\n@media (max-width: 640px) { .resource-status-banner { align-items: stretch; flex-direction: column; } }\n@media (forced-colors: active) { .resource-status-banner { border: 2px solid CanvasText; } .resource-status-content::before { content: "기록: "; } .resource-status-image::before { content: "이미지: "; } .resource-status-audio::before { content: "소리: "; } }\n`;
const css = withEol(`${toLf(cssBefore).replace(/\s*$/u, "")}${cssAppend}`, cssBefore);

const packageValue = JSON.parse(current.get("packageJson").raw);
packageValue.scripts["qa:part1:mobile-bootstrap"] = "npx tsx scripts/test-part1-mobile-bootstrap.ts";
packageValue.scripts["ops:part1:mobile-bootstrap"] = "scripts\\ops-part1-mobile-bootstrap.bat";
if (!packageValue.scripts["qa:part1:content-guard"].includes("qa:part1:mobile-bootstrap")) {
  packageValue.scripts["qa:part1:content-guard"] += " && npm run qa:part1:mobile-bootstrap";
}
const packageJson = withEol(`${JSON.stringify(packageValue, null, 2)}\n`, current.get("packageJson").raw);

const outputs = [
  ["scripts/private-export.mjs", privateExport],
  ["apps/part1/src/loaders/contentLoader.ts", readFileSync(path.join(TEMPLATE_ROOT, "contentLoader.ts"), "utf8")],
  ["apps/part1/src/App.tsx", app],
  ["apps/part1/src/engine/eventRunner.ts", eventRunner],
  ["apps/part1/src/index.css", css],
  ["package.json", packageJson],
  ["scripts/lib/part1-runtime-content-split.mjs", readFileSync(path.join(TEMPLATE_ROOT, "part1-runtime-content-split.mjs"), "utf8")],
  ["apps/part1/src/loaders/runtimeLoadPolicy.ts", readFileSync(path.join(TEMPLATE_ROOT, "runtimeLoadPolicy.ts"), "utf8")],
  ["scripts/test-part1-mobile-bootstrap.ts", readFileSync(path.join(TEMPLATE_ROOT, "test-part1-mobile-bootstrap.ts"), "utf8")],
].map(([relative, body]) => ({ relative, absolute: path.join(ROOT, relative), body, bytes: Buffer.byteLength(body), sha256: sha256(Buffer.from(body)) }));

const report = {
  schema: "donggrol.p1_mobile_bootstrap_operation.v1",
  mode: APPLY ? "apply" : "plan",
  status: APPLY ? "committed-preverification" : "planned",
  outputs: outputs.map(({ body, absolute, ...row }) => row),
  full_pack_before: { bytes: current.get("fullPack").bytes.length, sha256: current.get("fullPack").sha256 },
  p2_p4_writes: 0,
  writes_performed: false,
  backup_dir: null,
  generated_content: [],
  pass: true,
};

if (APPLY) {
  mkdirSync(BACKUP_PARENT, { recursive: true });
  const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = path.join(BACKUP_PARENT, attemptId);
  assertInside(BACKUP_PARENT, backupDir, "backup-attempt");
  if (existsSync(backupDir)) throw new Error(`backup_exists:${backupDir}`);
  mkdirSync(backupDir, { recursive: false });
  const backedUp = [];
  for (const target of current.values()) {
    const backup = path.join(backupDir, "files", target.relative);
    mkdirSync(path.dirname(backup), { recursive: true });
    copyFileSync(target.absolute, backup);
    const bytes = readFileSync(backup);
    if (sha256(bytes) !== target.sha256) throw new Error(`backup_hash_mismatch:${target.relative}`);
    backedUp.push({ relative: target.relative, source: target.absolute, backup, bytes: bytes.length, sha256: target.sha256 });
  }
  const manifest = { schema: "donggrol.p1_mobile_bootstrap_backup.v1", attempt_id: attemptId, files: backedUp, new_paths: newTargets.map((relative) => ({ relative, existed_before: false })) };
  const manifestText = `${JSON.stringify(manifest, null, 2)}\n`;
  writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifestText, "utf8");
  report.prechange_manifest_sha256 = sha256(Buffer.from(manifestText));
  for (const output of outputs) {
    mkdirSync(path.dirname(output.absolute), { recursive: true });
    writeFileSync(output.absolute, output.body, "utf8");
  }
  const splitModule = await import(`${pathToFileURL(path.join(ROOT, "scripts/lib/part1-runtime-content-split.mjs")).href}?attempt=${attemptId}`);
  const fullPackBytes = readFileSync(path.join(ROOT, "public/runtime-content/game-content-pack.json"));
  const pack = JSON.parse(fullPackBytes.toString("utf8"));
  report.generated_content = await splitModule.writePart1RuntimeContentFiles(ROOT, pack, fullPackBytes);
  for (const output of outputs) {
    const bytes = readFileSync(output.absolute);
    if (bytes.length !== output.bytes || sha256(bytes) !== output.sha256) throw new Error(`postwrite_mismatch:${output.relative}`);
  }
  const fullPackAfter = readFileSync(path.join(ROOT, "public/runtime-content/game-content-pack.json"));
  if (sha256(fullPackAfter) !== EXPECTED.fullPack) throw new Error("full_pack_postwrite_drift");
  report.writes_performed = true;
  report.backup_dir = backupDir;
  report.full_pack_after = { bytes: fullPackAfter.length, sha256: sha256(fullPackAfter) };
  writeFileSync(path.join(backupDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
}

console.log(JSON.stringify(report, null, 2));
