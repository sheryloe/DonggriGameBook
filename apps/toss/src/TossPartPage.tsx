import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import rawCatalog from "../../../public/runtime-content/part-catalog.json";
import { synchronizeCampaignSaveV2FromLegacy } from "../../../packages/app-runtime/src/services/campaignSaveV2";
import { isPartCatalog } from "../../../packages/app-runtime/src/services/partCatalog";
import type { PartCatalog } from "../../../packages/app-runtime/src/types/partCatalog";
import { catalogHref, isPartAccessAllowed, releasedPartIdsFromEnvironment } from "./partRouting";
import { TossPageFrame } from "./TossPageFrame";
import { flushCampaignSaveV2 } from "./tossLifecycle";
import {
  TOSS_BLOCKING_OVERLAY_SELECTOR,
  decideTossPartBackAction
} from "./tossPartBackGuard";
import type { TossPartId } from "./tossContracts";

export interface TossPartPageProps {
  partId: TossPartId;
  children: ReactNode;
}

function readCatalog(): PartCatalog {
  const candidate: unknown = rawCatalog;
  if (!isPartCatalog(candidate)) throw new Error("part_catalog_invalid");
  return candidate;
}

const catalog = readCatalog();

export function TossPartPage({ partId, children }: TossPartPageProps) {
  const [frameReady, setFrameReady] = useState(false);
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const exitDialogRef = useRef<HTMLElement | null>(null);
  const exitReturnFocusRef = useRef<HTMLElement | null>(null);
  const saveResult = useMemo(
    () => synchronizeCampaignSaveV2FromLegacy(window.localStorage),
    []
  );
  const releasedParts = useMemo(() => releasedPartIdsFromEnvironment(), []);
  const entry = catalog.parts.find((part) => part.part_id === partId) ?? null;
  const allowed = Boolean(
    entry && isPartAccessAllowed(partId, catalog, saveResult.save, releasedParts)
  );

  useEffect(() => {
    document.documentElement.dataset.part = partId;
    if (!allowed) {
      window.location.replace(catalogHref(window.location, partId));
      return;
    }
    setFrameReady(true);
  }, [allowed, partId]);

  const leavePart = () => {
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
      exitReturnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setExitConfirmOpen(true);
      return;
    }
    leavePart();
  };

  /* MODAL_BACK_FOCUS_V1 */
  useEffect(() => {
    if (!exitConfirmOpen) return;
    const timer = window.setTimeout(() => exitDialogRef.current?.querySelector<HTMLElement>("button")?.focus(), 0);
    return () => { window.clearTimeout(timer); if (exitReturnFocusRef.current?.isConnected) exitReturnFocusRef.current.focus(); };
  }, [exitConfirmOpen]);

  const handleExitDialogKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key === "Escape") { event.preventDefault(); setExitConfirmOpen(false); return; }
    if (event.key !== "Tab") return;
    const focusable = Array.from(exitDialogRef.current?.querySelectorAll<HTMLElement>("button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])") ?? []).filter((element) => !element.hasAttribute("disabled"));
    if (!focusable.length) { event.preventDefault(); exitDialogRef.current?.focus(); return; }
    const first = focusable[0], last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  };

  if (!entry || !allowed) {
    return (
      <main className="toss-redirect-screen" role="status">
        <strong>{partId}는 아직 열리지 않았습니다.</strong>
        <span>완료된 Part와 출시 상태를 확인하는 화면으로 돌아갑니다.</span>
      </main>
    );
  }

  return (
    <TossPageFrame
      kind="part"
      partId={partId}
      onNativeBack={requestBack}
      header={
        <>
          <button type="button" className="toss-back-button" onClick={requestBack}>
            <span aria-hidden="true">←</span>
            전체 Part
          </button>
          <div className="toss-part-heading">
            <strong>{entry.title}</strong>
            <span>{entry.chapter_range.join("–")}</span>
          </div>
        </>
      }
    >
      <div className="toss-runtime-mount">{frameReady ? children : null}</div>
      {exitConfirmOpen ? (
        <div className="toss-modal-backdrop" role="presentation">
          <section
            ref={exitDialogRef}
            className="toss-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="toss-part-exit-title"
            data-toss-part-exit-confirm="true"
            tabIndex={-1}
            onKeyDown={handleExitDialogKeyDown}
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
    </TossPageFrame>
  );
}
