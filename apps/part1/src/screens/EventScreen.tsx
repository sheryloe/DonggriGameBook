import React from "react";
import { createPortal } from "react-dom";
import { useGameStore } from "../store/gameStore";
import { contentLoader } from "../loaders/contentLoader";
import { eventRunner } from "../engine/eventRunner";
import { Typewriter } from "../components/Typewriter";
import { RouteSummaryReceipt, resolveRouteSummary } from "../components/RouteSummaryReceipt";
import { chapterLabel, strainDisplayName, TERM_GUIDE } from "../utils/koreanLabels";
import { playFrameCue } from "../utils/audio";
import { startPart1Bgm } from "../utils/bgm";
import { applyFrameTone, part1FrameTone, prefersReducedMotion, runFrameCue, SIGNAL_CUT_MS } from "../utils/frameFx";
import { cancelNarration, eventNarrationText, playAuthoredOrBrowserTts } from "../utils/narration";
import { applyConditionalSceneLines, ch02Recovery, choiceCardLabel, deadlineChoiceLeads, deadlineShortName, requiredObjectiveEventIdsAt, settledWords, type ChoiceDeadlineLead } from "../utils/deadlineEventPolicy";
import { markInteraction } from "../utils/telemetry";
import { describeCondition, evaluateCondition, stripConditionPrefix } from "../engine/conditions";
import type { Choice, GameState, SceneBlock } from "../types/game";
import { resolvePart1RuntimeAssetUrl } from "@donggrol/app-runtime/part1-assets";
import { approvedVoiceCueForEvent, approvedVoiceCuesForEventLines, isNarrationVoiceCue, orderLineCuesByScene } from "../content/approvedVoiceManifest";
import { getActiveDeadlines, withQuestDisplayTitles } from "../utils/survival";
import { audioLevel, getAudioMix, isPlayerSilent, playVoiceLine, stopActiveVoiceLine } from "../utils/audio";
import speakerVisualAuthority from "../content/speakerVisualAuthority.json";
import { outcomePresentationKind } from "../content/outcomePresentationManifest";
import { OutcomeAccessibilityStatus, OutcomeCopyReceipt, OutcomeProgressionControl } from "../components/OutcomePresentationControls";
import { requiredChoiceItemCosts } from "../utils/itemSemantics";
import { hasTrackedTrust, resolveChoiceEconomyChips, resolveChoiceTimeCost } from "../utils/choiceEconomy";
import { relationshipTier } from "../utils/relationshipLedger";
import { getPlayerSettings, isSettingsPanelOpen, subscribeSettingsPanel, textSpeedMultiplier } from "../utils/playerSettings";
import { routeShiftText } from "../utils/koreanLabels";
import { choiceClosedFlags, choiceEndingShiftLine, choiceGoalShift, goalPlaceOf, settledFinalChapterFlags, useEndingMatrix, useRouteGoal } from "../components/EndingCompass";
import { Part1AtmosphereFoldLine } from "../components/AmbientFX";
import { routeShiftEndingNote, routeShiftEndingUse, routeShiftMutations } from "../components/AxisShiftToast";
import "../styles/event-polish.css";

declare global {
  interface Window {
    __part1VoiceLineDebug?: {
      chapterId: string | null;
      eventId: string | null;
      voiceId: string | null;
      voiceLine: string | null;
      narrationTextLength: number;
    };
  }
}

const CH_BG: Record<string, string> = {
  CH01: "/generated/images/bg_ch01_yeouido_ash_primary.webp",
  CH02: "/generated/images/bg_ch02_flooded_market_primary.webp",
  CH03: "/generated/images/bg_ch03_jamsil_vertical_primary.webp",
  CH04: "/generated/images/bg_ch04_munjeong_logistics_primary.webp",
  CH05: "/generated/images/bg_ch05_pangyo_server_primary.webp",
};

const PLAYER_ROLE_LABEL = "기록국 회수대원";
const PLAYER_CALLSIGN = "서지훈";
// 2026-10-03 (gamer review 7/25): a routine result is 88–154 letters (median 108) and moved on after a flat 1.8 s —
// nobody reads that. It now waits by what is on screen: 1 s plus 55 ms a letter (about 18 letters a second, a quick
// skim of a recap the player just chose), never under the old 1.8 s and never over 9 s; 「느리게」 stretches it 1.6×.
// r219: paragraphs type one after another; a long scene's per-character pace speeds up so the whole reveal fits this budget (ms, at the chosen text speed).
// r222 (rubric 26): the whole scene used to take 0.9-6.6 s (mean 4.3 s) to type; the budget, the per-letter pace and the gap between paragraphs are shorter, and a paragraph that has not started is not drawn at all (no empty box holds its place).
const TYPING_BUDGET_MS = 3500;
/** r243: the 「선택으로 ↓」 button appears only when the scene's recording has kept playing this long after the text was done (a scene without voice passes through the waiting state for a few milliseconds). */
const VOICE_SHORTCUT_WAIT_MS = 600;
const TYPING_PARAGRAPH_GAP_MS = 0;
const TYPING_MS_PER_LETTER_SCENE = 15;
const TYPING_MS_PER_LETTER_BODY = 12;
const TYPING_MS_PER_LETTER_TITLE = 30;
const ROUTINE_OUTCOME_MIN_ADVANCE_MS = 1800;
// r290 (r285 paired evaluation): eight seconds was short for a slow reader, and the 9 s ceiling cut the longest results. 75 ms a letter, up to 16 s; a press still moves on at once.
// r296 (r295 eval B): a first reader takes about nine letters a second, spaces counted, and two seconds to find the place. Every result was shorter than that.
const ROUTINE_OUTCOME_MAX_ADVANCE_MS = 30000;
const OUTCOME_READ_BASE_MS = 2000;
const OUTCOME_READ_MS_PER_LETTER = 112;
export function outcomeReadingDelayMs(visibleText: string, multiplier = 1): number {
  const letters = visibleText.replace(/\s+/gu, " ").trim().length;
  const base = Math.min(ROUTINE_OUTCOME_MAX_ADVANCE_MS, Math.max(ROUTINE_OUTCOME_MIN_ADVANCE_MS, OUTCOME_READ_BASE_MS + letters * OUTCOME_READ_MS_PER_LETTER));
  return Math.round(base * multiplier);
}
// r171 (user decision 2026-10-28, rescore r167 rows 7/73): a single-path scene waits 3-5 s after its text (was 4.2-7 s) before moving on by itself; a tap still moves it at once.
const SINGLE_PATH_FALLBACK_MIN_MS = 3000;
const SINGLE_PATH_FALLBACK_MAX_MS = 5000;
// Gamer review 73/80: a voiced single-path scene waits for its dialogue, then gives this short beat before moving on.
const VOICE_TAIL_ADVANCE_MS = 1600;
// r301 (user decision 2026-12-26): with the voice turned off in the sound settings, a single-path scene that has recordings stays for the reading time of the text on screen
// (the pace of the result screens) less the time the text took to type, never under the 3-5 s above. A player who hears the voice keeps every wait as it was,
// and so do a file that did not load, a refused play and a scene without recordings.
export function singlePathSilentReadDelayMs(visibleText: string, multiplier: number, typedMs: number, fallbackMs: number): number {
  return Math.max(fallbackMs, outcomeReadingDelayMs(visibleText, multiplier) - Math.max(0, Math.round(typedMs)));
}
/** r301: the text a single-path scene shows: its title, the lines and yellow lines of the blocks that are drawn (the 「더 듣기」 fold only once it is open) and the carry-over box. */
export function singlePathVisibleText(title: string, shownBlocks: readonly SceneBlock[], bodyLines: readonly string[], carryOver: string | null): string {
  return [title, ...shownBlocks.flatMap((block) => [...block.lines, block.emphasis ?? ""]), ...bodyLines, carryOver ?? ""].filter(Boolean).join(" ");
}
/** r301: whether the player's own sound settings leave these recordings silent: the 음성 channel at 0 or 「소리 없이 계속」, or 「내레이션 음성」 off when all of them are narration. No recording, no setting to blame. */
export function voiceSilencedBySetting(cues: readonly Parameters<typeof isNarrationVoiceCue>[0][], sound: { voiceOff: boolean; narrationVoice: boolean }): boolean {
  if (cues.length === 0) return false;
  return sound.voiceOff || (!sound.narrationVoice && cues.every((cue) => isNarrationVoiceCue(cue)));
}
// Read from the settings themselves, not from how a line ended: a refused play ends "skipped" too.
const voiceOffBySetting = (): boolean => getAudioMix().voice <= 0 || isPlayerSilent();
const subscribeAudioState = (onChange: () => void): (() => void) => {
  window.addEventListener("part1-audio-state", onChange);
  return () => window.removeEventListener("part1-audio-state", onChange);
};

// Each cue must name what the player actually does in that event. "북문 표식" was
// a leftover from the injected slot vocabulary and meant nothing at the briefing,
// where the real first action is opening the line and entering the broadcast wing.
const CH01_FIRST_THREE_CUE: Record<string, { step: number; focus: string }> = {
  EV_CH01_BRIEFING: { step: 1, focus: "회선을 열고 국회 앞 잿길로" },
  EV_CH01_APPROACH: { step: 2, focus: "조용히 훑을지, 셔터를 뚫을지 선택" },
  EV_CH01_LOBBY_SEARCH: { step: 3, focus: "기록을 챙길지, 퇴로를 지킬지 판단" },
};

type SpeakerVisualRow = { subject_id: string; kind: "bust"; runtime_path: string };
const SPEAKER_VISUALS = speakerVisualAuthority.speakers as Record<string, SpeakerVisualRow>;

function speakerVisual(speakerId: string | undefined) {
  if (!speakerId) return { kind: "text-only" as const, src: null, label: null };
  const row = SPEAKER_VISUALS[speakerId];
  if (!row) return { kind: "neutral-silhouette" as const, src: null, label: speakerVisualAuthority.fallback.label_ko };
  return { kind: row.kind, src: resolvePart1RuntimeAssetUrl(row.runtime_path), label: null };
}


/**
 * Walkthrough 1/6: a choice can start a fight directly (combat event) or lead through a single-continue outcome into an
 * event that is itself a fight with no choices (CH01 service tunnel → patrol ambush) — the card never said so.
 */
function choiceStartsEncounter(event: { combat?: unknown; event_type?: string; chapter_id?: string }, choice: Choice): boolean {
  const isCombat = (entry: { combat?: unknown; event_type?: string } | undefined) => Boolean(entry && (entry.combat || entry.event_type === "BATTLE" || entry.event_type === "boss"));
  if (isCombat(event) && choice.resolution_mode !== "bypass") return true;
  const chapter = contentLoader.getChapter(useGameStore.getState().currentChapterId ?? "");
  let nextId = choice.next_event_id ?? null;
  for (let hop = 0; hop < 3 && nextId; hop += 1) {
    const next = chapter?.events.find((entry) => entry.event_id === nextId);
    if (!next) return false;
    if (isCombat(next) && (next.choices?.length ?? 0) === 0) return true;
    if (next.event_type !== "outcome" || (next.choices?.length ?? 0) !== 1) return false;
    nextId = next.choices![0].next_event_id ?? next.next_event_id ?? null;
  }
  return false;
}

/** r290: result lines that name a loss or goods the card never dealt with. None of them is recorded; the chapter file keeps its own words. */
const RESULT_WORDS: Readonly<Record<string, readonly (readonly [string, string])[]>> = {
  EV_CH01_AGENCY_OUTCOME_CH01_SIGNAL_PRECISE: [["그 사이 계기판 한 칸이 꺼지며 단서 하나를 잃었다.", "그 사이 계기판 한 칸이 꺼졌다."], ["화면 한쪽 좌표가 사라졌다. 윤해인이 빈 칸을 보고 입술을 깨물었다.", "계기판 불 하나가 나갔다. 윤해인이 꺼진 칸을 보고 입술을 깨물었다."]],
  EV_CH01_DIRECTOR98_CH01_LOCKER_WRITER_OPEN: [["건조포로 탄약과 필터를 감싸 보급을 지켰다.", "락커에서 꺼낸 물자를 건조포로 감싸 지켰다."], ["건조포로 탄약과 필터를 감싸자", "건조포로 물자를 감싸자"]],
  // r295: these results told another action than the card, and two of them told the same thing in the summary and in the body.
  EV_CH01_DIRECTOR98_CH01_SCAVENGE_FILTERED: [["숨소리를 세며", "흔들리지 않는 것만 골라"], ["필터 너머 숨소리를 세어 터널 안 위협의 위치를 가렸다. 확인을 마쳤을 때 재 위 그림자가 한 칸 가까워졌다.", "흔들리지 않는 물건만 골라 가방에 담았다. 유리병 하나가 부딪혀 짧은 소리가 났다."], ["확인한 위협 위치를 피해 국회 앞 잿길 정비 터널 입구로 미끄러진다.", "담은 것을 끈으로 묶고 국회 앞 잿길 정비 터널 입구로 옮겨 간다."]],
  EV_CH01_DIRECTOR98_CH01_ESCAPE_LOOT: [["출구까지 이어진 흰 화살표", "계단 밑 비상함"], ["샛강 비상계단의 퇴로 표식을 끝까지 확인했다. 잔해를 넘은 다리가 풀려 마지막 층에서 비틀거렸다.", "계단 밑 비상함을 열어 보급품을 챙겼다. 경첩 소리가 계단통을 타고 올라갔다."]],
  // r296 (r295 eval A): 「동행자」 named nobody; 윤해인 is with the player through CH01.
  EV_CH01_DIRECTOR98_CH01_LOBBY_MANUAL: [["동행자가 지날 폭을 열었다.", "윤해인이 지날 폭을 열었다."]],
  EV_CH01_DIRECTOR98_CH01_EXIT_ESCORT: [["식량바를 받은 정노아가 계단을 먼저 밟았다. 위협 위치는 소리 없이 확인됐고, 외상 장부에는 이름이 하나 더 적혔다.", ""], ["벽의 주파수 표는 그가 떼어 건넸다. ", ""]],
  EV_CH01_AGENCY_OUTCOME_CH01_SIGNAL_ROOFTOP_LURE: [["송출선을 끊고 증폭기를 떼어 냈다. 예비 배터리를 물린 옥상 스피커만 빗속에서 계속 울린다.", "증폭기를 떼어 가방에 넣었다."]],
};
function resultWords(eventId: string | undefined, text: string): string {
  const settled = settledWords(eventId, useGameStore.getState())?.lines ?? [];
  return [...(RESULT_WORDS[eventId ?? ""] ?? []), ...settled].reduce((line, [from, to]) => line.replace(from, to), text);
}
/** r290: whether the loot roll of a card can also hold an item the card already promises (「방송 로그 +1」, and the result said +2). */
function lootMayRepeat(choice: Choice, itemId: string): boolean {
  return (choice.effects ?? []).some((effect) => effect.op === "grant_loot_table" && contentLoader.getLootTable(String(effect.target).replace(/^loot:/u, ""))?.entries?.some((entry) => entry.item_id === itemId));
}

function choiceCardCopy(choice: Choice): Choice {
  const { label, preview, gain_label, risk_label } = settledWords(choice.choice_id, useGameStore.getState()) ?? {};
  const copy = Object.fromEntries(Object.entries({ label, preview, gain_label, risk_label }).filter(([, value]) => value !== undefined));
  return { ...authoredCardCopy(choice), ...copy };
}
// The lobby gives a lead, not the broadcast log itself. The exit choice leads to extraction prep either way.
function authoredCardCopy(choice: Choice): Choice {
  switch (choice.choice_id) {
    case "ch01_escape_fast":
      return { ...choice, preview: `난간을 넘어 층계를 단숨에 내려간다. ${useGameStore.getState().flags.ch01_rooftop_lure_set ? "배터리를 물려 둔 옥상 스피커가 발소리를 덮어 소음이 오르지 않는다." : "발소리가 계단통을 울려 소음이 2 오른다."}` };
    case "ch01_escape_skip":
      return { ...choice, label: choiceCardLabel(choice.choice_id, choice.label), preview: "출구에서 마지막 방송 순서를 복원한 뒤 철수를 준비한다. 안쪽으로 돌아가지는 않는다.", gain_label: "방송 순서 복원" };
    case "ch01_lobby_archive":
      return { ...choice, label: choiceCardLabel(choice.choice_id, choice.label), preview: "여기서는 위치만 찾고 방송 로그는 침수 자료실에서 회수한다. 먼지 때문에 오염이 2 오른다.", risk_label: "" };
    case "ch01_lockdown_archive":
    case "ch01_archive_clear":
    case "ch01_archive_detour":
    case "ch02_finish":
      return { ...choice, label: choiceCardLabel(choice.choice_id, choice.label) };
    case "ch01_security_to_archive":
    case "ch01_locker_archive_open":
    case "ch01_locker_archive_skip":
      return { ...choice, label: choiceCardLabel(choice.choice_id, choice.label), condition_hint: "로비에서 방송 로그의 단서를 찾으면 열린다. 로그는 침수 자료실에서 회수한다." };
    case "ch02_market_trade":
      return { ...choice, label: choiceCardLabel(choice.choice_id, choice.label), preview: choice.preview?.replace("위조 검역패스", "위조 검역 패스"), gain_label: "위조 검역 패스 1장" };
    case "ch01_lobby_manual":
      return { ...choice, label: choiceCardLabel(choice.choice_id, choice.label), preview: choice.preview?.replace("동행자가 지날", useGameStore.getState().flags.rescued_writer ? "윤해인과 강민재가 지날" : "윤해인이 지날") };
    case "ch01_writer_rescue":
      return { ...choice, preview: choice.preview?.replace("필자 1명을 구조하고", "강민재를 구조하고") };
    case "ch01_lobby_corridor":
      return { ...choice, preview: "재 위의 발자국을 흩어 놓고 복도로 빠진다. 로비에 있는 단서는 두고 가지만, 방송 로그는 침수 자료실에서 건질 수 있다.", risk_label: "로비 단서를 놓침" };
    default:
      return choice;
  }
}

type ChoiceChip = { label: string; value: string; tone: string; route?: { key: string; before: unknown; after: unknown } };

function chipList(
  choice: Choice,
  event: NonNullable<ReturnType<typeof contentLoader.getChapter>>["events"][number],
  state: Pick<GameState, "stats" | "flags" | "inventory">,
  repeatAttempt = false,
): ChoiceChip[] {
  const authored = [
    choice.gain_label ? { label: "얻는 것", value: strainDisplayName(choice.gain_label), tone: "gain" } : null,
    choice.cost_label ? { label: "대가", value: strainDisplayName(choice.cost_label).replace(/소리(?=\s*[+-]?\d)/gu, "소음").replace(/경로 부담/gu, "누적 부담"), tone: "cost" } : null,
    choice.risk_label ? { label: "주의", value: strainDisplayName(withQuestDisplayTitles(choice.risk_label)), tone: "risk" } : null,
  ].filter(Boolean) as Array<{ label: string; value: string; tone: string }>;
  const computed: ReturnType<typeof resolveChoiceEconomyChips> = [];
  for (const chip of resolveChoiceEconomyChips(event, choice, state, (target) => contentLoader.getItem(target.replace(/^item:/u, ""))?.name_ko ?? null, repeatAttempt)) {
    // The rooftop can give the same reputation once outright and once for testimony. Combine only positive gains.
    const previous = chip.tone === "gain" && /^\+\d+$/u.test(chip.value)
      ? computed.find((entry) => entry.tone === "gain" && entry.label === chip.label && /^\+\d+$/u.test(entry.value))
      : undefined;
    if (previous) previous.value = `+${Number(previous.value) + Number(chip.value)}`;
    else computed.push(chip);
  }
  for (const effect of choice.effects ?? []) {
    if (effect.op !== "grant_item") continue;
    const itemId = String(effect.target).replace(/^item:/u, "");
    const chip = lootMayRepeat(choice, itemId) ? computed.find((entry) => entry.tone === "gain" && entry.label === contentLoader.getItem(itemId)?.name_ko) : undefined;
    if (chip) chip.value = `${chip.value} 이상`;
  }
  // r270: a card that sets a route and counts one toward the same route says both in one chip (「경로가 진실 쪽으로 기운다 (+1)」).
  for (const set of computed.filter((chip) => chip.route)) {
    const at = computed.findIndex((chip) => chip.label === set.label && /^[+-]?\d+$/u.test(chip.value));
    if (at >= 0) set.value = `${set.value} (${computed.splice(at, 1)[0].value})`;
  }
  // 「소음 +3」 (computed) and an authored 「대가 · 소음 3」 are the same cost; compare without spaces and signs.
  const flat = (text: string) => text.replace(/[\s+]+/gu, "");
  const computedTexts = new Set(computed.map((chip) => flat(`${chip.label}${chip.value}`)));
  const forced = choiceStartsEncounter(event, choice) && !computed.some((chip) => chip.label === "교전") ? [{ label: "교전", value: "이어서 조우 발생", tone: "axis" }] : [];
  // Walkthrough 10: the time a choice costs is what spends the chapter deadline; when it leaves 6 hours or less (or runs
  // past it), the time chip says so before the choice, as the map's travel warnings do.
  const store = useGameStore.getState();
  const nearest = getActiveDeadlines(store, store.currentChapterId)[0] ?? null;
  // r125 review 44 (2026-10-03): the warning starts at eight hours left (was six), as on the map and HUD.
  // r125 review 29: a 부상·감염 cost that lands the gauge at 60% or more says where it lands — the failure screen's
  // 「다음엔」 advice, shown before the choice instead of after the run ends.
  const infectionNow = Number(state.stats?.infection ?? state.stats?.contamination ?? 0);
  const gaugeNow: Record<string, number> = { 부상: Number(state.stats?.injury ?? 0), 감염: infectionNow, "감염 위험": infectionNow };
  const timed = computed.map((chip) => {
    if (chip.tone === "cost" && chip.label in gaugeNow) {
      const delta = Number(/^\+(\d+)$/u.exec(chip.value)?.[1] ?? 0);
      const now = Math.ceil(gaugeNow[chip.label]);
      const after = Math.min(100, now + delta);
      if (delta > 0 && after >= 60) return { ...chip, value: after >= 100 ? `${chip.value} · ${now}%→100% 기록 끝` : `${chip.value} · ${now}%→${after}%`, tone: "risk" };
      return chip;
    }
    const hours = chip.tone === "time" ? Number(/\+(\d+)시간/u.exec(chip.value)?.[1] ?? 0) : 0;
    if (!nearest || hours <= 0) return chip;
    const left = Number((nearest.hoursLeft - hours).toFixed(1));
    if (left > 8) return chip;
    return { ...chip, value: `${chip.value} · ${left <= 0 ? `${nearest.deadline.label} 기한 실패` : `기한까지 ${left}시간`}` };
  });
  // An authored 「9mm 탄 -4」 or 「소음 3」 repeats a computed chip when every numbered part names a computed chip (same
  // name start) with the same amount.
  const repeatsComputed = (value: string): boolean => {
    const parts = value.split(/[·,]/u).map((part) => part.trim()).filter(Boolean);
    return parts.length > 0 && parts.every((part) => {
      const match = /^(.*?)\s*([+-]?\d+)\s*(?:개|발|장|통)?\s*(?:소모|획득)?$/u.exec(part);
      if (!match || !match[1].trim()) return false;
      const name = flat(match[1]);
      const amount = Math.abs(Number(match[2]));
      return computed.some((chip) => {
        const label = flat(chip.label);
        const chipAmount = Math.abs(Number(/[+-]?\d+/u.exec(chip.value)?.[0] ?? NaN));
        return (label.startsWith(name) || name.startsWith(label)) && chipAmount === amount;
      });
    });
  };
  // 「얻는 것 · 소음 -1·물자 수색」 at 소음 0: lowering a burden that is already 0 gains nothing (the computed chip is
  // already hidden) — drop that part from the authored chip too.
  const BURDEN_NAMES: Record<string, string> = { 소음: "noise", 오염: "contamination", 부상: "injury", 감염: "infection", "감염 위험": "infection" };
  const withoutEmptyRelief = (chip: { label: string; value: string; tone: string }) => {
    if (chip.tone !== "gain") return chip;
    const parts = chip.value.split("·").map((part) => part.trim());
    const kept = parts.filter((part) => {
      const match = /^(소음|오염|부상|감염(?: 위험)?)\s*-\d+$/u.exec(part);
      return !match || Number(state.stats?.[BURDEN_NAMES[match[1]]] ?? 0) > 0;
    });
    return kept.length === parts.length ? chip : kept.length ? { ...chip, value: kept.join("·") } : null;
  };
  // Gamer review 24: 「대가 · 진입 시간 증가」 next to 「시간 +2시간」 says the same cost twice, once without the number.
  // A numberless part that only says a computed chip's measure goes up is dropped; the numbered chip stays.
  const withoutVagueRepeat = (chip: { label: string; value: string; tone: string }) => {
    if (chip.tone === "gain") return chip;
    const parts = chip.value.split("·").map((part) => part.trim());
    const kept = parts.filter((part) => {
      const match = /(시간|소음|오염|부상|감염(?: 위험)?)\s*(?:증가|상승|늘어남)$/u.exec(part);
      return !match || /\d/u.test(part) || !computed.some((entry) => entry.label === match[1] || (match[1] === "감염" && entry.label === "감염 위험"));
    });
    return kept.length === parts.length ? chip : kept.length ? { ...chip, value: kept.join("·") } : null;
  };
  const authoredShown = authored
    .map(withoutEmptyRelief)
    .filter((chip): chip is { label: string; value: string; tone: string } => chip !== null)
    .map(withoutVagueRepeat)
    .filter((chip): chip is { label: string; value: string; tone: string } => chip !== null)
    .filter((chip) => !computedTexts.has(flat(chip.value)) && !repeatsComputed(chip.value));
  // A gauge warning is never tucked behind 「+N 상세」: it follows the time chip.
  // r172 (rescore r167 rows 26/29, user decision 2026-10-28): the authored warning (「닫히는 것 · …」, 「실패하면 · …」, labelled 「주의」) came last, so on a card with three or more chips it sat behind 「+N 상세」.
  // It now follows the time chip and the gauge warnings, ahead of the other computed chips and the authored gain and cost.
  const authoredRisk = authoredShown.filter((chip) => chip.tone === "risk");
  const authoredRest = authoredShown.filter((chip) => chip.tone !== "risk");
  const timeChips = timed.filter((chip) => chip.tone === "time");
  const gaugeRiskChips = timed.filter((chip) => chip.tone === "risk");
  const otherChips = timed.filter((chip) => chip.tone !== "time" && chip.tone !== "risk");
  return [...timeChips, ...gaugeRiskChips, ...authoredRisk, ...otherChips, ...forced, ...authoredRest];
}

/** r296 (r295 eval A): the preview's first sentence is left out where the card's name already says all of it (「난간 아래로 손을 내려 …」 stood twice). */
function withoutRepeatedLead(preview: string, label: string): string {
  const bare = (text: string) => text.replace(/[\s.,·]/gu, "");
  const lead = /^(.+?[.!?…])(?=\s|$)/u.exec(preview)?.[1] ?? "";
  return lead.length >= 8 && bare(label).includes(bare(lead)) ? preview.slice(lead.length).trim() : preview;
}
/** First sentence of an authored preview (the action); the rest is the cost, which the chips already show. */
function previewLead(preview: string): string {
  const match = /^(.+?[.!?…])(\s|$)/u.exec(preview.trim());
  return match && match[1].length >= 12 ? match[1] : preview;
}

function firstThreeCue(chapterId: string | null | undefined, eventId: string | null | undefined) {
  if (chapterId !== "CH01" || !eventId) return null;
  const cue = CH01_FIRST_THREE_CUE[eventId];
  if (!cue) return null;
  return {
    ...cue,
    targets: ["회선 확보", "진입 방식 선택", "퇴로 판단"],
  };
}

function conditionHint(condition: string, flags?: Record<string, boolean>): string {
  if (condition === "flag:ch01_route_archive") return "로비에서 방송 로그 단서 찾기";
  return describeCondition(condition, (itemId) => contentLoader.getItem(stripConditionPrefix(itemId))?.name_ko ?? stripConditionPrefix(itemId), flags);
}

function choiceLockReason(choice: Choice, stats: Record<string, unknown>, flags: Record<string, boolean>, inventory: Array<{ item_id: string; quantity: number }>): string | null {
  for (const rawCondition of choice.conditions ?? []) {
    const alternatives = String(rawCondition).split("|").map((part) => part.trim()).filter(Boolean);
    if (alternatives.length === 0) continue;
    if (alternatives.some((condition) => evaluateCondition(condition, { stats, flags, inventory }))) continue;
    return alternatives.map((condition) => conditionHint(condition, flags)).slice(0, 2).join(" 또는 ");
  }
  const quantities = new Map(inventory.map((entry) => [entry.item_id, Number(entry.quantity ?? 0)]));
  for (const [itemId, cost] of Object.entries(requiredChoiceItemCosts(choice))) {
    const current = Number(quantities.get(itemId) ?? 0);
    if (current < cost) return `${contentLoader.getItem(itemId)?.name_ko ?? itemId} ${cost}개 필요 (현재 ${current}개)`;
  }
  return null;
}

function failsChoiceConditions(choice: Choice, state: Pick<GameState, "stats" | "flags" | "inventory">): boolean {
  return (choice.conditions ?? []).some((rawCondition) => {
    const alternatives = String(rawCondition).split("|").map((part) => part.trim()).filter(Boolean);
    return alternatives.length > 0 && !alternatives.some((condition) => evaluateCondition(condition, state));
  });
}

const STAT_TEMPLATE_HINTS = new Set([
  "호흡과 필터가 버틸 때만 시도할 수 있다.",
  "소리가 더 커지기 전에만 열린다.",
  "몸이 더 무너지면 버티지 못한다.",
  "판단력이 남아 있어야 끝까지 볼 수 있다.",
]);
const THRESHOLD_STAT_LABELS: Record<string, string> = { mental: "판단력", noise: "소음", injury: "부상", infection: "감염 위험", contamination: "오염", stamina: "기력" };

function statThresholdHint(conditions: readonly string[], stats: Record<string, unknown>): string | null {
  if (conditions.length === 0) return null;
  const parts: string[] = [];
  // r295: a lock names only what is missing; it also listed the conditions already met (「오염 6 이하(지금 8) · 소음 9 이하(지금 7)」).
  const missing: string[] = [];
  for (const raw of conditions) {
    // 「noise>=8|contamination>=8」: either threshold opens the choice.
    const alternatives: string[] = [];
    for (const alternative of String(raw).split("|")) {
      const match = /^(mental|noise|injury|infection|contamination|stamina)\s*(<=|>=|<|>)\s*(-?\d+)$/u.exec(alternative.trim());
      if (!match) return null;
      const [, key, op, value] = match;
      const symbol = op === ">=" ? "이상" : op === ">" ? "초과" : op === "<=" ? "이하" : "미만";
      alternatives.push(`${THRESHOLD_STAT_LABELS[key]} ${value} ${symbol}(지금 ${Math.round(Number(stats[key] ?? 0))})`);
    }
    parts.push(alternatives.join(" 또는 "));
    if (!String(raw).split("|").some((entry) => evaluateCondition(entry.trim(), { stats, flags: {}, inventory: [] }))) missing.push(alternatives.join(" 또는 "));
  }
  return (missing.length ? missing : parts).join(" · ");
}

function statThresholdMargin(conditions: readonly string[], stats: Record<string, unknown>): number {
  let margin = Infinity;
  for (const raw of conditions) {
    let best = -Infinity;
    for (const alternative of String(raw).split("|")) {
      const match = /^(mental|noise|injury|infection|contamination|stamina)\s*(<=|>=|<|>)\s*(-?\d+)$/u.exec(alternative.trim());
      if (!match) return -Infinity;
      const current = Number(stats[match[1]] ?? 0);
      const limit = Number(match[3]);
      best = Math.max(best, match[2].startsWith("<") ? limit - current : current - limit);
    }
    margin = Math.min(margin, best);
  }
  return margin;
}

function choiceConditionNote(choice: Choice, stats: Record<string, unknown>, flags: Record<string, boolean>, inventory: Array<{ item_id: string; quantity: number }>, eventTitle = ""): string | null {
  if (!choice.conditions?.length) return null;
  const lockReason = choiceLockReason(choice, stats, flags, inventory);
  // A met guard far from its line (「감염 위험 99 미만 · 지금 0」, 「판단력 5 이상 · 지금 100」) tells the player nothing.
  if (!lockReason && statThresholdMargin(choice.conditions, stats) > 50) return null;
  // 「상황 조건 · 조건 충족 · 회랑 물자 더미: 소리가 더 커지기 전에만 열린다.」 — the category label adds nothing to the
  // hint, and 38 hints open with the title of the scene the player is reading. Keep the state and the reason.
  const state = lockReason ? "잠김" : "조건 충족";
  const rawHint = String(choice.condition_hint ?? "").trim();
  const flavour = eventTitle && rawHint.startsWith(`${eventTitle}: `) ? rawHint.slice(eventTitle.length + 2) : rawHint;
  // 70 hints are one of four templates (「판단력이 남아 있어야 끝까지 볼 수 있다」 on a crate throw). When every condition is
  // a plain stat threshold, say the threshold and where the player stands instead.
  const numericHint = statThresholdHint(choice.conditions ?? [], stats);
  const hint = numericHint && (!flavour || STAT_TEMPLATE_HINTS.has(flavour)) ? numericHint : flavour;
  // For relationship gates show the unmet thresholds here, without sending players to a separate ledger.
  const currentLabel = lockReason && choice.current_label?.includes("원장")
    ? choice.conditions.filter((condition) => !evaluateCondition(condition, { stats, flags, inventory })).map((condition) => {
      const key = condition.split(/[<>=]/u)[0].trim();
      return `${conditionHint(condition, flags)}(지금 ${stats[key] ?? 0})`;
    }).join(" · ")
    : choice.current_label;
  const current = lockReason && currentLabel ? ` · ${currentLabel}` : "";
  // Beta playtest (2026-10-21): an enabled card that still read 「유리정원에서 고용량 축전기를 챙겨 왔어야 한다」 looked locked
  // to a player who did carry the item. A met inventory requirement now says so; other met hints stay as authored.
  if (!lockReason) return hint && (choice.conditions ?? []).some((condition) => condition.startsWith("item:")) ? `${state} · ${hint}` : hint || null;
  return `${state}${hint ? ` · ${hint}` : ""}${current}`;
}

export function filterVisibleSceneBlocks(
  blocks: SceneBlock[],
  state: Pick<GameState, "stats" | "flags" | "inventory">,
): SceneBlock[] {
  return blocks.filter((block) =>
    (block.conditions ?? []).every((rawCondition) => {
      const alternatives = String(rawCondition).split("|").map((part) => part.trim()).filter(Boolean);
      return alternatives.length === 0 || alternatives.some((condition) => evaluateCondition(condition, state));
    }),
  );
}

export function outcomeCopyFromVisibleSceneBlocks(
  summary: string,
  bodyLines: readonly string[],
  authoredBlocks: readonly SceneBlock[],
  visibleBlocks: readonly SceneBlock[],
): { summary: string; bodyLines: string[] } {
  const hasConditionalBlocks = authoredBlocks.some((block) => (block.conditions?.length ?? 0) > 0);
  if (!hasConditionalBlocks) {
    return { summary, bodyLines: [...bodyLines] };
  }

  return {
    summary: "",
    bodyLines: visibleBlocks.flatMap((block) => block.lines).map((line) => line.trim()).filter(Boolean),
  };
}

/**
 * Scorecard 8 (2026-10-12): CH01's briefing auto-played ~67 s of clips before its choice. Hub chatter (a block id with
 * `_hub_`) and the dialogue that runs on from it (윤해인's answer to it) fold under 「더 듣기」: they stay out of the
 * automatic voice sequence and the auto-advance wait, and play in scene order only when the player opens the fold.
 */
export function foldedSceneBlockIds(blocks: readonly SceneBlock[]): Set<string> {
  const folded = new Set<string>();
  for (let start = 0; start < blocks.length; start += 1) {
    if (!blocks[start].block_id.includes("_hub_")) continue;
    for (let index = start; index < blocks.length && (blocks[index].kind === "dialogue" || blocks[index].block_id.includes("_hub_")); index += 1) {
      folded.add(blocks[index].block_id);
    }
  }
  return folded;
}

type LineVoiceCue = ReturnType<typeof approvedVoiceCuesForEventLines>[number];

/**
 * Plays line cues one after another and returns the sequence's stop. Gamer review 73/80: a muted voice channel or a
 * blocked play() releases at once, and a per-line watchdog releases if a line runs 2.5 s past its real length (read
 * from the file once loaded) without the browser reporting "ended". r81 measured why it is per line: the manifest
 * lengths ran 6.5% short of the files, so one scene-wide cap built from them fired ~1 s before CH01's last line ended.
 */
function runLineVoiceSequence(
  cues: readonly LineVoiceCue[],
  hooks: { startDelayMs: number; onLine: (cue: LineVoiceCue) => void; onRelease: (outcome: "played" | "skipped") => void },
): (reason: string) => void {
  let index = 0;
  let cancelled = false;
  let playedAny = false;
  let watchdog = 0;
  const release = (outcome: "played" | "skipped") => { if (!cancelled) hooks.onRelease(outcome); };
  const armWatchdog = (seconds: number) => {
    window.clearTimeout(watchdog);
    watchdog = window.setTimeout(() => release("played"), seconds * 1000 + 2500);
  };
  const playNext = () => {
    if (cancelled) return;
    if (index >= cues.length) { window.clearTimeout(watchdog); release(playedAny ? "played" : "skipped"); return; }
    const cue = cues[index];
    const audio = playVoiceLine(cue.runtimePath, 0.86);
    index += 1;
    if (!audio) { playNext(); return; }
    if (audioLevel(audio) === 0) { release("skipped"); return; }
    playedAny = true;
    hooks.onLine(cue);
    armWatchdog(Number(cue.durationSeconds ?? 0) * 1.25 + 1);
    const armFromFile = () => { if (Number.isFinite(audio.duration)) armWatchdog(audio.duration); };
    if (audio.readyState >= 1) armFromFile(); else audio.addEventListener("loadedmetadata", armFromFile, { once: true });
    audio.addEventListener("ended", () => window.setTimeout(playNext, 260), { once: true });
    audio.addEventListener("error", playNext, { once: true });
    // r170: playVoiceLine already calls play(); a second call doubled every rejection. A refused start is read from its stopped event instead.
    const onState = (stateEvent: Event) => {
      const detail = (stateEvent as CustomEvent<{ kind?: string; reason?: string; src?: string }>).detail;
      if (detail?.kind !== "voice-playback-stopped" || detail.reason !== "play-rejected" || !detail.src) return;
      let same = false;
      try { same = new URL(detail.src, window.location.href).href === audio.src; } catch { same = false; }
      if (!same) return;
      window.removeEventListener("part1-audio-state", onState);
      release("skipped");
    };
    window.addEventListener("part1-audio-state", onState);
    audio.addEventListener("ended", () => window.removeEventListener("part1-audio-state", onState), { once: true });
  };
  const timer = window.setTimeout(playNext, hooks.startDelayMs);
  return (reason: string) => { cancelled = true; window.clearTimeout(timer); window.clearTimeout(watchdog); stopActiveVoiceLine(reason); };
}

function speakerTrustPresentation(speakerId: string, stats: Record<string, unknown>) {
  const trustDelta = Math.max(-3, Math.min(3, Number(stats[`trust.${speakerId}`] ?? stats[`trust_${speakerId}`] ?? 0)));
  return {
    value: Math.round(((trustDelta + 3) / 6) * 100),
    band: relationshipTier("trust", trustDelta).status,
  };
}

// Gamer review 5: the briefing explains the four numbers once; the first real fork is where a player learns that a
// choice spends them. One line, above the cards, shown once per browser.
const CHOICE_COACH_KEY = "donggri-part1-choice-coach-v1";
function hasSeenChoiceCoach(): boolean {
  try { return localStorage.getItem(CHOICE_COACH_KEY) === "seen"; } catch { return false; }
}
function markChoiceCoachSeen(): void {
  try { localStorage.setItem(CHOICE_COACH_KEY, "seen"); } catch { /* storage unavailable */ }
}
// r216 (gap #15): the first card that carries a chip for 누적 부담 / 오염 / 경로·성향 gets one line saying what the word means (TERM_GUIDE.short, the same table as 내 정보 › 용어 풀이).
// A term counts as read once a choice is made on the screen that showed it. Browser setting only; nothing goes into the save.
const TERM_NOTES_KEY = "donggri-part1-term-notes-v1";
function readTermNotesSeen(): string[] {
  try { const parsed = JSON.parse(localStorage.getItem(TERM_NOTES_KEY) ?? "[]"); return Array.isArray(parsed) ? parsed.map(String) : []; } catch { return []; }
}
function writeTermNotesSeen(keys: string[]): void {
  try { localStorage.setItem(TERM_NOTES_KEY, JSON.stringify(keys)); } catch { /* storage unavailable */ }
}

/**
 * Gamer review 25/20: 121 of the 213 outcome screens were adjudicated "merge-safe" by two independent reviewers — a
 * formulaic recap ("X를 얻고 Y를 내줬다") with no new state, canon or human beat. The runtime never used that verdict, so
 * each still cost a full screen and a 1.8-second wait while repeating what the 「방금 선택」 receipt on the next screen
 * already shows. MERGE_SAFE_OUTCOME_FOLD resolves those outcomes before paint: the single authored choice still runs
 * through eventRunner.selectChoice (effects, time cost, completion, routing are unchanged), only the interstitial screen
 * is skipped. Numeric-only receipts keep the 1.8-second routine screen and emotional beats stay manual.
 * All 121 were checked on 2026-09-18: one choice each, no enter/complete effects, no voice cue.
 */
export const MERGE_SAFE_OUTCOME_FOLD = true;

function foldableOutcomeChoice(chapterId: string | null | undefined, eventId: string | null | undefined): Choice | null {
  if (!MERGE_SAFE_OUTCOME_FOLD || !eventId) return null;
  if (outcomePresentationKind(eventId) !== "merge-safe") return null;
  const event = contentLoader.getChapter(chapterId ?? "")?.events.find((entry) => entry.event_id === eventId);
  if (!event || event.event_type !== "outcome" || (event.choices?.length ?? 0) !== 1) return null;
  if ((event.on_enter_effects?.length ?? 0) > 0 || (event.on_complete_effects?.length ?? 0) > 0) return null;
  return event.choices![0];
}

const FoldedOutcome: React.FC<{ eventId: string; choice: Choice }> = ({ eventId, choice }) => {
  React.useLayoutEffect(() => {
    // Runs before paint, so the recap screen is never shown; a second call (StrictMode) finds no matching choice and no-ops.
    eventRunner.selectChoice(choice);
  }, [eventId]);
  return <main className="screen-container event-screen" data-outcome-folded={eventId} aria-busy="true" />;
};

/** True while the page is on screen: auto-advance never moves a scene on while the player is in another tab or app. */
function usePageVisible(): boolean {
  const [visible, setVisible] = React.useState(() => typeof document === "undefined" || !document.hidden);
  React.useEffect(() => {
    if (typeof document === "undefined") return;
    const update = () => setVisible(!document.hidden);
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);
  return visible;
}

export const EventScreen: React.FC = () => {
  const currentChapterId = useGameStore((state) => state.currentChapterId);
  const currentEventId = useGameStore((state) => state.currentEventId);
  const folded = foldableOutcomeChoice(currentChapterId, currentEventId);
  return folded && currentEventId ? <FoldedOutcome key={currentEventId} eventId={currentEventId} choice={folded} /> : <EventScreenBody />;
};

// Keep the recorded discussion separate from the decisions actually available on this screen.
// The core's old closing line asserted a suit handoff that neither choice performs.
export function sceneDecisionNotes(blocks: SceneBlock[]): SceneBlock[] {
  return blocks.filter((block) => block.block_id !== "EV_CH05_CORE_PREP_lit_consequence").map((block) => {
    switch (block.block_id) {
      case "EV_CH05_LOBBY_CHECKPOINT_lit_dialogue":
        return { ...block, emphasis: "이름을 넘기는 대신 교신을 짧게 끊거나, 검문대를 피해 돌아갈 수 있다." };
      case "EV_CH05_CORE_PREP_lit_dialogue":
        return { ...block, emphasis: "상처부터 고정할지, 소음을 감수하고 바로 돌파할지 정한다." };
      case "EV_CH05_DATA_ACCESS_lit_dialogue":
        return { ...block, emphasis: "단말에는 규칙만 따로 보내는 기능이 없다. 판교에만 알리면 바깥에는 공개되지 않는다." };
      // r295: 「둘 다 데려올 수 없다」 is not so (both can be brought out); the other lines below say again what a recorded line of the same scene says.
      case "EV_CH01_BRIEFING_lit_dialogue":
      case "EV_CH01_APPROACH_lit_dialogue":
      case "EV_CH01_ROOFTOP_SIGNAL_lit_dialogue":
      case "EV_CH01_EXTRACTION_lit_dialogue":
      case "EV_CH02_BLACKMARKET_lit_dialogue":
      case "EV_CH04_SECURITY_BADGES_lit_dialogue":
      case "EV_CH04_EXTRACTION_PREP_lit_dialogue":
      case "EV_CH05_ENTRY_han_somyeong_boundary":
      case "EV_CH05_ENTRY_kim_reply":
      case "EV_CH05_COOLING_ROUTE_lit_dialogue":
      case "EV_CH05_KIM_ARA_lit_dialogue":
      // r287: these yellow lines said again what the scene's own narration or closing line says; an earlier choice coming back has the room now.
      case "EV_CH02_MARKET_SWEEP_lit_dialogue":
      case "EV_CH03_BASEMENT_MEET_lit_dialogue":
      case "EV_CH03_UPPER_NEGOTIATION_lit_dialogue":
      case "EV_CH03_EXTRACTION_lit_dialogue":
      case "EV_CH03_EXTRACTION_ahn_reaction":
      case "EV_CH04_ENTRY_lit_dialogue":
      case "EV_CH04_EXTRACTION_lit_dialogue":
      case "EV_CH05_LOBBY_MAPPING_lit_dialogue":
        return { ...block, emphasis: undefined };
      default:
        return block;
    }
  });
}

const EventScreenBody: React.FC = () => {
  const { currentChapterId, currentNodeId, currentEventId, stats, flags, inventory, evidenceArchive, deadlineFlags, questTerminalStates, questResolutionReceipts, completedEvents } = useGameStore();
  const [pendingChoiceId, setPendingChoiceId] = React.useState<string | null>(null);
  const [revealCompleted, setRevealCompleted] = React.useState(0);
  const [revealSkipped, setRevealSkipped] = React.useState(false);
  // S1: cards show three chips; the rest open per card.
  const [chipsExpanded, setChipsExpanded] = React.useState<Record<string, boolean>>({});
  const [choicesRevealed, setChoicesRevealed] = React.useState(true);
  const [singlePathFocused, setSinglePathFocused] = React.useState(false);
  // Gamer review 7: a routine result can be held on screen (「멈춤」) without turning auto-advance off for the whole run.
  const [outcomeHeld, setOutcomeHeld] = React.useState(false);
  // Recorded dialogue for this scene: "pending" while it plays (the single-path auto-advance waits), "played" once it ran
  // to the end (then only a short beat before moving on), "skipped" when muted/blocked (the normal reading delay applies).
  const [voiceHold, setVoiceHold] = React.useState<"none" | "pending" | "played" | "skipped">("none");
  // r301: the voice setting as it stands now, when this scene came up, how long its text took to type, and the scene in which the setting was seen to silence the recordings.
  const voiceOffSetting = React.useSyncExternalStore(subscribeAudioState, voiceOffBySetting, () => false);
  const sceneShownAtRef = React.useRef(0);
  const [typedMs, setTypedMs] = React.useState(0);
  const [silentSceneFor, setSilentSceneFor] = React.useState<string | null>(null);
  const pageVisible = usePageVisible();
  // Walkthrough 8: the briefing's ten voice lines come from three people, but 「현재 발화자」 stayed on the first block.
  const [speaking, setSpeaking] = React.useState<{ eventId: string; blockId: string | null } | null>(null);
  const [voiceRevealThrough, setVoiceRevealThrough] = React.useState(0);
  // Voice v2 (2026-10-03): the line sequence's own stop. cancelNarration() only pauses the clip that is playing; the
  // 700 ms start timer and the per-line watchdog live in the effect below, so a choice made during a long sequence
  // reaches them through this ref and no later line starts after the player has moved on.
  const stopVoiceSequenceRef = React.useRef<((reason: string) => void) | null>(null);
  const settingsOpen = React.useSyncExternalStore(subscribeSettingsPanel, isSettingsPanelOpen, () => false);
  const modalOpen = useGameStore((state) => state.isInventoryOpen || state.isStatsOpen) || settingsOpen;
  const autoAdvance = getPlayerSettings().autoAdvance;
  const narrationVoice = getPlayerSettings().narrationVoice;
  const voiceLinesPending = voiceHold === "pending";
  const choiceListRef = React.useRef<HTMLElement | null>(null);
  const chapter = contentLoader.getChapter(currentChapterId ?? "");
  const authoredEvent = chapter?.events.find((entry) => entry.event_id === currentEventId);
  const recovery = currentEventId === "EV_CH02_EXTRACTION" ? ch02Recovery({ inventory, evidenceArchive }) : null;
  const incompleteRecovery = recovery && !recovery.both ? recovery.summary : null;
  const event = React.useMemo(() => {
    if (!incompleteRecovery || !authoredEvent?.text) return authoredEvent;
    const text = authoredEvent.text;
    return { ...authoredEvent, text: {
      ...text,
      summary: incompleteRecovery,
      carry_line: `${incompleteRecovery}. 지금 가진 물자와 수로에서 남긴 기록을 들고 유리정원으로 간다.`,
      scene_blocks: text.scene_blocks?.map((block) => block.block_id === "EV_CH02_EXTRACTION_lit_dialogue"
        ? { ...block, emphasis: incompleteRecovery } : block),
    } };
  }, [authoredEvent, incompleteRecovery]);
  React.useLayoutEffect(() => {
    eventRunner.resumeExpiredDeadlineEvent();
  }, [currentEventId, deadlineFlags, questTerminalStates, questResolutionReceipts]);
  const isOutcome = event?.event_type === "outcome";
  const isCh01VerticalSlice = currentChapterId === "CH01" && !isOutcome;

  const outcomeKind = isOutcome && event ? outcomePresentationKind(event.event_id) : null;
  const isCompactOutcome = isOutcome && outcomeKind !== "unique-emotional-beat";
  // Every outcome title is a template (「기록 회수 개방 확인 결과」, 「유리정원 결과」 ×14). Head the result with the scene
  // the choice was made in (the 「방금 선택」 strip above already names the choice) and mark it as a result.
  const lastChoiceReceipt = useGameStore((state) => state.lastChoiceReceipt);
  const outcomeSceneTitle = React.useMemo(() => {
    if (!isOutcome || !event || !/결과$/u.test(event.title) || !lastChoiceReceipt) return null;
    const source = chapter?.events.find((entry) => entry.event_id === lastChoiceReceipt.sourceEventId);
    const choice = source?.choices?.find((entry) => entry.choice_id === lastChoiceReceipt.choiceId);
    return choice && choice.next_event_id === event.event_id && source?.title && !/결과$/u.test(source.title) ? source.title : null;
  }, [isOutcome, event, lastChoiceReceipt, chapter]);
  const voiceCue = approvedVoiceCueForEvent(event?.event_id);
  const authoredSceneBlocks = event?.text?.scene_blocks;
  const hasConditionalSceneBlocks = authoredSceneBlocks?.some((block) => (block.conditions?.length ?? 0) > 0) ?? false;
  const { blocks: visibleSceneBlocks, replaced: replacedSceneLines } = React.useMemo(
    () => applyConditionalSceneLines(event?.event_id, sceneDecisionNotes(filterVisibleSceneBlocks(authoredSceneBlocks ?? [], { stats, flags, inventory })), { stats, flags, inventory }),
    [authoredSceneBlocks, event?.event_id, flags, inventory, stats],
  );
  // Using an item mid-scene rebuilds stats/inventory; when the visible blocks are the same, keep the same array so the
  // voice lines and the reveal do not restart from line 1 (they depend on sceneBlocks).
  const sceneBlockKey = `${visibleSceneBlocks.map((block) => block.block_id).join("|")}#${replacedSceneLines.join(",")}`;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const sceneBlocks = React.useMemo(() => visibleSceneBlocks, [authoredSceneBlocks, sceneBlockKey]);
  // Scorecard 8: optional hub chatter sits in a 「더 듣기」 fold before the choices; the rest is the scene's core.
  const foldedBlockIds = React.useMemo(() => foldedSceneBlockIds(sceneBlocks), [sceneBlocks]);
  const coreSceneBlocks = React.useMemo(() => sceneBlocks.filter((block) => !foldedBlockIds.has(block.block_id)), [foldedBlockIds, sceneBlocks]);
  const foldBlocks = React.useMemo(() => sceneBlocks.filter((block) => foldedBlockIds.has(block.block_id)), [foldedBlockIds, sceneBlocks]);
  const [foldOpenFor, setFoldOpenFor] = React.useState<string | null>(null);
  // r270: the side notes of a scene (what this choice leaves, the next fork, the first goal, a word's meaning, the place) are one fold by the cards.
  const [refOpenFor, setRefOpenFor] = React.useState<string | null>(null);
  const [coreVoiceSettledFor, setCoreVoiceSettledFor] = React.useState<string | null>(null);
  // r237 (rubric 26): the body fold waits for this scene's own recording (line cues or the event-level narration) to be over, so the paragraph being read aloud is never folded away.
  const [bodyVoiceDoneFor, setBodyVoiceDoneFor] = React.useState<string | null>(null);
  const foldOpen = foldBlocks.length > 0 && Boolean(event?.event_id) && foldOpenFor === event?.event_id;
  const coreVoiceSettled = Boolean(event?.event_id) && coreVoiceSettledFor === event?.event_id;
  const foldVoiceStopRef = React.useRef<((reason: string) => void) | null>(null);
  const sceneLineOrder = React.useMemo(() => {
    const order = new Map<string, number>();
    let lineNumber = 0;
    for (const block of sceneBlocks) {
      for (let lineIndex = 0; lineIndex < block.lines.length; lineIndex += 1) {
        order.set(`${block.block_id}::${lineIndex}`, ++lineNumber);
      }
    }
    return order;
  }, [sceneBlocks]);
  const narration = React.useMemo(() => eventNarrationText(event, coreSceneBlocks), [event, coreSceneBlocks]);
  const voiceLine = hasConditionalSceneBlocks ? null : voiceCue?.runtimePath ?? null;
  const narrationText = hasConditionalSceneBlocks ? narration.text : voiceCue?.transcript ?? narration.text;
  const frameTone = part1FrameTone(currentChapterId);
  const hasAuthoredSceneBlocks = (authoredSceneBlocks?.length ?? 0) > 0;
  const bodyLines = React.useMemo(() => (event?.text?.body ?? []).map((line) => resultWords(event?.event_id, line)), [event]);
  // Gamer review 8/26: every scene is authored with a line saying how this choice is read again later (523 of them),
  // and part1 never put it on screen — so the opening choices landed without any stated weight.
  const carryLine = settledWords(event?.event_id, { flags, completedEvents: useGameStore.getState().completedEvents })?.carry ?? event?.text?.carry_line?.trim() ?? "";
  const outcomeCopy = React.useMemo(
    () => outcomeCopyFromVisibleSceneBlocks(
      resultWords(event?.event_id, event?.text?.summary ?? ""),
      bodyLines,
      authoredSceneBlocks ?? [],
      sceneBlocks,
    ),
    [authoredSceneBlocks, bodyLines, event, sceneBlocks],
  );
  // The 16 「인물 장면」 outcomes have no scene blocks; their summary is the scene itself (「강민재는 편집실에 남고 …」) and
  // was only in the screen-reader status — the page showed the two receipt-like body lines under it and nothing else.
  const outcomeSceneLead = isOutcome && !isCompactOutcome && !hasAuthoredSceneBlocks ? resultWords(event?.event_id, event?.text?.summary ?? "").trim() : "";
  const revealUnitCount = React.useMemo(() => {
    if (isCompactOutcome) return 1;
    const textLineCount = hasAuthoredSceneBlocks
      ? coreSceneBlocks.reduce((count, block) => count + block.lines.length, 0)
      : bodyLines.length + (outcomeSceneLead ? 1 : 0);
    return Math.max(1, 1 + textLineCount);
  }, [bodyLines.length, hasAuthoredSceneBlocks, isCompactOutcome, coreSceneBlocks, outcomeSceneLead]);
  // r219 (rubric 26): paragraphs used to type all at once (up to ten cursors, ~3 s for the whole scene). They now type one after another:
  // the title first, then line 1, 2, ... — line N is held until N units are done. Skip, 문자 속도 「즉시」, reduced motion and the voice's
  // own reveal still show a line at once (Typewriter completes held lines that are instant). A long scene speeds the per-character pace up
  // so the whole reveal stays under TYPING_BUDGET_MS; the fallback timer below waits for that plan, not a fixed 4.2 s.
  const coreLineOrdinal = React.useMemo(() => {
    const order = new Map<string, number>();
    let lineNumber = 0;
    for (const block of coreSceneBlocks) for (let lineIndex = 0; lineIndex < block.lines.length; lineIndex += 1) order.set(`${block.block_id}::${lineIndex}`, ++lineNumber);
    return order;
  }, [coreSceneBlocks]);
  const typingPlan = React.useMemo(() => {
    const textLines = hasAuthoredSceneBlocks
      ? coreSceneBlocks.flatMap((block) => block.lines.map((line) => ({ key: `${block.block_id}::${line}`, length: line.length })))
      : [...(outcomeSceneLead ? [outcomeSceneLead] : []), ...bodyLines].map((line, index) => ({ key: `body::${index}`, length: line.length }));
    const lineBase = hasAuthoredSceneBlocks ? TYPING_MS_PER_LETTER_SCENE : TYPING_MS_PER_LETTER_BODY;
    const titleLength = (outcomeSceneTitle ?? resultWords(event?.event_id, event?.title ?? "")).length;
    const mult = textSpeedMultiplier();
    const unscaled = (titleLength * TYPING_MS_PER_LETTER_TITLE + textLines.reduce((sum, line) => sum + line.length * lineBase, 0)) * mult + textLines.length * TYPING_PARAGRAPH_GAP_MS;
    const scale = unscaled > TYPING_BUDGET_MS ? TYPING_BUDGET_MS / unscaled : 1;
    // Each hand-over (a paragraph finishing, React re-rendering, the next one starting) costs ~250 ms of its own.
    return { scale, totalMs: Math.round(unscaled * scale) + (textLines.length + 1) * 250, lineBase, chars: textLines.reduce((sum, line) => sum + line.length, 0) };
  }, [bodyLines, coreSceneBlocks, event?.title, hasAuthoredSceneBlocks, outcomeSceneLead, outcomeSceneTitle]);
  // Gamer review 25: routine outcomes have nothing to type out beyond the title, so they are readable (and auto-advance) at once.
  const revealDone = isCompactOutcome || revealCompleted >= revealUnitCount;
  // r208 (C3): the yellow emphasis line waits for the typing to finish; with typing off or reduced motion there is nothing to wait for.
  const emphasisPending = !revealDone && getPlayerSettings().textSpeed !== "instant" && !prefersReducedMotion();
  // r222: a paragraph whose turn has not come is not drawn (display none, still mounted so it types when released); skip, instant text and reduced motion draw everything.
  const paragraphWaiting = (ordinal: number | undefined, voiceOrder?: number): boolean => emphasisPending && !revealSkipped && ordinal !== undefined && revealCompleted < ordinal && voiceRevealThrough < (voiceOrder ?? Number.POSITIVE_INFINITY);

  const markRevealComplete = React.useCallback(() => {
    setRevealCompleted((value) => Math.min(value + 1, revealUnitCount));
  }, [revealUnitCount]);

  React.useEffect(() => {
    setPendingChoiceId(null);
    setRevealCompleted(0);
    setRevealSkipped(false);
    setChipsExpanded({});
    setChoicesRevealed(true);
    setSinglePathFocused(false);
    setOutcomeHeld(false);
    setSpeaking(null);
    setVoiceRevealThrough(0);
    setFoldOpenFor(null);
    sceneShownAtRef.current = performance.now();
    setTypedMs(0);
  }, [event?.event_id]);
  // r301: the time the text took to appear, at most what the typing plan allows; a text shown at once by a press has no typing time. Before paint, so the first 「N초 뒤」 drawn is the one that holds.
  React.useLayoutEffect(() => {
    setTypedMs(revealDone && !revealSkipped ? Math.min(typingPlan.totalMs, Math.max(0, performance.now() - sceneShownAtRef.current)) : 0);
  }, [event?.event_id, revealDone, revealSkipped]);

  // WI-188: a click or Enter/Space on the copy skips the typewriter instead of waiting up to 4.2s for the fallback.
  const skipReveal = React.useCallback(() => {
    if (revealDone) return;
    setRevealSkipped(true);
    setRevealCompleted(revealUnitCount);
  }, [revealDone, revealUnitCount]);

  React.useEffect(() => {
    const fallbackDelay = Math.max(Math.min(4200, 900 + revealUnitCount * 360) * textSpeedMultiplier(), typingPlan.totalMs + 1500);
    const timer = window.setTimeout(() => {
      setRevealCompleted(revealUnitCount);
    }, fallbackDelay);
    return () => window.clearTimeout(timer);
  }, [event?.event_id, revealUnitCount, typingPlan.totalMs]);

  React.useEffect(() => {
    applyFrameTone(currentChapterId);
    runFrameCue("scene-enter", currentChapterId);
    playFrameCue("scene-enter");
    void startPart1Bgm({
      chapterId: currentChapterId,
      musicKey: event?.presentation?.music_key,
      eventType: event?.event_type,
      screen: "event",
    });
    if (import.meta.env.DEV && typeof window !== "undefined") {
      window.__part1VoiceLineDebug = {
        chapterId: currentChapterId ?? null,
        eventId: event?.event_id ?? null,
        voiceId: voiceCue?.voiceId ?? null,
        voiceLine,
        narrationTextLength: narrationText.length,
      };
    }
    // Gamer review V3: per-line dialogue cues play in scene order, each after the previous ends; the event-level
    // cue/narration path stays for events without line recordings.
    // Scorecard 8: only the core blocks play here; the 「더 듣기」 fold plays its own lines when opened.
    const eventId = event?.event_id ?? null;
    setCoreVoiceSettledFor(null);
    setBodyVoiceDoneFor(null);
    const lineCues = orderLineCuesByScene(
      approvedVoiceCuesForEventLines(eventId).filter((cue) => !replacedSceneLines.includes(`${cue.blockId}::${cue.lineIndex ?? 0}`)),
      coreSceneBlocks.map((block) => block.block_id),
      { narrationVoice },
    );
    if (lineCues.length > 0) {
      cancelNarration();
      setVoiceHold("pending");
      // Gamer review 73/80: CH01's briefing and every chapter's extraction scene (31-48 s) used to auto-advance after
      // ~9-10 s and cut the recording. The single-path timer now waits for the lines (see runLineVoiceSequence).
      const stopSequence = runLineVoiceSequence(lineCues, {
        startDelayMs: 700,
        onLine: (cue) => {
          if (!cue.blockId || !eventId) return;
          setSpeaking({ eventId, blockId: isNarrationVoiceCue(cue) ? null : cue.blockId });
          setVoiceRevealThrough(sceneLineOrder.get(`${cue.blockId}::${cue.lineIndex ?? 0}`) ?? 0);
        },
        onRelease: (outcome) => { setVoiceHold(outcome); setCoreVoiceSettledFor(eventId); setBodyVoiceDoneFor(eventId); },
      });
      stopVoiceSequenceRef.current = stopSequence;
      return () => { stopSequence("event-left"); if (stopVoiceSequenceRef.current === stopSequence) stopVoiceSequenceRef.current = null; };
    }
    stopVoiceSequenceRef.current = null;
    setCoreVoiceSettledFor(eventId);
    setVoiceHold("none");
    // r237: an authored event-level recording holds the body fold until it ends; browser speech or no voice releases it at once.
    if (!voiceLine) setBodyVoiceDoneFor(eventId);
    playAuthoredOrBrowserTts(voiceLine, narrationText, {
      mood: narration.mood,
      delay: 900,
      volume: voiceLine ? 0.86 : 0.58,
      onSettled: () => setBodyVoiceDoneFor(eventId),
    });
    return () => cancelNarration();
  }, [currentChapterId, event?.event_id, event?.event_type, event?.presentation?.music_key, voiceCue?.voiceId, voiceLine, narrationText, narration.mood, narrationVoice, coreSceneBlocks, sceneLineOrder]);

  // Scorecard 8: opening the fold plays its lines in scene order once the core lines are done (or stops a stuck one);
  // closing it, choosing, or leaving the scene stops them. While they play the single-path timer waits as for the core.
  React.useEffect(() => {
    const eventId = event?.event_id;
    if (!foldOpen || !coreVoiceSettled || !eventId) return;
    const foldCues = orderLineCuesByScene(
      approvedVoiceCuesForEventLines(eventId).filter((cue) => !replacedSceneLines.includes(`${cue.blockId}::${cue.lineIndex ?? 0}`)),
      foldBlocks.map((block) => block.block_id),
      { narrationVoice },
    );
    if (foldCues.length === 0) return;
    stopVoiceSequenceRef.current?.("fold-opened");
    setVoiceHold("pending");
    const stopFold = runLineVoiceSequence(foldCues, {
      startDelayMs: 200,
      onLine: (cue) => {
        if (!cue.blockId) return;
        setSpeaking({ eventId, blockId: isNarrationVoiceCue(cue) ? null : cue.blockId });
        setVoiceRevealThrough(sceneLineOrder.get(`${cue.blockId}::${cue.lineIndex ?? 0}`) ?? 0);
      },
      onRelease: (outcome) => setVoiceHold(outcome),
    });
    foldVoiceStopRef.current = stopFold;
    return () => {
      stopFold("fold-closed");
      if (foldVoiceStopRef.current === stopFold) foldVoiceStopRef.current = null;
      setVoiceHold((hold) => (hold === "pending" ? "played" : hold));
    };
  }, [coreVoiceSettled, event?.event_id, foldBlocks, foldOpen, narrationVoice, sceneLineOrder]);

  const [choiceCoachSeen, setChoiceCoachSeen] = React.useState(hasSeenChoiceCoach);
  const [termNotesSeen, setTermNotesSeen] = React.useState<string[]>(readTermNotesSeen);
  const outcomeChoice = isOutcome ? event?.choices?.[0] ?? null : null;
  const singlePathChoice = !isOutcome && event && !event.combat && event.choices?.length === 1 ? event.choices[0] : null;
  /** r282: one way on is not a choice, so it is a 「계속」 button (a scene that starts a fight included). */
  const onlyChoice = !isOutcome && event?.choices?.length === 1;
  // r270: with a path aimed at, a card says whether it moves toward or away from that path (every chapter; chapter 5's forecast change joins the same line).
  // Without one, the early chapters name the ending conditions a card fills and chapter 5 its forecast change, as before.
  const goalId = useRouteGoal();
  const endingShifts = new Map<string, { verdict: string; text: string }>();
  const endingMatrix = useEndingMatrix();
  if (chapter && endingMatrix && event && !isOutcome && (event.choices?.length ?? 0) > 1) {
    const lastChapter = chapter.chapter_id === "CH05";
    const context = lastChapter
      ? {
        settledFlags: settledFinalChapterFlags(endingMatrix, chapter.events, completedEvents, flags, { nodes: chapter.nodes, nodeId: currentNodeId }),
        laterEvents: chapter.events.filter((entry) => entry.event_id !== event.event_id && !completedEvents.includes(entry.event_id)),
      }
      : { showGainedConditions: true };
    const place = goalId ? goalPlaceOf(useGameStore.getState()) : null;
    for (const choice of event.choices ?? []) {
      if (!eventRunner.canSelectChoice(choice)) continue;
      // A combat card's effects take hold only when the fight is won.
      const ifWon = Boolean(event.combat) && choice.resolution_mode !== "bypass";
      const closedFlags = lastChapter || place ? choiceClosedFlags(event, choice, stats, flags, inventory) : undefined;
      const forecast = lastChapter || (!place && !ifWon) ? choiceEndingShiftLine(endingMatrix, stats, flags, inventory, choice.effects ?? [], { ...context, closedFlags }) : null;
      if (place) {
        const shift = choiceGoalShift(endingMatrix, goalId, { stats, flags, inventory }, choice.effects ?? [], place, { closedFlags, ifWon, forecastChange: forecast?.forecastChange });
        if (shift) endingShifts.set(choice.choice_id, shift);
        else if (forecast?.forecastChange) endingShifts.set(choice.choice_id, { verdict: forecast.verdict, text: forecast.forecastChange });
      } else if (forecast && !forecast.silent) endingShifts.set(choice.choice_id, forecast);
    }
  }
  const singlePathFallbackDelay = Math.min(
    SINGLE_PATH_FALLBACK_MAX_MS,
    SINGLE_PATH_FALLBACK_MIN_MS + Math.ceil(narrationText.length / 120) * 420,
  );
  const selectChoice = (choice: Choice) => {
    if (!event || pendingChoiceId || !revealDone) return;
    // The note is shown only at a real fork; the briefing's single path (clicked or auto-advanced) used to mark it seen,
    // so no new player ever saw it at the first fork.
    if (!choiceCoachSeen && !isOutcome && (event.choices?.length ?? 0) > 1) { markChoiceCoachSeen(); setChoiceCoachSeen(true); }
    if (termNote && refOpenFor === event.event_id) { const next = [...termNotesSeen, termNote.key]; writeTermNotesSeen(next); setTermNotesSeen(next); }
    const startedAt = performance.now();
    setPendingChoiceId(choice.choice_id);
    cancelNarration();
    stopVoiceSequenceRef.current?.("choice-selected");
    foldVoiceStopRef.current?.("choice-selected");
    playFrameCue("choice");
    runFrameCue("choice", currentChapterId);
    document.body.classList.add("signal-transition");
    window.setTimeout(() => {
      document.body.classList.remove("signal-transition");
      eventRunner.selectChoice(choice);
      markInteraction("event_choice_select", startedAt, {
        chapterId: currentChapterId,
        eventId: event.event_id,
        choiceId: choice.choice_id,
        transitionMs: SIGNAL_CUT_MS,
      });
      setPendingChoiceId(null);
    }, SIGNAL_CUT_MS);
  };

  // Gamer review 27: the 「경로가 기울었다」 toast leaves after 2.6 s while the result stays on screen; the result that
  // the shifting choice led to keeps the shift in its own copy.
  // r125 review 27 (2026-10-03): the result also says what the shift moves — the endings it leans toward or away from.
  const outcomeRouteShiftMutations = React.useMemo(() => {
    if (!isOutcome || !event || !lastChoiceReceipt || lastChoiceReceipt.nextEventId !== event.event_id) return [];
    return routeShiftMutations(lastChoiceReceipt.axisMutations);
  }, [isOutcome, event, lastChoiceReceipt]);
  const outcomeRouteShift = outcomeRouteShiftMutations.length ? `${routeShiftText(outcomeRouteShiftMutations)}.` : "";
  const outcomeRouteShiftNote = outcomeRouteShiftMutations.length ? routeShiftEndingNote(outcomeRouteShiftMutations) : "";

  // What the player has to read before the scene moves on: the heading, the result lines and the route line.
  const outcomeVisibleText = isCompactOutcome && event
    ? [outcomeSceneTitle ?? event.title, outcomeCopy.summary, ...outcomeCopy.bodyLines, outcomeRouteShift, outcomeRouteShiftNote].join(" ")
    : "";
  const routineOutcomeAdvanceMs = outcomeReadingDelayMs(outcomeVisibleText, textSpeedMultiplier());
  const outcomeAutoArmed = isCompactOutcome && Boolean(outcomeChoice) && revealDone && !pendingChoiceId && autoAdvance && pageVisible && !modalOpen && !outcomeHeld;
  React.useEffect(() => {
    if (!isCompactOutcome || !outcomeChoice || !revealDone || pendingChoiceId || !autoAdvance || !pageVisible || modalOpen || outcomeHeld) return;
    const timer = window.setTimeout(() => selectChoice(outcomeChoice), routineOutcomeAdvanceMs);
    return () => window.clearTimeout(timer);
  }, [event?.event_id, isCompactOutcome, outcomeChoice, pendingChoiceId, revealDone, pageVisible, autoAdvance, modalOpen, outcomeHeld, routineOutcomeAdvanceMs]);

  const singlePathHasVoice = React.useMemo(() => approvedVoiceCuesForEventLines(event?.event_id).length > 0, [event?.event_id]);
  // Scorecard 8: with an unopened 「더 듣기」 fold the short voice tail would leave no time to open it.
  const singlePathVoiceTailDelay = singlePathHasVoice && voiceHold === "played" && (foldBlocks.length === 0 || foldOpen) ? VOICE_TAIL_ADVANCE_MS : singlePathFallbackDelay;
  // r168 (rescore r167): a tap that skipped the typing armed this timer at once and the scene moved on 0.85 s later, before the player could read what the tap revealed; a skipped scene waits the reading time.
  const singlePathHeardDelay = revealSkipped ? Math.max(singlePathVoiceTailDelay, singlePathFallbackDelay) : singlePathVoiceTailDelay;
  // r301: the recordings of the blocks on screen, before the 「내레이션 음성」 setting takes its part out.
  const shownVoiceCues = React.useMemo(() => orderLineCuesByScene(
    approvedVoiceCuesForEventLines(event?.event_id).filter((cue) => !replacedSceneLines.includes(`${cue.blockId}::${cue.lineIndex ?? 0}`)),
    (foldOpen ? sceneBlocks : coreSceneBlocks).map((block) => block.block_id),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ), [coreSceneBlocks, event?.event_id, foldOpen, sceneBlocks]);
  const voiceSilentNow = Boolean(singlePathChoice) && voiceSilencedBySetting(shownVoiceCues, { voiceOff: voiceOffSetting, narrationVoice });
  // Once the setting has silenced this scene it reads at the text's pace until it is left: turning the voice back on does not start its lines again, and must not cut the wait short.
  React.useEffect(() => {
    if (voiceSilentNow && event?.event_id) setSilentSceneFor(event.event_id);
  }, [event?.event_id, voiceSilentNow]);
  const singlePathSilentScene = voiceSilentNow || (Boolean(singlePathChoice) && Boolean(event?.event_id) && silentSceneFor === event?.event_id);
  const singlePathVisible = singlePathSilentScene && event
    ? singlePathVisibleText(resultWords(event.event_id, event.title), hasAuthoredSceneBlocks ? (foldOpen ? sceneBlocks : coreSceneBlocks) : [], hasAuthoredSceneBlocks ? [] : bodyLines, resolveRouteSummary(event, stats))
    : "";
  // The timer below starts again whenever this wait changes, and so does the bar on the card (its key carries the wait), so 「N초 뒤 이어집니다」 is counted from the same moment.
  const singlePathAdvanceDelay = singlePathSilentScene
    ? singlePathSilentReadDelayMs(singlePathVisible, textSpeedMultiplier(), typedMs, singlePathFallbackDelay)
    : singlePathHeardDelay;
  React.useEffect(() => {
    if (!singlePathChoice || !revealDone || pendingChoiceId || singlePathFocused || voiceLinesPending || !autoAdvance || !pageVisible || modalOpen) return;
    const timer = window.setTimeout(() => selectChoice(singlePathChoice), singlePathAdvanceDelay);
    return () => window.clearTimeout(timer);
  }, [autoAdvance, event?.event_id, modalOpen, pageVisible, pendingChoiceId, revealDone, singlePathChoice, singlePathAdvanceDelay, singlePathFocused, voiceLinesPending]);

  // Gamer review 98/97: on a keyboard, the number keys pick the matching choice card and Enter continues an outcome.
  React.useEffect(() => {
    if (!event) return;
    const onKey = (keyEvent: KeyboardEvent) => {
      if (keyEvent.defaultPrevented || keyEvent.altKey || keyEvent.ctrlKey || keyEvent.metaKey || keyEvent.repeat) return;
      const target = keyEvent.target instanceof HTMLElement ? keyEvent.target : null;
      if (target?.closest("input, textarea, select, [contenteditable='true']") || document.querySelector("[role='dialog'][aria-modal='true']")) return;
      if (isOutcome) {
        if (keyEvent.key === "Enter" && outcomeChoice && !target?.closest("a, button, summary, [role='button']")) {
          keyEvent.preventDefault();
          selectChoice(outcomeChoice);
        }
        return;
      }
      if (!/^[1-9]$/u.test(keyEvent.key) || (isCh01VerticalSlice && !choicesRevealed)) return;
      const choice = event.choices?.[Number(keyEvent.key) - 1];
      if (!choice || !eventRunner.canSelectChoice(choice)) return;
      keyEvent.preventDefault();
      selectChoice(choice);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // r218: on a phone a long scene runs 500-900px before the first card, so the choices were never on the first screen. While the first choice card
  // (or the CH01 「선택지 열기」 button) is still below the screen, a fixed bar at the bottom says how many choices wait and scrolls to them.
  // It hides as soon as the card's top is on screen, and also while any button/summary of the page sits where the bar would be (nothing is ever covered).
  // r224 (USER-20261201-P1-R224-APP-SCREENS-STABILITY, rubric 36/26): the fixed bar now stands only while the scene types (the cards are not drawn then). When the text is done the bar leaves the fixed place
  // and becomes a line in the flow right under the last line of the scene (`event-inline-band`, above the cards), so it never lies over text again. A long scene also gets one line above its text (`event-long-note`).
  const choiceBandCount = !isOutcome ? event?.choices?.length ?? 0 : 0;
  // r275: one label for the button that finishes the text and goes to the cards.
  const bandLabel = onlyChoice ? "계속" : `선택 ${choiceBandCount}개 보기`;
  // r247: when the reader last moved the page (wheel, touch drag, scroll keys); the voice strip's one scroll correction is not done under a moving finger.
  const userScrollAtRef = React.useRef(0);
  React.useEffect(() => {
    const eventId = event?.event_id ?? null;
    if (!eventId || typeof window === "undefined") return undefined;
    // r296 (r295 eval B): moving the page also holds a result that was about to move on.
    const mark = () => { userScrollAtRef.current = Date.now(); if (isCompactOutcome) setOutcomeHeld(true); };
    const markKey = (keyEvent: KeyboardEvent) => { if (!(keyEvent.target as HTMLElement | null)?.closest?.("button, input, select") && ["PageDown", "PageUp", "ArrowDown", "ArrowUp", "End", "Home", " "].includes(keyEvent.key)) mark(); };
    window.addEventListener("wheel", mark, { passive: true });
    window.addEventListener("touchmove", mark, { passive: true });
    window.addEventListener("keydown", markKey);
    return () => { window.removeEventListener("wheel", mark); window.removeEventListener("touchmove", mark); window.removeEventListener("keydown", markKey); };
  }, [event?.event_id]);
  const [choiceBandShown, setChoiceBandShown] = React.useState(false);
  // r243 (USER-20261206-P1-R243-NARROW-READING, rubric 26): with the voice on the body is not folded until the scene's recording is over (r237), so on a 320 phone the first card stood below the first window in 12 of 32 scenes
  // for as long as the lines were read (13-23 s). While the recording still plays, the text is done and the first card (or the first chapter's 「선택지 열기」) is not yet in the window, the fixed bar comes back as a small
  // 「선택으로 ↓」 button at the bottom right: one press scrolls the card under the HUD and moves the focus to it. The recording is not stopped (goToChoices only finishes a text that is still typing) and nothing is folded.
  // It leaves as soon as the card is in the window or the recording ends. With the voice off the wait is over in the same task (bodyVoiceDoneFor), so the button is never drawn; above 480px the bar has no box at all.
  // r244 (r243 report ⑥-4): a scene whose recording never starts (no file for it, a refused play) still passed through the waiting state for up to a second, and the button flashed for 0.3-0.4 s in 2 of 88 scenes.
  // The button now needs a recording of this scene to have actually started (audio.ts publishes "voice-playback-started" from the clip's own play event); it stays through the 0.26 s between two lines and leaves when the wait is released.
  const VOICE_SHORTCUT_LIFTED_BOX_PX = 116;
  // r247: the voice strip (on the window's edge or above a control row) is its 44px button and a 1px top line; the box's own height is not read for it, because the same element is 46px while it is the small box.
  const VOICE_STRIP_PX = 45;
  const [voiceHeardFor, setVoiceHeardFor] = React.useState<string | null>(null);
  React.useEffect(() => {
    const eventId = event?.event_id ?? null;
    setVoiceHeardFor(null);
    if (!eventId || typeof window === "undefined") return undefined;
    const onAudioState = (stateEvent: Event) => { if ((stateEvent as CustomEvent<{ kind?: string }>).detail?.kind === "voice-playback-started") setVoiceHeardFor(eventId); };
    window.addEventListener("part1-audio-state", onAudioState);
    return () => window.removeEventListener("part1-audio-state", onAudioState);
  }, [event?.event_id]);
  const voiceShortcutWanted = revealDone && choiceBandCount > 0 && Boolean(event?.event_id) && bodyVoiceDoneFor !== event?.event_id && voiceHeardFor === event?.event_id;
  // Only a real wait counts (VOICE_SHORTCUT_WAIT_MS), as with the fold: a scene without voice passes through the waiting state for a moment, and the bar's words must not change while it fades out at the end of the typing.
  const [voiceShortcutLateFor, setVoiceShortcutLateFor] = React.useState<string | null>(null);
  React.useEffect(() => {
    const eventId = event?.event_id ?? null;
    if (!voiceShortcutWanted || !eventId) { setVoiceShortcutLateFor(null); return undefined; }
    const timer = window.setTimeout(() => setVoiceShortcutLateFor(eventId), VOICE_SHORTCUT_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, [voiceShortcutWanted, event?.event_id]);
  const voiceShortcutMode = voiceShortcutWanted && voiceShortcutLateFor === event?.event_id;
  // r219: when a control (a fold's summary, a button) sits where the bar goes, the bar rides up above it instead of disappearing (r218 ⑥: large-text 360
  // CH01 briefing had neither bar nor card on the first screen). It still never covers a control; with no clear slot above, it hides as before.
  const [choiceBandLift, setChoiceBandLift] = React.useState(0);
  const choiceBandRef = React.useRef<HTMLDivElement | null>(null);
  // r247 (USER-20261206-P1-R247-SHORTCUT-BOSS, r246 report ⑥-2): the scene whose strip has had its one scroll correction, and until when the strip waits for that scroll to finish.
  // (raise / raiseAt: when the page could not be moved, the px the strip's top edge is raised instead and the scroll position that belongs to; the reader's own scroll ends it)
  const voiceStripNudgeRef = React.useRef<{ eventId: string; until: number; raise: number; raiseAt: number } | null>(null);
  const choiceBandTarget = React.useCallback((): HTMLElement | null => {
    const launcher = document.querySelector<HTMLElement>(".event-screen .ch01-decision-launcher");
    if (launcher) return launcher;
    return choiceListRef.current?.querySelector<HTMLElement>(".novel-choice-card") ?? null;
  }, []);
  React.useEffect(() => {
    setChoiceBandShown(false);
    setChoiceBandLift(0);
    if (!choiceBandCount || typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const phone = window.matchMedia("(max-width: 480px)");
    let frame = 0;
    const update = () => {
      frame = 0;
      const target = phone.matches && !modalOpen ? choiceBandTarget() : null;
      let show = false;
      let voice = false;
      let lift = 0;
      // r247: the lifted shortcut drawn as a strip right above the control row ("strip"), the px its top edge is raised to the next gap between two lines, and whether a line still crosses that edge (the fade is drawn only then).
      let liftRow: "strip" | null = null;
      let stripExtra = 0;
      let stripCross = false;
      if (target) {
        const viewport = window.innerHeight;
        // r223: held cards (display none while the text types) have no top to read; the bar is the way to them.
        // r224: once the text is done the in-flow line takes over, so the fixed bar is only for the typing time.
        show = !revealDone;
        // r243: the recording is still being read over a finished text and the first card's top is not in the window (the same line r239 draws: 44px of the card showing).
        if (!show && voiceShortcutMode) {
          const targetRect = target.getBoundingClientRect();
          voice = targetRect.height > 2 && targetRect.top > viewport - 44;
          // r295: the note right above the first card is not covered by the shortcut (320, large text); it already shows that the cards come next.
          const coachRect = document.querySelector<HTMLElement>(".event-screen .choice-coach")?.getBoundingClientRect();
          if (coachRect && coachRect.height > 2 && coachRect.top < viewport - 44) voice = false;
          // r246 (r245 report ⑥-4): the in-flow 「다음 행동 · 선택 N개 ↓」 line under the text does the same thing (goToChoices, the recording goes on). While its button stands in the window (under the HUD, 36px or more of it showing)
          // the floating shortcut would only say it a second time, lifted over the ends of the lines above it (two of the three lifted boxes of a 320 run): it is not drawn then. A line that only peeks in at the bottom edge still lifts it.
          if (voice) {
            const inlineRect = document.querySelector<HTMLElement>(".event-screen [data-event-inline-band] button")?.getBoundingClientRect();
            const hudElement = document.querySelector<HTMLElement>(".hud-container");
            const hudEdge = hudElement && ["sticky", "fixed"].includes(getComputedStyle(hudElement).position) ? hudElement.getBoundingClientRect().bottom : 0;
            if (inlineRect && inlineRect.height > 2 && inlineRect.top >= hudEdge && inlineRect.top <= viewport - 36) voice = false;
          }
          show = voice;
        }
        if (show) {
          const bandHeight = choiceBandRef.current?.offsetHeight || 60;
          const rects: DOMRect[] = [];
          for (const control of document.querySelectorAll<HTMLElement>(".event-screen button, .event-screen summary, .event-screen a[href]")) {
            const rect = control.getBoundingClientRect();
            if (rect.width < 2 || rect.height < 2 || control.getClientRects().length === 0) continue;
            if (rect.right > 0 && rect.left < window.innerWidth && getComputedStyle(control).visibility !== "hidden") rects.push(rect);
          }
          const hits = (zoneTop: number, zoneBottom: number) => rects.filter((rect) => rect.bottom > zoneTop && rect.top < zoneBottom);
          // r244: the voice shortcut is a strip on the window's bottom edge (event-polish.css), the typing bar rests 8px above it.
          const baseBottom = voice ? viewport : viewport - 8;
          // r230 (rubric 26): a line that is being typed is text too: when it sits where the bar is (measured up to 49px of overlap in the 320 runs), the bar steps aside until the text has moved on
          // (a control under the bar lifts it, text cannot be lifted over, so the bar is hidden; 건너뛰기 stays at the top of the text).
          const textRects = Array.from(document.querySelectorAll<HTMLElement>(".event-screen .scene-block .typing-container, .event-screen .event-title, .event-screen .ch01-key-lines")).map((node) => node.getBoundingClientRect()).filter((rect) => rect.width >= 2 && rect.height >= 2);
          const textHits = (zoneTop: number, zoneBottom: number) => textRects.some((rect) => rect.bottom > zoneTop && rect.top < zoneBottom);
          // r247: the article's text lines, read once per check and only for the voice shortcut (each text node's line boxes, as r246 read them for the lifted box).
          let lineCache: DOMRect[] | null = null;
          const textLines = (): DOMRect[] => {
            if (lineCache) return lineCache;
            lineCache = [];
            const article = document.querySelector<HTMLElement>(".event-screen .event-copy");
            if (article) {
              const walker = document.createTreeWalker(article, NodeFilter.SHOW_TEXT);
              const range = document.createRange();
              for (let node = walker.nextNode(); node; node = walker.nextNode()) {
                if (!node.nodeValue || !node.nodeValue.trim()) continue;
                range.selectNodeContents(node);
                for (const rect of Array.from(range.getClientRects())) if (rect.width >= 2 && rect.height >= 2 && rect.bottom > 0 && rect.top < viewport + 160) lineCache.push(rect);
              }
            }
            return lineCache;
          };
          // (a line counts as crossed when 2px or more of it lie on each side of the edge; the last pixel of a line box under the edge is empty room under the letters)
          const lineCrosses = (edge: number, shift = 0) => textLines().some((rect) => rect.top - shift < edge - 2 && rect.bottom - shift > edge + 2);
          // (the voice shortcut stands over finished text by design. r243 drew it as a 114px button in the bottom right corner, which hid the ends of two lines; r244 draws a strip across the window's bottom edge, so the window is
          // 45px shorter while it is up and no line is half covered. The page always goes on under it (the first card is below the window whenever it shows), so every line can be scrolled above it. A control under it still lifts or hides it;
          // lifted, the box is r243's small one at the right again (event-polish.css), because a strip in the middle of the window would lie across whole lines.)
          if (!voice && textHits(baseBottom - bandHeight, baseBottom)) show = false;
          const blockers = show ? hits(baseBottom - bandHeight - 2, viewport) : [];
          if (blockers.length > 0) {
            const hud = document.querySelector<HTMLElement>(".hud-container");
            const hudBottom = hud && ["sticky", "fixed"].includes(getComputedStyle(hud).position) ? hud.getBoundingClientRect().bottom : 0;
            // r244 (r243 report ⑥-4): the slot above the control under the bar can hold another control (EV_CH03_BLACKOUT_REPAIR: the first card 34px into the window with a button right above it, and no shortcut for the 6.3 s of its recording).
            // The voice shortcut looks one slot further up, above that second control; the typing bar keeps its single try.
            let slotBottom = Math.min(...blockers.map((rect) => rect.top)) - 8;
            let slotFound = false;
            for (let hop = 0; hop < (voice ? 2 : 1); hop += 1) {
              const slotTop = slotBottom - bandHeight;
              if (slotTop < hudBottom + 8) break;
              const inSlot = hits(slotTop - 2, slotBottom + 2);
              if (inSlot.length === 0) { slotFound = voice || !textHits(slotTop, slotBottom); break; }
              slotBottom = Math.min(...inSlot.map((rect) => rect.top)) - 8;
            }
            if (slotFound) lift = Math.round(baseBottom - slotBottom);
            else show = false;
            // r246 (USER-20261206-P1-R246-FOLD-LINES, r245 report ⑥-4): lifted, the shortcut is the small box at the right (116px with its border), and right above the control it lay over the ends of two lines of the text.
            // The lines of the article are read one by one (each text node's line boxes); going up from that slot in 2px steps (120px at most, never under the HUD) the first place is taken where the box touches no line and no control:
            // the short last line of a paragraph with the gap under it, a speaker row. When there is none the r244 slot stays.
            if (slotFound && voice) {
              const boxRight = window.innerWidth - 12;
              const boxLeft = boxRight - VOICE_SHORTCUT_LIFTED_BOX_PX;
              const lines = textLines().filter((rect) => rect.right > boxLeft - 4 && rect.left < boxRight && rect.bottom > hudBottom && rect.top < slotBottom);
              let freePlace = false;
              for (let step = 0; step <= 120; step += 2) {
                const boxTop = slotBottom - bandHeight - step;
                if (boxTop < hudBottom + 8) break;
                if (lines.some((rect) => rect.bottom > boxTop + 1 && rect.top < boxTop + bandHeight - 1) || hits(boxTop - 2, boxTop + bandHeight + 2).length > 0) continue;
                lift = Math.round(baseBottom - (boxTop + bandHeight));
                freePlace = true;
                break;
              }
              // r247 (r246 report ⑥-1): with no text-free place within those 120px the small box stood over the end of a line (2 of 22 scenes of the 375 voice run, 1 of 7 on a 320 DEV run).
              // It is then the full-width strip again, right above the control row that kept it off the window's edge (2px over that row, never on it): the window ends at the strip, as on the bottom edge, and no line is covered by half its width.
              // Its top edge is raised to the nearest gap between two lines (40px at most, no control in that span), so no line is cut along its height either; with no gap in reach the line under the edge fades into it.
              if (!freePlace) {
                liftRow = "strip";
                const stripBottom = slotBottom + 6;
                lift = Math.round(baseBottom - stripBottom);
                const stripTop = stripBottom - VOICE_STRIP_PX;
                stripCross = lineCrosses(stripTop);
                for (let raise = 0; stripCross && raise <= 40; raise += 1) {
                  const edge = stripTop - raise;
                  if (edge < hudBottom + 8 || hits(edge - 2, stripTop).length > 0) break;
                  if (!lineCrosses(edge)) { stripExtra = raise; stripCross = false; }
                }
                if (document.querySelector(".event-screen .ch01-key-lines") && textHits(stripTop - stripExtra, stripBottom)) show = false;
              }
            }
          } else if (voice) {
            // r247 (r246 report ⑥-2): the strip on the window's bottom edge cut the line that crossed its top edge (8 of 19 strips at the moment they came up; r246 only faded that line).
            // Once per scene, when the strip is about to come up and the reader is not moving the page, the page goes up by as much as keeps the lines that stood whole in the strip's 45px whole above it
            // (the bottom of the last such line comes to the strip's top edge: 46px at most), or failing that by as much as takes the crossing line above the edge. Not done when a control would come under the strip,
            // when a line would cross the edge afterwards, or when the page has no such room; the strip is drawn after that scroll (0.42 s, at once with reduced motion). A line that still crosses fades into the strip as before.
            const stripTop = baseBottom - VOICE_STRIP_PX;
            const eventId = event?.event_id ?? "";
            if (voiceStripNudgeRef.current?.eventId !== eventId) {
              voiceStripNudgeRef.current = { eventId, until: 0, raise: 0, raiseAt: 0 };
              // (what became of the one correction is left on the box for a measuring tool: moved:<px>, or none:<reader | nothing | room | control | cross>)
              let outcome = "none:reader";
              if (Date.now() - userScrollAtRef.current > 700) {
                const lines = textLines();
                const whole = lines.filter((rect) => rect.bottom > stripTop + 2 && rect.bottom <= viewport + 0.5);
                const crossing = lines.filter((rect) => rect.top < stripTop - 2 && rect.bottom > stripTop + 2);
                const room = document.documentElement.scrollHeight - viewport - window.scrollY;
                outcome = "none:nothing";
                for (const list of [whole, crossing]) {
                  if (list.length === 0) continue;
                  const move = Math.ceil(Math.max(...list.map((rect) => rect.bottom)) - stripTop);
                  if (move <= 0) continue;
                  if (move > room) { outcome = "none:room"; continue; }
                  if (rects.some((rect) => rect.bottom - move > stripTop - 2 && rect.top - move < viewport)) { outcome = "none:control"; continue; }
                  if (lineCrosses(stripTop, move)) { outcome = "none:cross"; continue; }
                  const still = prefersReducedMotion();
                  voiceStripNudgeRef.current.until = still ? 0 : Date.now() + 420;
                  window.scrollBy({ top: move, behavior: still ? "auto" : "smooth" });
                  if (!still) window.setTimeout(schedule, 440);
                  lineCache = null;
                  outcome = `moved:${move}`;
                  break;
                }
              }
              // The page stays where it is (a control would come under the strip, a line would still cross, the page ends): the strip's top edge is raised to the nearest gap between two lines instead (40px at most, no control in that span),
              // as for the strip above a control row. It holds for this scroll position only; once the reader moves the page the strip is its 45px again and a crossed line fades into it.
              if (!outcome.startsWith("moved") && lineCrosses(stripTop)) {
                for (let raise = 1; raise <= 40; raise += 1) {
                  const edge = stripTop - raise;
                  if (hits(edge - 2, stripTop).length > 0) break;
                  if (!lineCrosses(edge)) { voiceStripNudgeRef.current.raise = raise; voiceStripNudgeRef.current.raiseAt = window.scrollY; outcome = `${outcome}:raised:${raise}`; break; }
                }
              }
              if (choiceBandRef.current) choiceBandRef.current.dataset.eventChoiceBandNudge = outcome;
            }
            const nudge = voiceStripNudgeRef.current;
            if (nudge && Date.now() < nudge.until) show = false;
            else if (nudge && nudge.raise > 0 && Math.abs(window.scrollY - nudge.raiseAt) < 2 && !lineCrosses(stripTop - nudge.raise) && hits(stripTop - nudge.raise - 2, stripTop).length === 0) stripExtra = nudge.raise;
            else stripCross = lineCrosses(stripTop);
          }
        }
      }
      // r224: the bar is also written directly, in the same task as the change that moved a control under it: React's own re-render comes a task later and a frame could be painted with the bar over the button.
      const barElement = choiceBandRef.current;
      if (barElement) {
        barElement.dataset.eventChoiceBand = show ? "shown" : "hidden";
        if (lift > 0) { barElement.dataset.eventChoiceBandLift = String(lift); barElement.style.setProperty("--event-choice-band-lift", `${lift}px`); }
        else { delete barElement.dataset.eventChoiceBandLift; barElement.style.removeProperty("--event-choice-band-lift"); }
        // r247: these three are written here only (not from React state): the strip above a control row, its raised top edge and the fade for a line that crosses it.
        if (show && liftRow) barElement.dataset.eventChoiceBandRow = liftRow; else delete barElement.dataset.eventChoiceBandRow;
        if (show && stripExtra > 0) barElement.style.setProperty("--event-choice-band-extra", `${stripExtra}px`); else barElement.style.removeProperty("--event-choice-band-extra");
        if (show && stripCross) barElement.dataset.eventChoiceBandCross = "true"; else delete barElement.dataset.eventChoiceBandCross;
      }
      setChoiceBandLift((current) => (current === lift ? current : lift));
      setChoiceBandShown((current) => (current === show ? current : show));
    };
    const schedule = () => { if (!frame) frame = window.requestAnimationFrame(update); };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    const settle = window.setTimeout(schedule, 400);
    // The page keeps growing while lines type and fonts settle; a control that moves under the bar afterwards must hide it too.
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(schedule) : null;
    observer?.observe(document.body);
    // r224: every letter that types, every fold that opens and every card that is drawn changes the page under the bar; the check runs in the mutation callback (before the next paint), not a frame later.
    const articleElement = document.querySelector<HTMLElement>(".event-screen .event-copy");
    const mutations = typeof MutationObserver !== "undefined" && articleElement ? new MutationObserver(() => { if (frame) { window.cancelAnimationFrame(frame); } update(); }) : null;
    mutations?.observe(articleElement as HTMLElement, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ["class", "style", "hidden", "open", "aria-expanded"] });
    // r223 (rubric 36): the body's size does not always change when a control moves (typing inside a page that is already taller than the screen, a fold opening), so neither the observer nor a scroll event ran
    // and the bar stayed over the 「이 선택이 남기는 것 펴기」 toggle (35-44px, measured in the completion runs). A light re-check twice a second keeps the placement current.
    const recheck = window.setInterval(schedule, 400);
    return () => { observer?.disconnect(); mutations?.disconnect(); window.cancelAnimationFrame(frame); window.clearTimeout(settle); window.clearInterval(recheck); window.removeEventListener("scroll", schedule); window.removeEventListener("resize", schedule); };
  }, [choiceBandCount, choiceBandTarget, choicesRevealed, event?.event_id, modalOpen, revealDone, voiceShortcutMode]);
  const goToChoices = React.useCallback(() => {
    // Same as 「건너뛰기」: finish the typewriter first (the card tops do not move: the lines keep their height), then bring the first card under the HUD.
    skipReveal();
    window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
      const target = choiceBandTarget();
      if (!target) return;
      const hud = document.querySelector<HTMLElement>(".hud-container");
      const hudStyle = hud ? getComputedStyle(hud) : null;
      const hudBottom = hud && hudStyle && (hudStyle.position === "sticky" || hudStyle.position === "fixed") ? hud.getBoundingClientRect().bottom : 0;
      const top = target.getBoundingClientRect().top + window.scrollY - Math.max(0, hudBottom) - 10;
      window.scrollTo({ top: Math.max(0, top), behavior: prefersReducedMotion() ? "auto" : "smooth" });
      // r224 (rubric 48): the bar is a way to the cards; for a keyboard or a screen reader the focus goes there too (the scroll above is the one that moves the page).
      const firstOpenCard = choiceListRef.current?.querySelector<HTMLElement>("button:not(:disabled)");
      firstOpenCard?.focus({ preventScroll: true });
    }));
  }, [choiceBandTarget, skipReveal]);
  // The in-flow line is for the scenes whose first card lies below the first screen. When the text is done it is drawn once, measured before the paint (layout effect), and taken out again when the card
  // would have been on the first screen without it (a short scene keeps the cards where they were; the line would only push them down by 54px).
  const inlineBandRef = React.useRef<HTMLDivElement | null>(null);
  const [inlineBandNeeded, setInlineBandNeeded] = React.useState(true);
  React.useLayoutEffect(() => {
    if (!revealDone || choiceBandCount === 0) { setInlineBandNeeded(true); return undefined; }
    const measure = () => {
      const card = choiceBandTarget();
      const rect = card?.getBoundingClientRect();
      if (!card || !rect || rect.width < 2 || rect.height < 2) return;
      const band = inlineBandRef.current;
      const bandSpace = band ? band.offsetHeight + (parseFloat(getComputedStyle(band).marginTop) || 0) : 0;
      const need = rect.top + window.scrollY - bandSpace >= window.innerHeight - 1;
      setInlineBandNeeded((current) => (current === need ? current : need));
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [choiceBandCount, choiceBandTarget, event?.event_id, revealDone]);
  const inlineBandShown = choiceBandCount > 0 && revealDone && inlineBandNeeded && !(isCh01VerticalSlice && !choicesRevealed);

  if (!event) {
    return (
      <main className="screen-container screen-center">
        <p className="muted-copy glitch-text" data-text="기록 조각을 찾을 수 없습니다.">기록 조각을 찾을 수 없습니다.</p>
      </main>
    );
  }
  const repeatVisit = Boolean(event.repeatable && useGameStore.getState().completedEvents.includes(event.event_id));
  // r260: a repeat visit says what it costs before a card is picked. Every card, the one that stops searching included, spends one extra search (eventRunner.settleRepeatAction).
  const searchesLeft = Math.min(Math.max(0, Math.floor(Number(chapter?.field_action_budget) || 0)), Math.max(0, Math.floor(Number(useGameStore.getState().fieldActionBudget) || 0)));
  const searchHasGoal = repeatVisit && chapter ? (() => {
    const state = useGameStore.getState();
    return requiredObjectiveEventIdsAt(chapter, event.node_id, { ...state, completedEvents: state.completedEvents.filter((id) => id !== event.event_id) }, (id) => id === event.event_id).length > 0;
  })() : false;
  const termNote = !isOutcome && (event.choices?.length ?? 0) > 0
    ? TERM_GUIDE.find((term) => term.short !== "" && !termNotesSeen.includes(term.key) && (event.choices ?? []).some((choice) => chipList(choice, event, { stats, flags, inventory }, repeatVisit).some((chip) => term.chips.includes(chip.label))))
    : undefined;
  // r149/r276: at a fork, a card says whether it opens a running deadline's scene in time, too late, or costs the hours that scene still needs.
  const deadlineLeads = chapter ? deadlineChoiceLeads(chapter, event, useGameStore.getState(), getActiveDeadlines(useGameStore.getState(), currentChapterId), currentNodeId) : new Map<string, ChoiceDeadlineLead>();

  const fallbackBg = currentChapterId ? CH_BG[currentChapterId] : null;
  const bgImage = contentLoader.resolveEventImageUrl(currentChapterId, event, fallbackBg);
  const artStripFocus = contentLoader.getEventArtStripFocus(event.event_id);
  const ch01Cue = firstThreeCue(currentChapterId, event.event_id);
  // A loot roll and a fixed reward can grant the same item. Show the inventory change once per item.
  const itemTotals = new Map<string, number>(), itemsFromLoot = new Map<string, number>();
  if (outcomeKind === "numeric-only-receipt" && lastChoiceReceipt?.nextEventId === event.event_id) {
    for (const { itemId, delta, source } of lastChoiceReceipt.itemMutations) {
      itemTotals.set(itemId, (itemTotals.get(itemId) ?? 0) + delta);
      if (source.op === "grant_loot_table") itemsFromLoot.set(itemId, (itemsFromLoot.get(itemId) ?? 0) + delta);
    }
  }
  const outcomeItems = Array.from(itemTotals).filter(([, delta]) => delta !== 0).map(([itemId, delta]) =>
    `${contentLoader.getItem(itemId)?.name_ko ?? "물자"} ${delta > 0 ? "+" : ""}${delta}${(itemsFromLoot.get(itemId) ?? 0) > 0 && itemsFromLoot.get(itemId) !== delta ? ` (수색에서 ${itemsFromLoot.get(itemId)})` : ""}`).join(" · ");
  const renderRecordBlock = (block: SceneBlock) => {
    const speakerId = block.kind === "dialogue" ? block.speaker_id : undefined;
    const visual = speakerVisual(speakerId);
    const speakerLabel = block.speaker_label ?? visual.label;
    const trust = speakerId ? speakerTrustPresentation(speakerId, stats) : null;
    const trustValue = trust?.value ?? 50;
    const trustBand = trust?.band ?? "중립";
    return (
      <section key={block.block_id} className={`scene-block fx-scene-block ${block.kind}`} data-speaker-id={block.speaker_id ?? undefined} data-speaker-visual={visual.kind}>
        {speakerLabel ? (
          <header className="scene-speaker-row">
            {visual.src ? <span className="scene-speaker-avatar"><img className="scene-speaker-bust" src={visual.src} alt={`${speakerLabel} 초상`} /></span> : null}
            {visual.kind === "neutral-silhouette" ? <span className="scene-speaker-silhouette" role="img" aria-label={visual.label ?? undefined} /> : null}
            <p className="scene-speaker">{speakerLabel}</p>
            {speakerId && hasTrackedTrust(speakerId) ? (
              <div className="trust-indicator" title={`${speakerLabel} 상호 신뢰: ${trustBand}`}>
                <span className="eyebrow">상호 신뢰 · {trustBand}</span>
                <div className="trust-meter" role="img" aria-label={`${speakerLabel} 신뢰도 ${trustValue}%`}><div style={{ width: `${trustValue}%` }} /></div>
              </div>
            ) : null}
          </header>
        ) : null}
        {block.lines.map((line, lIdx) => <p key={`${block.block_id}-${lIdx}`}>{line}</p>)}
        {block.emphasis ? <strong>{block.emphasis}</strong> : null}
      </section>
    );
  };
  // Scorecard 8: the fold button is always laid out before the choices, so opening it is the only thing that moves them.
  const foldSpeakers = Array.from(new Set(foldBlocks
    .map((block) => block.speaker_label ?? speakerVisual(block.kind === "dialogue" ? block.speaker_id : undefined).label)
    .filter((label): label is string => Boolean(label))));
  const foldLineCount = foldBlocks.reduce((count, block) => count + block.lines.length, 0);
  const foldPanelId = `scene-fold-${event.event_id}`;
  const sceneFold = foldBlocks.length > 0 && !isOutcome ? (
    <section className="scene-fold tactical-frame" data-scene-fold={foldOpen ? "open" : "closed"}>
      <button
        type="button"
        className="scene-fold-toggle"
        aria-expanded={foldOpen}
        aria-controls={foldPanelId}
        onClick={() => setFoldOpenFor(foldOpen ? null : event.event_id)}
      >
        {foldOpen ? "접기" : "더 듣기"} · {foldSpeakers.join("·")} {foldLineCount}줄
      </button>
      <div id={foldPanelId} className="scene-fold-panel scene-stack novel-scene-stack" hidden={!foldOpen}>
        {foldBlocks.map(renderRecordBlock)}
      </div>
    </section>
  ) : null;
  // Completed and expired targets can be rerouted by eventRunner. Never promise their title or a specific destination.
  const nextEventId = (outcomeChoice ?? singlePathChoice)?.next_event_id ?? event.next_event_id;
  const target = nextEventId && !completedEvents.includes(nextEventId) && eventRunner.canOpenEvent(nextEventId)
    ? chapter?.events.find((entry) => entry.event_id === nextEventId) : null;
  const opensMap = Boolean(target?.node_id && target.node_id !== currentNodeId);
  const singlePathFork = (() => {
    const next = singlePathChoice && !opensMap ? target : null;
    if (!next || next.event_type === "outcome" || next.combat || (next.choices?.length ?? 0) < 2) return null;
    const labels = next.choices.map((choice) => choiceCardCopy(choice).label).filter(Boolean);
    return labels.length >= 2 ? { labels: labels.slice(0, 2), more: labels.length - 2 } : null;
  })();
  const nextEventTitle = opensMap ? null : target?.title ?? null;

  // Gamer review S4: the header names the thing that ends this scene badly — the nearest clock, or a vital near 100.
  const failChip = (() => {
    const state = useGameStore.getState();
    const nearest = getActiveDeadlines(state, currentChapterId)[0] ?? null;
    const injuryNow = Number(state.stats.injury ?? 0);
    const infectionNow = Number(state.stats.infection ?? 0);
    if (injuryNow >= 60 || infectionNow >= 60) {
      const worst = injuryNow >= infectionNow ? { label: "부상", value: injuryNow } : { label: "감염 위험", value: infectionNow };
      return { kind: "vital", text: `${worst.label} ${Math.ceil(worst.value)}% · 100이면 종료`, title: "부상·감염 위험이 100%가 되면 이 기록은 끝납니다." };
    }
    if (nearest) return { kind: "deadline", text: `기한 · ${nearest.deadline.label} ${nearest.hoursLeft}시간`, title: "이 시간이 지나면 신호가 끊깁니다. 이동·선택마다 시간이 흐릅니다." };
    return null;
  })();
  return (
    <main
      className="screen-container event-screen"
      data-frame-tone={frameTone}
      data-frame-kind={event.event_type}
      data-event-id={event.event_id}
      data-outcome-presentation={outcomeKind ?? undefined}
      data-single-path-auto={singlePathChoice ? "true" : undefined}
      data-reveal-progress={`${revealCompleted}/${revealUnitCount}`}
      style={{ backgroundImage: bgImage ? `linear-gradient(rgba(5,7,8,0.38), rgba(5,7,8,0.78)), url('${bgImage}')` : undefined }}
    >
      <div className="scanline-overlay" />
      {/* r264: on a phone the cover backdrop shows only a quarter of the picture, behind the text. The same URL is drawn again as a
          full-width strip above the card (CSS shows it up to 560px only). */}
      {bgImage && artStripFocus !== null ? <div className="event-art-strip" data-event-art-strip="true" aria-hidden="true" style={{ backgroundImage: `url('${bgImage}')`, backgroundPosition: `center ${artStripFocus}%` }} /> : null}
      <section className="event-layout novel-event-layout" data-vertical-slice={isCh01VerticalSlice ? "ch01" : undefined}>
        <article className={`event-copy glass-panel tactical-frame event-pressure-${event.event_type}${isOutcome && outcomeKind !== "unique-emotional-beat" ? " is-outcome-compact" : ""}`} onClick={isCompactOutcome ? () => setOutcomeHeld(true) : skipReveal} onKeyDown={(keyEvent) => { if (!revealDone && (keyEvent.key === "Enter" || keyEvent.key === " ")) { keyEvent.preventDefault(); skipReveal(); } }}>
          {!revealDone ? <button type="button" className="event-reveal-skip" data-reveal-skip="true" aria-label="건너뛰기 — 본문 표시를 건너뛰고 선택지를 바로 엽니다" onClick={(clickEvent) => { clickEvent.stopPropagation(); skipReveal(); }}>건너뛰기</button> : null}
          <header className="novel-event-header">
            <div className="novel-event-meta">
              {/* Gamer review 22: two framed tags 「현장 기록 // 제1장」「시점 // 기록국 회수대원 서지훈」 on every scene read as
                  system chrome; one plain line says the same. */}
              <div className="status-tag tactical-frame event-record-tag">{chapterLabel(currentChapterId)}</div>
              {/* Outcomes re-titled with what happened (2026-10-03) keep their own title; they still read as a result. */}
              {outcomeSceneTitle || (isOutcome && event && !/결과$/u.test(event.title)) ? <div className="status-tag tactical-frame event-outcome-tag" data-outcome-scene-title={outcomeSceneTitle ? "true" : "authored"}>결과</div> : null}
            </div>
            <h1 id="event-title" className={`event-title${outcomeSceneTitle ? " is-scene-result" : ""}`}>
              <Typewriter key={`${event.event_id}-title`} text={outcomeSceneTitle ?? resultWords(event.event_id, event.title)} speed={TYPING_MS_PER_LETTER_TITLE * typingPlan.scale} onComplete={markRevealComplete} instant={revealSkipped || isCompactOutcome} />
            </h1>
          </header>
          {/* Gamer review 7/25: on a phone the 「지금 이동」 control sits below the fold, so the result used to vanish with no
              warning. The countdown sits right under the heading, on screen at every width, and 「멈춤」 holds this one result. */}
          {isCompactOutcome && outcomeChoice && autoAdvance ? (
            <div className="outcome-auto-meter" data-outcome-auto-meter={outcomeAutoArmed ? "armed" : outcomeHeld ? "held" : "paused"} onClick={(clickEvent) => clickEvent.stopPropagation()}>
              {outcomeAutoArmed ? <span key={`armed-${event.event_id}-${routineOutcomeAdvanceMs}`} className="outcome-auto-bar" aria-hidden="true" style={{ animationDuration: `${routineOutcomeAdvanceMs}ms` }} /> : <span className="outcome-auto-bar is-idle" aria-hidden="true" />}
              <small>{outcomeHeld ? "멈춤 · 「이어서」를 누르면 다시 넘어갑니다" : !outcomeAutoArmed ? "잠시 멈춤" : `${Math.ceil(routineOutcomeAdvanceMs / 1000)}초 뒤 ${opensMap ? "지도가 열립니다" : "자동으로 계속합니다"}`}</small>
              {/* Beta playtest (2026-10-21): 8-9 s results with only 「멈춤」 broke the pace; the 「지금 이동」 control is below the fold on a phone. */}
              <span className="outcome-meter-actions">
                <button type="button" className="outcome-hold-toggle" aria-pressed={outcomeHeld} data-outcome-hold="true" onClick={() => setOutcomeHeld((value) => !value)}>
                  {outcomeHeld ? "이어서" : "멈춤"}
                </button>
                <button type="button" className="outcome-hold-toggle outcome-skip-now" data-outcome-skip="true" disabled={Boolean(pendingChoiceId)} onClick={() => selectChoice(outcomeChoice)}>
                  바로 넘김
                </button>
              </span>
            </div>
          ) : null}

          <div className="scene-stack scrollbar-hide novel-scene-stack">
            {isCompactOutcome ? (
              <OutcomeCopyReceipt summary={outcomeCopy.summary} bodyLines={outcomeCopy.bodyLines} labelledBy="event-title" />
            ) : hasAuthoredSceneBlocks
              ? coreSceneBlocks.map((block, bIdx) => {
                  const speakerId = block.kind === "dialogue" ? block.speaker_id : undefined;
                  const visual = speakerVisual(speakerId);
                  const speakerLabel = block.speaker_label ?? visual.label;
                  const trust = speakerId ? speakerTrustPresentation(speakerId, stats) : null;
                  const trustValue = trust?.value ?? 50;
                  const trustBand = trust?.band ?? "중립";
                  return (
                  <section
                    key={block.block_id}
                    className={`scene-block fx-scene-block ${block.kind}`}
                    data-reveal-waiting={paragraphWaiting(coreLineOrdinal.get(`${block.block_id}::0`), sceneLineOrder.get(`${block.block_id}::0`)) ? "true" : undefined}
                    data-speaker-id={block.speaker_id ?? undefined}
                    data-speaker-visual={visual.kind}
                    data-speaking={speaking?.eventId === event.event_id && speaking.blockId === block.block_id ? "true" : undefined}
                    style={{ animationDelay: `${bIdx * 120}ms`, ...(paragraphWaiting(coreLineOrdinal.get(`${block.block_id}::0`), sceneLineOrder.get(`${block.block_id}::0`)) ? { display: "none" } : {}) }}
                  >
                    {speakerLabel ? (
                      <header className="scene-speaker-row">
                        {visual.src ? <span className="scene-speaker-avatar"><img className="scene-speaker-bust" src={visual.src} alt={`${speakerLabel} 초상`} /></span> : null}
                        {visual.kind === "neutral-silhouette" ? <span className="scene-speaker-silhouette" role="img" aria-label={visual.label ?? undefined} /> : null}
                        <p className="scene-speaker">{speakerLabel}</p>
                        {speakerId && hasTrackedTrust(speakerId) ? (
                          <div className="trust-indicator" title={`${speakerLabel} 상호 신뢰: ${trustBand}`}>
                            <span className="eyebrow">신뢰 {trustBand}</span>
                            <div className="trust-meter" role="img" aria-label={`${speakerLabel} 신뢰도 ${trustValue}%`}>
                              <div style={{ width: `${trustValue}%` }} />
                            </div>
                          </div>
                        ) : null}
                      </header>
                    ) : null}
                    {block.lines.map((line, lIdx) => (
                      <p key={`${block.block_id}-${lIdx}`}>
                        <Typewriter text={line} speed={TYPING_MS_PER_LETTER_SCENE * typingPlan.scale} delay={TYPING_PARAGRAPH_GAP_MS} hold={revealCompleted < (coreLineOrdinal.get(`${block.block_id}::${lIdx}`) ?? 0)} onComplete={markRevealComplete} instant={revealSkipped || voiceRevealThrough >= (sceneLineOrder.get(`${block.block_id}::${lIdx}`) ?? Number.POSITIVE_INFINITY)} />
                      </p>
                    ))}
                    {/* r208 (C3): the yellow emphasis line shows once the lines above it are typed (instant when typing is off or skipped); it keeps its room so nothing moves. */}
                    {block.emphasis ? <strong data-emphasis-pending={emphasisPending ? "true" : undefined} style={emphasisPending ? { visibility: "hidden" } : undefined}>{block.emphasis}</strong> : null}
                  </section>
                  );
                })
              : (
                <>
                  {outcomeSceneLead ? (
                    <section key={`${event.event_id}-lead`} className="scene-block fx-scene-block narration outcome-scene-lead" data-outcome-scene-lead="true" style={paragraphWaiting(1) ? { display: "none" } : undefined}>
                      <p>
                        <Typewriter text={outcomeSceneLead} speed={TYPING_MS_PER_LETTER_BODY * typingPlan.scale} delay={TYPING_PARAGRAPH_GAP_MS} hold={revealCompleted < 1} onComplete={markRevealComplete} instant={revealSkipped} />
                      </p>
                    </section>
                  ) : null}
                  {bodyLines.map((line, index) => (
                    <section key={`${event.event_id}-body-${index}`} className="scene-block fx-scene-block narration" style={paragraphWaiting(index + (outcomeSceneLead ? 1 : 0) + 1) ? { display: "none" } : undefined}>
                      <p>
                        <Typewriter text={line} speed={TYPING_MS_PER_LETTER_BODY * typingPlan.scale} delay={TYPING_PARAGRAPH_GAP_MS} hold={revealCompleted < index + (outcomeSceneLead ? 1 : 0) + 1} onComplete={markRevealComplete} instant={revealSkipped} />
                      </p>
                    </section>
                  ))}
                </>
              )}
          </div>
          {/* r270: the carry-over of the last chapter follows the scene it opens; it used to stand between the title and the text. */}
          {revealDone ? <RouteSummaryReceipt event={event} stats={stats} /> : null}
          {outcomeRouteShift ? (
            <p className="outcome-route-shift" data-outcome-route-shift="true">
              {outcomeRouteShift}
              {outcomeRouteShiftNote ? <small className="outcome-route-shift__note" data-outcome-route-shift-note="true">{outcomeRouteShiftNote}</small> : null}
            </p>
          ) : null}
          {/* r295: only while the text types; afterwards the same words are on the page and would be read twice. */}
          {isOutcome && !isCompactOutcome && !revealDone ? <OutcomeAccessibilityStatus summary={outcomeCopy.summary} bodyLines={outcomeCopy.bodyLines} /> : null}
          {carryLine && isOutcome && !isCompactOutcome && revealDone ? (
            <p className="event-carry-line" data-event-carry-line="true"><span className="eyebrow">이 장면이 남기는 것</span>{carryLine}</p>
          ) : null}
          {inlineBandShown ? (
            <div ref={inlineBandRef} className="event-inline-band" data-event-inline-band="true" data-event-inline-band-count={choiceBandCount} onClick={(clickEvent) => clickEvent.stopPropagation()}>
              <button type="button" className="event-inline-band-go" onClick={goToChoices}>
                <strong>{bandLabel}<span aria-hidden="true"> ↓</span></strong>
              </button>
            </div>
          ) : null}
        </article>

        {/* r223 (rubric 26): while the scene types the choice rail is not drawn on the stacked (<= 900px) layout: the cards sat on the first screen and the growing text pushed them down by up to 800px.
            The fixed 「선택 N개」 bar stands in for them (a tap finishes the text and scrolls to the cards); when the text is done the rail appears in its final place and nothing under it moves. */}
        <aside className="event-side novel-choice-rail" data-reveal-hold={!revealDone && !isOutcome ? "true" : undefined}>
          {isOutcome && outcomeChoice ? (
            <OutcomeProgressionControl
              kind={outcomeKind ?? "merge-safe"}
              itemChanges={outcomeItems}
              opensMap={opensMap}
              nextEventTitle={nextEventTitle}
              disabled={pendingChoiceId !== null}
              revealing={!revealDone}
              autoAdvance={isCompactOutcome && autoAdvance && !outcomeHeld}
              onContinue={() => { if (!revealDone) { skipReveal(); return; } selectChoice(outcomeChoice); }}
            />
          ) : (
            <>
              {isCh01VerticalSlice && !choicesRevealed ? (
                <button
                  type="button"
                  className="ch01-decision-launcher primary-action tactical-frame"
                  aria-expanded="false"
                  aria-controls="ch01-choice-list"
                  disabled={!revealDone}
                  onClick={() => setChoicesRevealed(true)}
                >
                  {revealDone ? "선택지 열기" : "현장 기록 확인 중"}
                </button>
              ) : null}
            {sceneFold}
            {!choiceCoachSeen && !isOutcome && (event.choices?.length ?? 0) > 1 ? (
              <p className="choice-coach tactical-frame" data-part1-choice-coach="true" role="note">
                고르면 되돌릴 수 없다. 카드에 적힌 시간·소음·물자가 이 선택으로 치를 값이다.
              </p>
            ) : null}
            {repeatVisit && !isOutcome && searchesLeft > 0 ? (
              <p className="choice-coach tactical-frame" data-part1-repeat-search="true" role="note">
                다시 수색 · 어느 카드를 골라도 추가 탐색 1회를 씁니다(수색을 멈추는 카드 포함). {searchesLeft}회 → {searchesLeft - 1}회 · {searchHasGoal ? "필수 목표에 관련된 카드가 있습니다" : "필수 목표는 늘지 않습니다"}
              </p>
            ) : null}
            <nav
              ref={choiceListRef}
              id={isCh01VerticalSlice ? "ch01-choice-list" : undefined}
              className={`choice-list choice-list-${event.event_type}${isCh01VerticalSlice ? ` ch01-choice-list ${choicesRevealed ? "is-revealed" : "is-concealed"}` : ""}`}
              aria-label="현장 선택"
            >
              {event.choices?.map((authoredChoice, idx, authoredChoices) => {
              const sameTime = authoredChoices.every((entry) => resolveChoiceTimeCost(event, entry) === resolveChoiceTimeCost(event, authoredChoices[0]));
              const choice = incompleteRecovery && authoredChoice.choice_id === "ch02_finish"
                ? { ...authoredChoice, label: "회수 기록을 봉인하고 수로를 떠난다", preview: incompleteRecovery, gain_label: "유리정원 진입" }
                : choiceCardCopy(authoredChoice);
              const enabled = eventRunner.canSelectChoice(authoredChoice);
              const lockReason = enabled ? null : choiceLockReason(choice, stats, flags, inventory);
              const conditionNote = choiceConditionNote(choice, stats, flags, inventory, event.title);
              const isPending = pendingChoiceId === choice.choice_id;
              const isSinglePathCard = choice.choice_id === singlePathChoice?.choice_id;
              // r165 (Haiku playtest): while the text types out the cards were natively disabled and a tap did nothing at all (the first tap on a phone "did not work").
              // Now only a real lock disables the button; a tap during the reveal finishes the text (the second tap chooses). selectChoice still refuses before revealDone.
              const revealing = !revealDone;
              const disabled = !enabled || pendingChoiceId !== null;
              // r270: a card is its action, one preview sentence and three chips at most; the rest of the preview and the other chips open in place and stay in the accessible name.
              const chips = chipList(choice, event, { stats, flags, inventory }, repeatVisit)
                .map((chip) => deadlineLeads.has(choice.choice_id) && chip.tone === "time" ? { ...chip, value: chip.value.replace(/ · 기한까지 [\d.]+시간$/u, "") } : chip);
              const cardExpanded = chipsExpanded[choice.choice_id] === true;
              const preview = withoutRepeatedLead(strainDisplayName(choice.preview ?? "").trim(), choice.label);
              const previewFirst = previewLead(preview);
              const previewRest = preview.slice(previewFirst.length).trim();
              const grantedNames = new Set((choice.effects ?? []).filter((effect) => effect.op === "grant_item").map((effect) => contentLoader.getItem(String(effect.target ?? "").replace(/^item:/u, ""))?.name_ko));
              const kit = chips.filter((chip) => chip.tone === "gain" && grantedNames.has(chip.label));
              const others = chips.filter((chip) => !kit.includes(chip));
              // r280: four cards or more did not fit one phone window (유리정원 진입: 672px of cards at 390, 907px at 320 with large text). Such a card shows its action, one result sentence and one cost line;
              // a condition already met and a time that is the same on every card wait behind 「펼치기」. What ends the record and what starts a fight are never folded.
              const crowded = !isSinglePathCard && (event.choices?.length ?? 0) >= 4;
              const heavy = crowded ? chips.filter((chip) => /기록 끝/u.test(chip.value) || chip.label === "교전") : [];
              const main = crowded ? [...heavy, ...(heavy.length || !enabled ? [] : [chips.find((chip) => chip.tone === "risk") ?? chips.find((chip) => chip.tone === "cost") ?? chips.find((chip) => chip.tone !== "time" && chip.tone !== "gain")].filter((chip) => chip !== undefined)), ...chips.filter((chip) => chip.tone === "time" && (!sameTime || /기한/u.test(chip.value)))] : [];
              const chipView = crowded ? [...main, ...chips.filter((chip) => !main.includes(chip))] : kit.length >= 3 && !cardExpanded ? [...others.slice(0, 2), { label: "받는 물자", value: `${kit.length}종`, tone: "gain" }, ...others.slice(2), ...kit] : chips;
              const shownChips = crowded ? main.length : 3;
              const foldedChips = Math.max(0, chipView.length - shownChips);
              // The one card's sentence stays only where it names a price or a loss; its chips are always drawn.
              const continueNeedsPreview = Boolean(incompleteRecovery) || chips.some((chip) => ["cost", "risk"].includes(chip.tone));
              const endingShift = isSinglePathCard ? null : endingShifts.get(choice.choice_id) ?? null;
              return (
                <button
                  key={choice.choice_id}
                  type="button"
                  data-choice-id={choice.choice_id}
                  data-resolution-mode={choice.resolution_mode ?? undefined}
                  data-choice-kind={isSinglePathCard ? "single-path" : "branch"}
                  data-single-path-continue={isSinglePathCard ? "true" : undefined}
                  className={`choice-card novel-choice-card fx-choice-enter ${isSinglePathCard ? "is-single-path" : ""} ${onlyChoice ? "is-continue" : ""} ${!revealDone ? "is-locked" : ""} ${isPending ? "is-pending" : ""} ${enabled ? "is-available" : "is-unavailable"}`}
                  onClick={() => { if (revealing) { skipReveal(); return; } selectChoice(authoredChoice); }}
                  onFocus={() => { if (isSinglePathCard) setSinglePathFocused(true); }}
                  onBlur={() => { if (isSinglePathCard) setSinglePathFocused(false); }}
                  disabled={disabled}
                  aria-disabled={disabled || revealing}
                  style={{ animationDelay: `${idx * 90}ms` }}
                >
                  {onlyChoice ? <strong className="choice-continue">계속</strong> : null}
                  <strong className="choice-label" data-choice-key={idx < 9 && !onlyChoice ? idx + 1 : undefined}>{choice.label}{!isSinglePathCard && choiceStartsEncounter(event, choice) ? <span className="choice-fight-tag"> 교전 선택</span> : null}</strong>
                  {isSinglePathCard ? (
                    <>
                      {preview && continueNeedsPreview ? <small className="choice-preview-line">{previewFirst}{previewRest ? <span className={cardExpanded ? undefined : "choice-preview-rest"}> {previewRest}</span> : null}</small> : null}
                      {voiceLinesPending || !autoAdvance || singlePathFocused || modalOpen ? null : <span key={`armed-${event.event_id}-${pageVisible ? "on" : "off"}-${singlePathAdvanceDelay}`} className="single-path-timer" aria-hidden="true" style={{ animationDuration: `${singlePathAdvanceDelay}ms` }} />}
                      {/* Gamer review 7: the note repeated the card's own head line ("자동 진행 경로") in a 60-character sentence;
                          it now says only when the scene moves on and that a tap moves it now. */}
                      {autoAdvance ? <small id="single-path-note" className="single-path-note" data-single-path-voice-hold={voiceLinesPending ? "true" : undefined} data-single-path-wait={singlePathSilentScene ? "reading" : undefined}>{voiceLinesPending ? "대사가 끝나면 이어집니다"
                        : singlePathFocused || modalOpen ? "자동 진행 잠시 멈춤"
                        : `${Math.ceil(singlePathAdvanceDelay / 1000)}초 뒤 이어집니다`}</small> : null}
                    </>
                  ) : preview ? (
                    <small className="choice-preview-line" data-preview-mode={previewRest && !cardExpanded ? "lead" : "full"}>{previewFirst}{previewRest ? <span className={cardExpanded ? undefined : "choice-preview-rest"}> {previewRest}</span> : null}</small>
                  ) : null}
                  {/* r214 (decision 3-2): on a chapter 5 branch card, what this choice does to the ending the record leans to (the briefing line's row). */}
                  {enabled && endingShift ? <span className="choice-ending-shift" data-choice-ending-shift={endingShift.verdict}>{endingShift.text}</span> : null}
                  {enabled && deadlineLeads.has(choice.choice_id) ? (() => {
                    const lead = deadlineLeads.get(choice.choice_id)!;
                    const name = deadlineShortName(lead.label);
                    return <span className={`choice-deadline-lead${lead.kind === "in-time" ? "" : " is-late"}`} data-deadline-lead={lead.questId} data-deadline-lead-kind={lead.kind}>{lead.kind === "in-time" ? `${name} 기한 안에 닿는 길` : lead.kind === "late" ? `${name}에 닿지만 기한이 지남` : `고르면 ${name} 기한에 늦음`}</span>;
                  })() : null}
                  {/* Gamer review 22: a card locked by its own conditions printed the lock twice — 「잠김: 앞선 단서: 강민재 동반
                      탈출」 and 「잠김 · 여의도에서 강민재를 데려왔을 때만 열린다.」. When the condition line carries a reason, it is
                      the one lock line; a missing-item lock (conditions met) keeps the exact count line. */}
                  {(() => {
                    const conditionCarriesReason = Boolean(lockReason && conditionNote && conditionNote !== "잠김"
                      && conditionNote !== `잠김 · ${choice.current_label ?? ""}` && failsChoiceConditions(choice, { stats, flags, inventory }));
                    return (
                      <>
                        {lockReason && !conditionCarriesReason ? <span className="choice-lock-note">잠김: {lockReason}</span> : null}
                        {conditionNote ? <span className={`choice-condition-note${conditionCarriesReason ? " is-lock-reason" : ""}${crowded && enabled && !cardExpanded ? " choice-preview-rest" : ""}`}>{conditionNote}</span> : null}
                      </>
                    );
                  })()}
                  <span className="choice-chip-row">
                    {/* a11y: a focusable control inside the card's button was flattened by screen readers and added a stray Tab stop, so the opener is a plain span: every chip is in the card's name, and keyboard focus shows them all. */}
                    {chipView.map((chip, chipIndex) => (
                      <span key={`${choice.choice_id}-${chip.label}-${chipIndex}`} className={`choice-chip choice-chip-${chip.tone}${chipIndex >= shownChips && !cardExpanded ? " choice-chip-extra" : ""}`}>
                        <em>{chip.route ? "경로가" : chip.label}</em>{chip.value}{chip.route && !endingShift && routeShiftEndingUse([chip.route]).state === "used" ? ". 결말이 달라질 수 있다" : null}
                      </span>
                    ))}
                    {(foldedChips > 0 || (previewRest && (!isSinglePathCard || continueNeedsPreview))) && !cardExpanded ? (
                      <span className="choice-chip choice-chip-more" aria-hidden="true" data-choice-chips-more={foldedChips}
                        onClick={(clickEvent) => { clickEvent.stopPropagation(); setChipsExpanded((value) => ({ ...value, [choice.choice_id]: true })); }}>
                        {foldedChips > 0 && !crowded ? `외 ${foldedChips}가지 펼치기` : "펼치기"}
                      </span>
                    ) : null}
                  </span>
                </button>
              );
              })}
            </nav>
            {/* r270: one fold for the scene's side notes. A word's note counts as read once the fold was open when a card was chosen. */}
            <details className="event-ref-fold" data-event-ref-fold="true" open={refOpenFor === event.event_id} onToggle={(toggleEvent) => { const open = toggleEvent.currentTarget.open; setRefOpenFor((current) => (open ? event.event_id : current === event.event_id ? null : current)); }}>
              <summary role="button">참고<span>{[carryLine ? "이 선택이 남기는 것" : null, singlePathFork ? "다음 갈림길" : null, ch01Cue ? "첫 목표" : null, termNote ? termNote.label : null].filter(Boolean).join(" · ")}</span></summary>
              <dl>
                {carryLine ? <div data-event-carry-line="true"><dt>이 선택이 남기는 것</dt><dd>{carryLine}</dd></div> : null}
                {singlePathFork ? <div data-single-path-fork="true"><dt>다음 갈림길</dt><dd>{singlePathFork.labels.map((label) => `「${label}」`).join(" 또는 ")}{singlePathFork.more > 0 ? ` 외 ${singlePathFork.more}가지` : ""}</dd></div> : null}
                {failChip ? <div data-event-fail-chip={failChip.kind}><dt>{failChip.text}</dt><dd>{failChip.title}</dd></div> : null}
                <div><dt>시점</dt><dd>{PLAYER_ROLE_LABEL} {PLAYER_CALLSIGN}</dd></div>
                {ch01Cue ? <div data-first-run-cue="true"><dt>제1장 첫 목표 {ch01Cue.step}/3</dt><dd>{ch01Cue.focus}. {ch01Cue.targets.map((label, index) => `${index + 1} ${label}`).join(" → ")}</dd></div> : null}
                {termNote ? <div data-part1-term-note={termNote.key}><dt>{termNote.label}</dt><dd>{termNote.short}</dd></div> : null}
              </dl>
              <Part1AtmosphereFoldLine />
            </details>
            </>
          )}
        </aside>
      </section>
      {/* Portalled to <body> like the map's 「다음 행동」 bar: the article's backdrop-filter would pin a fixed bar to the article. */}
      {choiceBandCount > 0 && typeof document !== "undefined" ? createPortal(
        <div
          ref={choiceBandRef}
          className="event-choice-band tactical-frame"
          data-event-choice-band={choiceBandShown ? "shown" : "hidden"}
          data-event-choice-band-mode={voiceShortcutMode ? "voice" : undefined}
          data-event-choice-band-count={choiceBandCount}
          data-event-choice-band-lift={choiceBandLift > 0 ? choiceBandLift : undefined}
          style={choiceBandLift > 0 ? ({ "--event-choice-band-lift": `${choiceBandLift}px` } as React.CSSProperties) : undefined}
          aria-hidden={choiceBandShown ? undefined : true}
        >
          {voiceShortcutMode ? (
            <button type="button" className="event-choice-band-go" data-event-voice-shortcut={choiceBandShown ? "shown" : "hidden"} tabIndex={choiceBandShown ? 0 : -1} title="음성은 끊기지 않습니다" onClick={goToChoices}>
              <strong>{bandLabel}<span aria-hidden="true"> ↓</span></strong>
            </button>
          ) : (
            <button type="button" className="event-choice-band-go" tabIndex={choiceBandShown ? 0 : -1} title={!revealDone ? "본문을 끝까지 보여 주고 이동합니다" : undefined} onClick={goToChoices}>
              <strong>{bandLabel}<span aria-hidden="true"> ↓</span></strong>
            </button>
          )}
        </div>,
        document.body,
      ) : null}
    </main>
  );
};
