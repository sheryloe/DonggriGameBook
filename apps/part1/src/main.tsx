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
  // r207 (closeout A1): the record line matches the screen-chunk notice in components/ErrorBoundary.tsx. r210: the cause is unknown here (offline, blocked script, new release), so the line does not name one.
  notice.textContent = "게임 화면을 열지 못했습니다. 기록은 이 기기에 그대로 있습니다.";
  // r211 (E4): 24px inset like the HTML fallback in index.html, and the button on its own line 16px below the sentence.
  notice.style.padding = "24px";
  const retry = document.createElement("button");
  retry.type = "button";
  retry.textContent = "다시 받기";
  retry.style.display = "block";
  retry.style.marginTop = "16px";
  retry.style.minHeight = "48px";
  retry.addEventListener("click", () => window.location.reload());
  notice.append(retry);
  root.replaceChildren(notice);
});
