import * as AppsInToss from "@apps-in-toss/web-framework";
import { TOSS_AD_MIN_VERSION } from "./tossContracts";

export interface TossSafeAreaValue {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface TossBannerEventPayload {
  slotId: string;
  adGroupId: string;
  adMetadata: Record<string, unknown>;
}

export interface TossBannerErrorPayload extends TossBannerEventPayload {
  error: {
    code: number;
    message: string;
    domain?: string;
    mediationId?: string;
  };
}

export interface TossBannerCallbacks {
  onAdRendered?: (payload: TossBannerEventPayload) => void;
  onAdViewable?: (payload: TossBannerEventPayload) => void;
  onAdClicked?: (payload: TossBannerEventPayload) => void;
  onAdImpression?: (payload: TossBannerEventPayload) => void;
  onAdFailedToRender?: (payload: TossBannerErrorPayload) => void;
  onNoFill?: (payload: TossBannerEventPayload) => void;
}

export interface TossAdsBridge {
  initialize: ((options: {
    callbacks?: {
      onInitialized?: () => void;
      onInitializationFailed?: (error: Error) => void;
    };
  }) => void) & { isSupported: () => boolean };
  attachBanner: ((
    adGroupId: string,
    target: string | HTMLElement,
    options?: {
      theme?: "auto" | "light" | "dark";
      tone?: "blackAndWhite" | "grey";
      variant?: "card" | "expanded";
      callbacks?: TossBannerCallbacks;
    }
  ) => { destroy: () => void }) & { isSupported: () => boolean };
}

export interface TossSdkBridge {
  closeView?: () => Promise<void>;
  SafeAreaInsets?: {
    get: () => TossSafeAreaValue;
    subscribe: (options: { onEvent: (value: TossSafeAreaValue) => void }) => () => void;
  };
  TossAds?: TossAdsBridge;
  isMinVersionSupported?: (versions: {
    android: `${number}.${number}.${number}` | "always" | "never";
    ios: `${number}.${number}.${number}` | "always" | "never";
  }) => boolean;
  graniteEvent?: {
    addEventListener: (
      event: "backEvent",
      options: { onEvent: () => void; onError?: (error: Error) => void }
    ) => () => void;
  };
}

export const tossSdk = AppsInToss as unknown as TossSdkBridge;

export async function closeTossView(sdk: TossSdkBridge = tossSdk): Promise<void> {
  if (typeof sdk.closeView === "function") {
    try {
      await sdk.closeView();
      return;
    } catch {
      // The browser history fallback keeps local development usable when no native host exists.
    }
  }
  window.history.back();
}

export function clampSafeArea(value: unknown): number {
  const parsed = typeof value === "number" && Number.isFinite(value) ? value : 0;
  return Math.min(96, Math.max(0, parsed));
}

export function normalizeSafeArea(value: Partial<TossSafeAreaValue> | null | undefined): TossSafeAreaValue {
  return {
    top: clampSafeArea(value?.top),
    right: clampSafeArea(value?.right),
    bottom: clampSafeArea(value?.bottom),
    left: clampSafeArea(value?.left)
  };
}

export function isTossBannerSupported(sdk: TossSdkBridge = tossSdk): boolean {
  try {
    return Boolean(
      sdk.TossAds &&
        sdk.isMinVersionSupported?.({
          android: TOSS_AD_MIN_VERSION,
          ios: TOSS_AD_MIN_VERSION
        }) === true &&
        sdk.TossAds.initialize.isSupported() === true &&
        sdk.TossAds.attachBanner.isSupported() === true
    );
  } catch {
    return false;
  }
}

export type TossAdsInitialization = {
  ensure: (ads: TossAdsBridge) => Promise<boolean>;
  getState: () => "idle" | "initializing" | "ready" | "failed";
};

export function createTossAdsInitialization(timeoutMs = 8_000): TossAdsInitialization {
  let state: "idle" | "initializing" | "ready" | "failed" = "idle";
  let pending: Promise<boolean> | null = null;

  return {
    getState: () => state,
    ensure(ads) {
      if (state === "ready") return Promise.resolve(true);
      if (state === "failed") return Promise.resolve(false);
      if (pending) return pending;

      state = "initializing";
      pending = new Promise<boolean>((resolve) => {
        let settled = false;
        const finish = (ready: boolean) => {
          if (settled) return;
          settled = true;
          globalThis.clearTimeout(timer);
          state = ready ? "ready" : "failed";
          resolve(ready);
        };
        const timer = globalThis.setTimeout(() => finish(false), timeoutMs);

        try {
          ads.initialize({
            callbacks: {
              onInitialized: () => finish(true),
              onInitializationFailed: () => finish(false)
            }
          });
        } catch {
          finish(false);
        }
      });
      return pending;
    }
  };
}

export const documentTossAdsInitialization = createTossAdsInitialization();
