import React, { useEffect, useRef, useState } from "react";
import { currentRunKey } from "../utils/runClock";

// Gamer review O1: the four numbers a first-time player meets in the first five minutes, explained once.
const ONBOARDING_KEY = "donggri-part1-onboarding-v1";

// r280 (r271 eval B 9): resuming on the chapter 1 briefing opened the window again from page 1 when 「다시 보지 않기」 was off, or when the page was closed on page 2.
// Both are now kept for the record they happened in: closed = not shown again in this record, page 1 read = the window opens on page 2. A new record starts over unless 「다시 보지 않기」 was on.
function readOnboarding(): string | null {
  try { return localStorage.getItem(ONBOARDING_KEY); } catch { return null; }
}
function writeOnboarding(value: string): void {
  try { localStorage.setItem(ONBOARDING_KEY, value); } catch { /* storage unavailable */ }
}

export function hasSeenOnboarding(): boolean {
  const value = readOnboarding();
  return value === "seen" || value === `closed:${currentRunKey()}`;
}

const ROWS: Array<{ label: string; body: string }> = [
  { label: "소음", body: "높을수록 발각되기 쉽습니다." },
  { label: "부상 · 감염 위험", body: "하나라도 100%면 끝입니다. 끝나도 이 장 처음부터 다시 할 수 있습니다." },
  { label: "판단력 · 기력", body: "판단력이 낮으면 선택이 잠깁니다. 기력은 조우 행동의 비용이고, 0이면 탈진입니다." },
  { label: "기한", body: "이동이나 휴식에 시간이 듭니다. 지도 카드에서 이동 시간과 남은 기한을 확인하세요." },
];

// r219 (rubric 1/24): the window filled one whole screen; it is now two steps (premise + the two numbers that end a record, then the other two numbers + where to look things up). Same text, nothing removed.
const STEP_ROWS: ReadonlyArray<ReadonlyArray<number>> = [[0, 1], [2, 3]];

export const OnboardingOverlay: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [remember, setRemember] = useState(true);
  const [step, setStep] = useState(() => (readOnboarding() === `page2:${currentRunKey()}` ? 1 : 0));
  // Gamer review 97: the overlay opens over the briefing, so keyboard focus has to move into it, not stay on the body.
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  useEffect(() => { closeRef.current?.focus({ preventScroll: true }); }, [step]);
  const close = () => {
    if (remember) writeOnboarding("seen");
    else if (readOnboarding() !== "seen") writeOnboarding(`closed:${currentRunKey()}`);
    onClose();
    // Give focus back to the screen the overlay sat on instead of dropping it to <body>.
    window.setTimeout(() => {
      const target = document.querySelector<HTMLElement>("main h1") ?? document.querySelector<HTMLElement>("main");
      if (target && !target.hasAttribute("tabindex")) target.tabIndex = -1;
      target?.focus({ preventScroll: true });
    }, 0);
  };
  // a11y: aria-modal promises the rest of the page is inert — keep Tab inside, and let Escape close like 「알겠습니다」.
  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") { event.preventDefault(); close(); return; }
    if (event.key !== "Tab") return;
    const focusable = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>("button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])") ?? []);
    if (focusable.length === 0) return;
    const first = focusable[0], last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  };
  return (
    <div ref={dialogRef} className="onboarding-overlay" role="dialog" aria-modal="true" aria-labelledby="part1-onboarding-title" data-part1-onboarding="true" onKeyDown={handleKeyDown}>
      <section className="onboarding-card tactical-frame">
        <p className="eyebrow">처음 5분에 알아둘 것 · {step + 1}/2</p>
        <h2 id="part1-onboarding-title">{step === 0 ? "기록을 들고 탈출하세요" : "기력과 기한을 확인하세요"}</h2>
        {/* Gamer review 31: the game is built around getting out, not clearing a room — measured in the encounter table,
            where slipping past averages 0.62 success / 8 injury against 0.54 / 12 for everything else. Say it once. */}
        {step === 0 ? (
          <p className="onboarding-premise" data-part1-onboarding-premise="true">
            조우에서는 몰래 지나가거나 우회할 수도 있습니다.
          </p>
        ) : null}
        <ul className="onboarding-rows" data-part1-onboarding-step={step + 1}>
          {STEP_ROWS[step].map((index) => (
            <li key={ROWS[index].label}><strong>{ROWS[index].label}</strong><span>{ROWS[index].body}</span></li>
          ))}
        </ul>
        {/* r124 review 5 (2026-10-03): 「설정」 moved from the bottom-right corner into the top row at every width — the HUD's
            button row on the map and in scenes, the scene-sense row on screens without a HUD (this briefing included). */}
        {step === 1 ? <p className="onboarding-note">용어는 「내 정보」에서, 이 안내는 「설정」에서 다시 볼 수 있습니다.</p> : null}
        <div className="onboarding-actions">
          {step === 1 ? <label><input id="part1-onboarding-remember" type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} /> 다시 보지 않기</label> : null}
          {/* The primary button comes first in the DOM (and the Tab order); 「앞으로」 follows it and is drawn to its left (CSS order), so a tool or reader that takes the first button always moves on. */}
          {step === 0
            ? <button ref={closeRef} type="button" className="primary-action tactical-frame" data-part1-onboarding-next="true" onClick={() => { if (!hasSeenOnboarding()) writeOnboarding(`page2:${currentRunKey()}`); setStep(1); }}>다음</button>
            : <button ref={closeRef} type="button" className="primary-action tactical-frame" data-part1-onboarding-close="true" onClick={close}>알겠습니다</button>}
          {step === 1 ? <button type="button" className="secondary-action tactical-frame onboarding-back" data-part1-onboarding-back="true" onClick={() => setStep(0)}>이전</button> : null}
        </div>
      </section>
    </div>
  );
};
