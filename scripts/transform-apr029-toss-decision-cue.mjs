import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const apply = process.argv.includes("--apply");
const check = process.argv.includes("--check");
if (apply === check) throw new Error("Specify exactly one of --check or --apply");

function sha256(bytes) {
  return crypto.createHash("sha256").update(bytes).digest("hex");
}

function replaceOnce(source, before, after, label) {
  const first = source.indexOf(before);
  const last = source.lastIndexOf(before);
  if (first < 0) throw new Error(`anchor_missing:${label}`);
  if (first !== last) throw new Error(`anchor_not_unique:${label}`);
  return `${source.slice(0, first)}${after}${source.slice(first + before.length)}`;
}

function normalize(bytes) {
  const source = bytes.toString("utf8");
  const eol = source.includes("\r\n") ? "\r\n" : "\n";
  return { source: source.replaceAll("\r\n", "\n"), eol };
}

const targets = [
  {
    path: path.join(root, "scripts", "bind-apr029-toss-evidence-build.mjs"),
    beforeSha256: "6b4c40cc4bfdac7d5c982b7113e88fd02b06ff731ec018a23b9752cd9ce8d3b8",
    transform(source) {
      return replaceOnce(
        source,
        '    ["hash_drift", (value) => { value.audit.manifest.sha256 = "e".repeat(64); }, "execution_audit_hash_mismatch"]',
        '    ["hash_drift", (value) => {\n      value.audit.manifest = { ...value.audit.manifest, sha256: "e".repeat(64) };\n    }, "execution_audit_hash_mismatch"]',
        "binder_hash_drift_fixture"
      );
    }
  },
  {
    path: path.join(root, "apps", "toss", "src", "TossPageFrame.tsx"),
    beforeSha256: "a7a106b014528a75e6abe048365c55baabf9a119d3512db7ca86205c31ad6db1",
    transform(source) {
      let next = replaceOnce(
        source,
        '}\n\nfunction useSafeAreaInsets(): TossSafeAreaValue | null {',
        `}\n\n+type TossDecisionCueMode = "hidden" | "revealing" | "ready" | "blocked";\n+\n+interface TossDecisionCueState {\n+  mode: TossDecisionCueMode;\n+  choiceCount: number;\n+  availableCount: number;\n+  isBoss: boolean;\n+}\n+\n+const HIDDEN_DECISION_CUE: TossDecisionCueState = {\n+  mode: "hidden",\n+  choiceCount: 0,\n+  availableCount: 0,\n+  isBoss: false\n+};\n+\n+function useTossDecisionCue(contentRef: RefObject<HTMLDivElement>, enabled: boolean) {\n+  const [cue, setCue] = useState<TossDecisionCueState>(HIDDEN_DECISION_CUE);\n+  const [feedbackLabel, setFeedbackLabel] = useState<string | null>(null);\n+  const feedbackTimerRef = useRef<number | null>(null);\n+\n+  useEffect(() => {\n+    const content = contentRef.current;\n+    if (!enabled || !content) {\n+      setCue(HIDDEN_DECISION_CUE);\n+      return;\n+    }\n+\n+    const inspect = () => {\n+      const screen = content.querySelector<HTMLElement>(".runtime-shell")?.dataset.screen ?? "";\n+      const decisionScreen = ["event_dialogue", "safehouse", "route_select", "boss_intro"].includes(screen);\n+      const buttons = decisionScreen\n+        ? [...content.querySelectorAll<HTMLButtonElement>(".choice-list .choice-card")]\n+        : [];\n+      const availableCount = buttons.filter((button) => !button.disabled).length;\n+      const revealing = buttons.some((button) => button.classList.contains("is-locked"));\n+      const nextCue: TossDecisionCueState = buttons.length === 0\n+        ? HIDDEN_DECISION_CUE\n+        : {\n+            mode: availableCount > 0 ? "ready" : revealing ? "revealing" : "blocked",\n+            choiceCount: buttons.length,\n+            availableCount,\n+            isBoss: screen === "boss_intro"\n+          };\n+      setCue((current) =>\n+        current.mode === nextCue.mode\n+          && current.choiceCount === nextCue.choiceCount\n+          && current.availableCount === nextCue.availableCount\n+          && current.isBoss === nextCue.isBoss\n+          ? current\n+          : nextCue\n+      );\n+    };\n+\n+    const onChoiceClick = (event: Event) => {\n+      const target = event.target instanceof Element ? event.target.closest<HTMLButtonElement>("button.choice-card") : null;\n+      if (!target || target.disabled || !content.contains(target)) return;\n+      const observedLabel = target.querySelector("strong")?.textContent?.trim() ?? "선택";\n+      setFeedbackLabel(observedLabel);\n+      if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);\n+      feedbackTimerRef.current = window.setTimeout(() => {\n+        feedbackTimerRef.current = null;\n+        setFeedbackLabel(null);\n+      }, 1800);\n+    };\n+\n+    inspect();\n+    const observer = new MutationObserver(inspect);\n+    observer.observe(content, {\n+      subtree: true,\n+      childList: true,\n+      attributes: true,\n+      attributeFilter: ["class", "disabled", "data-screen"]\n+    });\n+    content.addEventListener("click", onChoiceClick, true);\n+    return () => {\n+      observer.disconnect();\n+      content.removeEventListener("click", onChoiceClick, true);\n+    };\n+  }, [contentRef, enabled]);\n+\n+  useEffect(() => () => {\n+    if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);\n+  }, []);\n+\n+  const scrollToObservedState = () => {\n+    const content = contentRef.current;\n+    if (!content) return;\n+    const target = feedbackLabel\n+      ? content.querySelector<HTMLElement>(".choice-receipt, .result-hook-card, .decision-ledger, .choice-list")\n+      : content.querySelector<HTMLElement>(".choice-list");\n+    if (!target) return;\n+    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;\n+    target.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "center" });\n+    const firstAvailable = target.matches(".choice-list")\n+      ? target.querySelector<HTMLButtonElement>("button.choice-card:not(:disabled)")\n+      : null;\n+    if (firstAvailable) window.setTimeout(() => firstAvailable.focus({ preventScroll: true }), 0);\n+  };\n+\n+  return { cue, feedbackLabel, scrollToObservedState };\n+}\n+\n+function useSafeAreaInsets(): TossSafeAreaValue | null {`,
        "decision_cue_hook"
      );
      next = replaceOnce(
        next,
        '  const railVisible = eligible && isBannerRailVisible(adState);\n\n  useNativeBack(onNativeBack);',
        '  const railVisible = eligible && isBannerRailVisible(adState);\n  const contentRef = useRef<HTMLDivElement>(null);\n  const { cue, feedbackLabel, scrollToObservedState } = useTossDecisionCue(contentRef, kind === "part");\n  const decisionCueVisible = cue.mode !== "hidden" || feedbackLabel !== null;\n  const decisionCueStatus = feedbackLabel\n    ? `선택 입력 · ${feedbackLabel}`\n    : cue.mode === "revealing"\n      ? `장면 전개 중 · 선택 ${cue.choiceCount}개 대기`\n      : cue.mode === "blocked"\n        ? `조건 확인 필요 · 선택 ${cue.choiceCount}개 잠김`\n        : cue.isBoss\n          ? `결전 판정 · ${cue.availableCount}개 선택 가능`\n          : `결정 시점 · ${cue.availableCount}개 선택 가능`;\n  const decisionCueDetail = feedbackLabel\n    ? "다음 장면의 직전 선택 영수증에서 실제 결과를 확인합니다."\n    : cue.mode === "ready"\n      ? "이득·대가·위험을 비교한 뒤 선택하세요."\n      : "현재 장면과 조건이 바뀌면 실제 선택 상태도 즉시 갱신됩니다.";\n\n  useNativeBack(onNativeBack);',
        "decision_cue_state"
      );
      next = replaceOnce(
        next,
        '      <div className={`toss-page-content toss-page-content--${kind}`}>{children}</div>\n      <aside',
        '      <div ref={contentRef} className={`toss-page-content toss-page-content--${kind}`}>{children}</div>\n      <section\n        className="toss-decision-rail"\n        data-toss-decision-visible={decisionCueVisible ? "true" : "false"}\n        data-toss-decision-mode={feedbackLabel ? "feedback" : cue.mode}\n        aria-hidden={decisionCueVisible ? undefined : true}\n        aria-label="선택 상태"\n      >\n        <div className="toss-decision-copy">\n          <strong aria-live="polite">{decisionCueStatus}</strong>\n          <span>{decisionCueDetail}</span>\n        </div>\n        <button type="button" className="toss-decision-button" onClick={scrollToObservedState}>\n          {feedbackLabel ? "결과 보기" : "선택 위치 보기"}\n        </button>\n      </section>\n      <aside',
        "decision_cue_markup"
      );
      return next;
    }
  },
  {
    path: path.join(root, "apps", "toss", "src", "styles.css"),
    beforeSha256: "75bd9cd7a79103d2a2669465847039c760e66d2db753a0419760dc5f28c07941",
    transform(source) {
      let next = replaceOnce(
        source,
        '    minmax(0, 1fr)\n    var(--toss-ad-rail-height)',
        '    minmax(0, 1fr)\n    auto\n    var(--toss-ad-rail-height)',
        "decision_grid_row"
      );
      next = replaceOnce(
        next,
        '.toss-ad-rail {',
        `.toss-decision-rail {\n+  z-index: 29;\n+  display: none;\n+  grid-template-columns: minmax(0, 1fr) auto;\n+  gap: 10px;\n+  align-items: center;\n+  min-height: 60px;\n+  padding: 8px max(12px, var(--toss-safe-right)) 8px max(12px, var(--toss-safe-left));\n+  border-top: 1px solid #344457;\n+  background: linear-gradient(90deg, rgba(38, 26, 23, 0.99), rgba(17, 25, 37, 0.99));\n+}\n+\n+.toss-decision-rail[data-toss-decision-visible="true"] {\n+  display: grid;\n+}\n+\n+.toss-decision-copy {\n+  display: grid;\n+  gap: 2px;\n+  min-width: 0;\n+}\n+\n+.toss-decision-copy strong,\n+.toss-decision-copy span {\n+  overflow: hidden;\n+  text-overflow: ellipsis;\n+  white-space: nowrap;\n+}\n+\n+.toss-decision-copy strong {\n+  color: #fff0df;\n+  font-size: 13px;\n+}\n+\n+.toss-decision-copy span {\n+  color: #aeb7c3;\n+  font-size: 11px;\n+}\n+\n+.toss-decision-button {\n+  min-width: 104px;\n+  min-height: 44px;\n+  padding: 8px 12px;\n+  border: 1px solid #df795c;\n+  border-radius: 999px;\n+  color: #fff7ee;\n+  background: #a94834;\n+  font-size: 12px;\n+  font-weight: 800;\n+  cursor: pointer;\n+}\n+\n+.toss-decision-rail[data-toss-decision-mode="feedback"] {\n+  border-top-color: #65ae78;\n+  background: linear-gradient(90deg, rgba(23, 48, 34, 0.99), rgba(17, 25, 37, 0.99));\n+}\n+\n+.toss-ad-rail {`,
        "decision_cue_styles"
      );
      next = replaceOnce(
        next,
        '  .toss-campaign-status > div {\n    padding: 10px 7px;\n  }\n}',
        '  .toss-campaign-status > div {\n    padding: 10px 7px;\n  }\n\n  .toss-decision-rail {\n    min-height: 56px;\n    padding-inline: max(10px, var(--toss-safe-left)) max(10px, var(--toss-safe-right));\n  }\n\n  .toss-decision-copy span {\n    display: none;\n  }\n\n  .toss-decision-button {\n    min-width: 96px;\n  }\n}',
        "decision_cue_mobile"
      );
      return next;
    }
  }
];

const prepared = targets.map((target) => {
  const beforeBytes = fs.readFileSync(target.path);
  const beforeSha256 = sha256(beforeBytes);
  if (beforeSha256 !== target.beforeSha256) {
    throw new Error(`source_sha_drift:${target.path}:${beforeSha256}`);
  }
  const { source, eol } = normalize(beforeBytes);
  const transformed = target.transform(source);
  if (transformed === source) throw new Error(`no_change:${target.path}`);
  const afterBytes = Buffer.from(eol === "\r\n" ? transformed.replaceAll("\n", "\r\n") : transformed, "utf8");
  return {
    ...target,
    beforeBytes: beforeBytes.byteLength,
    beforeSha256,
    afterBytes,
    afterSha256: sha256(afterBytes)
  };
});

if (apply) {
  for (const item of prepared) fs.writeFileSync(item.path, item.afterBytes);
}

console.log(JSON.stringify({
  schema: "donggrol.apr029_toss_decision_cue_transform.v1",
  mode: apply ? "apply" : "check",
  applied: apply,
  targets: prepared.map((item) => ({
    path: item.path,
    before_bytes: item.beforeBytes,
    before_sha256: item.beforeSha256,
    after_bytes: item.afterBytes.byteLength,
    after_sha256: item.afterSha256
  }))
}, null, 2));
