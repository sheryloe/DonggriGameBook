#!/usr/bin/env node

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const repoRoot = path.resolve(import.meta.dirname, "..");
const backupRoot = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-14\\p1-narrative-systems";
const stage = process.argv.find((arg) => arg.startsWith("--stage="))?.slice("--stage=".length) ?? null;
const apply = process.argv.includes("--apply");
const confirmed = process.argv.includes("--confirm-part1-narrative-systems");
const allowedStages = new Set(["repeat-budget", "quest-state", "relation-ledger", "relation-gates", "relation-truth", "relation-contract-truth", "encounter-contract-truth", "gameplay-finish-truth"]);

const repeatEventIds = {
  CH01: ["EV_CH01_CONCOURSE_CACHE"],
  CH02: ["EV_CH02_MARKET_BACKALLEY_LOOP", "EV_CH02_COLD_CRAWL"],
  CH03: ["EV_CH03_LUXURY_SCAVENGE"],
  CH04: ["EV_CH04_VENDOR_BARTER", "EV_CH04_TUNNEL_CACHE"],
  CH05: ["EV_CH05_SERVER_PURGE", "EV_CH05_LOBBY_SCAN"],
};

const relationGateSpecs = [
  { chapterId: "CH01", eventId: "EV_CH01_SIGNAL_RELAY_DEFENSE", choiceId: "ch01_signal_defense_hold", conditions: ["trust.npc_yoon_haein>=2"], npcIds: ["npc_yoon_haein"], conditionLabel: "윤해인 신뢰", conditionHint: "송신 유지 판단을 맡길 만큼 앞선 선택으로 신뢰를 쌓아야 합니다.", currentLabel: "관계 원장에서 확인" },
  { chapterId: "CH04", eventId: "EV_CH04_EXTRACTION_PREP", choiceId: "ch04_extract_run", conditions: ["trust.npc_han_somyeong>=2"], npcIds: ["npc_han_somyeong"], conditionLabel: "부상 · 한소명 신뢰", conditionHint: "몸이 버티고 한소명이 퇴로 선두를 맡길 만큼 신뢰해야 합니다.", currentLabel: "부상과 관계 원장에서 확인" },
  { chapterId: "CH05", eventId: "EV_CH05_DATA_ACCESS", choiceId: "ch05_data_broadcast", conditions: ["trust.npc_kim_ara>=2", "reputation.record_bureau>=3"], npcIds: ["npc_kim_ara", "npc_yoon_haein"], conditionLabel: "김아라 협력 · 기록국 공개 기반", conditionHint: "김아라를 먼저 살리고, 이전 장에서 기록 공개의 신뢰를 쌓아야 합니다.", currentLabel: "감염과 관계 원장에서 확인" },
  { chapterId: "CH04", eventId: "EV_CH04_SECURITY_BADGES", choiceId: "ch04_badge_forge", conditions: ["reputation.under_market>=3"], npcIds: [], conditionLabel: "암시장 인맥", conditionHint: "위조 단말 경로를 열 만큼 암시장과 거래 기록을 쌓아야 합니다.", currentLabel: "세력 관계 원장에서 확인" },
  { chapterId: "CH04", eventId: "EV_CH04_LINE_PREP", choiceId: "ch04_line_people_first", conditions: ["reputation.jamsil_lower>=3"], npcIds: [], conditionLabel: "잠실 하층 협조", conditionHint: "생존자 배치를 먼저 맡길 만큼 잠실 하층의 협조가 필요합니다.", currentLabel: "세력 관계 원장에서 확인" },
  { chapterId: "CH05", eventId: "EV_CH05_COOLING_MANIFOLD", choiceId: "ch05_manifold_keep_two", conditions: ["reputation.munjeong_logistics>=3"], npcIds: [], conditionLabel: "문정 물류망 협조", conditionHint: "냉각 라인 두 개의 우선권을 정할 만큼 물류망의 협조가 필요합니다.", currentLabel: "세력 관계 원장에서 확인" },
  { chapterId: "CH05", eventId: "EV_CH05_BUNKER_RATIONS", choiceId: "ch05_bunker_respect_line", conditions: ["reputation.pangyo_survivors>=3"], npcIds: [], conditionLabel: "판교 생존자 신뢰", conditionHint: "분필선을 공동 규칙으로 지킬 만큼 판교 생존자들의 신뢰가 필요합니다.", currentLabel: "세력 관계 원장에서 확인" },
];

const targetsByStage = {
  "repeat-budget": [
    "apps/part1/src/store/gameStore.ts",
    "apps/part1/src/engine/eventRunner.ts",
    "apps/part1/src/screens/ChapterMapScreen.tsx",
    "private/content/data/chapters/ch01.json",
    "private/content/data/chapters/ch02.json",
    "private/content/data/chapters/ch03.json",
    "private/content/data/chapters/ch04.json",
    "private/content/data/chapters/ch05.json",
    "public/runtime-content/game-content-pack.json",
    "package.json",
  ],
  "quest-state": [
    "apps/part1/src/utils/questState.ts",
    "apps/part1/src/components/QuestJournal.tsx",
    "apps/part1/src/components/StatsModal.tsx",
    "apps/part1/src/screens/ResultScreen.tsx",
    "package.json",
  ],
  "relation-ledger": [
    "apps/part1/src/utils/relationshipLedger.ts",
    "apps/part1/src/components/RelationshipLedger.tsx",
    "apps/part1/src/components/StatsModal.tsx",
    "apps/part1/src/screens/ResultScreen.tsx",
    "package.json",
  ],
  "relation-gates": [
    "apps/part1/src/utils/relationshipLedger.ts",
    "apps/part1/src/components/RelationshipLedger.tsx",
    "apps/part1/src/screens/EventScreen.tsx",
    "apps/part1/src/engine/conditions.ts",
    "apps/part1/src/store/gameStore.ts",
    "apps/part1/src/engine/eventRunner.ts",
    "private/content/data/chapters/ch01.json",
    "private/content/data/chapters/ch04.json",
    "private/content/data/chapters/ch05.json",
    "public/runtime-content/game-content-pack.json",
    "package.json",
  ],
  "relation-truth": [
    "private/content/data/chapters/ch01.json",
    "public/runtime-content/game-content-pack.json",
    "scripts/test-part1-encounter-choice-copy.mjs",
  ],
  "relation-contract-truth": [
    "scripts/audit-part1-relation-ledger.mjs",
    "scripts/test-part1-relation-ledger-contract.ts",
  ],
  "encounter-contract-truth": [
    "scripts/test-part1-encounter-choice-copy.mjs",
  ],
  "gameplay-finish-truth": [
    "scripts/audit-part1-gameplay-finish.mjs",
  ],
};

const questStateSource = `import type { Chapter, GameState, Objective, QuestTrack } from "../types/game";
import { checkConditions } from "../engine/conditions";

export type QuestStatus = "locked" | "active" | "completed" | "failed";

export interface QuestStateView {
  quest: QuestTrack;
  status: QuestStatus;
  completedObjectives: number;
  totalObjectives: number;
}

export function isQuestObjectiveComplete(objective: Objective, state: Pick<GameState, "completedEvents" | "stats" | "flags" | "inventory">): boolean {
  const conditions = objective.complete_when ?? [];
  if (conditions.length === 0) return false;
  return conditions.some((condition) => condition.startsWith("event:")
    ? state.completedEvents.includes(condition.replace(/^event:/u, ""))
    : checkConditions([condition], state));
}

export function getQuestStates(chapter: Chapter, state: Pick<GameState, "currentEventId" | "completedEvents" | "failedQuestIds" | "stats" | "flags" | "inventory">): QuestStateView[] {
  const objectives = new Map(chapter.objectives.map((objective) => [objective.objective_id, objective]));
  return (chapter.quest_tracks ?? []).map((quest) => {
    const questObjectives = (quest.objective_ids ?? []).map((objectiveId) => objectives.get(objectiveId)).filter((objective): objective is Objective => Boolean(objective));
    const completedObjectives = questObjectives.filter((objective) => isQuestObjectiveComplete(objective, state)).length;
    const completedByEvent = Boolean(quest.completion_event_id && state.completedEvents.includes(quest.completion_event_id));
    const completedByObjectives = !quest.completion_event_id && questObjectives.length > 0 && completedObjectives === questObjectives.length;
    const entered = Boolean(quest.entry_event_id && (state.currentEventId === quest.entry_event_id || state.completedEvents.includes(quest.entry_event_id)));
    const unlocked = quest.kind === "main" || (quest.unlock_when?.length ?? 0) === 0 || checkConditions(quest.unlock_when, state) || entered;
    const status: QuestStatus = state.failedQuestIds.includes(quest.quest_track_id)
      ? "failed"
      : completedByEvent || completedByObjectives
        ? "completed"
        : unlocked
          ? "active"
          : "locked";
    return { quest, status, completedObjectives, totalObjectives: questObjectives.length };
  });
}
`;

const questJournalSource = `import React from "react";
import { useGameStore } from "../store/gameStore";
import { contentLoader } from "../loaders/contentLoader";
import { getQuestStates, type QuestStatus } from "../utils/questState";

const STATUS_LABEL: Record<QuestStatus, string> = {
  locked: "잠김",
  active: "진행 중",
  completed: "완료",
  failed: "실패",
};

const STATUS_COLOR: Record<QuestStatus, string> = {
  locked: "var(--text-muted)",
  active: "var(--gold-color)",
  completed: "var(--accent-color)",
  failed: "#ff8f86",
};

export const QuestJournal: React.FC<{ variant?: "journal" | "result" }> = ({ variant = "journal" }) => {
  const store = useGameStore();
  const chapter = contentLoader.getChapter(store.currentChapterId ?? "");
  if (!chapter) return null;
  const quests = getQuestStates(chapter, store);
  const counts = Object.fromEntries((["locked", "active", "completed", "failed"] as QuestStatus[]).map((status) => [status, quests.filter((entry) => entry.status === status).length])) as Record<QuestStatus, number>;

  return (
    <section className={\`quest-journal tactical-frame quest-journal-\${variant}\`} data-testid="part1-quest-journal" style={{ marginTop: "16px", padding: "14px", border: "1px solid rgba(156,207,214,0.18)", background: "rgba(0,0,0,0.24)" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
        <div>
          <p className="eyebrow">작전 의뢰</p>
          <strong>{chapter.title} 퀘스트</strong>
        </div>
        <span className="status-chip">진행 {counts.active} · 완료 {counts.completed} · 실패 {counts.failed}</span>
      </header>
      <ol style={{ listStyle: "none", padding: 0, margin: "12px 0 0", display: "grid", gap: "8px" }}>
        {quests.map(({ quest, status, completedObjectives, totalObjectives }) => {
          const locked = status === "locked";
          return (
            <li key={quest.quest_track_id} data-quest-id={quest.quest_track_id} data-quest-status={status} style={{ padding: "10px", borderLeft: \`3px solid \${STATUS_COLOR[status]}\`, background: "rgba(255,255,255,0.025)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: "12px" }}>
                <strong style={{ color: locked ? "var(--text-muted)" : "var(--text-main)" }}>{locked ? "미확인 의뢰" : quest.title}</strong>
                <span style={{ color: STATUS_COLOR[status], fontFamily: "var(--mono-family)", fontSize: "0.72rem", whiteSpace: "nowrap" }}>{STATUS_LABEL[status]}</span>
              </div>
              <p style={{ margin: "5px 0 0", color: "var(--text-muted)", fontSize: "0.78rem", lineHeight: 1.45 }}>{locked ? "현장 조건을 충족하면 세부 정보가 열립니다." : quest.summary}</p>
              {!locked && totalObjectives > 0 ? <small style={{ display: "block", marginTop: "5px", color: "var(--text-muted)" }}>목표 {completedObjectives}/{totalObjectives}</small> : null}
            </li>
          );
        })}
      </ol>
    </section>
  );
};
`;

const relationshipLedgerSource = `export type RelationshipKind = "trust" | "reputation";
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
  { key: "trust.npc_jung_noah", kind: "trust", label: "정노아", affiliation: "암시장", introducedIn: "CH02" },
  { key: "trust.npc_seo_jinseo", kind: "trust", label: "서진서", affiliation: "중립 수로", introducedIn: "CH02" },
  { key: "trust.npc_ahn_bogyeong", kind: "trust", label: "안보경", affiliation: "잠실 하층", introducedIn: "CH03" },
  { key: "trust.npc_ryu_seon", kind: "trust", label: "류선", affiliation: "잠실 상층", introducedIn: "CH03" },
  { key: "trust.npc_han_somyeong", kind: "trust", label: "한소명", affiliation: "문정 생존권", introducedIn: "CH04" },
  { key: "trust.npc_kim_ara", kind: "trust", label: "김아라", affiliation: "ARK-P 잔류 연구진", introducedIn: "CH05" },
  { key: "reputation.record_bureau", kind: "reputation", label: "기록국", affiliation: "기록과 공개", introducedIn: "CH01" },
  { key: "reputation.under_market", kind: "reputation", label: "암시장", affiliation: "거래와 우회", introducedIn: "CH02" },
  { key: "reputation.jamsil_lower", kind: "reputation", label: "잠실 하층", affiliation: "시설 생존자", introducedIn: "CH03" },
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
    .filter((axis) => chapterNumber(axis.introducedIn) <= current)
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
    rows.push({ id: "writer", label: "강민재", status: rescued ? "구조" : left ? "현장 잔류" : "미결", detail: rescued ? "구조 기록이 후속 인계에 남습니다." : left ? "떠난 결정과 손실이 후속 인계에 남습니다." : "결정이 확정되지 않았습니다.", resolved: rescued || left });
  }
  if (current >= 2) {
    const detained = Boolean(flags.baek_dohyeong_detained);
    const expelled = Boolean(flags.baek_dohyeong_expelled);
    const resolved = Boolean(flags.baek_dohyeong_resolved_p1 && flags.baek_dohyeong_network_disabled);
    rows.push({ id: "baek", label: "백도형 개인선", status: detained ? "구금" : expelled ? "추방" : resolved ? "종결" : "미결", detail: resolved ? "개인 악역은 P1에서 끝났고 책임의 다음 층위만 남습니다." : "위조 유통망의 책임 판정이 남아 있습니다.", resolved });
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
    rows.push({ id: "kim-ara", label: "김아라", status: alive ? "생존 확인" : "확인 전", detail: alive ? "생존 상태가 후속 인계에 남습니다." : "비생존을 추정하지 않고 미확정으로 기록합니다.", resolved: alive });
  }
  return rows;
}
`;

const relationshipLedgerComponentSource = `import React from "react";
import { useGameStore } from "../store/gameStore";
import { getCarryLedgerEntries, getRelationshipEntries } from "../utils/relationshipLedger";

const TONE_COLOR = {
  hostile: "#ff8f86",
  neutral: "var(--text-muted)",
  forming: "var(--gold-color)",
  cooperative: "var(--accent-color)",
  allied: "#8fe3b1",
} as const;

export const RelationshipLedger: React.FC<{ variant?: "journal" | "result" }> = ({ variant = "journal" }) => {
  const { stats, flags, currentChapterId } = useGameStore();
  const relationships = getRelationshipEntries(stats, currentChapterId);
  const carryRows = getCarryLedgerEntries(flags, currentChapterId);

  return (
    <section className={"relationship-ledger tactical-frame relationship-ledger-" + variant} data-testid="part1-relationship-ledger" style={{ marginTop: "16px", padding: "14px", border: "1px solid rgba(255,176,110,0.2)", background: "rgba(0,0,0,0.24)" }}>
      <header>
        <p className="eyebrow">관계망 · 인계 기록</p>
        <strong>누가 우리 선택을 기억하는가</strong>
      </header>
      <div style={{ marginTop: "12px", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "8px" }}>
        {relationships.map((entry) => (
          <article key={entry.key} data-relation-key={entry.key} data-relation-status={entry.tone} style={{ padding: "10px", background: "rgba(255,255,255,0.025)", borderLeft: "3px solid " + TONE_COLOR[entry.tone] }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: "10px" }}>
              <strong>{entry.label}</strong>
              <span style={{ color: TONE_COLOR[entry.tone], fontSize: "0.72rem" }}>{entry.status}</span>
            </div>
            <small style={{ color: "var(--text-muted)" }}>{entry.affiliation} · 현장에서 확인된 관계</small>
          </article>
        ))}
      </div>
      <div style={{ marginTop: "14px" }}>
        <p className="panel-label">후속 인계 원장</p>
        <ol style={{ listStyle: "none", padding: 0, margin: "8px 0 0", display: "grid", gap: "8px" }}>
          {carryRows.map((row) => (
            <li key={row.id} data-carry-id={row.id} data-carry-resolved={row.resolved ? "true" : "false"} style={{ padding: "10px", background: "rgba(255,255,255,0.02)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: "10px" }}><strong>{row.label}</strong><span className="status-chip">{row.status}</span></div>
              <p style={{ margin: "5px 0 0", color: "var(--text-muted)", fontSize: "0.76rem", lineHeight: 1.45 }}>{row.detail}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
};
`;

function sha256(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function attemptId() {
  return `${new Date().toISOString().replace(/[-:.TZ]/gu, "").slice(0, 17)}-${crypto.randomBytes(4).toString("hex")}`;
}

function read(relativePath) {
  const absolutePath = path.resolve(repoRoot, relativePath);
  if (!absolutePath.startsWith(`${repoRoot}${path.sep}`)) throw new Error(`path_boundary_failed:${relativePath}`);
  return fs.readFileSync(absolutePath);
}

function gitFingerprint() {
  const status = spawnSync("git", ["status", "--porcelain=v1", "-uall"], { cwd: repoRoot, encoding: "utf8" });
  if (status.status !== 0) throw new Error(`git_status_failed:${status.stderr}`);
  const rows = status.stdout.split(/\r?\n/u).filter(Boolean);
  const git = (args) => {
    const result = spawnSync("git", args, { cwd: repoRoot, encoding: "utf8" });
    if (result.status !== 0) throw new Error(`git_failed:${args.join("_")}:${result.stderr}`);
    return result.stdout.trim();
  };
  return {
    branch: git(["branch", "--show-current"]),
    head: git(["rev-parse", "HEAD"]),
    tracked: rows.filter((row) => !row.startsWith("??")).length,
    untracked: rows.filter((row) => row.startsWith("??")).length,
    total: rows.length,
    digest: sha256(Buffer.from(rows.join("\n"), "utf8")),
  };
}

function replaceOnceOrKeep(source, before, after, label) {
  if (source.includes(after)) return source;
  const count = source.split(before).length - 1;
  if (count !== 1) throw new Error(`replace_contract_failed:${label}:count=${count}`);
  return source.replace(before, after);
}

function chapterProjection(pack, first, last) {
  const rows = [];
  for (let value = first; value <= last; value += 1) {
    const chapterId = `CH${String(value).padStart(2, "0")}`;
    rows.push([chapterId, pack.chapters?.[chapterId] ?? null]);
  }
  return sha256(Buffer.from(JSON.stringify(rows), "utf8"));
}

function previewProjection(pack, excludedChoiceIds = new Set()) {
  const rows = [];
  for (const chapterId of Object.keys(repeatEventIds)) {
    const chapter = pack.chapters?.[chapterId];
    for (const event of chapter?.events ?? []) {
      for (const choice of event.choices ?? []) if (!excludedChoiceIds.has(choice.choice_id)) rows.push([chapterId, event.event_id, choice.choice_id, choice.preview ?? null]);
    }
  }
  return sha256(Buffer.from(JSON.stringify(rows), "utf8"));
}

function transformStore(source) {
  source = replaceOnceOrKeep(source, "  resetChapterState: () => void;", "  resetChapterState: (fieldActionBudget: number) => void;\n  consumeFieldAction: (authoredMax: number, eventId: string) => void;", "store-interface");
  source = replaceOnceOrKeep(source, "  fieldActionBudget: 100,", "  fieldActionBudget: 0,", "store-initial-budget");
  source = replaceOnceOrKeep(
    source,
    "      resetChapterState: () => set({ visitedNodes: [], chapterProgress: 0, fieldActionBudget: 100, currentNodeId: null, currentEventId: null, battleState: null, failureState: null, pendingDeadlineEvent: null, deadlineReturnScreen: null, deadlineReturnEventId: null }),",
    `      resetChapterState: (fieldActionBudget) => set({ visitedNodes: [], chapterProgress: 0, fieldActionBudget: Math.max(0, Math.floor(Number(fieldActionBudget) || 0)), currentNodeId: null, currentEventId: null, battleState: null, failureState: null, pendingDeadlineEvent: null, deadlineReturnScreen: null, deadlineReturnEventId: null }),
      consumeFieldAction: (authoredMax, eventId) => set((state) => {
        const safeMax = Math.max(0, Math.floor(Number(authoredMax) || 0));
        const current = Math.min(safeMax, Math.max(0, Math.floor(Number(state.fieldActionBudget) || 0)));
        const next = Math.max(0, current - 1);
        return {
          fieldActionBudget: next,
          survivalLog: [...state.survivalLog, \`추가 현장 행동: \${eventId} (남은 횟수 \${next}/\${safeMax})\`].slice(-30),
        };
      }),`,
    "store-budget-actions",
  );
  return source;
}

function transformEventRunner(source) {
  source = replaceOnceOrKeep(source, "    store.resetChapterState();", "    store.resetChapterState(chapter.field_action_budget);", "runner-chapter-budget");
  source = replaceOnceOrKeep(
    source,
    `    if (!this.hasSelectableSurface(event)) {
      store.completeEvent(event.event_id);`,
    `    if (!this.hasSelectableSurface(event)) {
      const wasRepeatAttempt = event.repeatable && store.completedEvents.includes(event.event_id);
      store.completeEvent(event.event_id);
      this.settleRepeatAction(event, wasRepeatAttempt);`,
    "runner-silent-repeat-settle",
  );
  source = replaceOnceOrKeep(
    source,
    `    const pendingChoice = battle.pendingChoiceId
      ? event.choices?.find((choice) => choice.choice_id === battle.pendingChoiceId)
      : null;`,
    `    const wasRepeatAttempt = event.repeatable && store.completedEvents.includes(event.event_id);
    const pendingChoice = battle.pendingChoiceId
      ? event.choices?.find((choice) => choice.choice_id === battle.pendingChoiceId)
      : null;`,
    "runner-battle-repeat-state",
  );
  source = replaceOnceOrKeep(
    source,
    `      store.completeEvent(event.event_id);
      store.endBattle();
      const nextEventId = battle.pendingChoiceId`,
    `      store.completeEvent(event.event_id);
      this.settleRepeatAction(event, wasRepeatAttempt);
      store.endBattle();
      const nextEventId = battle.pendingChoiceId`,
    "runner-battle-victory-settle",
  );
  source = replaceOnceOrKeep(
    source,
    `    store.completeEvent(event.event_id);
    store.endBattle();
    const latestStore = useGameStore.getState();`,
    `    store.completeEvent(event.event_id);
    this.settleRepeatAction(event, wasRepeatAttempt);
    store.endBattle();
    const latestStore = useGameStore.getState();`,
    "runner-battle-defeat-settle",
  );
  source = replaceOnceOrKeep(
    source,
    `    const event = this.getCurrentEvent();
    const store = useGameStore.getState();
    if (event && this.isCombatEvent(event)`,
    `    const event = this.getCurrentEvent();
    const store = useGameStore.getState();
    const wasRepeatAttempt = Boolean(event?.repeatable && store.completedEvents.includes(event.event_id));
    if (event && this.isCombatEvent(event)`,
    "runner-choice-repeat-state",
  );
  source = replaceOnceOrKeep(
    source,
    `      store.completeEvent(event.event_id);
      store.appendSurvivalLog(this.choiceConsequenceLine(choice));`,
    `      store.completeEvent(event.event_id);
      this.settleRepeatAction(event, wasRepeatAttempt);
      store.appendSurvivalLog(this.choiceConsequenceLine(choice));`,
    "runner-choice-repeat-settle",
  );
  source = replaceOnceOrKeep(
    source,
    `    if (event.once_per_run && store.completedEvents.includes(event.event_id)) return false;
    if (!event.repeatable && store.completedEvents.includes(event.event_id)) return false;`,
    `    if (event.once_per_run && store.completedEvents.includes(event.event_id)) return false;
    if (!event.repeatable && store.completedEvents.includes(event.event_id)) return false;
    if (event.repeatable && store.completedEvents.includes(event.event_id) && this.getRepeatActionsRemaining() <= 0) return false;`,
    "runner-repeat-trigger-gate",
  );
  source = replaceOnceOrKeep(
    source,
    `  private isCompletedLockedEvent(event: GameEvent): boolean {
    return useGameStore.getState().completedEvents.includes(event.event_id) && !event.repeatable;
  }

  private resolveNextUncompletedEventId`,
    `  private isCompletedLockedEvent(event: GameEvent): boolean {
    const completed = useGameStore.getState().completedEvents.includes(event.event_id);
    if (!completed) return false;
    if (!event.repeatable) return true;
    return this.getRepeatActionsRemaining() <= 0;
  }

  private getRepeatActionsRemaining(): number {
    const store = useGameStore.getState();
    const chapter = contentLoader.getChapter(store.currentChapterId ?? "");
    const authoredMax = Math.max(0, Math.floor(Number(chapter?.field_action_budget) || 0));
    return Math.min(authoredMax, Math.max(0, Math.floor(Number(store.fieldActionBudget) || 0)));
  }

  private settleRepeatAction(event: GameEvent, wasRepeatAttempt: boolean): void {
    if (!event.repeatable || !wasRepeatAttempt) return;
    const chapter = contentLoader.getChapter(useGameStore.getState().currentChapterId ?? "");
    useGameStore.getState().consumeFieldAction(chapter?.field_action_budget ?? 0, event.event_id);
  }

  private resolveNextUncompletedEventId`,
    "runner-repeat-helpers",
  );
  return source;
}

function transformMap(source) {
  source = replaceOnceOrKeep(
    source,
    "  const { currentChapterId, currentNodeId, visitedNodes, day, timeBlock, elapsedHours } = store;",
    "  const { currentChapterId, currentNodeId, visitedNodes, day, timeBlock, elapsedHours, fieldActionBudget } = store;",
    "map-budget-selector",
  );
  source = replaceOnceOrKeep(
    source,
    "  const deadline = getDeadlineUrgency(store);",
    "  const deadline = getDeadlineUrgency(store);\n  const repeatActionsRemaining = Math.min(chapter.field_action_budget, Math.max(0, Math.floor(Number(fieldActionBudget) || 0)));",
    "map-budget-value",
  );
  source = replaceOnceOrKeep(
    source,
    `            {deadline ? <div className="status-chip tactical-frame flicker-anim"`,
    `            <div className="status-chip tactical-frame" style={{ width: "100%", background: repeatActionsRemaining > 0 ? "rgba(156, 207, 214, 0.08)" : "rgba(227,75,75,0.10)", color: repeatActionsRemaining > 0 ? "var(--text-main)" : "#ffb0a8", justifyContent: "start" }}>추가 탐색: {repeatActionsRemaining}/{chapter.field_action_budget}</div>
            {deadline ? <div className="status-chip tactical-frame flicker-anim"`,
    "map-budget-chip",
  );
  return source;
}

function transformStatsModal(source) {
  source = replaceOnceOrKeep(source, 'import { useGameStore } from "../store/gameStore";', 'import { useGameStore } from "../store/gameStore";\nimport { QuestJournal } from "./QuestJournal";', "stats-quest-import");
  source = replaceOnceOrKeep(source, 'style={{ border: "none", background: "rgba(5, 7, 8, 0.95)", maxWidth: "560px" }}', 'style={{ border: "none", background: "rgba(5, 7, 8, 0.95)", maxWidth: "620px", maxHeight: "90vh", overflowY: "auto" }}', "stats-scroll-surface");
  source = replaceOnceOrKeep(source, '        <div style={{ marginTop: "14px", fontSize: "0.78rem", lineHeight: 1.6, color: "var(--text-muted)" }}>\n          <strong style={{ color: "var(--text-main)" }}>최근 기록</strong>', '        <QuestJournal />\n\n        <div style={{ marginTop: "14px", fontSize: "0.78rem", lineHeight: 1.6, color: "var(--text-muted)" }}>\n          <strong style={{ color: "var(--text-main)" }}>최근 기록</strong>', "stats-quest-journal");
  return source;
}

function transformResultScreen(source) {
  source = replaceOnceOrKeep(source, 'import { buildPart1ResultReceipt } from "../utils/resultReceipt";', 'import { buildPart1ResultReceipt } from "../utils/resultReceipt";\nimport { QuestJournal } from "../components/QuestJournal";', "result-quest-import");
  source = replaceOnceOrKeep(source, '        {phase >= 2 && decisionReceipt.length > 0 ? (', '        {phase >= 2 ? <QuestJournal variant="result" /> : null}\n\n        {phase >= 2 && decisionReceipt.length > 0 ? (', "result-quest-journal");
  return source;
}

function transformStatsModalRelationship(source) {
  source = replaceOnceOrKeep(source, 'import { QuestJournal } from "./QuestJournal";', 'import { QuestJournal } from "./QuestJournal";\nimport { RelationshipLedger } from "./RelationshipLedger";', "stats-relationship-import");
  source = replaceOnceOrKeep(source, '        <QuestJournal />\n\n        <div style={{ marginTop: "14px", fontSize: "0.78rem", lineHeight: 1.6, color: "var(--text-muted)" }}>', '        <QuestJournal />\n        <RelationshipLedger />\n\n        <div style={{ marginTop: "14px", fontSize: "0.78rem", lineHeight: 1.6, color: "var(--text-muted)" }}>', "stats-relationship-ledger");
  return source;
}

function transformResultScreenRelationship(source) {
  source = replaceOnceOrKeep(source, 'import { QuestJournal } from "../components/QuestJournal";', 'import { QuestJournal } from "../components/QuestJournal";\nimport { RelationshipLedger } from "../components/RelationshipLedger";', "result-relationship-import");
  source = replaceOnceOrKeep(source, '        {phase >= 2 ? <QuestJournal variant="result" /> : null}\n\n        {phase >= 2 && decisionReceipt.length > 0 ? (', '        {phase >= 2 ? <QuestJournal variant="result" /> : null}\n        {phase >= 2 ? <RelationshipLedger variant="result" /> : null}\n\n        {phase >= 2 && decisionReceipt.length > 0 ? (', "result-relationship-ledger");
  return source;
}

function transformStoreRelationship(source) {
  source = replaceOnceOrKeep(source, 'import { expireDeadlinesForState, getItemUseEffect, survivalClockFromElapsedHours } from "../utils/survival";', 'import { expireDeadlinesForState, getItemUseEffect, survivalClockFromElapsedHours } from "../utils/survival";\nimport { clampRelationshipValue, isRelationshipStatKey } from "../utils/relationshipLedger";', "store-relationship-import");
  source = replaceOnceOrKeep(
    source,
    '  if (key === "noise" || key === "contamination") return Math.max(0, value);\n  return value;\n}\n',
    '  if (key === "noise" || key === "contamination") return Math.max(0, value);\n  if (isRelationshipStatKey(key)) return clampRelationshipValue(key, value);\n  return value;\n}\n\nfunction normalizeRelationshipStats(stats: GameState["stats"]): GameState["stats"] {\n  return Object.fromEntries(Object.entries(stats).map(([key, value]) => {\n    const numeric = Number(value);\n    return [key, isRelationshipStatKey(key) && Number.isFinite(numeric) ? clampRelationshipValue(key, numeric) : value];\n  }));\n}\n',
    "store-relationship-clamp",
  );
  source = replaceOnceOrKeep(
    source,
    '      setValue: (key, value) => set((state) => ({ stats: { ...state.stats, [normalizeKey(key)]: value } })),',
    '      setValue: (key, value) => set((state) => {\n        const normalizedKey = normalizeKey(key);\n        const numeric = Number(value);\n        const nextValue = isRelationshipStatKey(normalizedKey) && Number.isFinite(numeric) ? clampRelationshipValue(normalizedKey, numeric) : value;\n        return { stats: { ...state.stats, [normalizedKey]: nextValue } };\n      }),',
    "store-relationship-set-value",
  );
  source = replaceOnceOrKeep(
    source,
    '        return { ...current, ...saved, prologueSeen, currentScreenId: prologueSeen ? normalizeHydratedScreen(saved.currentScreenId ?? current.currentScreenId) : "PROLOGUE", battleState: null, isInventoryOpen: false, isStatsOpen: false };',
    '        return { ...current, ...saved, stats: normalizeRelationshipStats(saved.stats ?? current.stats), prologueSeen, currentScreenId: prologueSeen ? normalizeHydratedScreen(saved.currentScreenId ?? current.currentScreenId) : "PROLOGUE", battleState: null, isInventoryOpen: false, isStatsOpen: false };',
    "store-relationship-hydration",
  );
  return source;
}

function transformEventRunnerRelationship(source) {
  source = replaceOnceOrKeep(source, 'import { isRestEligibleNode } from "../utils/survival";', 'import { isRestEligibleNode } from "../utils/survival";\nimport { isRelationshipEffectOp } from "../utils/relationshipLedger";', "runner-relationship-import");
  source = replaceOnceOrKeep(
    source,
    '    store.setEvent(eventId);\n    for (const effect of event.on_enter_effects ?? []) this.applyEffect(effect);',
    '    store.setEvent(eventId);\n    const wasRepeatAttempt = event.repeatable && store.completedEvents.includes(event.event_id);\n    for (const effect of event.on_enter_effects ?? []) this.applyEffect(effect, wasRepeatAttempt);',
    "runner-repeat-enter-mute",
  );
  const bareApply = "this.applyEffect(effect);";
  const mutedApply = "this.applyEffect(effect, wasRepeatAttempt);";
  const bareCount = source.split(bareApply).length - 1;
  if (bareCount === 6) source = source.replaceAll(bareApply, mutedApply);
  else if (bareCount !== 0 || source.split(mutedApply).length - 1 !== 7) throw new Error(`replace_contract_failed:runner-repeat-effect-mute:bare=${bareCount}`);
  source = replaceOnceOrKeep(
    source,
    '  private applyEffect(effect: Effect) {\n    const store = useGameStore.getState();',
    '  private applyEffect(effect: Effect, suppressRelationship = false) {\n    if (suppressRelationship && isRelationshipEffectOp(effect.op)) return;\n    const store = useGameStore.getState();',
    "runner-relationship-effect-guard",
  );
  return source;
}

function transformEventScreenRelationship(source) {
  source = replaceOnceOrKeep(source, 'import { approvedVoiceCueForEvent } from "../content/approvedVoiceManifest";', 'import { approvedVoiceCueForEvent } from "../content/approvedVoiceManifest";\nimport { relationshipTier } from "../utils/relationshipLedger";', "event-screen-relationship-import");
  source = replaceOnceOrKeep(
    source,
    '  const trustDelta = firstNpcId ? Number(stats[`trust.${firstNpcId}`] ?? stats[`trust_${firstNpcId}`] ?? 0) : 0;\n  const trustValue = Math.max(0, Math.min(100, 50 + trustDelta * 10));\n  const trustBand = trustValue >= 80 ? "동맹" : trustValue >= 60 ? "협력" : trustValue >= 40 ? "중립" : trustValue >= 20 ? "경계" : "반발";',
    '  const trustDelta = firstNpcId ? Math.max(-3, Math.min(3, Number(stats[`trust.${firstNpcId}`] ?? stats[`trust_${firstNpcId}`] ?? 0))) : 0;\n  const trustValue = Math.round(((trustDelta + 3) / 6) * 100);\n  const trustBand = relationshipTier("trust", trustDelta).status;',
    "event-screen-relationship-band",
  );
  source = replaceOnceOrKeep(source, 'title={`상호 신뢰: ${trustBand} (변화 ${trustDelta >= 0 ? "+" : ""}${trustDelta})`}', 'title={`상호 신뢰: ${trustBand}`}', "event-screen-relationship-title");
  return source;
}

function transformConditionsRelationship(source) {
  source = replaceOnceOrKeep(source, 'import type { GameState } from "../types/game";', 'import type { GameState } from "../types/game";\nimport { P1_RELATION_AXES } from "../utils/relationshipLedger";', "conditions-relationship-import");
  source = replaceOnceOrKeep(
    source,
    '  if (key.includes("trust")) return `신뢰 ${rawValue ?? "기준"} ${symbol}`;\n  if (key.includes("route")) return `이전 경로 판단 필요: ${key}`;',
    '  const relation = P1_RELATION_AXES.find((axis) => axis.key === key);\n  if (relation) return `${relation.label} ${relation.kind === "trust" ? "신뢰" : "평판"} ${rawValue ?? "기준"} ${symbol}`;\n  if (key.includes("route")) return `이전 경로 판단 필요: ${key}`;',
    "conditions-relationship-copy",
  );
  return source;
}

function patchRelationChapter(chapter) {
  for (const spec of relationGateSpecs.filter((entry) => entry.chapterId === chapter.chapter_id)) {
    const event = chapter.events.find((entry) => entry.event_id === spec.eventId);
    if (!event) throw new Error(`relation_gate_event_missing:${spec.eventId}`);
    const choice = event.choices?.find((entry) => entry.choice_id === spec.choiceId);
    if (!choice) throw new Error(`relation_gate_choice_missing:${spec.choiceId}`);
    choice.conditions = [...new Set([...(choice.conditions ?? []), ...spec.conditions])];
    choice.condition_label = spec.conditionLabel;
    choice.condition_hint = spec.conditionHint;
    choice.current_label = spec.currentLabel;
    event.npc_ids = [...new Set([...(event.npc_ids ?? []), ...spec.npcIds])];
  }
  if (chapter.chapter_id === "CH01") {
    const event = chapter.events.find((entry) => entry.event_id === "EV_CH01_SECURITY_CLEAR");
    const choice = event?.choices?.find((entry) => entry.choice_id === "ch01_security_to_writer");
    if (!choice) throw new Error("han_preintro_effect_choice_missing");
    choice.effects = (choice.effects ?? []).filter((effect) => !(effect.op === "add_trust" && effect.target === "trust.npc_han_somyeong"));
  }
  return chapter;
}

function patchRelationTruthChapter(chapter) {
  const event = chapter.events.find((entry) => entry.event_id === "EV_CH01_SECURITY_CLEAR");
  const choice = event?.choices?.find((entry) => entry.choice_id === "ch01_security_to_writer");
  if (!choice) throw new Error("relation_truth_choice_missing");
  if ((choice.effects ?? []).some((effect) => effect.op === "add_trust" && effect.target === "trust.npc_han_somyeong")) throw new Error("relation_truth_han_effect_still_present");
  choice.preview = "편집실 복도에서 잠실 아래층 평판 1을 얻는다. 구조 우선 노선을 굳힌다.";
  choice.gain_label = "잠실 아래층 평판 1";
  choice.cost_label = "";
  choice.risk_label = "";
  return chapter;
}

function transformEncounterChoiceTruthTest(source) {
  source = replaceOnceOrKeep(source, 'assert.equal(sha(nonTargetCombatCopy), "1a2abff550ca164c57f2dec39f9edde08fd53ecf04f80a1c6286a22012c3e3ac", "non-target combat copy changed");', 'assert.equal(sha(nonTargetCombatCopy), "61a13d9623fe495b840ae0bdbedbfce1f52ae09a01fccd377c0a880b6a279034", "non-target combat copy changed");', "encounter-test-nontarget-hash");
  source = replaceOnceOrKeep(source, 'assert.equal(sha(combatStructure), "600ec74a000b0dded509753b74661dbbfe3c92b8d3fcaf0ba8a02893dd1a3dda", "combat IDs/order/effects/next changed");', 'assert.equal(sha(combatStructure), "b6198bfb4cc9d583092b5ab92e5450dab06a72972c98a30182f0184b5e6a9b6d", "combat IDs/order/effects/next changed");', "encounter-test-structure-hash");
  source = replaceOnceOrKeep(
    source,
    'assert.equal(sourceChoices.get("ch02_gate_assault").cost_label, "소음 3과 지하시장 평판 1");',
    'const repairedWriterChoice = sourceChoices.get("ch01_security_to_writer");\nassert.equal(repairedWriterChoice?.effects.some((effect) => effect.op === "add_trust" && effect.target === "trust.npc_han_somyeong"), false);\nassert.equal(repairedWriterChoice?.preview, "편집실 복도에서 잠실 아래층 평판 1을 얻는다. 구조 우선 노선을 굳힌다.");\nassert.equal(repairedWriterChoice?.gain_label, "잠실 아래층 평판 1");\nassert.equal(sourceChoices.get("ch02_gate_assault").cost_label, "소음 3과 지하시장 평판 1");',
    "encounter-test-relation-truth",
  );
  return source;
}

function transformRelationLedgerAuditTruth(source) {
  return replaceOnceOrKeep(
    source,
    'if (!utility.includes("score < 0") || !utility.includes("score >= 5") || !utility.includes("score >= 8")) failures.push("tier_contract_missing");',
    'if (!utility.includes("score < 0") || !utility.includes("score <= 2") || !utility.includes("score <= 5") || !utility.includes("score <= 8")) failures.push("tier_contract_missing");',
    "relation-ledger-tier-audit-truth",
  );
}

function transformRelationLedgerContractTruth(source) {
  source = replaceOnceOrKeep(
    source,
    "  P1_RELATION_AXES,\n  getCarryLedgerEntries,",
    "  P1_RELATION_AXES,\n  clampRelationshipValue,\n  getCarryLedgerEntries,",
    "relation-ledger-contract-clamp-import",
  );
  source = replaceOnceOrKeep(
    source,
    'assert.deepEqual(relationshipTier("trust", -1), { status: "경계", tone: "hostile" });\nassert.deepEqual(relationshipTier("trust", 0), { status: "중립", tone: "neutral" });\nassert.deepEqual(relationshipTier("trust", 2), { status: "신뢰 형성", tone: "forming" });\nassert.deepEqual(relationshipTier("trust", 3), { status: "협력", tone: "cooperative" });\nassert.deepEqual(relationshipTier("trust", 5), { status: "동맹", tone: "allied" });\nassert.deepEqual(relationshipTier("reputation", 8), { status: "지지", tone: "allied" });',
    'assert.deepEqual(relationshipTier("trust", -3), { status: "파탄", tone: "hostile" });\nassert.deepEqual(relationshipTier("trust", -2), { status: "경계", tone: "hostile" });\nassert.deepEqual(relationshipTier("trust", -1), { status: "유보", tone: "hostile" });\nassert.deepEqual(relationshipTier("trust", 0), { status: "중립", tone: "neutral" });\nassert.deepEqual(relationshipTier("trust", 1), { status: "협력", tone: "forming" });\nassert.deepEqual(relationshipTier("trust", 2), { status: "신뢰", tone: "cooperative" });\nassert.deepEqual(relationshipTier("trust", 3), { status: "동맹", tone: "allied" });\nassert.deepEqual(relationshipTier("reputation", -1), { status: "배척", tone: "hostile" });\nassert.deepEqual(relationshipTier("reputation", 0), { status: "미확인", tone: "neutral" });\nassert.deepEqual(relationshipTier("reputation", 2), { status: "인지", tone: "forming" });\nassert.deepEqual(relationshipTier("reputation", 3), { status: "협조", tone: "cooperative" });\nassert.deepEqual(relationshipTier("reputation", 6), { status: "신뢰", tone: "allied" });\nassert.deepEqual(relationshipTier("reputation", 9), { status: "연대", tone: "allied" });\nassert.equal(clampRelationshipValue("trust.npc_yoon_haein", 99), 3);\nassert.equal(clampRelationshipValue("reputation.record_bureau", 99), 9);',
    "relation-ledger-contract-tier-truth",
  );
  source = replaceOnceOrKeep(
    source,
    'assert.equal(getRelationshipEntries({ "trust.npc_kim_ara": 1 }, "CH01").some((entry) => entry.key === "trust.npc_kim_ara"), true);',
    'assert.equal(getRelationshipEntries({ "trust.npc_kim_ara": 1 }, "CH01").some((entry) => entry.key === "trust.npc_kim_ara"), false);',
    "relation-ledger-contract-spoiler-truth",
  );
  return source;
}

function transformEncounterContractTruth(source) {
  source = replaceOnceOrKeep(
    source,
    'if (!EXACT_IDS.has(choice.choice_id)) nonTargetCombatCopy.push(',
    'if (!EXACT_IDS.has(choice.choice_id) && choice.choice_id !== "ch01_security_to_writer") nonTargetCombatCopy.push(',
    "encounter-contract-repair-exclusion",
  );
  source = replaceOnceOrKeep(
    source,
    'assert.equal(sha(nonTargetCombatCopy), "61a13d9623fe495b840ae0bdbedbfce1f52ae09a01fccd377c0a880b6a279034", "non-target combat copy changed");',
    'assert.equal(sha(nonTargetCombatCopy), "c9f435b4135bfc4062d78cf803c42b7e11fe5b17a68ac6ad73ecbd9c6469954b", "non-target combat copy changed");',
    "encounter-contract-nontarget-hash",
  );
  source = replaceOnceOrKeep(
    source,
    "non-target=35 dialogue=370",
    "non-target=34 dialogue=370",
    "encounter-contract-report-count",
  );
  return source;
}

function transformGameplayFinishTruth(source) {
  source = replaceOnceOrKeep(
    source,
    'if (!input.eventScreen.includes("50 + trustDelta * 10")) failures.push("trust_neutral_baseline_missing");',
    'if (!input.eventScreen.includes("Math.round(((trustDelta + 3) / 6) * 100)")) failures.push("trust_neutral_baseline_missing");',
    "gameplay-finish-neutral-contract",
  );
  source = replaceOnceOrKeep(
    source,
    'if (!input.eventScreen.includes(\'trustValue >= 80 ? "동맹"\')) failures.push("trust_band_labels_missing");',
    'if (!input.eventScreen.includes(\'relationshipTier("trust", trustDelta).status\')) failures.push("trust_band_labels_missing");',
    "gameplay-finish-band-contract",
  );
  source = replaceOnceOrKeep(
    source,
    'const regressed = eventScreen.replace("50 + trustDelta * 10", "trustDelta");',
    'const regressed = eventScreen.replace("Math.round(((trustDelta + 3) / 6) * 100)", "trustDelta");',
    "gameplay-finish-negative-contract",
  );
  return source;
}

function buildRepeatBudgetMutations() {
  const mutations = new Map();
  const storePath = "apps/part1/src/store/gameStore.ts";
  const runnerPath = "apps/part1/src/engine/eventRunner.ts";
  const mapPath = "apps/part1/src/screens/ChapterMapScreen.tsx";
  mutations.set(storePath, Buffer.from(transformStore(read(storePath).toString("utf8")), "utf8"));
  mutations.set(runnerPath, Buffer.from(transformEventRunner(read(runnerPath).toString("utf8")), "utf8"));
  mutations.set(mapPath, Buffer.from(transformMap(read(mapPath).toString("utf8")), "utf8"));

  for (let index = 1; index <= 5; index += 1) {
    const chapterId = `CH${String(index).padStart(2, "0")}`;
    const relativePath = `private/content/data/chapters/ch${String(index).padStart(2, "0")}.json`;
    const chapter = JSON.parse(read(relativePath).toString("utf8"));
    chapter.repeatable_scavenging_events = [...repeatEventIds[chapterId]];
    mutations.set(relativePath, Buffer.from(`${JSON.stringify(chapter, null, 2)}\n`, "utf8"));
  }

  const runtimePath = "public/runtime-content/game-content-pack.json";
  const runtimePack = JSON.parse(read(runtimePath).toString("utf8"));
  for (const [chapterId, ids] of Object.entries(repeatEventIds)) runtimePack.chapters[chapterId].repeatable_scavenging_events = [...ids];
  mutations.set(runtimePath, Buffer.from(`${JSON.stringify(runtimePack, null, 2)}\n`, "utf8"));

  const packagePath = "package.json";
  const packageJson = JSON.parse(read(packagePath).toString("utf8"));
  packageJson.scripts["ops:part1:narrative-systems"] = "scripts\\ops-part1-narrative-systems.bat";
  packageJson.scripts["qa:part1:repeat-budget"] = "node scripts/audit-part1-repeat-budget.mjs && node scripts/audit-part1-repeat-budget.mjs --self-test-metadata-regression && node scripts/audit-part1-repeat-budget.mjs --self-test-runtime-cap-regression && node scripts/audit-part1-repeat-budget.mjs --self-test-legacy-clamp-regression && node scripts/run-part1-repeat-budget-contract.mjs";
  if (!packageJson.scripts["qa:part1:content-guard"].includes("qa:part1:repeat-budget")) packageJson.scripts["qa:part1:content-guard"] += " && npm run qa:part1:repeat-budget";
  mutations.set(packagePath, Buffer.from(`${JSON.stringify(packageJson, null, 2)}\n`, "utf8"));
  return mutations;
}

function buildQuestStateMutations() {
  const mutations = new Map();
  mutations.set("apps/part1/src/utils/questState.ts", Buffer.from(questStateSource, "utf8"));
  mutations.set("apps/part1/src/components/QuestJournal.tsx", Buffer.from(questJournalSource, "utf8"));
  const statsPath = "apps/part1/src/components/StatsModal.tsx";
  const resultPath = "apps/part1/src/screens/ResultScreen.tsx";
  mutations.set(statsPath, Buffer.from(transformStatsModal(read(statsPath).toString("utf8")), "utf8"));
  mutations.set(resultPath, Buffer.from(transformResultScreen(read(resultPath).toString("utf8")), "utf8"));

  const packagePath = "package.json";
  const packageJson = JSON.parse(read(packagePath).toString("utf8"));
  packageJson.scripts["qa:part1:quest-state"] = "node scripts/audit-part1-quest-state.mjs && node scripts/audit-part1-quest-state.mjs --self-test-missing-objective && node scripts/audit-part1-quest-state.mjs --self-test-missing-ui && node scripts/run-part1-quest-state-contract.mjs";
  if (!packageJson.scripts["qa:part1:content-guard"].includes("qa:part1:quest-state")) packageJson.scripts["qa:part1:content-guard"] += " && npm run qa:part1:quest-state";
  mutations.set(packagePath, Buffer.from(`${JSON.stringify(packageJson, null, 2)}\n`, "utf8"));
  return mutations;
}

function buildRelationLedgerMutations() {
  const mutations = new Map();
  mutations.set("apps/part1/src/utils/relationshipLedger.ts", Buffer.from(relationshipLedgerSource, "utf8"));
  mutations.set("apps/part1/src/components/RelationshipLedger.tsx", Buffer.from(relationshipLedgerComponentSource, "utf8"));
  const statsPath = "apps/part1/src/components/StatsModal.tsx";
  const resultPath = "apps/part1/src/screens/ResultScreen.tsx";
  mutations.set(statsPath, Buffer.from(transformStatsModalRelationship(read(statsPath).toString("utf8")), "utf8"));
  mutations.set(resultPath, Buffer.from(transformResultScreenRelationship(read(resultPath).toString("utf8")), "utf8"));

  const packagePath = "package.json";
  const packageJson = JSON.parse(read(packagePath).toString("utf8"));
  packageJson.scripts["qa:part1:relation-ledger"] = "node scripts/audit-part1-relation-ledger.mjs && node scripts/audit-part1-relation-ledger.mjs --self-test-missing-axis && node scripts/audit-part1-relation-ledger.mjs --self-test-missing-carry && node scripts/audit-part1-relation-ledger.mjs --self-test-missing-ui && node scripts/run-part1-relation-ledger-contract.mjs";
  if (!packageJson.scripts["qa:part1:content-guard"].includes("qa:part1:relation-ledger")) packageJson.scripts["qa:part1:content-guard"] += " && npm run qa:part1:relation-ledger";
  mutations.set(packagePath, Buffer.from(`${JSON.stringify(packageJson, null, 2)}\n`, "utf8"));
  return mutations;
}

function buildRelationGateMutations() {
  const mutations = new Map();
  mutations.set("apps/part1/src/utils/relationshipLedger.ts", Buffer.from(relationshipLedgerSource, "utf8"));
  mutations.set("apps/part1/src/components/RelationshipLedger.tsx", Buffer.from(relationshipLedgerComponentSource, "utf8"));

  const eventScreenPath = "apps/part1/src/screens/EventScreen.tsx";
  const conditionsPath = "apps/part1/src/engine/conditions.ts";
  const storePath = "apps/part1/src/store/gameStore.ts";
  const runnerPath = "apps/part1/src/engine/eventRunner.ts";
  mutations.set(eventScreenPath, Buffer.from(transformEventScreenRelationship(read(eventScreenPath).toString("utf8")), "utf8"));
  mutations.set(conditionsPath, Buffer.from(transformConditionsRelationship(read(conditionsPath).toString("utf8")), "utf8"));
  mutations.set(storePath, Buffer.from(transformStoreRelationship(read(storePath).toString("utf8")), "utf8"));
  mutations.set(runnerPath, Buffer.from(transformEventRunnerRelationship(read(runnerPath).toString("utf8")), "utf8"));

  const updatedChapters = new Map();
  for (const chapterNumber of [1, 4, 5]) {
    const relativePath = `private/content/data/chapters/ch0${chapterNumber}.json`;
    const chapter = patchRelationChapter(JSON.parse(read(relativePath).toString("utf8")));
    updatedChapters.set(chapter.chapter_id, chapter);
    mutations.set(relativePath, Buffer.from(`${JSON.stringify(chapter, null, 2)}\n`, "utf8"));
  }

  const runtimePath = "public/runtime-content/game-content-pack.json";
  const runtimePack = JSON.parse(read(runtimePath).toString("utf8"));
  for (const chapterId of updatedChapters.keys()) runtimePack.chapters[chapterId] = patchRelationChapter(runtimePack.chapters[chapterId]);
  mutations.set(runtimePath, Buffer.from(`${JSON.stringify(runtimePack, null, 2)}\n`, "utf8"));

  const packagePath = "package.json";
  const packageJson = JSON.parse(read(packagePath).toString("utf8"));
  packageJson.scripts["qa:part1:relation-gates"] = "node scripts/audit-part1-relation-gates.mjs && node scripts/audit-part1-relation-gates.mjs --self-test-missing-gate && node scripts/audit-part1-relation-gates.mjs --self-test-soft-lock && node scripts/audit-part1-relation-gates.mjs --self-test-repeat-regression && node scripts/run-part1-relation-gates-contract.mjs";
  if (!packageJson.scripts["qa:part1:content-guard"].includes("qa:part1:relation-gates")) packageJson.scripts["qa:part1:content-guard"] += " && npm run qa:part1:relation-gates";
  mutations.set(packagePath, Buffer.from(`${JSON.stringify(packageJson, null, 2)}\n`, "utf8"));
  return mutations;
}

function buildRelationTruthMutations() {
  const mutations = new Map();
  const sourcePath = "private/content/data/chapters/ch01.json";
  const sourceChapter = patchRelationTruthChapter(JSON.parse(read(sourcePath).toString("utf8")));
  mutations.set(sourcePath, Buffer.from(`${JSON.stringify(sourceChapter, null, 2)}\n`, "utf8"));

  const runtimePath = "public/runtime-content/game-content-pack.json";
  const runtimePack = JSON.parse(read(runtimePath).toString("utf8"));
  runtimePack.chapters.CH01 = patchRelationTruthChapter(runtimePack.chapters.CH01);
  mutations.set(runtimePath, Buffer.from(`${JSON.stringify(runtimePack, null, 2)}\n`, "utf8"));

  const testPath = "scripts/test-part1-encounter-choice-copy.mjs";
  mutations.set(testPath, Buffer.from(transformEncounterChoiceTruthTest(read(testPath).toString("utf8")), "utf8"));
  return mutations;
}

function buildRelationContractTruthMutations() {
  const mutations = new Map();
  const auditPath = "scripts/audit-part1-relation-ledger.mjs";
  mutations.set(auditPath, Buffer.from(transformRelationLedgerAuditTruth(read(auditPath).toString("utf8")), "utf8"));
  const contractPath = "scripts/test-part1-relation-ledger-contract.ts";
  mutations.set(contractPath, Buffer.from(transformRelationLedgerContractTruth(read(contractPath).toString("utf8")), "utf8"));
  return mutations;
}

function buildEncounterContractTruthMutations() {
  const mutations = new Map();
  const testPath = "scripts/test-part1-encounter-choice-copy.mjs";
  mutations.set(testPath, Buffer.from(transformEncounterContractTruth(read(testPath).toString("utf8")), "utf8"));
  return mutations;
}

function buildGameplayFinishTruthMutations() {
  const mutations = new Map();
  const auditPath = "scripts/audit-part1-gameplay-finish.mjs";
  mutations.set(auditPath, Buffer.from(transformGameplayFinishTruth(read(auditPath).toString("utf8")), "utf8"));
  return mutations;
}

function buildMutations(selectedStage) {
  if (selectedStage === "repeat-budget") return buildRepeatBudgetMutations();
  if (selectedStage === "quest-state") return buildQuestStateMutations();
  if (selectedStage === "relation-ledger") return buildRelationLedgerMutations();
  if (selectedStage === "relation-gates") return buildRelationGateMutations();
  if (selectedStage === "relation-truth") return buildRelationTruthMutations();
  if (selectedStage === "relation-contract-truth") return buildRelationContractTruthMutations();
  if (selectedStage === "encounter-contract-truth") return buildEncounterContractTruthMutations();
  if (selectedStage === "gameplay-finish-truth") return buildGameplayFinishTruthMutations();
  throw new Error(`unknown_stage:${selectedStage}`);
}

function mutationRows(selectedStage, mutations) {
  return targetsByStage[selectedStage].map((relativePath) => {
    const absolutePath = path.resolve(repoRoot, relativePath);
    const beforeExists = fs.existsSync(absolutePath);
    const before = beforeExists ? read(relativePath) : Buffer.alloc(0);
    const after = mutations.get(relativePath);
    if (!after) throw new Error(`mutation_missing:${relativePath}`);
    return {
      relative_path: relativePath,
      before_exists: beforeExists,
      before_bytes: before.length,
      before_sha256: sha256(before),
      after_bytes: after.length,
      after_sha256: sha256(after),
      changed: !before.equals(after),
    };
  });
}

function writeBackup(selectedStage, rows) {
  const attempt = attemptId();
  const attemptRoot = path.join(backupRoot, selectedStage, attempt);
  fs.mkdirSync(attemptRoot, { recursive: true });
  for (const row of rows) {
    if (!row.before_exists) continue;
    const source = path.resolve(repoRoot, row.relative_path);
    const destination = path.resolve(attemptRoot, "files", row.relative_path);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.copyFileSync(source, destination, fs.constants.COPYFILE_EXCL);
    const copy = fs.readFileSync(destination);
    if (copy.length !== row.before_bytes || sha256(copy) !== row.before_sha256) throw new Error(`backup_readback_failed:${row.relative_path}`);
  }
  const manifest = {
    schema: "donggrol.p1.narrative_systems_backup.v1",
    attempt_id: attempt,
    stage: selectedStage,
    created_at_utc: new Date().toISOString(),
    repo_root: repoRoot,
    fingerprint: gitFingerprint(),
    targets: rows,
  };
  const manifestPath = path.join(attemptRoot, "manifest.prechange.json");
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  return { ...manifest, attempt_root: attemptRoot, manifest_path: manifestPath, manifest_sha256: sha256(fs.readFileSync(manifestPath)) };
}

function invariants() {
  const pack = JSON.parse(read("public/runtime-content/game-content-pack.json").toString("utf8"));
  return {
    p2_p4_projection_sha256: chapterProjection(pack, 6, 20),
    p1_choice_preview_sha256: previewProjection(pack),
    p1_choice_preview_excluding_relation_truth_sha256: previewProjection(pack, new Set(["ch01_security_to_writer"])),
  };
}

function runAudit() {
  const auditScript = stage === "quest-state"
    ? "scripts/audit-part1-quest-state.mjs"
    : stage === "relation-ledger"
      ? "scripts/audit-part1-relation-ledger.mjs"
      : stage === "relation-gates"
        ? "scripts/audit-part1-relation-gates.mjs"
      : stage === "relation-truth"
          ? "scripts/audit-part1-relation-gates.mjs"
        : stage === "relation-contract-truth"
          ? "scripts/audit-part1-relation-ledger.mjs"
        : stage === "encounter-contract-truth"
          ? "scripts/test-part1-encounter-choice-copy.mjs"
        : stage === "gameplay-finish-truth"
          ? "scripts/audit-part1-gameplay-finish.mjs"
      : "scripts/audit-part1-repeat-budget.mjs";
  const result = spawnSync(process.execPath, [auditScript], { cwd: repoRoot, encoding: "utf8" });
  if (result.status !== 0) throw new Error(`${stage}_audit_failed:${result.status}:${result.stderr || result.stdout}`);
  if (stage === "encounter-contract-truth") {
    return JSON.stringify({ pass: true, output: result.stdout.trim() });
  }
  return result.stdout.trim();
}

function plan(selectedStage) {
  const mutations = buildMutations(selectedStage);
  const rows = mutationRows(selectedStage, mutations);
  const currentInvariants = invariants();
  return {
    schema: "donggrol.p1.narrative_systems_ops.v1",
    mode: apply ? "apply" : "plan",
    stage: selectedStage,
    repo_root: repoRoot,
    backup_root: backupRoot,
    fingerprint: gitFingerprint(),
    target_count: rows.length,
    target_bytes: rows.reduce((sum, row) => sum + row.before_bytes, 0),
    changed_count: rows.filter((row) => row.changed).length,
    invariants: currentInvariants,
    targets: rows,
    required_apply_flags: [`--stage=${selectedStage}`, "--apply", "--confirm-part1-narrative-systems"],
    excluded: ["P2-P4 mutation", "Toss", "Cloudflare", "TTS", "media replacement", "git", "delete", "deploy"],
    writes_performed: false,
    mutations,
  };
}

let attemptRoot = null;
try {
  if (!stage || !allowedStages.has(stage)) throw new Error("exact_stage_required:--stage=repeat-budget|quest-state|relation-ledger|relation-gates|relation-truth|relation-contract-truth|encounter-contract-truth|gameplay-finish-truth");
  if (apply && !confirmed) throw new Error("missing_confirmation:--confirm-part1-narrative-systems");
  const result = plan(stage);
  const printable = { ...result };
  delete printable.mutations;
  if (!apply) {
    process.stdout.write(`${JSON.stringify(printable, null, 2)}\n`);
  } else {
    const backup = writeBackup(stage, result.targets);
    attemptRoot = backup.attempt_root;
    const beforeInvariants = invariants();
    for (const row of result.targets) {
      if (!row.changed) continue;
      fs.writeFileSync(path.resolve(repoRoot, row.relative_path), result.mutations.get(row.relative_path));
    }
    const afterInvariants = invariants();
    if (afterInvariants.p2_p4_projection_sha256 !== beforeInvariants.p2_p4_projection_sha256) throw new Error("p2_p4_projection_changed");
    if (stage === "relation-truth") {
      if (afterInvariants.p1_choice_preview_excluding_relation_truth_sha256 !== beforeInvariants.p1_choice_preview_excluding_relation_truth_sha256) throw new Error("protected_preview_projection_changed");
    } else if (afterInvariants.p1_choice_preview_sha256 !== beforeInvariants.p1_choice_preview_sha256) throw new Error("p1_choice_preview_projection_changed");
    const audit = runAudit();
    const afterTargets = mutationRows(stage, buildMutations(stage));
    const manifest = {
      schema: "donggrol.p1.narrative_systems_apply.v1",
      status: "committed-precleanup",
      stage,
      applied_at_utc: new Date().toISOString(),
      backup,
      before_invariants: beforeInvariants,
      after_invariants: afterInvariants,
      audit,
      after_targets: afterTargets,
    };
    const manifestPath = path.join(attemptRoot, "manifest.json");
    fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
    process.stdout.write(`${JSON.stringify({ ...printable, writes_performed: true, backup, before_invariants: beforeInvariants, after_invariants: afterInvariants, audit: JSON.parse(audit), manifest_path: manifestPath, manifest_sha256: sha256(fs.readFileSync(manifestPath)) }, null, 2)}\n`);
  }
} catch (error) {
  if (attemptRoot) {
    const failure = { schema: "donggrol.p1.narrative_systems_failure.v1", status: "failed-closed committed", failed_at_utc: new Date().toISOString(), error: error instanceof Error ? error.message : String(error) };
    fs.writeFileSync(path.join(attemptRoot, "failure.json"), `${JSON.stringify(failure, null, 2)}\n`, "utf8");
  }
  process.stderr.write(`${JSON.stringify({ pass: false, attempt_root: attemptRoot, error: error instanceof Error ? error.message : String(error) })}\n`);
  process.exitCode = 1;
}
