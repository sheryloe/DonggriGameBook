import { createHash, randomBytes } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CONFIRM = "--confirm-part1-a11y-route-state-correction";
const BACKUP_ROOT = "E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-08-17/p1-a11y-route-state-correction";
const TARGETS = [
  "apps/part1/src/App.tsx",
  "apps/part1/src/index.css",
  "scripts/audit-part1-a11y-route-states.mjs",
  "scripts/audit-part1-mobile-a11y.mjs",
  "package.json",
];
const read = (path) => readFileSync(resolve(ROOT, path), "utf8");
const sha = (value) => createHash("sha256").update(value).digest("hex");

function replaceOnce(source, before, after, label) {
  before = before.replaceAll("\n+", "\n");
  after = after.replaceAll("\n+", "\n");
  if (source.includes(after)) return source;
  let sourceAnchor = before;
  let replacement = after;
  if (!source.includes(sourceAnchor) && source.includes(before.replaceAll("\n", "\r\n"))) {
    sourceAnchor = before.replaceAll("\n", "\r\n");
    replacement = after.replaceAll("\n", "\r\n");
  }
  const first = source.indexOf(sourceAnchor);
  if (first < 0 || source.indexOf(sourceAnchor, first + sourceAnchor.length) >= 0) {
    throw new Error(`anchor_drift:${label}`);
  }
  return source.replace(sourceAnchor, replacement);
}

const before = Object.fromEntries(TARGETS.map((path) => [path, read(path)]));
const after = { ...before };

after["apps/part1/src/App.tsx"] = replaceOnce(
  after["apps/part1/src/App.tsx"],
  "  const backReturnFocusRef = useRef<HTMLElement | null>(null);",
  `  const backReturnFocusRef = useRef<HTMLElement | null>(null);\n+  const resumeDialogRef = useRef<HTMLElement | null>(null);\n+  const resumeReturnFocusRef = useRef<HTMLElement | null>(null);\n+  const screenStageRef = useRef<HTMLDivElement | null>(null);`,
  "app_refs",
);

after["apps/part1/src/App.tsx"] = replaceOnce(
  after["apps/part1/src/App.tsx"],
  "  /* MODAL_BACK_FOCUS_V1 */",
  `  /* ROUTE_STATE_A11Y_V1 */\n+  useEffect(() => {\n+    if (!resumeGateOpen || !shouldGateHydratedSession(currentScreenId, prologueSeen)) return;\n+    resumeReturnFocusRef.current =\n+      document.activeElement instanceof HTMLElement && document.activeElement !== document.body\n+        ? document.activeElement\n+        : null;\n+    const timer = window.setTimeout(\n+      () => resumeDialogRef.current?.querySelector<HTMLElement>("button")?.focus(),\n+      0,\n+    );\n+    return () => {\n+      window.clearTimeout(timer);\n+      if (resumeReturnFocusRef.current?.isConnected) resumeReturnFocusRef.current.focus();\n+    };\n+  }, [resumeGateOpen, currentScreenId, prologueSeen]);\n+\n+  /* MODAL_BACK_FOCUS_V1 */`,
  "resume_focus_effect",
);

after["apps/part1/src/App.tsx"] = replaceOnce(
  after["apps/part1/src/App.tsx"],
  `  useEffect(() => {\n+    if (typeof window === "undefined") return;\n+    (window as any).__part1Store = useGameStore;`,
  `  useEffect(() => {\n+    if (loading || error || resumeGateOpen || backConfirmOpen || currentScreenId === "PROLOGUE") return;\n+    const timer = window.setTimeout(() => {\n+      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;\n+      const heading = screenStageRef.current?.querySelector<HTMLElement>("h1, h2, h3, h4, h5, h6");\n+      if (!heading) return;\n+      heading.tabIndex = -1;\n+      heading.focus({ preventScroll: true });\n+    }, 0);\n+    return () => window.clearTimeout(timer);\n+  }, [loading, error, resumeGateOpen, backConfirmOpen, currentScreenId, currentChapterId, currentEventId, currentNodeId]);\n+\n+  useEffect(() => {\n+    if (typeof window === "undefined") return;\n+    (window as any).__part1Store = useGameStore;`,
  "screen_transition_focus",
);

after["apps/part1/src/App.tsx"] = replaceOnce(
  after["apps/part1/src/App.tsx"],
  `  const handleAbandonRun = () => {`,
  `  const handleResumeGateKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {\n+    if (event.key === "Escape") {\n+      event.preventDefault();\n+      handleResumeOperation();\n+      return;\n+    }\n+    if (event.key !== "Tab") return;\n+    const focusable = Array.from(\n+      resumeDialogRef.current?.querySelectorAll<HTMLElement>(\n+        "button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])",\n+      ) ?? [],\n+    ).filter((element) => !element.hasAttribute("disabled"));\n+    if (!focusable.length) {\n+      event.preventDefault();\n+      resumeDialogRef.current?.focus();\n+      return;\n+    }\n+    const first = focusable[0];\n+    const last = focusable[focusable.length - 1];\n+    if (event.shiftKey && document.activeElement === first) {\n+      event.preventDefault();\n+      last.focus();\n+    } else if (!event.shiftKey && document.activeElement === last) {\n+      event.preventDefault();\n+      first.focus();\n+    }\n+  };\n+\n+  const handleAbandonRun = () => {`,
  "resume_key_handler",
);

after["apps/part1/src/App.tsx"] = replaceOnce(
  after["apps/part1/src/App.tsx"],
  `            <section\n+              className="resume-operation-gate"\n+              data-part1-resume-gate="true"\n+              aria-labelledby="resume-operation-title"\n+            >`,
  `            <section\n+              ref={resumeDialogRef}\n+              className="resume-operation-gate"\n+              data-part1-resume-gate="true"\n+              role="dialog"\n+              aria-modal="true"\n+              aria-labelledby="resume-operation-title"\n+              tabIndex={-1}\n+              onKeyDown={handleResumeGateKeyDown}\n+            >`,
  "resume_dialog_contract",
);

after["apps/part1/src/App.tsx"] = replaceOnce(
  after["apps/part1/src/App.tsx"],
  `          ) : (\n+            renderScreen()\n+          )}`,
  `          ) : (\n+            <div ref={screenStageRef} className="screen-content-host">\n+              {renderScreen()}\n+            </div>\n+          )}`,
  "screen_stage",
);

after["apps/part1/src/index.css"] = replaceOnce(
  after["apps/part1/src/index.css"],
  `.audio-mixer-row input {\n+  width: 100%;\n+  min-width: 0;\n+  accent-color: var(--accent-color);\n+}`,
  `.audio-mixer-row input {\n+  width: 100%;\n+  min-width: 0;\n+  min-height: 44px;\n+  accent-color: var(--accent-color);\n+}\n+\n+.screen-content-host {\n+  display: contents;\n+}`,
  "css_operable_target",
);

const packageJson = JSON.parse(after["package.json"]);
const gate = "ops:part1:a11y-route-state-correction";
const command = "node scripts/ops-part1-a11y-route-state-correction.mjs";
if (packageJson.scripts?.[gate] && packageJson.scripts[gate] !== command) throw new Error("package_gate_drift");
if (!packageJson.scripts?.[gate]) {
  packageJson.scripts[gate] = command;
  after["package.json"] = `${JSON.stringify(packageJson, null, 2)}\n`;
}

const changed = TARGETS.filter((path) => before[path] !== after[path]);
const apply = process.argv.includes("--apply");
const confirmed = process.argv.includes(CONFIRM);
if (apply !== confirmed) throw new Error(`double_confirmation_required:--apply:${CONFIRM}`);

let recovery = null;
if (apply) {
  const attemptId = `${new Date().toISOString().replace(/[-:.TZ]/gu, "").slice(0, 17)}-${randomBytes(4).toString("hex")}`;
  const attemptDir = resolve(BACKUP_ROOT, attemptId);
  let bytes = 0;
  const manifestTargets = [];
  for (const path of TARGETS) {
    const source = resolve(ROOT, path);
    const backup = resolve(attemptDir, path);
    mkdirSync(dirname(backup), { recursive: true });
    copyFileSync(source, backup);
    const sourceHash = sha(readFileSync(source));
    const backupHash = sha(readFileSync(backup));
    if (sourceHash !== backupHash) throw new Error(`backup_hash_mismatch:${path}`);
    const size = statSync(source).size;
    bytes += size;
    manifestTargets.push({ path, bytes: size, sha256: sourceHash });
  }
  const manifest = { schema: "donggrol.part1.a11y_route_state_correction_backup.v1", attempt_id: attemptId, targets: manifestTargets };
  const manifestText = `${JSON.stringify(manifest, null, 2)}\n`;
  writeFileSync(resolve(attemptDir, "manifest.json"), manifestText, "utf8");
  for (const path of changed) writeFileSync(resolve(ROOT, path), after[path], "utf8");
  recovery = { path: attemptDir, manifest_sha256: sha(manifestText), files: TARGETS.length, bytes };
}

console.log(JSON.stringify({ schema: "donggrol.part1.a11y_route_state_correction_ops.v1", mode: apply ? "apply" : "plan", pass: true, changed, recovery }, null, 2));
