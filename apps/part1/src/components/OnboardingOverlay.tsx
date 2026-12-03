import React, { useEffect, useRef, useState } from "react";

// Gamer review O1: the four numbers a first-time player meets in the first five minutes, explained once.
const ONBOARDING_KEY = "donggri-part1-onboarding-v1";

export function hasSeenOnboarding(): boolean {
  try {
    return localStorage.getItem(ONBOARDING_KEY) === "seen";
  } catch {
    return false;
  }
}

const ROWS: Array<{ label: string; body: string }> = [
  { label: "소음", body: "높을수록 먼저 들킵니다. 탄약·강행은 빠르지만 소음을 남깁니다." },
  { label: "부상 · 감염 위험", body: "하나라도 100%면 끝입니다. 끝나도 이 장 처음부터 다시 할 수 있습니다." },
  { label: "판단력 · 기력", body: "판단력이 낮으면 선택이 잠깁니다. 기력은 조우 행동의 비용이고, 0이면 탈진입니다." },
  { label: "기한", body: "이동·선택 1~4시간, 교전은 이기든 지든 1시간, 휴식 2~10시간. 기한을 넘기면 그 신호는 끊깁니다." },
];

// r219 (rubric 1/24): the window filled one whole screen; it is now two steps (premise + the two numbers that end a record, then the other two numbers + where to look things up). Same text, nothing removed.
const STEP_ROWS: ReadonlyArray<ReadonlyArray<number>> = [[0, 1], [2, 3]];

export const OnboardingOverlay: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [remember, setRemember] = useState(true);
  const [step, setStep] = useState(0);
  // Gamer review 97: the overlay opens over the briefing, so keyboard focus has to move into it, not stay on the body.
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  useEffect(() => { closeRef.current?.focus({ preventScroll: true }); }, [step]);
  const close = () => {
    if (remember) {
      try { localStorage.setItem(ONBOARDING_KEY, "seen"); } catch { /* storage unavailable */ }
    }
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
        <h2 id="part1-onboarding-title">아래 네 가지 수치가 차거나 바닥나면 기록이 끊깁니다</h2>
        {/* Gamer review 31: the game is built around getting out, not clearing a room — measured in the encounter table,
            where slipping past averages 0.62 success / 8 injury against 0.54 / 12 for everything else. Say it once. */}
        {step === 0 ? (
          <p className="onboarding-premise" data-part1-onboarding-premise="true">
            감염체를 다 쓰러뜨릴 필요는 없다. 목표는 <strong>기록을 안고 빠져나오는</strong> 것이다. 조우에서도 몰래 지나가거나 우회하는 쪽이 대체로 성공률이 높고 부상이 적다.
          </p>
        ) : null}
        <ul className="onboarding-rows" data-part1-onboarding-step={step + 1}>
          {STEP_ROWS[step].map((index) => (
            <li key={ROWS[index].label}><strong>{ROWS[index].label}</strong><span>{ROWS[index].body}</span></li>
          ))}
        </ul>
        {/* r124 review 5 (2026-10-03): 「설정」 moved from the bottom-right corner into the top row at every width — the HUD's
            button row on the map and in scenes, the scene-sense row on screens without a HUD (this briefing included). */}
        {step === 1 ? <p className="onboarding-note">지도와 장면 화면 위쪽의 수치를 누르면 뜻을 볼 수 있습니다. 글자 속도와 크기는 화면 위쪽 오른쪽 「설정」에서 바꿉니다. 누적 부담·경로 축·접근 압박·오염·기력의 뜻은 「내 정보」의 「용어 풀이」에 있고, 이 안내는 「설정」에서 다시 열 수 있습니다.</p> : null}
        <div className="onboarding-actions">
          {step === 1 ? <label><input id="part1-onboarding-remember" type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} /> 다시 보지 않기</label> : null}
          {/* The primary button comes first in the DOM (and the Tab order); 「앞으로」 follows it and is drawn to its left (CSS order), so a tool or reader that takes the first button always moves on. */}
          {step === 0
            ? <button ref={closeRef} type="button" className="primary-action tactical-frame" data-part1-onboarding-next="true" onClick={() => setStep(1)}>다음</button>
            : <button ref={closeRef} type="button" className="primary-action tactical-frame" data-part1-onboarding-close="true" onClick={close}>알겠습니다</button>}
          {step === 1 ? <button type="button" className="secondary-action tactical-frame onboarding-back" data-part1-onboarding-back="true" onClick={() => setStep(0)}>앞으로</button> : null}
        </div>
      </section>
    </div>
  );
};
