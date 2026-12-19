import React from "react";
import ReactDOM from "react-dom/client";
import Part1App from "../../part1/src/App";
import { Part1TossSurfaceBridge } from "./Part1TossSurfaceBridge";
import { requestedPartId } from "./partRouting";
import { TossPartPage } from "./TossPartPage";
import "./styles.css";

const requested = requestedPartId(window.location, import.meta.env.VITE_PART_ID);

function Part1Entry() {
  if (requested !== "P1") {
    return (
      <main className="toss-redirect-screen" role="alert">
        <strong>P1 전용 진입점이 잘못 호출되었습니다.</strong>
        <span>전체 Part 화면으로 돌아가 다시 시작해 주세요.</span>
      </main>
    );
  }

  return (
    <TossPartPage partId="P1">
      <Part1TossSurfaceBridge />
      <Part1App />
    </TossPartPage>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Part1Entry />
  </React.StrictMode>
);
