import React from "react";
import ReactDOM from "react-dom/client";
import "@donggrol/app-runtime/styles.css";
import { App } from "@donggrol/app-runtime";
import { requestedPartId } from "./partRouting";
import { TossPartPage } from "./TossPartPage";
import "./styles.css";

const partId = requestedPartId(window.location, import.meta.env.VITE_PART_ID);

function CommonPartEntry() {
  if (!partId || partId === "P1") {
    return (
      <main className="toss-redirect-screen" role="alert">
        <strong>공용 Part 진입점을 확인하지 못했습니다.</strong>
        <span>P1은 검증된 전용 오디오 런타임으로만 실행됩니다.</span>
      </main>
    );
  }

  return (
    <TossPartPage partId={partId}>
      <App />
    </TossPartPage>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <CommonPartEntry />
  </React.StrictMode>
);
