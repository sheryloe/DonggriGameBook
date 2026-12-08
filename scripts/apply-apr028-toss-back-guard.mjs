import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const apply = process.argv.includes("--apply");

function replaceOnce(relativePath, before, after) {
  const filePath = path.join(root, relativePath);
  const source = fs.readFileSync(filePath, "utf8");
  const first = source.indexOf(before);
  const second = first < 0 ? -1 : source.indexOf(before, first + before.length);
  if (first < 0 || second >= 0) throw new Error(`${relativePath}: marker mismatch first=${first} second=${second}`);
  const output = `${source.slice(0, first)}${after}${source.slice(first + before.length)}`;
  if (apply) fs.writeFileSync(filePath, output, "utf8");
  return relativePath;
}

const touched = [];
const patch = (file, before, after) => touched.push(replaceOnce(file, before, after));
const page = "apps/toss/src/TossPartPage.tsx";

patch(page,
`import { TossPageFrame } from "./TossPageFrame";`,
`import { TossPageFrame } from "./TossPageFrame";
import { flushCampaignSaveV2 } from "./tossLifecycle";
import {
  TOSS_BLOCKING_OVERLAY_SELECTOR,
  decideTossPartBackAction
} from "./tossPartBackGuard";`);
patch(page,
`  const [frameReady, setFrameReady] = useState(false);`,
`  const [frameReady, setFrameReady] = useState(false);
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);`);
patch(page,
`  const goToCatalog = () => {
    window.location.assign(catalogHref(window.location));
  };`,
`  const leavePart = () => {
    flushCampaignSaveV2("manual_back", partId);
    window.location.assign(catalogHref(window.location));
  };

  const requestBack = () => {
    const action = decideTossPartBackAction({
      exitConfirmOpen,
      blockingOverlayOpen: Boolean(document.querySelector(TOSS_BLOCKING_OVERLAY_SELECTOR)),
      runtimeMounted: frameReady
    });
    if (action === "dismiss_exit_confirm") {
      setExitConfirmOpen(false);
      return;
    }
    if (action === "request_overlay_close") {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true }));
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true }));
      return;
    }
    if (action === "show_exit_confirm") {
      setExitConfirmOpen(true);
      return;
    }
    leavePart();
  };`);
patch(page,
`      onNativeBack={goToCatalog}`,
`      onNativeBack={requestBack}`);
patch(page,
`          <button type="button" className="toss-back-button" onClick={goToCatalog}>`,
`          <button type="button" className="toss-back-button" onClick={requestBack}>`);
patch(page,
`      <div className="toss-runtime-mount">{frameReady ? children : null}</div>
    </TossPageFrame>`,
`      <div className="toss-runtime-mount">{frameReady ? children : null}</div>
      {exitConfirmOpen ? (
        <div className="toss-modal-backdrop" role="presentation">
          <section
            className="toss-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="toss-part-exit-title"
            data-toss-part-exit-confirm="true"
          >
            <strong id="toss-part-exit-title">진행 중인 작전을 나갈까요?</strong>
            <p>현재 SaveV2를 먼저 동기화한 뒤 전체 Part 화면으로 이동합니다.</p>
            <div className="toss-modal-actions">
              <button type="button" className="toss-secondary-button" onClick={() => setExitConfirmOpen(false)}>
                계속 플레이
              </button>
              <button type="button" className="toss-primary-button" onClick={leavePart}>
                저장하고 나가기
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </TossPageFrame>`);

const lifecycle = "apps/toss/src/tossLifecycle.ts";
patch(lifecycle,
`export type TossLifecycleReason = "visibility_hidden" | "pagehide" | "ad_click";`,
`export type TossLifecycleReason = "visibility_hidden" | "pagehide" | "ad_click" | "manual_back";`);
patch(lifecycle,
`  if (saveSync === "failed") {
    window.dispatchEvent(
      new CustomEvent<TossLifecycleDiagnostic>(TOSS_LIFECYCLE_DIAGNOSTIC_EVENT, { detail })
    );
  }
  return detail;`,
`  window.dispatchEvent(
    new CustomEvent<TossLifecycleDiagnostic>(TOSS_LIFECYCLE_DIAGNOSTIC_EVENT, { detail })
  );
  return detail;`);

console.log(JSON.stringify({
  schema: "donggrol.apr028.toss_back_guard_patch.v1",
  apply,
  patch_count: touched.length,
  files: [...new Set(touched)]
}, null, 2));
