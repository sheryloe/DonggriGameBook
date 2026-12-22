import React from "react";
import { useGameStore } from "../store/gameStore";
import { contentLoader } from "../loaders/contentLoader";
import { eventRunner } from "../engine/eventRunner";
import { chapterLabel } from "../utils/koreanLabels";
import { PART1_DEADLINES, questDisplayTitle } from "../utils/survival";
import { playSignalBurst, startEmergencyHum, unlockAudio } from "../utils/audio";
import { startPart1Bgm } from "../utils/bgm";
import { runFrameCue, SIGNAL_CUT_MS } from "../utils/frameFx";
import { CarryOverPanel } from "../components/CarryOverPanel";
import { EndingCompass, closestEndingBriefingLine, endingIfEndedNowLine, settledFinalChapterFlags } from "../components/EndingCompass";
import { P1_RELATION_AXES } from "../utils/relationshipLedger";
import { MENTAL_CHOICE_MIN, NOISE_CHOICE_LOCK_AT, noiseRuleFacts } from "../components/HUD";

const CH_POSTER: Record<string, string> = {
  CH01: "/generated/images/poster_ch01_yeouido_ash.webp",
  CH02: "/generated/images/poster_ch02_flooded_market.webp",
  CH03: "/generated/images/poster_ch03_jamsil_vertical.webp",
  CH04: "/generated/images/poster_ch04_munjeong_logistics.webp",
  CH05: "/generated/images/poster_ch05_pangyo_server.webp",
};

// Gamer review 90: the CH01-03 posters are now 16:9 (widened around the original square so the same file can be a
// full-screen scene backdrop). The 4:5 card still shows the original square; CH01's square sits at the left of the
// wide file (its props touch that edge), so the card looks there instead of at the centre.
const CH_POSTER_FOCUS: Record<string, string> = {
  CH01: "20% 50%",
};

const CH_TEASER: Record<string, string> = {
  CH01: "/generated/images/teaser_ch01_entry.webp",
  CH02: "/generated/images/teaser_ch02_entry.webp",
  CH03: "/generated/images/teaser_ch03_entry.webp",
  CH04: "/generated/images/teaser_ch04_entry.webp",
  CH05: "/generated/images/teaser_ch05_entry.webp",
};

// Gamer review 67 (2026-10-11): on a phone the briefing ran 1,650–2,023px; the deadline and loss-condition lines fold
// behind one summary below 721px and stay open on wider screens.
const BRIEFING_FOLD_QUERY = "(max-width: 720px)";

function useBriefingConditionsFolded(): boolean {
  const [folded, setFolded] = React.useState(() => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(BRIEFING_FOLD_QUERY).matches);
  React.useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const media = window.matchMedia(BRIEFING_FOLD_QUERY);
    const refresh = () => setFolded(media.matches);
    refresh();
    media.addEventListener?.("change", refresh);
    return () => media.removeEventListener?.("change", refresh);
  }, []);
  return folded;
}

export const BriefingScreen: React.FC = () => {
  const { currentChapterId, stats, flags, inventory, completedEvents } = useGameStore();
  const [isEntering, setIsEntering] = React.useState(false);
  const foldedByWidth = useBriefingConditionsFolded();
  // A user's own toggle overrides the width default until the width class changes again.
  const [conditionsToggled, setConditionsToggled] = React.useState<boolean | null>(null);
  React.useEffect(() => { setConditionsToggled(null); }, [foldedByWidth]);
  const conditionsOpen = conditionsToggled ?? !foldedByWidth;
  const chapter = contentLoader.getChapter(currentChapterId ?? "");
  const briefingChapterId = chapter?.chapter_id ?? null;
  // The briefing has its own track; it used to start only on 「작전 지역 진입」 and was replaced 180 ms later, unheard.
  React.useEffect(() => { if (briefingChapterId) void startPart1Bgm({ chapterId: briefingChapterId, screen: "briefing" }); }, [briefingChapterId]);
  // r254: the ending table lives in chapter 5; chapters 2-4 load it for their 「가장 가까운 결말」 line.
  const [finalMatrix, setFinalMatrix] = React.useState(() => contentLoader.getChapter("CH05")?.ending_matrix ?? null);
  React.useEffect(() => {
    if (finalMatrix || !briefingChapterId || briefingChapterId === "CH01" || briefingChapterId === "CH05") return undefined;
    let cancelled = false;
    contentLoader.ensureChapter("CH05").then((loaded) => { if (!cancelled) setFinalMatrix(loaded.ending_matrix ?? null); }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [finalMatrix, briefingChapterId]);

  if (!chapter) {
    return (
      <main className="screen-container screen-center">
        <p className="muted-copy glitch-text" data-text="작전 기록을 불러오는 중입니다.">작전 기록을 불러오는 중입니다.</p>
      </main>
    );
  }

  const requiredObjectives = chapter.objectives.filter((objective) => objective.required);
  // Rows 67/12: 「승인 상태: 진입 허가 · 보안 등급: 현장 지휘」 was the same filler on all five briefings. Name the person
  // this chapter turns on (its anchor portrait) and tease the chapter's first fork (the cinematic's hook beat).
  const cinematic = chapter.chapter_cinematic as { anchor_portrait_key?: string; beats?: Array<{ beat?: string; title?: string }> } | undefined;
  const anchorKey = String(cinematic?.anchor_portrait_key ?? "").replace(/^portrait_/u, "");
  const anchor = P1_RELATION_AXES.find((axis) => axis.key === `trust.npc_${anchorKey}`) ?? null;
  const hookTitle = cinematic?.beats?.find((beat) => beat.beat === "hook")?.title ?? null;
  // WI-176: say up front which clocks start when this chapter begins.
  const currentInjury = Math.round(Number(stats.injury ?? 0));
  const maxInjury = Math.round(Number(stats.maxInjury ?? 100));
  const currentInfection = Math.round(Number(stats.infection ?? stats.contamination ?? 0));
  const maxInfection = Math.round(Number(stats.maxInfection ?? 100));
  const carriedNoise = Math.round(Number(stats.noise ?? 0));
  const carriedNoiseFacts = noiseRuleFacts(carriedNoise);
  const carriedMental = Math.round(Number(stats.mental ?? 0));
  const maxMental = Math.round(Number(stats.maxMental ?? 100));
  const chapterDeadlines = PART1_DEADLINES.filter((deadline) => deadline.chapterId === chapter.chapter_id);
  // r208 (C1): the last chapter's briefing says which ending the record leans to now and one condition it still lacks.
  const settledEndingFlags = chapter.chapter_id === "CH05" ? settledFinalChapterFlags(chapter.ending_matrix, chapter.events, completedEvents, flags) : undefined;
  // r254: independent evaluators saw the missing ending condition only after the ending; chapters 2-4 name it here too, with the chapter-5 conditions still to be decided.
  const earlyEndingLine = chapter.chapter_id !== "CH05" && chapter.chapter_id !== "CH01"
    ? closestEndingBriefingLine(finalMatrix, stats, flags, inventory, new Set<string>())?.replace(/이 장에서/g, "제5장에서").replace(/이 장의 선택으로/g, "앞으로의 선택으로") ?? null
    : null;
  // A lean with nothing met yet (조건 0/N) would point at an ending the record has not started toward, so the early chapters leave it out.
  const closestEndingLine = chapter.chapter_id === "CH05" ? closestEndingBriefingLine(chapter.ending_matrix, stats, flags, inventory, settledEndingFlags) : earlyEndingLine && !/조건 0\//u.test(earlyEndingLine) ? earlyEndingLine : null;
  // r215 (decision 2-2): under it, the ending the result screen would pick if the run ended with the record as it is (the default ending is named as it is).
  const endedNowLine = chapter.chapter_id === "CH05" ? endingIfEndedNowLine(chapter.ending_matrix, stats, flags, inventory, settledEndingFlags) : null;
  const poster = contentLoader.resolveImageUrl(chapter.chapter_id, `poster_${chapter.chapter_id.toLowerCase()}`, CH_POSTER[chapter.chapter_id]);
  const teaser = contentLoader.resolveImageUrl(chapter.chapter_id, `teaser_${chapter.chapter_id.toLowerCase()}_entry`, CH_TEASER[chapter.chapter_id]);

  const enterChapter = () => {
    if (isEntering) return;
    setIsEntering(true);
    void unlockAudio();
    void startPart1Bgm({ chapterId: chapter.chapter_id, screen: "briefing" });
    void startEmergencyHum();
    playSignalBurst();
    runFrameCue("briefing-boot", chapter.chapter_id);
    document.body.classList.add("signal-transition");
    window.setTimeout(() => {
      document.body.classList.remove("signal-transition");
      eventRunner.enterNode(chapter.entry_node_id);
    }, SIGNAL_CUT_MS);
  };

  return (
    <main className="screen-container briefing-screen" style={{ backgroundImage: teaser ? `linear-gradient(90deg, rgba(5,7,8,0.98) 35%, rgba(5,7,8,0.7) 100%), url('${teaser}')` : undefined }}>
      <div className="scanline-overlay" />

      <section className="briefing-layout" style={{ position: "relative", zIndex: 10 }} role="region" aria-label={`${chapter.title} 브리핑`}>
        <div className="briefing-copy">
          <header>
            <p className="eyebrow" data-text={`작전 기록: ${chapter.chapter_id}`}>{chapterLabel(chapter.chapter_id)} // {chapter.title}</p>
            <h1 style={{ fontFamily: "var(--heading-font)", fontSize: "3.5rem", letterSpacing: "-0.02em" }}>{chapter.title}</h1>
            <p className="chapter-role" style={{ fontSize: "1.1rem", borderLeft: "2px solid var(--accent-color)", paddingLeft: "16px", marginTop: "12px" }}>{chapter.chapter_id === "CH02" ? "강변 중계배터리와 수로 지도를 확보하고 배수문의 개폐를 결정한다." : chapter.quest_tracks?.find((quest) => quest.kind === "main")?.summary ?? ""}</p>
            {hookTitle ? <p className="briefing-hook" data-briefing-hook="true">첫 갈림길 — 「{hookTitle}」</p> : null}
          </header>
          {chapter.chapter_id === "CH01" ? <EndingCompass phoneFold /> : null}
          {closestEndingLine ? <p className="briefing-closest-ending" data-briefing-closest-ending="true" style={{ margin: endedNowLine ? "0 0 4px" : "0 0 14px", fontSize: "0.9rem", lineHeight: 1.6, color: "var(--gold-color)" }}>{closestEndingLine}</p> : null}
          {closestEndingLine && endedNowLine ? <p className="briefing-ended-now" data-briefing-ended-now="true" style={{ margin: "0 0 14px", fontSize: "0.9rem", lineHeight: 1.6, color: "var(--text-muted)" }}>{endedNowLine}</p> : null}

          <div style={{ display: "flex", gap: "16px", alignItems: "center", flexWrap: "wrap" }}>
            <button className="primary-action tactical-frame" type="button" onClick={enterChapter} disabled={isEntering} style={{ padding: "18px 54px", fontSize: "1.2rem", fontWeight: "bold" }}>작전 지역 진입</button>
            <div style={{ fontFamily: "var(--mono-family)", fontSize: "0.75rem", opacity: 0.72, lineHeight: "1.5" }}>
              시점: 서지훈 / 기록국 회수대원
              <br />
              교신 담당: 윤해인
              {anchor && anchor.label !== "윤해인" ? (
                <>
                  <br />
                  이 장의 사람: {anchor.label} · {anchor.affiliation}
                </>
              ) : null}
            </div>
          </div>

          <CarryOverPanel chapterId={chapter.chapter_id} />
          <div className="objective-panel tactical-frame" style={{ border: "none", background: "rgba(156, 207, 214, 0.05)" }}>
            <p className="panel-label">주요 작전 목표</p>
            <ul className="objective-list required" style={{ fontSize: "1.05rem" }} aria-label="필수 목표">
              {requiredObjectives.map((objective) => (
                <li key={objective.objective_id}>{objective.text}</li>
              ))}
            </ul>
            <details className="briefing-conditions-fold" data-briefing-conditions-fold={conditionsOpen ? "open" : "closed"} open={conditionsOpen}>
              <summary aria-expanded={conditionsOpen} onClick={(event) => { event.preventDefault(); setConditionsToggled(!conditionsOpen); }}>
                <span>{conditionsOpen ? "기한·끊김 조건 접기" : "기한·끊김 조건 보기"}</span>
                <span className="briefing-conditions-fold__meta">{chapterDeadlines.length > 0 ? `기한 ${chapterDeadlines.length}건 · ` : ""}부상 {currentInjury}% · 감염 위험 {currentInfection}%</span>
              </summary>
            {chapterDeadlines.length > 0 ? (
              <p className="briefing-deadline-note" data-briefing-deadlines={chapterDeadlines.length} style={{ marginTop: "12px", color: "var(--gold-color)", fontSize: "0.9rem", lineHeight: 1.6 }}>
                {/* Panels review 11: the deadline's own label differed from the quest title the journal and the deadline screen use
                    (「수몰시장 조류 기록」 vs 「수위 지표 측정」); name the quest so the two read as one thing. */}
                기한: {chapterDeadlines.map((deadline) => {
                  const questTrack = chapter.quest_tracks?.find((quest) => quest.quest_track_id === deadline.questId);
                  const questTitle = questTrack ? questDisplayTitle(questTrack) : undefined;
                  return `${questTitle && !deadline.label.includes(questTitle) && !questTitle.includes(deadline.label) ? `${questTitle}(${deadline.label})` : deadline.label} — 진입 뒤 ${deadline.hoursAfterChapterEntry}시간 안`;
                }).join(" · ")}. 휴식과 이동에도 시간이 흐른다.
              </p>
            ) : null}
            {/* Gamer review 29/10: the two ways a record ends, with where the player stands right now. */}
            <p className="briefing-loss-note" data-briefing-loss-conditions="true" style={{ marginTop: "10px", color: "var(--text-muted)", fontSize: "0.86rem", lineHeight: 1.6 }}>
              기록이 끝나는 조건: 부상 {maxInjury}%(현재 {currentInjury}%) 또는 감염 위험 {maxInfection}%(현재 {currentInfection}%)
              {chapterDeadlines.length > 0 ? " · 기한을 넘기면 그 의뢰는 실패로 닫힙니다" : ""}.
            </p>
            {/* r258 (r257 eval B 1·2): noise and 판단력 carry into the chapter like 부상 and 감염 위험 do; the briefing says what they are now and what they lock (numbers and rules: HUD.tsx noiseRuleFacts, NOISE_CHOICE_LOCK_AT, MENTAL_CHOICE_MIN). */}
            {carriedNoise > 0 || carriedMental < maxMental ? (
              <p className="briefing-carry-note" data-briefing-carry-note="true" style={{ marginTop: "6px", color: "var(--text-muted)", fontSize: "0.86rem", lineHeight: 1.6 }}>
                {`이어받는 상태: ${carriedNoise > 0 ? `소음 ${carriedNoise}/${Number(stats.maxNoise ?? 200)}(교전 성공률 −${carriedNoiseFacts.points}%p${carriedNoiseFacts.atLimit ? ", 이 감점은 −16%p가 한도" : ""}${carriedNoiseFacts.locksChoices ? `, 「소음 ${NOISE_CHOICE_LOCK_AT} 미만」 선택지 잠김` : ""})` : ""}${carriedNoise > 0 && carriedMental < maxMental ? " · " : ""}${carriedMental < maxMental ? `판단력 ${carriedMental}(${MENTAL_CHOICE_MIN} 미만이면 「판단력 ${MENTAL_CHOICE_MIN} 이상」 선택지 잠김)` : ""}.`}
              </p>
            ) : null}
            </details>
          </div>

          {/* Gamer review 67: 「권장 등급」 compared against a level the game never shows, and 「행동 가능치」 was the map's
              「추가 탐색」 under another name (the map now says 「추가 탐색」 in both of its places too). The tiles now use the words the rest of the chapter uses. */}
          <dl className="chapter-meta" style={{ marginTop: "24px" }}>
            <div className="tactical-frame" style={{ border: "none", background: "rgba(255,255,255,0.03)" }}>
              <dt className="eyebrow">예상 시간</dt>
              <dd style={{ fontFamily: "var(--heading-font)", fontWeight: 900 }}>{chapter.estimated_first_run_minutes}분</dd>
            </div>
            <div className="tactical-frame" style={{ border: "none", background: "rgba(255,255,255,0.03)" }}>
              <dt className="eyebrow">작전 구역</dt>
              <dd style={{ fontFamily: "var(--heading-font)", fontWeight: 900 }}>{chapter.nodes.length}곳</dd>
            </div>
            <div className="tactical-frame" style={{ border: "none", background: "rgba(255,255,255,0.03)" }} title="수색을 마친 구역을 다시 탐색할 수 있는 횟수">
              <dt className="eyebrow">추가 탐색</dt>
              <dd style={{ fontFamily: "var(--heading-font)", fontWeight: 900 }}>{chapter.field_action_budget}회</dd>
            </div>
          </dl>
        </div>

        {/* r268 (r267 eval A8): 「장 포스터」 was written over the picture; the picture's name is its alt text, which the browser draws only when the file does not load. */}
        {poster ? (
          <figure className="chapter-poster tactical-frame" style={{ boxShadow: "0 0 40px rgba(0,0,0,0.5)" }}>
            <img src={poster} alt={`${chapter.title} 포스터`} style={{ objectPosition: CH_POSTER_FOCUS[chapter.chapter_id] ?? "50% 50%" }} />
            <div style={{ position: "absolute", inset: 0, border: "1px solid rgba(156, 207, 214, 0.2)", pointerEvents: "none" }} />
          </figure>
        ) : null}
      </section>
    </main>
  );
};
