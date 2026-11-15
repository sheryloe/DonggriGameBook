import { contentLoader } from "./loaders/contentLoader";

// Start verified content loading while React and the game screens download.
// Keep the original rejection for App; only a user retry starts another load.
const initialContentLoad = contentLoader.loadAll();
void initialContentLoad.catch(() => undefined);

async function mount(): Promise<void> {
  const [React, ReactDOM, { default: App }, { ErrorBoundary }] = await Promise.all([
    import("react"),
    import("react-dom/client"),
    import("./App"),
    import("./components/ErrorBoundary"),
  ]);
  ReactDOM.createRoot(document.getElementById("root")!).render(
    React.createElement(React.StrictMode, null, React.createElement(ErrorBoundary, null, React.createElement(App, { initialContentLoad }))),
  );
}

void mount().catch(() => {
  const root = document.getElementById("root");
  if (!root) return;
  const notice = document.createElement("main");
  notice.setAttribute("role", "alert");
  // r207 (closeout A1): same wording as the screen-chunk notice in components/ErrorBoundary.tsx.
  notice.textContent = "연결이 끊겨 게임 화면을 받지 못했습니다. 기록은 이 기기에 그대로 있습니다.";
  const retry = document.createElement("button");
  retry.type = "button";
  retry.textContent = "다시 받기";
  retry.style.minHeight = "48px";
  retry.addEventListener("click", () => window.location.reload());
  notice.append(retry);
  root.replaceChildren(notice);
});
