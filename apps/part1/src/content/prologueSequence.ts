export type PrologueTone = "ash" | "signal" | "operator" | "choice";

export type PrologueMotionPreset = "approach" | "search" | "hold" | "reveal";

export interface PrologueBeat {
  id: "city" | "call" | "line" | "cost";
  indexLabel: string;
  signalLabel: string;
  title: string;
  body: string;
  artKey: string;
  fallback: string;
  durationMs: number;
  revealMs: number;
  tone: PrologueTone;
  desktopPosition: string;
  mobilePosition: string;
  motionPreset: PrologueMotionPreset;
  videoSlot: {
    id: string;
    src: null;
  };
}

export const PROLOGUE_BEATS: readonly PrologueBeat[] = [
  {
    id: "city",
    indexLabel: "기록 01",
    signalLabel: "서울권 방송망 // 응답 없음",
    title: "서울은 길보다 먼저 신호를 잃었다.",
    body: "대피 방송이 멎은 뒤에도, 여의도의 송신탑 하나는 꺼지지 않았다.",
    artKey: "/generated/images/teaser_ch01_entry.webp",
    fallback: "/generated/images/teaser_ch01_entry.webp",
    durationMs: 6600,
    revealMs: 1900,
    tone: "ash",
    desktopPosition: "50% 50%",
    mobilePosition: "58% 50%",
    motionPreset: "approach",
    videoSlot: { id: "P1_CH01_PROLOGUE_CITY", src: null },
  },
  {
    id: "call",
    indexLabel: "기록 02",
    signalLabel: "여의도 폐방송동 // 미확인 호출 반복",
    title: "끊긴 구조 요청 아래에서, 같은 호출이 되돌아왔다.",
    body: "잡음 속 문장은 짧았다. ‘독도 관문 정상.’ 사태 214일째까지 어느 회선도 ‘정상’을 보고한 적이 없었다.",
    artKey: "/generated/images/teaser_ch01_pressure.webp",
    fallback: "/generated/images/teaser_ch01_pressure.webp",
    durationMs: 5000,
    revealMs: 2100,
    tone: "signal",
    desktopPosition: "52% 50%",
    mobilePosition: "61% 50%",
    motionPreset: "search",
    videoSlot: { id: "P1_CH01_PROLOGUE_CALL", src: null },
  },
  {
    id: "line",
    indexLabel: "기록 03",
    signalLabel: "현장선 개방 // 교신 유지",
    title: "서지훈은 현장으로, 윤해인은 회선을 연 채 그 옆에 섰다.",
    body: "기록국은 마지막 송신 기록을 회수하라고 명령했다. 돌아오는 길까지 보장한 사람은 없었다.",
    artKey: "/generated/images/bg_ch01_yeouido_ash_primary.webp",
    fallback: "/generated/images/bg_ch01_yeouido_ash_primary.webp",
    durationMs: 5000,
    revealMs: 2100,
    tone: "operator",
    desktopPosition: "53% 50%",
    mobilePosition: "62% 50%",
    motionPreset: "hold",
    videoSlot: { id: "P1_CH01_PROLOGUE_LINE", src: null },
  },
  {
    id: "cost",
    indexLabel: "기록 04",
    signalLabel: "첫 작전 // 선택 대기",
    title: "방송동 안에서는 사람과 기록을 둘 다 챙겨 나올 수 없다.",
    body: "사람부터 찾을지 기록부터 건질지, 안에 들어가면 바로 정해야 한다.",
    artKey: "/generated/images/teaser_ch01_preclimax.webp",
    fallback: "/generated/images/teaser_ch01_preclimax.webp",
    durationMs: 5000,
    revealMs: 1800,
    tone: "choice",
    desktopPosition: "54% 50%",
    mobilePosition: "57% 50%",
    motionPreset: "reveal",
    videoSlot: { id: "P1_CH01_PROLOGUE_COST", src: null },
  },
] as const;

export const PROLOGUE_TOTAL_DURATION_MS = PROLOGUE_BEATS.reduce(
  (total, beat) => total + beat.durationMs,
  0,
);

export const PROLOGUE_FORBIDDEN_REVEALS = [
  "독도 인증값",
  "접근 인증",
  "identity_auth",
  "health_clear",
  "route_code",
  "capacity_slot",
  "C.M.",
  "차문식",
  "ARK-P",
] as const;
