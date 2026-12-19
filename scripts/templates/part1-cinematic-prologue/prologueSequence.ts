export type PrologueTone = "ash" | "signal" | "operator" | "choice";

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
}

export const PROLOGUE_BEATS: readonly PrologueBeat[] = [
  {
    id: "city",
    indexLabel: "기록 01",
    signalLabel: "서울권 방송망 // 응답 없음",
    title: "서울은 길보다 먼저 신호를 잃었다.",
    body: "대피 방송이 멎은 뒤에도, 여의도의 송신탑 하나는 꺼지지 않았다.",
    artKey: "teaser_ch01_entry",
    fallback: "/generated/images/teaser_ch01_entry.webp",
    durationMs: 7000,
    revealMs: 1900,
    tone: "ash",
  },
  {
    id: "call",
    indexLabel: "기록 02",
    signalLabel: "여의도 폐방송동 // 미확인 호출 반복",
    title: "끊긴 구조 요청 아래에서, 같은 호출이 되돌아왔다.",
    body: "잡음 속 문장은 짧았다. ‘독도 관문 정상.’ 발신자는 없고, 회선만 살아 있었다.",
    artKey: "bg_ch01_yeouido_ash_primary",
    fallback: "/generated/images/bg_ch01_yeouido_ash_primary.webp",
    durationMs: 7000,
    revealMs: 2100,
    tone: "signal",
  },
  {
    id: "line",
    indexLabel: "기록 03",
    signalLabel: "현장선 개방 // 교신 유지",
    title: "서지훈은 현장으로, 윤해인은 교신선에 남았다.",
    body: "기록국은 마지막 송신 기록을 회수하라고 명령했다. 돌아오는 길까지 보장한 사람은 없었다.",
    artKey: "/generated/images/poster_ch01_yeouido_ash.webp",
    fallback: "/generated/images/poster_ch01_yeouido_ash.webp",
    durationMs: 7000,
    revealMs: 2100,
    tone: "operator",
  },
  {
    id: "cost",
    indexLabel: "기록 04",
    signalLabel: "첫 작전 // 선택 대기",
    title: "현장에서는 사람과 기록이 같은 시간을 요구한다.",
    body: "먼저 데리고 나오는 하나가, 끝내 남겨 둘 하나를 결정한다.",
    artKey: "/generated/images/poster_ch01_yeouido_ash.webp",
    fallback: "/generated/images/poster_ch01_yeouido_ash.webp",
    durationMs: 7000,
    revealMs: 1800,
    tone: "choice",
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
