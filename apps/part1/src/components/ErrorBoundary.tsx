import { Component, ErrorInfo, ReactNode } from "react";
import { clearPart1BrowserRecords, getPart1LastSaveFailed } from "../store/part1SafeStorage";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  resetArmed: boolean;
  /** r209: the last save failed, so the first press of a reload button only warns; the second reloads. */
  reloadArmed: boolean;
  resetFailed: boolean;
}

/** r207 (closeout A1): a screen chunk that could not be fetched (App.tsx lazyScreen throws this after its own retries).
 *  `retry` makes the next render ask for that chunk again; `needsReload` is set when asking again cannot work (a new release renamed the chunks). */
export class ScreenChunkLoadError extends Error {
  public readonly needsReload: boolean;
  public readonly retry: () => void;
  constructor(needsReload: boolean, retry: () => void) {
    super("part1_screen_chunk_load_failed");
    this.name = "ScreenChunkLoadError";
    this.needsReload = needsReload;
    this.retry = retry;
  }
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    resetArmed: false,
    reloadArmed: false,
    resetFailed: false,
  };

  public static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error, resetArmed: false, reloadArmed: false, resetFailed: false };
  }

  /** A reload drops what only this page holds. When the last save failed (full storage, no permission) that is everything since, so ask once before it. */
  private requestReload = () => {
    if (getPart1LastSaveFailed() && !this.state.reloadArmed) {
      this.setState({ reloadArmed: true });
      return;
    }
    window.location.reload();
  };

  private wipePart1Records = () => {
    try {
      clearPart1BrowserRecords(window.localStorage);
    } catch {
      this.setState({ resetFailed: true });
      return;
    }
    window.location.reload();
  };

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
  }

  public render() {
    const chunkError = this.state.error instanceof ScreenChunkLoadError ? this.state.error : null;
    const saveFailed = getPart1LastSaveFailed();
    if (this.state.hasError && chunkError) {
      // r207 (closeout A1): offline, the old 「작전 오류」 screen offered a page reload (which leaves the game for the browser's no-connection page) and a one-tap wipe.
      // A chunk failure is a connection problem: say so, keep the record, and ask for that chunk again without leaving the page.
      return (
        <main id="part1-main" className="resource-boot-failure" data-part1-screen-chunk-failure={chunkError.needsReload ? "reload" : "retry"} role="alert">
          <section className="resource-recovery-card tactical-frame">
            <p className="eyebrow">화면 연결 실패</p>
            <h1>{chunkError.needsReload ? "다음 화면을 받지 못했습니다." : "연결이 끊겨 다음 화면을 받지 못했습니다."}</h1>
            <p data-part1-save-failed={saveFailed ? "true" : undefined}>
              {saveFailed
                ? (chunkError.needsReload ? "마지막 저장이 실패했습니다. 새로 열면 그 뒤 진행이 사라질 수 있습니다." : "마지막 저장이 실패했습니다. 이 창을 닫거나 새로 열면 그 뒤 진행이 사라질 수 있습니다.")
                : (chunkError.needsReload ? "기록은 이 기기에 그대로 있습니다. 새로 열면 저장된 자리에서 이어집니다." : "기록은 이 기기에 그대로 있습니다.")}
            </p>
            <button
              type="button"
              className="primary-action tactical-frame"
              data-part1-screen-chunk-retry="true"
              onClick={() => {
                if (chunkError.needsReload) { this.requestReload(); return; }
                chunkError.retry();
                this.setState({ hasError: false, error: null, resetArmed: false, reloadArmed: false });
              }}
            >
              {chunkError.needsReload ? (this.state.reloadArmed ? "저장 안 된 진행을 버리고 새로 열기" : "새로 열기") : "다시 받기"}
            </button>
          </section>
        </main>
      );
    }
    if (this.state.hasError) {
      return (
        <main className="screen-container screen-center" style={{ background: "#050708", color: "#e34b4b" }}>
          <div className="scanline-overlay" />
          <section className="tactical-frame" style={{ padding: "40px", border: "none", background: "rgba(227, 75, 75, 0.05)" }}>
            <h1 className="glitch-text" data-text="작전 오류" style={{ fontFamily: "var(--heading-font)" }}>작전 오류</h1>
            <p style={{ marginTop: "20px", fontFamily: "var(--mono-family)", fontSize: "0.9rem", lineHeight: 1.7 }}>
              현장 기록을 표시하는 중 문제가 발생했습니다. 화면을 새로고침한 뒤 다시 진입하세요.
            </p>
            {saveFailed ? (
              <p role="alert" data-part1-save-failed="true" style={{ marginTop: "12px", fontFamily: "var(--mono-family)", fontSize: "0.9rem", lineHeight: 1.7 }}>
                마지막 저장이 실패했습니다. 다시 불러오면 그 뒤 진행이 사라질 수 있습니다.
              </p>
            ) : null}
            {/* The raw error text (engine ids, TypeErrors) is for developers; players get the recovery line above. */}
            {import.meta.env.DEV ? (
              <div style={{ marginTop: "12px", padding: "10px", background: "rgba(0,0,0,0.3)", fontSize: "0.75rem", fontFamily: "var(--mono-family)", opacity: 0.7 }}>
                {this.state.error?.message}
              </div>
            ) : null}
            <button
              className="primary-action tactical-frame"
              onClick={this.requestReload}
              style={{ marginTop: "40px", width: "100%" }}
            >
              {this.state.reloadArmed ? "저장 안 된 진행을 버리고 다시 불러오기" : "다시 불러오기"}
            </button>
            {/* r207 (closeout A1): one tap used to wipe everything. The first tap now only says what goes; the second one wipes. */}
            <button
              className="secondary-action tactical-frame"
              aria-expanded={this.state.resetArmed}
              aria-controls="part1-error-reset-confirm"
              onClick={() => this.setState((state) => ({ resetArmed: !state.resetArmed }))}
              style={{ marginTop: "12px", width: "100%" }}
            >
              기록 초기화 후 재시작
            </button>
            {this.state.resetArmed ? (
              <div id="part1-error-reset-confirm" role="alert" data-part1-error-reset-confirm="true" style={{ marginTop: "12px", fontFamily: "var(--mono-family)", fontSize: "0.9rem", lineHeight: 1.7 }}>
                <p style={{ margin: 0 }}>이 게임(서울 기록선)의 진행 기록·설정·본 결말 목록이 지워집니다. 같은 사이트의 다른 기록은 지우지 않습니다. 되돌릴 수 없습니다.</p>
                {this.state.resetFailed ? <p style={{ margin: "8px 0 0" }}>브라우저가 기록 삭제를 막았습니다. 브라우저 설정에서 이 사이트의 저장 데이터를 지워 주세요.</p> : null}
                <button
                  className="secondary-action tactical-frame"
                  data-part1-error-reset-confirm-button="true"
                  onClick={this.wipePart1Records}
                  style={{ marginTop: "12px", width: "100%" }}
                >
                  1부 기록 지우고 재시작
                </button>
                <button
                  className="secondary-action tactical-frame"
                  onClick={() => this.setState({ resetArmed: false })}
                  style={{ marginTop: "12px", width: "100%" }}
                >
                  취소
                </button>
              </div>
            ) : null}
          </section>
        </main>
      );
    }

    return this.props.children;
  }
}
