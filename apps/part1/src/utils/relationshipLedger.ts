export type RelationshipKind = "trust" | "reputation";
export type RelationshipTone = "hostile" | "neutral" | "forming" | "cooperative" | "allied";

export interface RelationshipAxis {
  key: string;
  kind: RelationshipKind;
  label: string;
  affiliation: string;
  introducedIn: "CH01" | "CH02" | "CH03" | "CH04" | "CH05";
}

export interface RelationshipEntry extends RelationshipAxis {
  score: number;
  status: string;
  tone: RelationshipTone;
}

export interface CarryLedgerEntry {
  id: string;
  label: string;
  status: string;
  detail: string;
  resolved: boolean;
}

export const P1_RELATION_AXES: readonly RelationshipAxis[] = [
  { key: "trust.npc_yoon_haein", kind: "trust", label: "윤해인", affiliation: "기록국", introducedIn: "CH01" },
  { key: "trust.npc_jung_noah", kind: "trust", label: "정노아", affiliation: "지하시장", introducedIn: "CH01" },
  { key: "trust.npc_seo_jinseo", kind: "trust", label: "서진서", affiliation: "중립 수로", introducedIn: "CH02" },
  { key: "trust.npc_ahn_bogyeong", kind: "trust", label: "안보경", affiliation: "잠실 아래층", introducedIn: "CH03" },
  { key: "trust.npc_ryu_seon", kind: "trust", label: "류세온", affiliation: "잠실 상층", introducedIn: "CH03" },
  { key: "trust.npc_han_somyeong", kind: "trust", label: "한소명", affiliation: "문정 생존권", introducedIn: "CH04" },
  { key: "trust.npc_kim_ara", kind: "trust", label: "김아라", affiliation: "아크-P 잔류 연구진", introducedIn: "CH05" },
  { key: "reputation.record_bureau", kind: "reputation", label: "기록국", affiliation: "기록과 공개", introducedIn: "CH01" },
  { key: "reputation.under_market", kind: "reputation", label: "지하시장", affiliation: "거래와 우회", introducedIn: "CH02" },
  { key: "reputation.jamsil_lower", kind: "reputation", label: "잠실 아래층", affiliation: "시설 생존자", introducedIn: "CH03" },
  { key: "reputation.jamsil_upper", kind: "reputation", label: "잠실 상층", affiliation: "격리 질서", introducedIn: "CH03" },
  { key: "reputation.munjeong_logistics", kind: "reputation", label: "문정 물류망", affiliation: "분류와 운송", introducedIn: "CH04" },
  { key: "reputation.pangyo_survivors", kind: "reputation", label: "판교 생존권", affiliation: "연구동 피난민", introducedIn: "CH05" },
] as const;

export const P1_HANDOFF_FLAG_KEYS = [
  "ch05_kim_ara_alive",
  "part1_evidence_bundle_complete",
  "part1_hidden_evidence_ch05",
  "rescued_writer",
  "left_writer",
  "baek_dohyeong_network_disabled",
  "baek_dohyeong_resolved_p1",
  "baek_dohyeong_detained",
  "baek_dohyeong_expelled",
  "baek_ledger_seized",
  "baek_forge_destroyed",
  "p2_selection_prefix_clue",
] as const;

export function isRelationshipStatKey(key: string): boolean {
  return key.startsWith("trust.") || key.startsWith("reputation.");
}

export function clampRelationshipValue(key: string, value: number): number {
  const integer = Math.round(Number(value) || 0);
  if (key.startsWith("trust.")) return Math.max(-3, Math.min(3, integer));
  if (key.startsWith("reputation.")) return Math.max(-3, Math.min(9, integer));
  return value;
}

export function isRelationshipEffectOp(op: string): boolean {
  return op === "add_trust" || op === "add_reputation";
}

function chapterNumber(chapterId: string | null | undefined): number {
  const parsed = Number(String(chapterId ?? "").replace(/^CH/u, ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

export function relationshipTier(kind: RelationshipKind, score: number): Pick<RelationshipEntry, "status" | "tone"> {
  if (kind === "trust") {
    if (score <= -3) return { status: "파탄", tone: "hostile" };
    if (score === -2) return { status: "경계", tone: "hostile" };
    if (score === -1) return { status: "유보", tone: "hostile" };
    if (score === 0) return { status: "중립", tone: "neutral" };
    if (score === 1) return { status: "협력", tone: "forming" };
    if (score === 2) return { status: "신뢰", tone: "cooperative" };
    return { status: "동맹", tone: "allied" };
  }
  if (score < 0) return { status: "배척", tone: "hostile" };
  if (score === 0) return { status: "미확인", tone: "neutral" };
  if (score <= 2) return { status: "인지", tone: "forming" };
  if (score <= 5) return { status: "협조", tone: "cooperative" };
  if (score <= 8) return { status: "신뢰", tone: "allied" };
  return { status: "연대", tone: "allied" };
}

export function getRelationshipEntries(stats: Record<string, unknown>, currentChapterId: string | null | undefined): RelationshipEntry[] {
  const current = chapterNumber(currentChapterId);
  return P1_RELATION_AXES
    .filter((axis) => chapterNumber(axis.introducedIn) <= current
      || (axis.kind === "reputation" && clampRelationshipValue(axis.key, Number(stats[axis.key] ?? 0)) !== 0))
    .map((axis) => {
      const score = clampRelationshipValue(axis.key, Number(stats[axis.key] ?? 0));
      return { ...axis, score, ...relationshipTier(axis.kind, score) };
    });
}

export function getCarryLedgerEntries(flags: Record<string, boolean>, currentChapterId: string | null | undefined): CarryLedgerEntry[] {
  const current = chapterNumber(currentChapterId);
  const rows: CarryLedgerEntry[] = [];
  if (current >= 1) {
    const rescued = Boolean(flags.rescued_writer);
    const left = Boolean(flags.left_writer);
    const signalLost = !rescued && !left && Boolean(flags.deadline_ch01_writer_missed);
    rows.push({ id: "writer", label: "강민재", status: rescued ? "구조" : left ? "현장 잔류" : signalLost ? "신호 소실" : "미결", detail: rescued ? "구조 기록이 후속 인계에 남습니다." : left ? "떠난 결정과 손실이 후속 인계에 남습니다." : signalLost ? "구조 기한을 넘겨 편집실의 신호가 끊겼습니다." : "결정이 확정되지 않았습니다.", resolved: rescued || left || signalLost });
  }
  if (current >= 2) {
    const detained = Boolean(flags.baek_dohyeong_detained);
    const expelled = Boolean(flags.baek_dohyeong_expelled);
    const resolved = Boolean(flags.baek_dohyeong_resolved_p1 && flags.baek_dohyeong_network_disabled);
    rows.push({ id: "baek", label: "백도형", status: detained ? "구금" : expelled ? "추방" : resolved ? "종결" : "미결", detail: resolved ? "백도형의 위조 유통망은 끊었습니다. 이제 그 뒤에 누가 있었는지 밝혀야 합니다." : "위조 유통망을 누가 움직이는지 더 알아봐야 합니다.", resolved });
    const ledger = Boolean(flags.baek_ledger_seized);
    const forge = Boolean(flags.baek_forge_destroyed);
    rows.push({ id: "baek-evidence", label: "위조 유통 증거", status: ledger ? "장부 압수" : forge ? "설비 파괴" : "미확보", detail: ledger ? "진짜 인증 규격의 접두 단서를 보존했습니다." : forge ? "유통망은 끊었지만 장부 기반 증거 우위는 없습니다." : "장부와 설비의 처분이 확정되지 않았습니다.", resolved: ledger || forge });
  }
  const revealedEvidence = Math.min(4, Math.max(1, current));
  const securedEvidence = Array.from({ length: revealedEvidence }, (_, index) => Boolean(flags["part1_evidence_ch0" + String(index + 1)])).filter(Boolean).length;
  if (current >= 1) rows.push({ id: "evidence-chain", label: "교차 증거", status: securedEvidence + "/" + revealedEvidence, detail: "현재까지 공개된 장의 증거만 집계합니다.", resolved: securedEvidence === revealedEvidence });
  if (current >= 5) {
    const hidden = Boolean(flags.part1_hidden_evidence_ch05);
    rows.push({ id: "hidden-evidence", label: "미러센터 숨은 증거", status: hidden ? "확보" : "미확보", detail: hidden ? "최종 판정에 쓰일 별도 증거입니다." : "확보되지 않은 증거를 추측하지 않습니다.", resolved: hidden });
    const alive = Boolean(flags.ch05_kim_ara_alive);
    rows.push({ id: "kim-ara", label: "김아라", status: alive ? "생존 확인" : "확인 전", detail: alive ? "김아라가 살아 있다는 소식을 다음 거점에 전합니다." : "김아라가 살아 있다는 소식은 아직 닿지 않았습니다.", resolved: alive });
  }
  return rows;
}
