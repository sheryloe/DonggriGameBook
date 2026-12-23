export type NarrativeStress = "calm" | "warning" | "critical" | "combat";

export type NarrativeUrgencySignal = {
  id: string;
  label: string;
  value: string;
  level: Exclude<NarrativeStress, "calm" | "combat"> | "combat";
  ratio: number;
};

export type NarrativeUrgency = {
  stress: NarrativeStress;
  label: string;
  headline: string;
  detail: string;
  stage: 0 | 1 | 2 | 3;
  signals: NarrativeUrgencySignal[];
};

export type NarrativeUrgencyInput = {
  partId: "P1" | "P2" | "P3" | "P4";
  stats: Record<string, unknown>;
  battleStatus?: string | null;
  failState?: { reason?: string } | null;
  screen?: string | null;
  eventType?: string | null;
  authoredBlackout?: boolean;
  chapterInitialized?: boolean;
};

const clamp = (value: number, minimum = 0, maximum = 1) => Math.max(minimum, Math.min(maximum, value));

function readNumber(stats: Record<string, unknown>, key: string): number | null {
  const value = Number(stats[key]);
  return Number.isFinite(value) ? value : null;
}

function risingSignal(
  signals: NarrativeUrgencySignal[],
  id: string,
  label: string,
  value: number | null,
  warningAt: number,
  criticalAt: number,
  displayValue = value === null ? "-" : String(value)
): void {
  if (value === null || value < warningAt) return;
  const level = value >= criticalAt ? "critical" : "warning";
  signals.push({ id, label, value: displayValue, level, ratio: clamp(value / criticalAt) });
}

function rankSignal(signal: NarrativeUrgencySignal): number {
  const level = signal.level === "combat" ? 3 : signal.level === "critical" ? 2 : 1;
  return level * 10 + signal.ratio;
}

function stressFromSignals(signals: NarrativeUrgencySignal[]): NarrativeStress {
  if (signals.some((signal) => signal.level === "combat")) return "combat";
  if (signals.some((signal) => signal.level === "critical")) return "critical";
  if (signals.some((signal) => signal.level === "warning")) return "warning";
  return "calm";
}

function stageFor(stress: NarrativeStress): 0 | 1 | 2 | 3 {
  if (stress === "combat") return 3;
  if (stress === "critical") return 2;
  if (stress === "warning") return 1;
  return 0;
}

export function deriveNarrativeUrgency(input: NarrativeUrgencyInput): NarrativeUrgency {
  const signals: NarrativeUrgencySignal[] = [];
  const { stats } = input;

  if (input.battleStatus === "active" || input.screen === "combat_arena") {
    signals.push({ id: "combat", label: "적 접촉", value: "교전 중", level: "combat", ratio: 1 });
  } else if (input.screen === "boss_intro" || input.eventType === "boss" || input.eventType === "combat") {
    signals.push({ id: "boss", label: "결전 접근", value: "행동 대기", level: "combat", ratio: 1 });
  }

  const failReason = input.failState?.reason;
  if (failReason === "fail" || failReason === "setback") {
    signals.push({
      id: failReason,
      label: failReason === "setback" ? "후퇴 대가" : "작전 실패",
      value: failReason === "setback" ? "손실 확정" : "경로 폐쇄",
      level: "critical",
      ratio: 1
    });
  }

  const hp = readNumber(stats, "hp");
  const maxHp = readNumber(stats, "max_hp");
  if (hp !== null && maxHp !== null && maxHp > 0) {
    const remaining = clamp(hp / maxHp);
    if (remaining <= 0.6) {
      signals.push({
        id: "hp",
        label: "생존력",
        value: `${Math.round(remaining * 100)}%`,
        level: remaining <= 0.35 ? "critical" : "warning",
        ratio: clamp(1 - remaining)
      });
    }
  }

  risingSignal(signals, "noise", "소음", readNumber(stats, "noise"), 8, 12);
  risingSignal(signals, "contamination", "오염", readNumber(stats, "contamination"), 6, 10);

  if (input.partId === "P2") {
    const queue = Math.max(0, readNumber(stats, "queue_pressure") ?? 0);
    const flood = Math.max(0, readNumber(stats, "flood_pressure") ?? 0);
    const pursuit = Math.max(0, readNumber(stats, "pursuit_meter") ?? 0);
    const gatePressure = queue + flood * 2 + pursuit * 2;
    risingSignal(
      signals,
      "p2_gate_pressure",
      "관문 압력",
      gatePressure,
      3,
      9,
      `${gatePressure} · 대기 ${queue} / 침수 ${flood} / 추적 ${pursuit}`
    );
    risingSignal(signals, "smoke_density", "연기 농도", readNumber(stats, "smoke_density"), 2, 4);
  }

  if (input.partId === "P3" && input.chapterInitialized !== false) {
    const power = readNumber(stats, "power_router");
    if (power !== null && power <= 1) {
      signals.push({
        id: "p3_power",
        label: "현장 전력",
        value: power <= 0 ? "단절" : `${power}칸`,
        level: power <= 0 ? "critical" : "warning",
        ratio: power <= 0 ? 1 : 0.68
      });
    }
    risingSignal(signals, "p3_sacrifice", "희생 부담", readNumber(stats, "p3.sacrifice_load"), 1, 3);
  }

  if (input.partId === "P4") {
    risingSignal(signals, "p4_capacity", "수용 압박", readNumber(stats, "capacity_pressure"), 2, 5);
    risingSignal(signals, "p4_route_strain", "노선 균열", readNumber(stats, "route.strain"), 2, 4);
  }

  const urgentEventTypes = new Set(["danger", "extraction"]);
  if (signals.length === 0 && (input.authoredBlackout || urgentEventTypes.has(input.eventType ?? ""))) {
    signals.push({ id: "authored_pressure", label: "중대 장면", value: "선택 집중", level: "warning", ratio: 0.55 });
  }

  signals.sort((left, right) => rankSignal(right) - rankSignal(left));
  const stress = stressFromSignals(signals);
  const lead = signals[0];
  const stage = stageFor(stress);
  const detail = signals.length > 0
    ? signals.slice(0, 3).map((signal) => `${signal.label} ${signal.value}`).join(" · ")
    : "현재 확인된 압박 수치 없음";

  const baseHeadline = stress === "combat"
    ? "접촉 발생 — 지금 행동이 생존선을 결정합니다"
    : stress === "critical"
      ? `${lead?.label ?? "현장 압박"}이 붕괴선에 닿았습니다`
      : stress === "warning"
        ? `${lead?.label ?? "현장 압박"}이 위험선으로 올라갑니다`
        : "현장 압박 안정";
  const headline = lead?.id === "setback"
    ? "후퇴 비용이 다음 장면까지 남았습니다."
    : lead?.id === "fail"
      ? "작전 실패가 다음 선택 경로를 닫았습니다."
      : baseHeadline;
  const label = stress === "combat"
    ? "즉시 대응"
    : stress === "critical"
      ? "붕괴 임박"
      : stress === "warning"
        ? "압박 상승"
        : "안정";

  return { stress, label, headline, detail, stage, signals };
}
