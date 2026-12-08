import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject
} from "react";
import {
  isSurfaceAdEligible,
  isBannerRailVisible,
  isTossSurfaceStateDetail,
  recordTossAdDiagnostic,
  resolveTossAdConfig,
  TOSS_SURFACE_EVENT_NAME,
  type TossBannerState,
  type TossPartId,
  type TossSurfaceStateDetail
} from "./tossContracts";
import { flushCampaignSaveV2 } from "./tossLifecycle";
import {
  documentTossAdsInitialization,
  isTossBannerSupported,
  normalizeSafeArea,
  tossSdk,
  type TossSafeAreaValue
} from "./tossSdk";

export interface TossPageFrameProps {
  kind: "catalog" | "part";
  partId?: TossPartId;
  header: ReactNode;
  children: ReactNode;
  catalogAdEligible?: boolean;
  forceAdIneligible?: boolean;
  onNativeBack?: () => void;
}

type TossDecisionCueMode = "hidden" | "revealing" | "ready" | "blocked";

interface TossDecisionCueState {
  mode: TossDecisionCueMode;
  choiceCount: number;
  availableCount: number;
  isBoss: boolean;
}

const HIDDEN_DECISION_CUE: TossDecisionCueState = {
  mode: "hidden",
  choiceCount: 0,
  availableCount: 0,
  isBoss: false
};

function useTossDecisionCue(contentRef: RefObject<HTMLDivElement>, enabled: boolean) {
  const [cue, setCue] = useState<TossDecisionCueState>(HIDDEN_DECISION_CUE);
  const [feedbackLabel, setFeedbackLabel] = useState<string | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const content = contentRef.current;
    if (!enabled || !content) {
      setCue(HIDDEN_DECISION_CUE);
      return;
    }

    const inspect = () => {
      const screen = content.querySelector<HTMLElement>(".runtime-shell")?.dataset.screen ?? "";
      const decisionScreen = ["event_dialogue", "safehouse", "route_select", "boss_intro"].includes(screen);
      const buttons = decisionScreen
        ? [...content.querySelectorAll<HTMLButtonElement>(".choice-list .choice-card")]
        : [];
      const availableCount = buttons.filter((button) => !button.disabled).length;
      const revealing = buttons.some((button) => button.classList.contains("is-locked"));
      const nextCue: TossDecisionCueState = buttons.length === 0
        ? HIDDEN_DECISION_CUE
        : {
            mode: availableCount > 0 ? "ready" : revealing ? "revealing" : "blocked",
            choiceCount: buttons.length,
            availableCount,
            isBoss: screen === "boss_intro"
          };
      setCue((current) =>
        current.mode === nextCue.mode
          && current.choiceCount === nextCue.choiceCount
          && current.availableCount === nextCue.availableCount
          && current.isBoss === nextCue.isBoss
          ? current
          : nextCue
      );
    };

    const onChoiceClick = (event: Event) => {
      const target = event.target instanceof Element ? event.target.closest<HTMLButtonElement>("button.choice-card") : null;
      if (!target || target.disabled || !content.contains(target)) return;
      const observedLabel = target.querySelector("strong")?.textContent?.trim() ?? "선택";
      setFeedbackLabel(observedLabel);
      if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = window.setTimeout(() => {
        feedbackTimerRef.current = null;
        setFeedbackLabel(null);
      }, 1800);
    };

    inspect();
    const observer = new MutationObserver(inspect);
    observer.observe(content, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["class", "disabled", "data-screen"]
    });
    content.addEventListener("click", onChoiceClick, true);
    return () => {
      observer.disconnect();
      content.removeEventListener("click", onChoiceClick, true);
    };
  }, [contentRef, enabled]);

  useEffect(() => () => {
    if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
  }, []);

  const scrollToObservedState = () => {
    const content = contentRef.current;
    if (!content) return;
    const target = feedbackLabel
      ? content.querySelector<HTMLElement>(".choice-receipt, .result-hook-card, .decision-ledger, .choice-list")
      : content.querySelector<HTMLElement>(".choice-list");
    if (!target) return;
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
    target.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "center" });
    const firstAvailable = target.matches(".choice-list")
      ? target.querySelector<HTMLButtonElement>("button.choice-card:not(:disabled)")
      : null;
    if (firstAvailable) window.setTimeout(() => firstAvailable.focus({ preventScroll: true }), 0);
  };

  return { cue, feedbackLabel, scrollToObservedState };
}

function useSafeAreaInsets(): TossSafeAreaValue | null {
  const [safeArea, setSafeArea] = useState<TossSafeAreaValue | null>(null);

  useEffect(() => {
    const api = tossSdk.SafeAreaInsets;
    if (!api) return;

    try {
      setSafeArea(normalizeSafeArea(api.get()));
    } catch {
      setSafeArea(null);
    }

    try {
      return api.subscribe({
        onEvent: (value) => setSafeArea(normalizeSafeArea(value))
      });
    } catch {
      return;
    }
  }, []);

  return safeArea;
}

function useSurfaceState(partId: TossPartId | null): TossSurfaceStateDetail | null {
  const [surface, setSurface] = useState<TossSurfaceStateDetail | null>(null);

  useEffect(() => {
    if (partId === null) {
      setSurface(null);
      return;
    }

    const onSurfaceState = (event: Event) => {
      const detail = (event as CustomEvent<unknown>).detail;
      setSurface(isTossSurfaceStateDetail(detail) && detail.part_id === partId ? detail : null);
    };
    window.addEventListener(TOSS_SURFACE_EVENT_NAME, onSurfaceState);
    return () => window.removeEventListener(TOSS_SURFACE_EVENT_NAME, onSurfaceState);
  }, [partId]);

  return surface;
}

function useNativeBack(onNativeBack: (() => void) | undefined): void {
  const handlerRef = useRef(onNativeBack);
  handlerRef.current = onNativeBack;

  useEffect(() => {
    if (!handlerRef.current || !tossSdk.graniteEvent?.addEventListener) return;
    try {
      return tossSdk.graniteEvent.addEventListener("backEvent", {
        onEvent: () => handlerRef.current?.(),
        onError: () => undefined
      });
    } catch {
      return;
    }
  }, []);
}

function useLifecycleSaveSync(partId: TossPartId | null): void {
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        flushCampaignSaveV2("visibility_hidden", partId);
      }
    };
    const onPageHide = () => flushCampaignSaveV2("pagehide", partId);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [partId]);
}

function useBottomBanner(
  eligible: boolean,
  partId: TossPartId | null,
  checkpointId: string | null
): { state: TossBannerState; targetRef: RefObject<HTMLDivElement> } {
  const targetRef = useRef<HTMLDivElement>(null);
  const checkpointRef = useRef(checkpointId);
  checkpointRef.current = checkpointId;
  const config = useMemo(
    () =>
      resolveTossAdConfig(
        import.meta.env.VITE_TOSS_AD_MODE,
        import.meta.env.VITE_TOSS_BANNER_AD_GROUP_ID
      ),
    []
  );
  const [state, setState] = useState<TossBannerState>(config.enabled ? "idle" : "unsupported");

  useEffect(() => {
    const ads = tossSdk.TossAds;
    if (!config.enabled || !config.adGroupId || !ads || !isTossBannerSupported()) {
      setState("unsupported");
      recordTossAdDiagnostic("unsupported", config.error ?? "capability_unavailable", partId, checkpointRef.current);
      return;
    }
    if (!eligible || !targetRef.current) {
      setState("idle");
      return;
    }

    let active = true;
    let destroyed = false;
    let attachment: { destroy: () => void } | null = null;
    const destroy = () => {
      if (destroyed) return;
      destroyed = true;
      try {
        attachment?.destroy();
      } catch {
        // Cleanup is fail-closed; a native destroy error must not affect the game.
      }
    };
    const collapse = (next: "no_fill" | "failed", event: string) => {
      destroy();
      if (!active) return;
      setState(next);
      recordTossAdDiagnostic(next, event, partId, checkpointRef.current);
    };

    setState("initializing");
    recordTossAdDiagnostic("initializing", "initialize_requested", partId, checkpointRef.current);
    void documentTossAdsInitialization.ensure(ads).then((ready) => {
      if (!active) return;
      if (!ready || !targetRef.current) {
        collapse("failed", "initialize_failed");
        return;
      }

      setState("ready");
      recordTossAdDiagnostic("ready", "initialize_succeeded", partId, checkpointRef.current);
      try {
        const nextAttachment = ads.attachBanner(config.adGroupId!, targetRef.current, {
          theme: "dark",
          tone: "blackAndWhite",
          variant: "expanded",
          callbacks: {
            onAdRendered: () => {
              if (!active) return;
              setState("attached");
              recordTossAdDiagnostic("attached", "rendered", partId, checkpointRef.current);
            },
            onAdViewable: () => {
              if (active) recordTossAdDiagnostic("attached", "viewable", partId, checkpointRef.current);
            },
            onAdImpression: () => {
              if (active) recordTossAdDiagnostic("attached", "impression", partId, checkpointRef.current);
            },
            onAdClicked: () => {
              if (!active) return;
              flushCampaignSaveV2("ad_click", partId);
              recordTossAdDiagnostic("attached", "clicked", partId, checkpointRef.current);
            },
            onNoFill: () => collapse("no_fill", "no_fill"),
            onAdFailedToRender: () => collapse("failed", "render_failed")
          }
        });
        attachment = nextAttachment;
        if (destroyed || !active) {
          try {
            nextAttachment.destroy();
          } catch {
            // A synchronous no-fill/render failure already collapsed the rail.
          }
          return;
        }
        recordTossAdDiagnostic("ready", "attach_registered", partId, checkpointRef.current);
      } catch {
        collapse("failed", "attach_failed");
      }
    });

    return () => {
      active = false;
      destroy();
    };
  }, [config, eligible, partId]);

  return { state, targetRef };
}

export function TossPageFrame({
  kind,
  partId,
  header,
  children,
  catalogAdEligible = false,
  forceAdIneligible = false,
  onNativeBack
}: TossPageFrameProps) {
  const normalizedPartId = kind === "part" ? partId ?? null : null;
  const safeArea = useSafeAreaInsets();
  const surface = useSurfaceState(normalizedPartId);
  const surfaceEligible =
    kind === "catalog"
      ? catalogAdEligible
      : isSurfaceAdEligible(surface, normalizedPartId);
  const eligible = surfaceEligible && !forceAdIneligible;
  const checkpointId = surface?.checkpoint_id ?? (kind === "catalog" ? "catalog" : null);
  const { state: adState, targetRef } = useBottomBanner(eligible, normalizedPartId, checkpointId);
  const railVisible = eligible && isBannerRailVisible(adState);
  const contentRef = useRef<HTMLDivElement>(null);
  const { cue, feedbackLabel, scrollToObservedState } = useTossDecisionCue(contentRef, kind === "part");
  const decisionCueVisible = cue.mode !== "hidden" || feedbackLabel !== null;
  const decisionCueStatus = feedbackLabel
    ? `선택 입력 · ${feedbackLabel}`
    : cue.mode === "revealing"
      ? `장면 전개 중 · 선택 ${cue.choiceCount}개 대기`
      : cue.mode === "blocked"
        ? `조건 확인 필요 · 선택 ${cue.choiceCount}개 잠김`
        : cue.isBoss
          ? `결전 판정 · ${cue.availableCount}개 선택 가능`
          : `결정 시점 · ${cue.availableCount}개 선택 가능`;
  const decisionCueDetail = feedbackLabel
    ? "다음 장면의 직전 선택 영수증에서 실제 결과를 확인합니다."
    : cue.mode === "ready"
      ? "이득·대가·위험을 비교한 뒤 선택하세요."
      : "현재 장면과 조건이 바뀌면 실제 선택 상태도 즉시 갱신됩니다.";

  useNativeBack(onNativeBack);
  useLifecycleSaveSync(normalizedPartId);

  const style = {
    ...(safeArea
      ? {
          "--toss-safe-top": `${safeArea.top}px`,
          "--toss-safe-right": `${safeArea.right}px`,
          "--toss-safe-bottom": `${safeArea.bottom}px`,
          "--toss-safe-left": `${safeArea.left}px`
        }
      : {}),
    "--toss-decision-rail-height": decisionCueVisible ? "60px" : "0px",
    "--toss-ad-rail-height": railVisible ? "96px" : "0px"
  } as CSSProperties;

  return (
    <div
      className={`toss-page-frame toss-page-frame--${kind}`}
      data-toss-page-kind={kind}
      data-toss-part-id={normalizedPartId ?? undefined}
      data-toss-ad-state={adState}
      data-toss-ad-eligible={eligible ? "true" : "false"}
      style={style}
    >
      <div className="toss-safe-top" aria-hidden="true" />
      <header className="toss-page-header">{header}</header>
      <div ref={contentRef} className={`toss-page-content toss-page-content--${kind}`}>{children}</div>
      <section
        className="toss-decision-rail"
        data-toss-decision-visible={decisionCueVisible ? "true" : "false"}
        data-toss-decision-mode={feedbackLabel ? "feedback" : cue.mode}
        aria-hidden={decisionCueVisible ? undefined : true}
        aria-label="선택 상태"
      >
        <div className="toss-decision-copy">
          <strong aria-live="polite">{decisionCueStatus}</strong>
          <span>{decisionCueDetail}</span>
        </div>
        <button type="button" className="toss-decision-button" onClick={scrollToObservedState}>
          {feedbackLabel ? "결과 보기" : "선택 위치 보기"}
        </button>
      </section>
      <aside
        className="toss-ad-rail"
        data-toss-ad-visible={railVisible ? "true" : "false"}
        aria-hidden={railVisible ? undefined : true}
        aria-label="광고"
      >
        <div ref={targetRef} className="toss-ad-slot" />
      </aside>
      <div className="toss-safe-bottom" aria-hidden="true" />
    </div>
  );
}
