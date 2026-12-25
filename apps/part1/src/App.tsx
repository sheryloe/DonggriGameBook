import React, { useEffect, useRef, useState } from "react";
import { getPlayerSettings, setSettingsPanelOpen, subscribePlayerSettings, updatePlayerSettings, type PlayerSettings } from "./utils/playerSettings";
import { OnboardingOverlay, hasSeenOnboarding } from "./components/OnboardingOverlay";
import { AxisShiftToast } from "./components/AxisShiftToast";
import { AutosaveBadge } from "./components/AutosaveBadge";
import { createPortal } from "react-dom";
import { useHudDockSlot } from "./components/AutosaveBadge";
import { SfxDirector } from "./components/SfxDirector";
import { hardResetPart1Run, PART1_CONTENT_REVISION, PART1_SAVE_KEY, useGameStore } from "./store/gameStore";
import { chapterLabel } from "./utils/koreanLabels";
import { markRunStarted, startActiveClock, writeRouteGoal } from "./utils/runClock";
import { exportPart1SaveText, getPart1LastSaveFailed, getPart1SaveState, importPart1SaveFile, markPart1SaveOwnedByOtherTab, part1SaveFileProblem, part1SaveSameProgress, type Part1SaveStateDetail } from "./store/part1SafeStorage";
import { contentLoader, isPart1StaleReleaseDetail, type GameContentBundle } from "./loaders/contentLoader";
import { part1RuntimeClosureRecoveryMessage } from "./loaders/runtimeClosure";
import runtimeClosure from "./content/runtimeClosure.json";
import type { Part1ResourceKind, Part1ResourceStateDetail } from "./loaders/runtimeLoadPolicy";
import { eventRunner } from "./engine/eventRunner";
import { HUD } from "./components/HUD";
import { InventoryModal } from "./components/InventoryModal";
import { StatsModal } from "./components/StatsModal";
import { AmbientFX, Part1AtmosphereReadout } from "./components/AmbientFX";
import { ErrorBoundary, ScreenChunkLoadError } from "./components/ErrorBoundary";
import { ManualCaptureOverlay } from "./components/ManualCaptureOverlay";
import {
  getAudioMix,
  installPart1AudioLifecycleHandlers,
  isAudioResumeRequired,
  resumeAudioAfterUserGesture,
  clearPlayerSilence,
  setAudioMix,
  stopStoryBgm,
  unlockAudio,
  type AudioChannel,
  type AudioMix,
} from "./utils/audio";
import { PrologueScreen } from "./screens/PrologueScreen";
import { LastChoiceReceiptPanel } from "./components/LastChoiceReceiptPanel";
import { CombatRewardReceiptPanel } from "./components/CombatRewardReceiptPanel";
import "./index.css";

// r207 (closeout A1): the eight screens are separate chunks. A chunk that had not been fetched yet when the connection dropped (the first fight, three taps after the first map)
// threw into the 「작전 오류」 screen. Three things now stand in front of that: the chunks are fetched ahead once the title is up and the browser is idle (prefetchScreenChunksWhenIdle),
// a failed fetch is asked for again twice, and what still fails becomes a ScreenChunkLoadError — the boundary shows a connection notice with 「다시 받기」 instead of the crash screen.
const SCREEN_CHUNK_RETRY_DELAYS_MS = [0, 400, 1200];
/** r209: how long a screen's own attempt waits for that screen's prefetch that is still running (its stylesheet may be mid-flight). */
const SCREEN_CHUNK_PREFETCH_WAIT_MS = 12000;
const screenChunkPrefetchers: Array<() => Promise<unknown>> = [];

/** Vite asks for a chunk's stylesheet once per page. A <link> whose fetch failed stays in <head>, so the next attempt would skip it and bring the screen up unstyled
 *  (measured on the r207 preview with the fight's stylesheet blocked: four cards with 1px borders). Chromium still hangs an empty sheet on such a link, so `link.sheet`
 *  cannot tell; the failure is marked from the link's own error event (it does not bubble, hence the capture phase). */
if (typeof document !== "undefined") {
  document.addEventListener("error", (event) => {
    if (event.target instanceof HTMLLinkElement && event.target.rel === "stylesheet") event.target.dataset.part1StylesheetFailed = "true";
  }, true);
}
function refetchStylesheet(link: HTMLLinkElement): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const fresh = link.cloneNode() as HTMLLinkElement;
    delete fresh.dataset.part1StylesheetFailed;
    fresh.addEventListener("load", () => { link.remove(); resolve(); });
    fresh.addEventListener("error", () => { fresh.remove(); reject(new Error("part1_screen_chunk_stylesheet")); });
    link.after(fresh);
  });
}
/** Vite's preload helper names the stylesheet it could not fetch (「Unable to preload CSS for /assets/…css」). */
function failedStylesheetHref(error: unknown): string | null {
  return /Unable to preload CSS for (\S+)/u.exec(error instanceof Error ? error.message : "")?.[1] ?? null;
}

/** The address of the module a failed import() names in its message (Chromium, Firefox); null when the message carries none (WebKit) or it is not ours. */
function failedChunkUrl(error: unknown): string | null {
  const found = /https?:\/\/[^\s'")]+/u.exec(error instanceof Error ? error.message : "")?.[0]?.replace(/[?&]retry=\d+$/u, "");
  try {
    return found && new URL(found).origin === window.location.origin ? found : null;
  } catch {
    return null;
  }
}

/** After a new release the old chunk names are gone and Pages answers them with index.html (200 text/html): asking again cannot work, only a reload brings the new names.
 *  The same holds when the server answers but one press of 「다시 받기」 has already failed. Offline, nothing answers and this is false, so the notice keeps 「다시 받기」. */
async function screenChunkNeedsReload(chunkUrl: string | null, manualRetries: number): Promise<boolean> {
  try {
    if (chunkUrl) {
      const response = await fetch(chunkUrl, { cache: "no-store" });
      return response.ok && ((response.headers.get("content-type") ?? "").includes("text/html") || manualRetries >= 1);
    }
    const entry = document.querySelector<HTMLScriptElement>('script[type="module"][src]')?.getAttribute("src");
    const response = await fetch(window.location.pathname, { cache: "no-store" });
    return response.ok && (Boolean(entry && !(await response.text()).includes(entry)) || manualRetries >= 1);
  } catch {
    return false;
  }
}

// r242 (r241 report ⑤-ㄴ): a tab that was open when a new release went live still runs the old bundle. The first screen it had not fetched yet asks for a chunk name that is gone, Pages answers it with index.html,
// and the player met the 「다음 화면을 받지 못했습니다」 notice with a 「새로 열기」 button. That one case (the server answers, with HTML or with an index that no longer names this page's entry script) now reloads the page
// by itself, once: the entry script this page runs is written to sessionStorage first, and a page that finds its own entry there does not reload again (a reload that brought the same old index back, a broken release)
// and falls back to the notice. Nothing reloads when the last save failed (the notice warns about that instead), when the connection is down (the check cannot reach the server) or when sessionStorage is closed.
const STALE_BUNDLE_RELOAD_KEY = "donggri-part1-stale-bundle-reload-v1";
const STALE_BUNDLE_REOPENED_KEY = "donggri-part1-stale-bundle-reopened-v1";
/** True on the one page load that follows such a reload: the resume gate says why the title came back. */
const reopenedForNewRelease = (() => {
  try {
    if (typeof window === "undefined" || window.sessionStorage.getItem(STALE_BUNDLE_REOPENED_KEY) !== "1") return false;
    window.sessionStorage.removeItem(STALE_BUNDLE_REOPENED_KEY);
    return true;
  } catch {
    return false;
  }
})();
let staleBundleCheck: Promise<boolean> | null = null;
/** Resolves true when the page is on its way to a reload (the caller then keeps its 「장면을 준비하고 있습니다」 line up instead of raising the notice). */
function reloadOnceForNewRelease(error: unknown, knownChunkUrl: string | null = null): Promise<boolean> {
  staleBundleCheck ??= (async () => {
    if (!(await screenChunkNeedsReload(failedChunkUrl(error) ?? knownChunkUrl, 0)) || getPart1LastSaveFailed()) return false;
    const entry = document.querySelector<HTMLScriptElement>('script[type="module"][src]')?.getAttribute("src") ?? "";
    try {
      if (window.sessionStorage.getItem(STALE_BUNDLE_RELOAD_KEY) === entry) return false;
      window.sessionStorage.setItem(STALE_BUNDLE_RELOAD_KEY, entry);
      window.sessionStorage.setItem(STALE_BUNDLE_REOPENED_KEY, "1");
    } catch {
      return false;
    }
    window.location.reload();
    return true;
  })().then((reloading) => {
    if (!reloading) staleBundleCheck = null;
    return reloading;
  });
  return staleBundleCheck;
}
// Vite's build wraps every import() and raises this event when the chunk or one of its stylesheets cannot be fetched. The error still reaches lazyScreen below (the event is not cancelled); this only starts the check sooner
// and covers an import() that is not a screen.
if (typeof window !== "undefined") {
  window.addEventListener("vite:preloadError", (event) => { void reloadOnceForNewRelease((event as Event & { payload?: unknown }).payload); });
}

function lazyScreen<M>(load: () => Promise<M>, pick: (module: M) => React.ComponentType | undefined): React.FC {
  let manualRetries = 0;
  // Measured in Chromium (r207 probe, one request for four import() calls): a module whose fetch failed stays failed for the life of the page, so importing the same address again
  // never reaches the network. Once an address has failed, the chunk is imported from that address with a retry mark, which the browser fetches as a new module.
  let failedUrl: string | null = null;
  // The stylesheets this screen's own attempts could not fetch. Only these hold the screen back; another screen's failed stylesheet is asked for again in passing
  // and never blocks this one (the first version of this refetched every failed link first, and a blocked fight stylesheet stopped the briefing).
  const failedStylesheets = new Set<string>();
  // r209 (Codex review, reproduced on the r208 build with the stylesheet held in flight and its script failing): the idle prefetch had put this screen's <link> in <head> and was still waiting for it.
  // The screen's own attempt found the link already there, did not wait for it, recovered the script on a retry and showed the screen with no stylesheet (background-size auto, and it stayed that way
  // once the link failed). The attempt now waits for the running prefetch first; whatever that prefetch learned (failed stylesheet, failed script address) is then handled by the code below.
  let prefetching: Promise<void> | null = null;
  const remember = (error: unknown) => {
    failedUrl = failedChunkUrl(error) ?? failedUrl;
    const href = failedStylesheetHref(error);
    if (href) failedStylesheets.add(href);
  };
  let Lazy: React.LazyExoticComponent<React.ComponentType>;
  const loadOnce = async () => {
    if (prefetching) await Promise.race([prefetching, new Promise<void>((resolve) => window.setTimeout(resolve, SCREEN_CHUNK_PREFETCH_WAIT_MS))]);
    const failedLinks = Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"][data-part1-stylesheet-failed]'));
    const mine = failedLinks.filter((link) => failedStylesheets.has(link.getAttribute("href") ?? ""));
    for (const link of failedLinks) if (!mine.includes(link)) void refetchStylesheet(link).catch(() => undefined);
    await Promise.all(mine.map(refetchStylesheet));
    failedStylesheets.clear();
    const module = failedUrl
      ? await import(/* @vite-ignore */ `${failedUrl}${failedUrl.includes("?") ? "&" : "?"}retry=${Date.now()}`) as M
      : await load();
    const Screen = pick(module);
    if (!Screen) throw new Error("part1_screen_chunk_export_missing");
    return { default: Screen };
  };
  const loadWithRetry = async () => {
    for (const delay of SCREEN_CHUNK_RETRY_DELAYS_MS) {
      if (delay > 0) await new Promise((resolve) => window.setTimeout(resolve, delay));
      try {
        const loaded = await loadOnce();
        manualRetries = 0;
        return loaded;
      } catch (error) {
        remember(error);
        // r242: an old tab after a new release reloads here by itself (once); the promise is left pending so the 「장면을 준비하고 있습니다」 line stays until the page goes.
        if (delay === 0 && await reloadOnceForNewRelease(error, failedUrl)) return new Promise<never>(() => undefined);
      }
    }
    if (await reloadOnceForNewRelease(null, failedUrl)) return new Promise<never>(() => undefined);
    const needsReload = await screenChunkNeedsReload(failedUrl, manualRetries);
    throw new ScreenChunkLoadError(needsReload, () => { manualRetries += 1; Lazy = React.lazy(loadWithRetry); });
  };
  Lazy = React.lazy(loadWithRetry);
  // A failed prefetch is silent, but it remembers what failed so the screen's own attempt goes straight to a fresh fetch.
  screenChunkPrefetchers.push(() => {
    const running = load().then(() => undefined, remember).then(() => { if (prefetching === running) prefetching = null; });
    prefetching = running;
    return running;
  });
  return () => <Lazy />;
}

/** One quiet pass over the screen chunks after the title is up. */
function prefetchScreenChunksWhenIdle(): () => void {
  let cancelled = false;
  const run = async () => {
    for (const prefetch of screenChunkPrefetchers) {
      if (cancelled) return;
      await prefetch();
    }
  };
  if (typeof window.requestIdleCallback === "function") {
    const handle = window.requestIdleCallback(() => { void run(); }, { timeout: 4000 });
    return () => { cancelled = true; window.cancelIdleCallback(handle); };
  }
  const timer = window.setTimeout(() => { void run(); }, 1500);
  return () => { cancelled = true; window.clearTimeout(timer); };
}

const BriefingScreen = lazyScreen(() => import("./screens/BriefingScreen"), (module) => module.BriefingScreen);
const ChapterMapScreen = lazyScreen(() => import("./screens/ChapterMapScreen"), (module) => module.ChapterMapScreen);
const EventScreen = lazyScreen(() => import("./screens/EventScreen"), (module) => module.EventScreen);
const BattleScreen = lazyScreen(() => import("./screens/BattleScreen"), (module) => module.BattleScreen);
const ResultScreen = lazyScreen(() => import("./screens/ResultScreen"), (module) => module.ResultScreen);
const FailureScreen = lazyScreen(() => import("./screens/FailureScreen"), (module) => module.FailureScreen);
const SafehouseScreen = lazyScreen(() => import("./screens/SafehouseScreen"), (module) => module.SafehouseScreen);
const DeadlineConsequenceScreen = lazyScreen(() => import("./screens/DeadlineConsequenceScreen"), (module) => module.DeadlineConsequenceScreen);

const RESUME_GATE_SCREENS = new Set([
  "BRIEFING",
  "CHAPTER_MAP",
  "EVENT",
  "BATTLE",
  "SAFEHOUSE",
  "DEADLINE_CONSEQUENCE",
]);
const ACTIVE_RUN_SCREENS = new Set([...RESUME_GATE_SCREENS]);

function shouldGateHydratedSession(
  screenId: string | null | undefined,
  prologueSeen: boolean,
): boolean {
  return prologueSeen && RESUME_GATE_SCREENS.has(String(screenId ?? ""));
}

function isActiveRunScreen(screenId: string | null | undefined): boolean {
  return ACTIVE_RUN_SCREENS.has(String(screenId ?? ""));
}

function pushPart1BackGuard(): void {
  if (typeof window === "undefined") return;
  window.history.pushState(
    { ...(window.history.state ?? {}), part1BackGuard: true },
    "",
    window.location.href,
  );
}

type ScreenContentProps = {
  children: React.ReactNode;
  focusEnabled: boolean;
  screenId: string | null;
  chapterId: string | null;
  eventId: string | null;
  nodeId: string | null;
  inert: boolean;
};

// This effect commits with the screen, after a lazy module has resolved.
const ScreenContent: React.FC<ScreenContentProps> = ({ children, focusEnabled, screenId, chapterId, eventId, nodeId, inert }) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!focusEnabled) return;
    const timer = window.setTimeout(() => {
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      const heading = hostRef.current?.querySelector<HTMLElement>("h1, h2, h3, h4, h5, h6");
      if (!heading) return;
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [focusEnabled, screenId, chapterId, eventId, nodeId]);
  // React 18 has no typed `inert`; the plain attribute is written with the element, so a screen that mounts while the settings dialog is open is inert too.
  return <div ref={hostRef} id="part1-main" className="screen-content-host" {...(inert ? { inert: "" } : {})}>{children}</div>;
};
type AppProps = { initialContentLoad?: Promise<GameContentBundle> };

// Gamer review 62: a control fixed over the prose is in the way exactly while the player is reading. Hide it on the way
// down, bring it back the moment they scroll up or stop.
function useScrollAwayBar(pinned: boolean): boolean {
  const [away, setAway] = useState(false);
  useEffect(() => {
    if (pinned) { setAway(false); return; }
    // The page scrolls its body element, whose scroll events never reach window by bubbling — listen in the capture phase.
    const position = () => window.scrollY || document.body.scrollTop || document.documentElement.scrollTop || 0;
    let last = position();
    let idle = 0;
    const onScroll = () => {
      const current = position();
      if (current > last + 12 && current > 140) setAway(true);
      else if (current < last - 12 || current <= 140) setAway(false);
      last = current;
      window.clearTimeout(idle);
      idle = window.setTimeout(() => setAway(false), 1200);
    };
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });
    return () => { window.removeEventListener("scroll", onScroll, { capture: true }); window.clearTimeout(idle); };
  }, [pinned]);
  return away;
}
const RESUME_SCREEN_LABELS: Record<string, string> = { PROLOGUE: "프롤로그", BRIEFING: "브리핑", CHAPTER_MAP: "지도", EVENT: "사건", BATTLE: "교전", SAFEHOUSE: "은신처", DEADLINE_CONSEQUENCE: "기한 결과", RESULT: "장 결과", FAILURE: "기록 중단" };

function interruptedFightDestination(store: ReturnType<typeof useGameStore.getState>) {
  const { interruptedFightEventId, interruptedFightProgress: snapshot } = store;
  if (!interruptedFightEventId || store.currentScreenId !== "CHAPTER_MAP" || store.battleState?.active) return null;
  const event = contentLoader.getChapter(store.currentChapterId ?? "")?.events.find((entry) => entry.event_id === interruptedFightEventId);
  if (!event || !(event.combat || event.event_type === "BATTLE" || event.event_type === "boss")) return null;
  if (!event.repeatable && store.completedEvents.includes(event.event_id)) return null;

  const encounterId = event.combat?.encounter_table_id ?? "default_enemy";
  const canRestore = snapshot && snapshot.sourceEventId === event.event_id && snapshot.enemyGroupId === encounterId &&
    (!snapshot.pendingChoiceId || event.choices?.some((choice) => choice.choice_id === snapshot.pendingChoiceId));
  return { event, canRestore, screen: canRestore || !event.choices?.length ? "BATTLE" : "EVENT" };
}

// r216 (gap #25): the settings panel's 「만든 것 · 버전」. The release number is the one hand-kept value here; the content and media ids come from the build's own runtimeClosure.json,
// and the credit sentences are read from the same public/media-rights.json the footer notice and /service-info.html are built from (nothing is retyped, so it cannot drift from it).
const PART1_RELEASE_LABEL = "r298";
interface MediaRightsFile { declarations?: { art?: string; tts?: string; bgm_sfx?: string }; counts?: Record<string, number>; release_boundary?: string }
function shortClosureId(value: string): string {
  const parts = String(value ?? "").split("-");
  return parts.length >= 3 ? `${parts[0]}-${parts[1].slice(0, 8)}-${parts[2].slice(0, 8)}` : String(value ?? "");
}
const SettingsCredits: React.FC = () => {
  const [rights, setRights] = useState<MediaRightsFile | "failed" | null>(null);
  const loadRights = () => {
    if (rights && rights !== "failed") return;
    fetch("/media-rights.json", { cache: "no-cache" })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error("media-rights"))))
      .then((json: MediaRightsFile) => setRights(json))
      .catch(() => setRights("failed"));
  };
  const declarations = rights && rights !== "failed" ? rights.declarations : undefined;
  return (
    <details className="settings-credits" data-part1-credits="true" onToggle={(event) => { if ((event.currentTarget as HTMLDetailsElement).open) loadRights(); }}>
      <summary role="button">서비스 정보 · 화면 버전 {PART1_RELEASE_LABEL}</summary>
      <div className="settings-credits__body">
        <p data-part1-version="true">릴리스 {PART1_RELEASE_LABEL} · 콘텐츠 {shortClosureId(runtimeClosure.content_version)}</p>
        <p>글꼴: 글꼴 파일을 내려받지 않고 기기에 설치된 시스템 글꼴을 씁니다.</p>
        {declarations ? (
          <>
            <p>그림: {declarations.art}</p>
            <p>음성: {declarations.tts}</p>
            <p>배경음악·효과음: {declarations.bgm_sfx}</p>
            {rights && rights !== "failed" && rights.release_boundary ? <p>{rights.release_boundary}</p> : null}
          </>
        ) : rights === "failed" ? <p role="status">권리 목록을 불러오지 못했습니다. 아래 「미디어 권리 선언」 링크로 직접 볼 수 있습니다.</p> : <p role="status">권리 목록을 불러오는 중입니다.</p>}
        <p className="settings-credits__links"><a href="/service-info.html" target="_blank" rel="noopener">서비스 정보</a> · <a href="/media-rights.json" target="_blank" rel="noopener">미디어 권리 선언</a> · <a href="/third-party-notices.json" target="_blank" rel="noopener">제3자 소프트웨어</a></p>
      </div>
    </details>
  );
};

// r219 (rubric 40): the saved record as a file, and back. The export is the stored text unchanged; the import goes through the save's own checks and keeps the record in use as the recovery copy.
const SettingsSaveTransfer: React.FC = () => {
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const exportSave = () => {
    const raw = exportPart1SaveText(window.localStorage, PART1_SAVE_KEY);
    if (!raw) { setNotice("내보낼 저장 기록이 아직 없습니다."); return; }
    const url = URL.createObjectURL(new Blob([raw], { type: "application/json" }));
    const link = document.createElement("a");
    const stamp = new Date().toISOString().slice(0, 10).replace(/-/gu, "");
    link.href = url;
    link.download = `donggrol-p1-save-${stamp}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    setNotice("저장 파일을 내려받았습니다. 다른 기기나 브라우저에서 「저장 가져오기」로 이어 할 수 있습니다.");
  };
  const pickFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    setPending(null);
    if (!file) return;
    try {
      const raw = await file.text();
      const problem = part1SaveFileProblem(raw);
      if (problem) { setNotice(problem); return; }
      setPending(raw);
      setNotice("이 파일로 지금 기록을 바꿀까요? 지금 기록은 복구용 사본으로 남습니다.");
    } catch {
      setNotice("파일을 읽지 못했습니다.");
    }
  };
  const applyImport = () => {
    if (!pending) return;
    const result = importPart1SaveFile(window.localStorage, PART1_SAVE_KEY, pending);
    // r270: the aimed path belongs to the record that was in use, not to the imported one.
    if (result.ok) { writeRouteGoal(null); window.location.reload(); return; }
    setPending(null);
    setNotice(result.reason);
  };
  return (
    <div className="settings-save-transfer" data-part1-save-transfer="true">
      <div className="settings-save-transfer__row">
        <button type="button" className="secondary-action tactical-frame" data-part1-save-export="true" onClick={exportSave}>저장 내보내기</button>
        <button type="button" className="secondary-action tactical-frame" data-part1-save-import="true" onClick={() => fileRef.current?.click()}>저장 가져오기</button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden data-part1-save-import-file="true" onChange={(event) => { void pickFile(event); }} />
      </div>
      {notice ? <p role="status" className="settings-save-transfer__note">{notice}</p> : null}
      {pending ? (
        <div className="settings-save-transfer__row">
          <button type="button" className="primary-action tactical-frame" data-part1-save-import-apply="true" onClick={applyImport}>이 기록으로 바꾸기</button>
          <button type="button" className="secondary-action tactical-frame" onClick={() => { setPending(null); setNotice(null); }}>취소</button>
        </div>
      ) : null}
    </div>
  );
};

const App: React.FC<AppProps> = ({ initialContentLoad }) => {
  const store = useGameStore();
  const {
    currentScreenId,
    currentChapterId,
    currentEventId,
    currentNodeId,
    stats,
    prologueSeen,
    day: resumeDay,
    timeBlock: resumeTimeBlock,
  } = store;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [audioWarning, setAudioWarning] = useState<string | null>(null);
  // r220: one line when a save from an older content revision named events this build no longer has.
  const [revisionNotice, setRevisionNotice] = useState<string | null>(null);
  const [resourceNotices, setResourceNotices] = useState<Partial<Record<Part1ResourceKind, Part1ResourceStateDetail>>>({});
  const [bootSaveNotice, setBootSaveNotice] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<Part1SaveStateDetail>(() => getPart1SaveState());
  /** r210 (N2): when the last save failed, the first press of 「새로 열기」 only warns (same two-step as the error screen's reload). */
  const [staleReloadArmed, setStaleReloadArmed] = useState(false);
  const [bootRetryNonce, setBootRetryNonce] = useState(0);
  const [audioMixerOpen, setAudioMixerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  useEffect(() => {
    if (!settingsOpen && !audioMixerOpen) return;
    const closePanel = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      event.stopPropagation();
      setSettingsOpen(false);
      setAudioMixerOpen(false);
      // r269: after the re-render, because the phone sheet hides the two buttons while it is open (chrome-polish.css) and a hidden button takes no focus.
      const back = settingsOpen ? "[data-part1-settings-toggle]" : "[data-part1-audio-mixer-toggle]";
      window.setTimeout(() => document.querySelector<HTMLButtonElement>(back)?.focus({ preventScroll: true }), 0);
    };
    document.addEventListener("keydown", closePanel, true);
    return () => document.removeEventListener("keydown", closePanel, true);
  }, [settingsOpen, audioMixerOpen]);
  // r268: the open panel takes the focus and gives it back to its button; a scene does not move on by itself behind it (utils/playerSettings.ts).
  const settingsCloseRef = useRef<HTMLButtonElement>(null);
  const closeSettings = () => {
    setSettingsOpen(false);
    window.setTimeout(() => document.querySelector<HTMLButtonElement>("[data-part1-settings-toggle]")?.focus({ preventScroll: true }), 0);
  };
  useEffect(() => {
    setSettingsPanelOpen(settingsOpen);
    if (settingsOpen) settingsCloseRef.current?.focus({ preventScroll: true });
    return () => setSettingsPanelOpen(false);
  }, [settingsOpen]);
  // r269 (Fable check M5): the panel is a dialog. While it is open the scene under it (#part1-main) is inert (ScreenContent), so a hidden choice card or battle card can not be reached or read out;
  // where the panel is a whole-screen sheet (the chrome-polish.css media query below) Tab and Shift+Tab stay inside it, as in the resume dialog. Closing gives the focus back to 「설정」.
  const settingsPanelRef = useRef<HTMLElement | null>(null);
  const handleSettingsKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key !== "Tab" || !window.matchMedia?.("(max-width: 640px), (max-height: 500px)").matches) return;
    // A link inside the closed 「서비스 정보 · 화면 버전」 fold still has a box but takes no focus, so a control in a closed <details> (other than its own summary) is not counted.
    const inClosedFold = (element: HTMLElement) => {
      const fold = element.closest("details:not([open])");
      return Boolean(fold) && !(element.tagName === "SUMMARY" && element.parentElement === fold);
    };
    const focusable = Array.from(settingsPanelRef.current?.querySelectorAll<HTMLElement>("button, [href], input, select, textarea, summary, [tabindex]:not([tabindex='-1'])") ?? [])
      .filter((element) => !element.hasAttribute("disabled") && element.tabIndex >= 0 && element.getClientRects().length > 0 && !inClosedFold(element));
    if (!focusable.length) { event.preventDefault(); settingsPanelRef.current?.focus(); return; }
    const first = focusable[0], last = focusable[focusable.length - 1];
    const inside = settingsPanelRef.current?.contains(document.activeElement) ?? false;
    if (event.shiftKey && (document.activeElement === first || !inside)) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && (document.activeElement === last || !inside)) { event.preventDefault(); first.focus(); }
  };
  // r290: only the scene host was inert, so the HUD, the skip link, the strips and the map's bar could still be reached and read behind the panel. Everything beside the panel's own branch is inert while it is open; a press outside closes it.
  useEffect(() => {
    if (!settingsOpen) return undefined;
    const panel = settingsPanelRef.current;
    if (!panel) return undefined;
    const quiet: Element[] = [];
    for (let node: Element | null = panel; node && node !== document.body; node = node.parentElement) {
      for (const sibling of Array.from(node.parentElement?.children ?? [])) {
        if (sibling === node || sibling.id === "part1-main" || sibling.hasAttribute("inert") || /^(SCRIPT|STYLE)$/u.test(sibling.tagName)) continue;
        sibling.setAttribute("inert", "");
        quiet.push(sibling);
      }
    }
    const outside = (event: MouseEvent) => { if (event.target instanceof Node && !panel.contains(event.target)) closeSettings(); };
    const armed = window.setTimeout(() => document.addEventListener("click", outside), 0);
    return () => { window.clearTimeout(armed); document.removeEventListener("click", outside); quiet.forEach((element) => element.removeAttribute("inert")); };
  }, [settingsOpen]);
  // r290: the volume panel stayed open over the next screen and covered the map's cards.
  useEffect(() => { setAudioMixerOpen(false); }, [currentScreenId]);
  const audioBarAway = useScrollAwayBar(settingsOpen || audioMixerOpen);
  // Gamer review 62 (2026-10-03): on phones the two buttons live in the HUD row (see useHudDockSlot in components/AutosaveBadge.tsx).
  const hudDockSlot = useHudDockSlot(currentScreenId);
  const dockInHud = (node: React.ReactElement) => (hudDockSlot ? createPortal(node, hudDockSlot.element) : node);
  // Gamer review 77: muting one channel meant dragging its slider to zero and guessing the old level on the way back.
  const lastAudioLevel = useRef<Record<AudioChannel, number>>({ bgm: 1, sfx: 1, voice: 1 });
  const [onboardingDismissed, setOnboardingDismissed] = useState(() => hasSeenOnboarding());
  // r216 (gap #16): 「다시 보지 않기」 used to be final. The settings panel reopens the same overlay on any screen; a new game leaves the 「다시 보지 않기」 choice as it is (it is a browser setting, not part of the run).
  const [onboardingReopened, setOnboardingReopened] = useState(false);
  const [playerSettings, setPlayerSettings] = useState(() => getPlayerSettings());
  useEffect(() => subscribePlayerSettings(setPlayerSettings), []);
  const [audioMix, setAudioMixState] = useState<AudioMix>(() => getAudioMix());
  const [resumeGateOpen, setResumeGateOpen] = useState(false);
  const [backConfirmOpen, setBackConfirmOpen] = useState(false);
  // Gamer review 92: 「처음부터 다시」 sat right beside 「작전 계속」 and wiped the whole record on one tap. It now asks once.
  const [abandonArmed, setAbandonArmed] = useState(false);
  useEffect(() => { setAbandonArmed(false); }, [backConfirmOpen, resumeGateOpen]);
  // Gamer review 100: accrue active play time (visible + recently touched) for the record and each chapter.
  useEffect(() => startActiveClock(() => useGameStore.getState().currentChapterId), []);
  const resumeGateOpenRef = useRef(false);
  const backConfirmOpenRef = useRef(false);
  const backDialogRef = useRef<HTMLElement | null>(null);
  const backReturnFocusRef = useRef<HTMLElement | null>(null);
  const resumeDialogRef = useRef<HTMLElement | null>(null);
  const resumeReturnFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const update = (event: Event) => {
      const detail = (event as CustomEvent<Part1SaveStateDetail>).detail;
      setSaveNotice(detail);
      if (detail.code === "malformed" || detail.code === "unsupported-schema") setBootSaveNotice(detail.message);
    };
    window.addEventListener("part1-save-state", update);
    return () => window.removeEventListener("part1-save-state", update);
  }, []);

  // `storage` fires only in the other tabs: another tab has just saved this record, so stop writing from here.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      // r234: a rewrite that changes no progress (the other tab migrated the same older record at start-up) is not progress made elsewhere.
      if (event.key === PART1_SAVE_KEY && event.newValue !== event.oldValue && !part1SaveSameProgress(event.oldValue, event.newValue)) markPart1SaveOwnedByOtherTab();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    resumeGateOpenRef.current = resumeGateOpen;
  }, [resumeGateOpen]);

  useEffect(() => {
    backConfirmOpenRef.current = backConfirmOpen;
  }, [backConfirmOpen]);

  useEffect(() => {
    let cancelled = false;

    const initGame = async () => {
      setLoading(true);
      setError(null);
      try {
        // ?qaReset wipes the save; a shared link must not do that to a real player. Only DEV builds and automated
        // browsers (navigator.webdriver — the deploy's vitals/audio runs) honour it.
        const qaReset = new URLSearchParams(window.location.search).has("qaReset")
          && (import.meta.env.DEV || (typeof navigator !== "undefined" && navigator.webdriver === true));
        await (bootRetryNonce === 0 && initialContentLoad ? initialContentLoad : contentLoader.loadAll());
        if (cancelled) return;
        if (!useGameStore.persist?.hasHydrated()) {
          await useGameStore.persist?.rehydrate();
        }
        if (cancelled) return;
        // r234 (rubric 42): a version-1 record written before the prologue flag existed carries real progress but no `prologueSeen`; the store reads that as 「prologue not seen」 and opened the prologue again
        // (then the briefing of the chapter it was in). A record with a chapter and any finished event or visited place has seen the prologue: open it on the map like any other resumed record.
        {
          const resumed = useGameStore.getState();
          if (!qaReset && !resumed.prologueSeen && resumed.currentChapterId && (resumed.completedEvents.length > 0 || resumed.visitedNodes.length > 0)) {
            useGameStore.setState({ prologueSeen: true, currentScreenId: "CHAPTER_MAP" });
          }
        }
        if (qaReset) {
          if (!hardResetPart1Run()) throw new Error("part1_hard_reset_failed");
          markRunStarted(true);
          window.history.replaceState(null, "", window.location.pathname);
        }
        const hydratedChapterId = useGameStore.getState().currentChapterId;
        if (hydratedChapterId && hydratedChapterId !== "CH01") {
          await contentLoader.ensureChapter(hydratedChapterId);
        }
        const loadedCurrentChapter = contentLoader.getChapter(useGameStore.getState().currentChapterId ?? "CH01");
        useGameStore.getState().reconcileQuestReceipts(contentLoader.getQuestReconciliationChapters());
        useGameStore.getState().reconcileLastChoiceReceipt(loadedCurrentChapter ? [loadedCurrentChapter] : []);
        useGameStore.getState().reconcileCombatRewardReceipt(loadedCurrentChapter ? [loadedCurrentChapter] : []);
        // r220 (gap #42): a save from another content revision (or from before the field existed) is checked once against what this build knows. Event ids of a loaded chapter
        // that the chapter no longer has are dropped; chapters not loaded yet cannot be judged and are left alone. Then the save carries this build's revision.
        if (!qaReset) {
          const before = useGameStore.getState();
          if (before.contentRevision !== PART1_CONTENT_REVISION) {
            const unknownEvent = (eventId: string) => {
              const owner = /^EV_(CH\d{2})_/.exec(eventId)?.[1];
              const owned = owner ? contentLoader.getChapter(owner) : undefined;
              return Boolean(owned) && !owned!.events.some((entry) => entry.event_id === eventId);
            };
            const staleEvents = before.completedEvents.filter(unknownEvent);
            const pendingStale = before.pendingTravel && unknownEvent(before.pendingTravel.eventId);
            // r222 (rubric 42): the same check for flags. A chapter-prefixed flag (「ch0N_…」) is dropped when its name appears in none of the five chapters (a flag set in one chapter is read in another, so all five are
            // read once for this check; if one cannot be loaded the check is skipped). Flags without that prefix (evidence and route flags the engine itself writes) are never judged.
            // A new game (no chapter-prefixed flag yet) loads nothing extra; only a record that holds such a flag the loaded chapters do not mention reads the other chapters.
            let staleFlagNames: string[] = [];
            const prefixedFlags = Object.keys(before.flags ?? {}).filter((name) => /^ch0[1-5]_/u.test(name));
            const loadedText = ["CH01", "CH02", "CH03", "CH04", "CH05"].map((chapterId) => contentLoader.getChapter(chapterId)).filter(Boolean).map((chapter) => JSON.stringify(chapter)).join(" ");
            if (prefixedFlags.some((name) => !loadedText.includes(name))) {
              try {
                const chapters = await Promise.all(["CH01", "CH02", "CH03", "CH04", "CH05"].map((chapterId) => contentLoader.ensureChapter(chapterId)));
                const allText = chapters.map((chapter) => JSON.stringify(chapter)).join(" ");
                staleFlagNames = prefixedFlags.filter((name) => !allText.includes(name));
              } catch { staleFlagNames = []; }
            }
            useGameStore.setState({
              contentRevision: PART1_CONTENT_REVISION,
              ...(staleEvents.length ? { completedEvents: before.completedEvents.filter((eventId) => !staleEvents.includes(eventId)) } : {}),
              ...(pendingStale ? { pendingTravel: null } : {}),
              ...(staleFlagNames.length ? { flags: Object.fromEntries(Object.entries(before.flags).filter(([name]) => !staleFlagNames.includes(name))) } : {}),
            });
            if (staleEvents.length || pendingStale || staleFlagNames.length) {
              const eventCount = staleEvents.length + (pendingStale ? 1 : 0);
              const line = `새 버전으로 열면서 지금 기록에 없는 ${[eventCount ? `사건 ${eventCount}건` : "", staleFlagNames.length ? `기록 표시 ${staleFlagNames.length}개` : ""].filter(Boolean).join("과 ")}를 정리했습니다.`;
              useGameStore.getState().appendSurvivalLog(line);
              setRevisionNotice(line);
            }
          }
        }
        if (!cancelled && !useGameStore.getState().currentChapterId) {
          await eventRunner.enterChapter("CH01");
        }
        // A save made before a content update can point at an event or place that no longer exists; that used to
        // strand the player on 「기록 조각을 찾을 수 없습니다」 or a map with every node disabled. Land on the map instead.
        if (!cancelled && loadedCurrentChapter) {
          const saved = useGameStore.getState();
          const eventMissing = Boolean(saved.currentEventId) && !loadedCurrentChapter.events.some((entry) => entry.event_id === saved.currentEventId);
          const nodeMissing = Boolean(saved.currentNodeId) && !loadedCurrentChapter.nodes.some((entry) => entry.node_id === saved.currentNodeId);
          if (nodeMissing) useGameStore.setState({ currentNodeId: loadedCurrentChapter.entry_node_id ?? null });
          if (eventMissing && (saved.currentScreenId === "EVENT" || saved.currentScreenId === "BATTLE")) useGameStore.setState({ currentEventId: null, currentScreenId: "CHAPTER_MAP" });
        }
        if (!cancelled && !useGameStore.getState().prologueSeen) {
          useGameStore.getState().setScreen("PROLOGUE");
        }
        if (!cancelled) {
          const state = useGameStore.getState();
          if (
            !qaReset &&
            shouldGateHydratedSession(state.currentScreenId, state.prologueSeen)
          ) {
            setResumeGateOpen(true);
          }
          setLoading(false);
        }
      } catch (err) {
        console.error("Initialization error:", err);
        if (!cancelled) {
          setError(part1RuntimeClosureRecoveryMessage(err));
          setLoading(false);
        }
      }
    };
    initGame();

    return () => {
      cancelled = true;
    };
  }, [bootRetryNonce, initialContentLoad]);

  useEffect(() => installPart1AudioLifecycleHandlers(), []);

  // r207 (closeout A1): once the title (or the resume gate) is up, fetch the screen chunks ahead while the browser is idle.
  useEffect(() => {
    if (loading || error || typeof window === "undefined") return;
    return prefetchScreenChunksWhenIdle();
  }, [loading, error]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.history.replaceState(
      { ...(window.history.state ?? {}), part1Root: true },
      "",
      window.location.href,
    );
    pushPart1BackGuard();

    const handlePopState = () => {
      const state = useGameStore.getState();
      if (backConfirmOpenRef.current) {
        setBackConfirmOpen(false);
        pushPart1BackGuard();
        return;
      }
      if (state.isInventoryOpen) {
        state.toggleInventory();
        pushPart1BackGuard();
        return;
      }
      if (state.isStatsOpen) {
        state.toggleStats();
        pushPart1BackGuard();
        return;
      }
      if (
        resumeGateOpenRef.current ||
        isActiveRunScreen(state.currentScreenId)
      ) {
        backReturnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        setBackConfirmOpen(true);
        pushPart1BackGuard();
        return;
      }
      // Shell review 12: on the prologue, a result or the death screen nothing is at risk, but the first Back only used up
      // the guard entry and looked dead; the second one left. Honour the first press.
      window.history.back();
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  /* ROUTE_STATE_A11Y_V1 */
  useEffect(() => {
    if (!resumeGateOpen || !shouldGateHydratedSession(currentScreenId, prologueSeen)) return;
    resumeReturnFocusRef.current =
      document.activeElement instanceof HTMLElement && document.activeElement !== document.body
        ? document.activeElement
        : null;
    const timer = window.setTimeout(
      () => resumeDialogRef.current?.querySelector<HTMLElement>("button")?.focus(),
      0,
    );
    return () => {
      window.clearTimeout(timer);
      if (resumeReturnFocusRef.current?.isConnected) resumeReturnFocusRef.current.focus();
    };
  }, [resumeGateOpen, currentScreenId, prologueSeen]);

  /* MODAL_BACK_FOCUS_V1 */
  useEffect(() => {
    if (!backConfirmOpen) return;
    const timer = window.setTimeout(() => backDialogRef.current?.querySelector<HTMLElement>("button")?.focus(), 0);
    return () => { window.clearTimeout(timer); if (backReturnFocusRef.current?.isConnected) backReturnFocusRef.current.focus(); };
  }, [backConfirmOpen]);

  const handleBackDialogKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key === "Escape") { event.preventDefault(); setBackConfirmOpen(false); return; }
    if (event.key !== "Tab") return;
    const focusable = Array.from(backDialogRef.current?.querySelectorAll<HTMLElement>("button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])") ?? []).filter((element) => !element.hasAttribute("disabled"));
    if (!focusable.length) { event.preventDefault(); backDialogRef.current?.focus(); return; }
    const first = focusable[0], last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  };

  useEffect(() => {
    window.scrollTo(0, 0);
    window.requestAnimationFrame(() => window.scrollTo(0, 0));
    const timer = window.setTimeout(() => window.scrollTo(0, 0), 80);
    return () => window.clearTimeout(timer);
  }, [currentScreenId, currentChapterId, currentEventId, currentNodeId]);

  useEffect(() => {
    if (!import.meta.env.DEV || typeof window === "undefined") return;
    (window as any).__part1Store = useGameStore;
    (window as any).__part1EventRunner = eventRunner;
  }, []);

  // r124 review defect 10 (2026-10-03): with image requests failing, every <img> showed the broken-image glyph and its
  // alt text (「윤해인 초상」「잿빛 개장 포스터」). A failed image is marked here (error events do not bubble, so this
  // listens in the capture phase) and styles/chrome-polish.css hides it, leaving the dark frame behind; a later
  // successful load of the same element clears the mark.
  useEffect(() => {
    if (typeof document === "undefined") return;
    const onError = (event: Event) => {
      if (event.target instanceof HTMLImageElement) event.target.dataset.part1ImgFailed = "true";
    };
    const onLoad = (event: Event) => {
      if (event.target instanceof HTMLImageElement && event.target.dataset.part1ImgFailed) delete event.target.dataset.part1ImgFailed;
    };
    document.addEventListener("error", onError, true);
    document.addEventListener("load", onLoad, true);
    return () => {
      document.removeEventListener("error", onError, true);
      document.removeEventListener("load", onLoad, true);
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleResourceState = (event: Event) => {
      const detail = (event as CustomEvent<Part1ResourceStateDetail>).detail;
      if (!detail) return;
      if (detail.status === "error" || detail.status === "offline") {
        setResourceNotices((current) => ({ ...current, [detail.kind]: detail }));
      } else if (detail.kind === "content" && detail.status === "ready") {
        // r211 (E9): a success clears only the notice for the same address. A chapter prefetch that succeeded used to wipe the stale-release notice another chapter's file had just raised.
        setResourceNotices((current) => (current.content && current.content.resourceId !== detail.resourceId ? current : { ...current, content: undefined }));
      }
    };
    const cancelOnPageHide = () => contentLoader.cancelPending("pagehide");
    // r224 (rubric 39): when the connection comes back, an image or sound notice that says 「오프라인」 asks the loader for what failed once more and goes away (it used to stay on screen until the player pressed 「다시 받기」 or 「닫기」 on a page that was online again).
    const retryMediaWhenOnline = () => {
      for (const kind of ["image", "audio"] as const) {
        void contentLoader.retryLastFailure(kind).catch(() => undefined).then(() => {
          setResourceNotices((current) => (current[kind]?.status === "offline" ? { ...current, [kind]: undefined } : current));
        });
      }
    };
    window.addEventListener("part1-resource-state", handleResourceState);
    window.addEventListener("pagehide", cancelOnPageHide);
    window.addEventListener("online", retryMediaWhenOnline);
    return () => {
      window.removeEventListener("part1-resource-state", handleResourceState);
      window.removeEventListener("pagehide", cancelOnPageHide);
      window.removeEventListener("online", retryMediaWhenOnline);
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    // 2026-09-06 (APR-DGB-P1-DEC-005): when the browser blocks the first unlock, the very next real input
    // anywhere on the page retries the unlock and replays the pending BGM/hum. The banner stays as a fallback;
    // the 오디오 button remains a mixer only.
    let gestureRetryArmed = false;
    const retryOnNextGesture = () => {
      if (gestureRetryArmed) return;
      gestureRetryArmed = true;
      const onGesture = () => {
        gestureRetryArmed = false;
        void resumeAudioAfterUserGesture()
          .then(() => {
            const debug = window.__part1AudioDebug;
            if (!isAudioResumeRequired() && !debug?.initialGestureRequired) setAudioWarning(null);
          })
          .catch(() => undefined);
      };
      window.addEventListener("pointerdown", onGesture, { once: true, capture: true });
      window.addEventListener("keydown", onGesture, { once: true, capture: true });
    };
    const handleAudioState = (event: Event) => {
      const detail = (event as CustomEvent<{ kind?: string }>).detail;
      if (detail?.kind === "lifecycle-resume-required") {
        setAudioWarning(
          "앱이 다시 열렸습니다. 소리를 복구하려면 한 번 눌러 작전을 재개하세요.",
        );
        retryOnNextGesture();
        return;
      }
      if (detail?.kind === "lifecycle-paused") {
        return;
      }
      if (detail?.kind === "lifecycle-resumed" || detail?.kind === "initial-audio-gesture-accepted") {
        setAudioWarning(null);
        return;
      }
      // Authored voice playback that actually started proves the browser is not blocking audio.
      if (detail?.kind === "voice-playback-started") {
        setAudioWarning(null);
        return;
      }
      // Only genuine playback failures raise the warning: a kind-less error report,
      // an initial gesture that left the context suspended, a blocked voice line, or a failed resume.
      const blockedKinds = ["initial-audio-gesture-pending", "voice-playback-blocked", "lifecycle-resume-failed"];
      if (detail?.kind && !blockedKinds.includes(detail.kind)) {
        return;
      }
      if (!navigator.onLine) {
        setAudioWarning(null);
        return;
      }
      setAudioWarning("소리가 재생되지 않았습니다. 연결 상태와 브라우저 소리 설정을 확인한 뒤 다시 시도하세요.");
      retryOnNextGesture();
    };
    window.addEventListener("part1-audio-state", handleAudioState);
    return () =>
      window.removeEventListener("part1-audio-state", handleAudioState);
  }, []);

  const updateAudioMix = (channel: AudioChannel, value: string) => {
    clearPlayerSilence();
    setAudioMixState(
      setAudioMix({ [channel]: Math.max(0, Math.min(1, Number(value) / 100)) }),
    );
  };

  const handleResumeOperation = () => {
    const latest = useGameStore.getState();
    const destination = interruptedFightDestination(latest);
    if (destination?.screen === "BATTLE") {
      eventRunner.resumeInterruptedFight();
    } else if (latest.interruptedFightEventId) {
      useGameStore.setState({ interruptedFightEventId: null, interruptedFightProgress: null });
      if (destination) {
        latest.setEvent(destination.event.event_id);
        latest.appendSurvivalLog(`교전 재개: ${destination.event.title} — 사건의 선택으로 돌아간다. 사건에 들어설 때의 비용은 다시 붙지 않는다.`);
        latest.setScreen("EVENT");
      }
    }
    void resumeAudioAfterUserGesture().finally(() => {
      setAudioWarning(null);
      setResumeGateOpen(false);
    });
  };

  const handleResumeGateKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      handleResumeOperation();
      return;
    }
    if (event.key !== "Tab") return;
    const focusable = Array.from(
      resumeDialogRef.current?.querySelectorAll<HTMLElement>(
        "button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])",
      ) ?? [],
    ).filter((element) => !element.hasAttribute("disabled"));
    if (!focusable.length) {
      event.preventDefault();
      resumeDialogRef.current?.focus();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const handleAbandonRun = () => {
    contentLoader.cancelPending("reset-run");
    stopStoryBgm();
    if (!hardResetPart1Run()) return;
    // A new record restarts the run clock; before r94 this path kept counting the abandoned record's time.
    markRunStarted(true);
    void eventRunner.enterChapter("CH01").finally(() => {
      useGameStore.getState().setScreen("PROLOGUE");
      setResumeGateOpen(false);
      setBackConfirmOpen(false);
      setAbandonArmed(false);
      setAudioWarning(null);
    });
  };

  if (loading && (!useGameStore.persist?.hasHydrated() || currentScreenId !== "PROLOGUE")) {
    return (
      <div
        style={{
          background: "#050708",
          color: "white",
          height: "100dvh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "monospace",
        }}
      >
        [시스템] 작전 기록 동기화 중...
      </div>
    );
  }

  if (error) {
    return (
      <main className="resource-boot-failure" data-part1-resource-kind="content">
        <section className="resource-recovery-card tactical-frame" role="alert">
          <p className="eyebrow">작전 기록 연결 실패</p>
          <h1>{error}</h1>
          <p>저장 데이터는 그대로 보존했습니다. 네트워크를 확인한 뒤 같은 기록을 다시 요청할 수 있습니다.</p>
          <button type="button" className="primary-action tactical-frame" onClick={() => setBootRetryNonce((value) => value + 1)}>작전 기록 다시 받기</button>
        </section>
      </main>
    );
  }

  const resumeFight = interruptedFightDestination(store);
  const resumeScreenId = resumeFight?.screen ?? currentScreenId;

  const renderScreen = () => {
    if (currentScreenId === "BRIEFING" && !prologueSeen) return <PrologueScreen releaseLabel={PART1_RELEASE_LABEL} saveNotice={bootSaveNotice} />;
    switch (currentScreenId) {
      case "PROLOGUE":
        return <PrologueScreen releaseLabel={PART1_RELEASE_LABEL} saveNotice={bootSaveNotice} />;
      case "BRIEFING":
        return <BriefingScreen />;
      case "CHAPTER_MAP":
        return <ChapterMapScreen />;
      case "EVENT":
        return <EventScreen />;
      case "BATTLE":
        return <BattleScreen />;
      case "SAFEHOUSE":
        return <SafehouseScreen />;
      case "DEADLINE_CONSEQUENCE":
        return <DeadlineConsequenceScreen />;
      case "RESULT":
        return <ResultScreen />;
      case "FAILURE":
        return <FailureScreen />;
      default:
        return <ChapterMapScreen />;
    }
  };

  const dangerLevel = Math.max(
    Number(stats.injury ?? 0),
    Number(stats.infection ?? stats.contamination ?? 0),
  );
  const dangerClass =
    dangerLevel >= 90
      ? "survival-critical"
      : dangerLevel >= 75
        ? "survival-warning"
        : "";
  const showResumeGate =
    resumeGateOpen && shouldGateHydratedSession(currentScreenId, prologueSeen);
  const isCinematicPrologue = !showResumeGate && currentScreenId === "PROLOGUE";

  // r162: the settings panel, the 설정/오디오 toggles and the mixer panel are one element used by two wrappers: the regular shell (HUD screens) and the early shell
  // (title and resume gate). The cinematic prologue audit pins the regular shell to !isCinematicPrologue, so the early shell is hidden by CSS while the sequence plays.
  const audioShellInner = (
    <>
      {settingsOpen ? (
        <section ref={settingsPanelRef} id="part1-player-settings" className="audio-mixer-panel tactical-frame player-settings-panel" data-part1-player-settings="true" role="dialog" aria-modal="true" aria-labelledby="part1-player-settings-title" tabIndex={-1} onKeyDown={handleSettingsKeyDown}>
          {/* r268 (r267 eval A5·C7): the panel says what it is and closes from inside; on a phone it is a whole sheet (chrome-polish.css), so no line of the scene is left half covered. */}
          {/* r269 review: a div, not a header. Inside a role="dialog" section a header is exposed as a second banner beside the HUD's (the r250 finding in InventoryModal / StatsModal). */}
          <div className="player-settings-head">
            <strong id="part1-player-settings-title">설정</strong>
            <button ref={settingsCloseRef} type="button" className="player-settings-close" data-part1-settings-close="true" onClick={closeSettings}>닫기</button>
          </div>
          <label className="audio-mixer-row"><span>글자 속도</span>
            <select id="part1-setting-text-speed" value={playerSettings.textSpeed} onChange={(event) => updatePlayerSettings({ textSpeed: event.target.value as PlayerSettings["textSpeed"] })}>
              <option value="slow">느리게</option><option value="normal">보통</option><option value="instant">즉시 표시</option>
            </select>
          </label>
          <label className="audio-mixer-row"><span>글자 크기</span>
            <select id="part1-setting-font-scale" value={playerSettings.fontScale} onChange={(event) => updatePlayerSettings({ fontScale: event.target.value as PlayerSettings["fontScale"] })}>
              <option value="normal">보통</option><option value="large">크게</option>
            </select>
          </label>
          <label className="audio-mixer-row"><span>내레이션 음성</span>
            <input id="part1-setting-narration-voice" aria-label="내레이션 음성" type="checkbox" checked={playerSettings.narrationVoice} onChange={(event) => updatePlayerSettings({ narrationVoice: event.target.checked })} />
            <output>{playerSettings.narrationVoice ? "켬" : "끔 (대사만 음성으로)"}</output>
          </label>
          <label className="audio-mixer-row"><span>합성음 대체</span>
            <input id="part1-setting-browser-tts" aria-label="합성음 대체" type="checkbox" checked={playerSettings.browserTts} onChange={(event) => updatePlayerSettings({ browserTts: event.target.checked })} />
            <output>{playerSettings.browserTts ? "켬 (녹음 없는 대사를 기기 합성음으로)" : "끔"}</output>
          </label>
          <label className="audio-mixer-row"><span>흔들림·번쩍임</span>
            <input id="part1-setting-shake" aria-label="흔들림·번쩍임" type="checkbox" checked={playerSettings.screenShake} onChange={(event) => updatePlayerSettings({ screenShake: event.target.checked })} />
            <output>{playerSettings.screenShake ? "켬" : "끔 (잔상·깜빡임·화면 번쩍임도 멈춤)"}</output>
          </label>
          <label className="audio-mixer-row"><span>자동 진행</span>
            <input id="part1-setting-auto-advance" aria-label="자동 진행" type="checkbox" checked={playerSettings.autoAdvance} onChange={(event) => updatePlayerSettings({ autoAdvance: event.target.checked })} />
            <output>{playerSettings.autoAdvance ? "켬" : "끔 (직접 눌러 진행)"}</output>
          </label>
          <label className="audio-mixer-row"><span>고대비</span>
            <input id="part1-setting-contrast" aria-label="고대비" type="checkbox" checked={playerSettings.highContrast} onChange={(event) => updatePlayerSettings({ highContrast: event.target.checked })} />
            <output>{playerSettings.highContrast ? "켬 (흐린 글자·테두리를 밝게)" : "끔"}</output>
          </label>
          {/* r275: the one place that says a route's count and a route's name are two things. */}
          <p className="settings-route-help" data-part1-route-help="true"><b>경로 읽는 법</b> 「진실 경로 +1」은 그쪽 카드를 고른 횟수입니다. 「경로가 침묵 쪽으로 기운다」는 진실 경로에 붙은 이름이 「침묵」이 된다는 뜻입니다. 결말은 이름을 보고 갈립니다. 횟수는 결말을 바꾸지 않습니다.</p>
          <button type="button" className="secondary-action tactical-frame settings-reopen-guide" data-part1-onboarding-reopen="true" onClick={() => { setSettingsOpen(false); setOnboardingReopened(true); }}>처음 안내 다시 보기</button>
          <SettingsSaveTransfer />
          <SettingsCredits />
        </section>
      ) : null}
      {dockInHud(<div className="audio-mixer-toggles" style={{ display: "flex", gap: "6px", justifyContent: "flex-end" }}>
      <button
        className="audio-mixer-toggle tactical-frame"
        type="button"
        data-part1-settings-toggle="true"
        aria-expanded={settingsOpen}
        aria-controls="part1-player-settings"
        onClick={() => { setSettingsOpen((open) => !open); setAudioMixerOpen(false); }}
      >
        설정
      </button>
      <button
        className="audio-mixer-toggle tactical-frame"
        type="button"
        data-part1-audio-mixer-toggle="true"
        aria-expanded={audioMixerOpen}
        aria-controls="part1-audio-mixer"
        onClick={() => { setAudioMixerOpen((open) => !open); setSettingsOpen(false); }}
      >
        오디오
      </button>
      </div>)}
      {audioMixerOpen ? (
        <section
          id="part1-audio-mixer"
          className="audio-mixer-panel tactical-frame"
          data-part1-audio-mixer="true"
          aria-label="오디오 믹서"
        >
          {(
            [
              ["bgm", "배경음"],
              ["sfx", "효과음"],
              ["voice", "음성"],
            ] as Array<[AudioChannel, string]>
          ).map(([channel, label]) => {
            // r249 a11y: the visible word (끄기/켜기) changes with the state, so the accessible name is built from that same word
            // (WCAG 2.5.3 label in name). The name is the action, so aria-pressed is left out: a changing name plus a pressed state
            // would read "배경음 켜기, 눌림" while muted. The gold look the pressed state gave stays through data-muted / the style below.
            const muted = audioMix[channel] === 0;
            const muteWord = muted ? "켜기" : "끄기";
            return (
            <label key={channel} className="audio-mixer-row">
              <span>{label}</span>
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                aria-label={`${label} 음량`}
                value={Math.round(audioMix[channel] * 100)}
                onChange={(event) =>
                  updateAudioMix(channel, event.target.value)
                }
              />
              <output aria-hidden="true">{Math.round(audioMix[channel] * 100)}</output>
              <button
                type="button"
                className="audio-mixer-mute"
                data-part1-audio-mute={channel}
                data-muted={muted ? "true" : "false"}
                aria-label={`${label} ${muteWord}`}
                style={muted ? { color: "var(--gold-color)", borderColor: "var(--line-strong)" } : undefined}
                onClick={() => {
                  const current = audioMix[channel];
                  if (current > 0) {
                    lastAudioLevel.current[channel] = current;
                    updateAudioMix(channel, "0");
                    return;
                  }
                  updateAudioMix(channel, String(Math.round((lastAudioLevel.current[channel] || 1) * 100)));
                }}
              >
                {muteWord}
              </button>
            </label>
            );
          })}
        </section>
      ) : null}
    </>
  );

  return (
    <div
      className={`part1-app ${dangerClass}`}
      data-danger-level={Math.round(dangerLevel)}
      data-screen-id={currentScreenId ?? ""}
    >
      <AmbientFX />
      {!showResumeGate && !isCinematicPrologue && !onboardingDismissed && currentScreenId === "BRIEFING" && currentChapterId === "CH01" ? <OnboardingOverlay onClose={() => setOnboardingDismissed(true)} /> : null}
      {!showResumeGate && !isCinematicPrologue && onboardingReopened ? <OnboardingOverlay onClose={() => setOnboardingReopened(false)} /> : null}
      {/* Gamer review 97: keyboard and screen-reader users land on the HUD first; this jumps straight to the scene. */}
      {!showResumeGate && !isCinematicPrologue ? <a className="skip-to-content" href="#part1-main">본문으로 건너뛰기</a> : null}
      {!showResumeGate && !isCinematicPrologue ? <HUD /> : null}
      {!showResumeGate && !isCinematicPrologue ? <AutosaveBadge /> : null}
      {!showResumeGate ? <SfxDirector /> : null}
      {!showResumeGate && !isCinematicPrologue ? (
        <div className="audio-mixer-shell" data-part1-audio-mixer-shell="true" data-docked={hudDockSlot?.kind} data-scrolled-away={audioBarAway && !hudDockSlot ? "true" : undefined}>
          {audioShellInner}
        </div>
      ) : null}
      {/* r162 (rescore r159 row 98): 설정·오디오 on the title and the resume gate; the prologue sequence hides it (index.css .audio-mixer-shell--early). */}
      {showResumeGate || isCinematicPrologue ? (
        <div className="audio-mixer-shell audio-mixer-shell--early" data-part1-audio-mixer-shell="true" data-part1-early-dock="true">
          {audioShellInner}
        </div>
      ) : null}
      {!showResumeGate && !isCinematicPrologue ? (
        <div className="resource-status-stack" aria-live="polite">
          {(Object.entries(resourceNotices) as Array<[Part1ResourceKind, Part1ResourceStateDetail | undefined]>).map(([kind, notice]) => notice && isPart1StaleReleaseDetail(notice) ? (
            // r210 (final review N2): the chapter file on the server is newer than this tab's index. Asking again returns the same file, so the only way on is a reload (the record is saved).
            <section key={kind} className="resource-status-banner resource-status-content tactical-frame" data-part1-resource-kind="content" data-part1-resource-status="stale-release" role="alert">
              <span>{getPart1LastSaveFailed()
                ? "새 버전이 올라와 다음 장을 받지 못했습니다. 마지막 저장이 실패했습니다. 새로 열면 그 뒤 진행이 사라질 수 있습니다."
                : "새 버전이 올라와 다음 장을 받지 못했습니다. 새로 열면 저장된 자리에서 이어집니다."}</span>
              <div>
                <button type="button" data-part1-stale-release-reload="true" onClick={() => {
                  if (getPart1LastSaveFailed() && !staleReloadArmed) { setStaleReloadArmed(true); return; }
                  window.location.reload();
                }}>{staleReloadArmed ? "저장 안 된 진행을 버리고 새로 열기" : "새로 열기"}</button>
              </div>
            </section>
          ) : notice ? (
            <section key={kind} className={`resource-status-banner resource-status-${kind} tactical-frame`} data-part1-resource-kind={kind} data-part1-resource-status={notice.status} role={kind === "content" ? "alert" : "status"}>
              {/* r241 (Codex rubric 39): there is no service worker, so a reload while the connection is down opens the browser's own error page. The offline notices for the record and the images say so and say the record stays on this device (the sound notice can stand beside them and stays short). */}
              {/* r242: with the record notice and the image notice both up the two sentences stood on screen twice. They now follow one notice only: the record notice when it is offline, otherwise the image notice. */}
              <span>{notice.message}{notice.status === "offline" && (kind === "content" || (kind === "image" && resourceNotices.content?.status !== "offline")) ? " 진행은 이 기기에 계속 저장됩니다. 연결이 끊긴 동안 새로고침하면 페이지가 열리지 않습니다." : ""}</span>
              <div>
                <button type="button" onClick={() => {
                  void contentLoader.retryLastFailure(kind).then(() => {
                    setResourceNotices((current) => ({ ...current, [kind]: undefined }));
                    if (kind === "content") void eventRunner.nextChapter();
                  });
                }}>{kind === "content" ? "작전 기록 다시 받기" : kind === "image" ? "이미지 다시 받기" : "소리 다시 연결"}</button>
                {kind === "content" ? <button type="button" onClick={() => setResourceNotices((current) => ({ ...current, content: undefined }))}>현재 화면에 머물기</button> : null}
                {/* r124 review defect 10: an image or sound notice never blocks play, so the player can put it away. */}
                {kind !== "content" ? <button type="button" onClick={() => setResourceNotices((current) => ({ ...current, [kind]: undefined }))}>닫기</button> : null}
              </div>
            </section>
          ) : null)}
        </div>
      ) : null}
      {saveNotice.status === "degraded" && saveNotice.code !== "malformed" && saveNotice.code !== "unsupported-schema" && (saveNotice.code === "other-tab" || (!showResumeGate && !isCinematicPrologue)) ? (
        <section className="resource-status-banner resource-status-content tactical-frame" role="alert" data-part1-save-status={saveNotice.code}>
          <span>{saveNotice.code === "other-tab" ? saveNotice.message : `${saveNotice.message} 현재 화면의 진행은 메모리에 남아 있지만 앱을 닫으면 잃을 수 있습니다.`}</span>
          {saveNotice.code === "other-tab"
            ? <button type="button" onClick={() => window.location.reload()}>최신 기록 불러오기</button>
            : <button type="button" onClick={() => useGameStore.setState((state) => ({ ...state }))}>저장 다시 시도</button>}
        </section>
      ) : null}
      {!showResumeGate && !isCinematicPrologue && audioWarning && !Object.values(resourceNotices).some((notice) => notice?.status === "offline") ? (
        <div className="audio-status-banner tactical-frame" role="alert">
          <span>{audioWarning}</span>
          <button
            type="button"
            onClick={() => {
              clearPlayerSilence();
              void resumeAudioAfterUserGesture().catch(() => unlockAudio());
              setAudioWarning(null);
            }}
            aria-label="오디오 다시 시도"
          >
            다시 시도
          </button>
        </div>
      ) : null}
      {!showResumeGate && !isCinematicPrologue && revisionNotice ? (
        <div className="audio-status-banner tactical-frame" role="status" data-part1-revision-notice="true">
          <span>{revisionNotice}</span>
          <button type="button" onClick={() => setRevisionNotice(null)} aria-label="알림 닫기">닫기</button>
        </div>
      ) : null}
      <ErrorBoundary>
        <div className="screen-wrapper">
          {/* Gamer review 62: on phones, screens without a HUD dock 설정·오디오 at the end of this row (useHudDockSlot, components/AutosaveBadge.tsx). */}
          {!showResumeGate && !isCinematicPrologue ? (
            <div className="screen-dock-row" data-part1-screen-dock="true">
              <Part1AtmosphereReadout />
              <span className="screen-dock-slot" data-part1-screen-dock-slot="true" />
            </div>
          ) : null}
          {/* r131 review bug 1: the route-shift line is an inline slot directly under the HUD, never an overlay. */}
          {!showResumeGate && !isCinematicPrologue ? <AxisShiftToast /> : null}
          {!showResumeGate && !isCinematicPrologue && currentScreenId !== "RESULT" && currentScreenId !== "FAILURE" ? (
            <div className="part1-receipt-strip" data-part1-receipt-strip="true">
              {/* r270: on a scene the 「방금 선택」 strip stands under the cards, so nothing but the picture and the title is above the text. */}
              {currentScreenId === "EVENT" ? null : <LastChoiceReceiptPanel />}
              <CombatRewardReceiptPanel />
            </div>
          ) : null}
          {showResumeGate ? (
            <section
              ref={resumeDialogRef}
              className="resume-operation-gate"
              data-part1-resume-gate="true"
              role="dialog"
              aria-modal="true"
              aria-labelledby="resume-operation-title"
              tabIndex={-1}
              onKeyDown={handleResumeGateKeyDown}
            >
              <div className="resume-operation-card tactical-frame">
                <p className="eyebrow">저장된 기록</p>
                <h1 id="resume-operation-title">작전 재개</h1>
                {/* Gamer review 19/92: the returning player reads where the record stopped, not engine ids or WebView audio notes. */}
                <p>
                  {resumeFight && !resumeFight.canRestore
                    ? resumeFight.screen === "EVENT"
                      ? "교전 중 손패 기록이 없어 사건의 선택으로 돌아갑니다. 진입 비용은 다시 들지 않습니다."
                      : "교전 중 손패 기록이 없어 첫 손패부터 다시 시작합니다. 진입 비용은 다시 들지 않습니다."
                    : "지난번에 멈춘 자리부터 이어서 할 수 있습니다."} 계속하면 소리도 함께 다시 켜집니다.
                </p>
                {reopenedForNewRelease ? <p role="status" data-part1-reopened-for-release="true">새 버전이 올라와 화면을 새로 열었습니다. 저장된 진행은 그대로입니다.</p> : null}
                {bootSaveNotice ? <p role="status" data-part1-save-recovery="true">{bootSaveNotice}</p> : null}
                <div className="resume-operation-readouts">
                  <span>{chapterLabel(currentChapterId ?? "CH01")}</span>
                  <span>{RESUME_SCREEN_LABELS[resumeScreenId ?? ""] ?? "진행 중"}</span>
                  <span>D{resumeDay} · {resumeTimeBlock}</span>
                </div>
                <div className="resume-operation-actions">
                  <button
                    className="primary-action tactical-frame"
                    type="button"
                    onClick={handleResumeOperation}
                  >
                    작전 계속
                  </button>
                  <button
                    className="secondary-action tactical-frame"
                    type="button"
                    aria-expanded={abandonArmed}
                    aria-controls="resume-abandon-confirm"
                    onClick={() => setAbandonArmed((armed) => !armed)}
                  >
                    처음부터 다시
                  </button>
                </div>
                {abandonArmed ? (
                  <div id="resume-abandon-confirm" className="resume-abandon-confirm" role="alert" data-part1-abandon-confirm="true">
                    <p>{chapterLabel(currentChapterId ?? "CH01")}까지의 기록·물자·결정이 모두 지워지고 프롤로그부터 다시 시작합니다.</p>
                    <div className="resume-operation-actions">
                      <button className="secondary-action tactical-frame" type="button" data-part1-abandon-confirm-button="true" onClick={handleAbandonRun}>기록 지우고 처음부터</button>
                      <button className="secondary-action tactical-frame" type="button" onClick={() => { setAbandonArmed(false); window.setTimeout(() => document.querySelector<HTMLElement>('[aria-controls="resume-abandon-confirm"]')?.focus(), 0); }}>취소</button>
                    </div>
                  </div>
                ) : null}
              </div>
            </section>
          ) : (
            <React.Suspense fallback={<div className="screen-content-host"><p role="status" aria-live="polite">장면을 준비하고 있습니다...</p></div>}>
              <ScreenContent
                focusEnabled={!loading && !error && !resumeGateOpen && !backConfirmOpen && currentScreenId !== "PROLOGUE"}
                screenId={currentScreenId}
                chapterId={currentChapterId}
                eventId={currentEventId}
                nodeId={currentNodeId}
                inert={settingsOpen}
              >
                {renderScreen()}
              </ScreenContent>
            </React.Suspense>
          )}
          {!showResumeGate && currentScreenId === "EVENT" ? <div className="part1-receipt-strip part1-receipt-strip--after"><LastChoiceReceiptPanel /></div> : null}
        </div>
      </ErrorBoundary>
      {!showResumeGate ? <InventoryModal /> : null}
      {!showResumeGate ? <StatsModal /> : null}
      {!showResumeGate ? (
        <ManualCaptureOverlay screenId={currentScreenId} />
      ) : null}
      {backConfirmOpen ? (
        <div
          className="part1-modal-backdrop"
          data-part1-back-confirm="true"
          role="presentation"
        >
          <section
            ref={backDialogRef}
            className="back-confirm-card tactical-frame"
            role="dialog"
            aria-modal="true"
            aria-labelledby="back-confirm-title"
            tabIndex={-1}
            onKeyDown={handleBackDialogKeyDown}
          >
            <p className="eyebrow">작전 이탈 확인</p>
            <h2 id="back-confirm-title">지금 나가면 현장 흐름이 끊깁니다.</h2>
            <p>
              뒤로가기 입력을 감지했습니다. {getPart1SaveState().status === "degraded" && getPart1SaveState().code !== "saved"
                ? "지금은 저장이 멈춰 있어 창을 닫으면 마지막 저장 이후의 진행을 잃을 수 있습니다."
                : "창을 닫아도 진행은 자동 저장됩니다."} 기록을
              지우고 처음부터 다시 하려면 아래에서 한 번 더 확인하세요.
            </p>
            <div className="back-confirm-actions">
              <button
                className="primary-action tactical-frame"
                type="button"
                onClick={() => setBackConfirmOpen(false)}
              >
                계속 진행
              </button>
              <button
                className="secondary-action tactical-frame"
                type="button"
                aria-expanded={abandonArmed}
                aria-controls="back-abandon-confirm"
                onClick={() => setAbandonArmed((armed) => !armed)}
              >
                처음부터 다시
              </button>
            </div>
            {abandonArmed ? (
              <div id="back-abandon-confirm" className="resume-abandon-confirm" role="alert">
                <p>{chapterLabel(currentChapterId ?? "CH01")}까지의 기록·물자·결정이 모두 지워지고 프롤로그부터 다시 시작합니다.</p>
                <div className="resume-operation-actions">
                  <button className="secondary-action tactical-frame" type="button" onClick={handleAbandonRun}>기록 지우고 처음부터</button>
                  <button className="secondary-action tactical-frame" type="button" onClick={() => { setAbandonArmed(false); window.setTimeout(() => document.querySelector<HTMLElement>('[aria-controls="back-abandon-confirm"]')?.focus(), 0); }}>취소</button>
                </div>
              </div>
            ) : null}
          </section>
        </div>
      ) : null}
    </div>
  );
};

export default App;
