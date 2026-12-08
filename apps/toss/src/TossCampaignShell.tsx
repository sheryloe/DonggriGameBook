import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import rawCatalog from "../../../public/runtime-content/part-catalog.json";
import { synchronizeCampaignSaveV2FromLegacy } from "../../../packages/app-runtime/src/services/campaignSaveV2";
import {
  isPartCatalog,
  resolvePartCatalog
} from "../../../packages/app-runtime/src/services/partCatalog";
import type { CampaignSaveLoadResult } from "../../../packages/app-runtime/src/types/campaignSaveV2";
import type {
  PartCatalog,
  ResolvedPartCatalogEntry
} from "../../../packages/app-runtime/src/types/partCatalog";
import { partHref, releasedPartIdsFromEnvironment } from "./partRouting";
import { TossPageFrame } from "./TossPageFrame";
import { isTossPartId, type TossPartId } from "./tossContracts";
import { flushCampaignSaveV2 } from "./tossLifecycle";
import { closeTossView } from "./tossSdk";

const CATALOG_SEEN_KEY = "donggrol:toss-catalog-seen:v1";

function readCatalog(): PartCatalog {
  const candidate: unknown = rawCatalog;
  if (!isPartCatalog(candidate)) throw new Error("part_catalog_invalid");
  return candidate;
}

const catalog = readCatalog();

function statusLabel(entry: ResolvedPartCatalogEntry, released: boolean): string {
  if (!released) return "출시 준비 중";
  if (entry.completed) return "완료";
  if (entry.availability === "locked") return `${entry.unlock_after_part_id} 완료 후 해금`;
  return entry.part_id === "P1" ? "작전 시작" : "이어하기";
}

function readLockedPart(): TossPartId | null {
  const value = new URLSearchParams(window.location.search).get("locked");
  return isTossPartId(value) ? value : null;
}

export function TossCampaignShell() {
  const [saveResult, setSaveResult] = useState<CampaignSaveLoadResult>(() =>
    synchronizeCampaignSaveV2FromLegacy(window.localStorage)
  );
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const [returningCatalog] = useState(() => window.localStorage.getItem(CATALOG_SEEN_KEY) === "1");
  const [lockedPart] = useState<TossPartId | null>(() => readLockedPart());
  const continueButtonRef = useRef<HTMLButtonElement>(null);
  const releasedParts = useMemo(() => releasedPartIdsFromEnvironment(), []);

  const entries = useMemo(
    () => resolvePartCatalog(catalog, saveResult.save.completed_part_ids),
    [saveResult.save.completed_part_ids]
  );

  const refreshSave = useCallback(() => {
    setSaveResult(synchronizeCampaignSaveV2FromLegacy(window.localStorage));
  }, []);

  const openPart = useCallback(
    (entry: ResolvedPartCatalogEntry) => {
      if (
        entry.availability !== "available" ||
        !releasedParts.has(entry.part_id as TossPartId)
      ) {
        return;
      }
      window.location.assign(partHref(entry, import.meta.env.DEV));
    },
    [releasedParts]
  );

  useEffect(() => {
    window.localStorage.setItem(CATALOG_SEEN_KEY, "1");
    const onStorage = () => refreshSave();
    window.addEventListener("storage", onStorage);
    const timer = window.setInterval(refreshSave, 1_500);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.clearInterval(timer);
    };
  }, [refreshSave]);

  useEffect(() => {
    const legacyPart = new URLSearchParams(window.location.search).get("part");
    if (!isTossPartId(legacyPart)) return;
    const entry = entries.find((candidate) => candidate.part_id === legacyPart);
    if (entry && entry.availability === "available" && releasedParts.has(legacyPart)) {
      window.location.replace(partHref(entry, import.meta.env.DEV));
      return;
    }
    const url = new URL(window.location.href);
    url.searchParams.delete("part");
    url.searchParams.set("locked", legacyPart);
    window.history.replaceState(null, "", url);
  }, [entries, releasedParts]);

  useEffect(() => {
    if (!exitConfirmOpen) return;
    continueButtonRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setExitConfirmOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [exitConfirmOpen]);

  const confirmExit = () => {
    setExitConfirmOpen(false);
    flushCampaignSaveV2("pagehide", null);
    void closeTossView();
  };

  return (
    <TossPageFrame
      kind="catalog"
      catalogAdEligible={returningCatalog}
      forceAdIneligible={exitConfirmOpen}
      onNativeBack={() => setExitConfirmOpen((open) => !open)}
      header={
        <div className="toss-catalog-heading">
          <span>ONE CAMPAIGN · FOUR PARTS</span>
          <strong>동그롤 게임북</strong>
        </div>
      }
    >
      <main className="toss-catalog-shell">
        <section className="toss-catalog-hero">
          <p className="toss-eyebrow">당신이 남긴 선택은 다음 생존자의 조건이 됩니다.</p>
          <h1>끝까지 기억되는<br />아포칼립스 게임북</h1>
          <p>앞 Part의 선택과 손실을 그대로 안고 다음 구역으로 이동하세요.</p>
        </section>

        <section className="toss-campaign-status" aria-label="캠페인 진행">
          <div>
            <span>진행</span>
            <strong>{saveResult.save.completed_part_ids.length} / 4 Part</strong>
          </div>
          <div>
            <span>현재</span>
            <strong>{saveResult.save.active_part_id}</strong>
          </div>
          <div>
            <span>저장</span>
            <strong>{saveResult.source === "legacy_migration" ? "기록 연결됨" : "캠페인 V2"}</strong>
          </div>
        </section>

        {lockedPart ? (
          <p className="toss-catalog-notice" role="status">
            {lockedPart}는 현재 출시본에 포함되지 않았거나 앞 Part 완료 기록이 필요합니다.
          </p>
        ) : null}

        <section className="toss-part-list" aria-label="Part 선택">
          {entries.map((entry) => {
            const released = releasedParts.has(entry.part_id as TossPartId);
            const available = released && entry.availability === "available";
            return (
              <article
                key={entry.part_id}
                className={`toss-part-card toss-part-card--${available ? "available" : "locked"}${
                  entry.completed ? " toss-part-card--completed" : ""
                }`}
              >
                <div className="toss-part-index">{entry.order.toString().padStart(2, "0")}</div>
                <div className="toss-part-copy">
                  <p>{entry.chapter_range.join("–")}</p>
                  <h2>{entry.title}</h2>
                  <span>{entry.subtitle}</span>
                </div>
                <button type="button" disabled={!available} onClick={() => openPart(entry)}>
                  {statusLabel(entry, released)}
                </button>
              </article>
            );
          })}
        </section>

        {saveResult.warnings.length > 0 ? (
          <p className="toss-save-warning" role="status">
            손상된 저장본은 제외하고 마지막 유효 기록을 복구했습니다.
          </p>
        ) : null}
      </main>

      {exitConfirmOpen ? (
        <div className="toss-modal-backdrop" role="presentation">
          <section
            className="toss-exit-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="toss-exit-title"
            aria-describedby="toss-exit-description"
          >
            <p className="toss-eyebrow">작전 종료</p>
            <h2 id="toss-exit-title">동그롤 게임북을 나갈까요?</h2>
            <p id="toss-exit-description">진행 기록은 저장되어 다음 진입 때 이어집니다.</p>
            <div className="toss-dialog-actions">
              <button
                ref={continueButtonRef}
                type="button"
                className="toss-primary-button"
                onClick={() => setExitConfirmOpen(false)}
              >
                계속 플레이
              </button>
              <button type="button" className="toss-secondary-button" onClick={confirmExit}>
                나가기
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </TossPageFrame>
  );
}
