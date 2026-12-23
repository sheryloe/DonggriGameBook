import { useEffect, useRef } from "react";
import { useGameStore } from "../store/gameStore";
import { getActiveDeadlines } from "../utils/survival";
import { footstepSurfaceForChapter, playChapterClear, playDeadlineAlarm, playDeadlineExpired, playEvidenceFound, playExhaustion, playFootsteps, playInfectionCreep, playNoiseSpike, playQuestResolved, playRecovery, playRunLost, playWoundTaken } from "../utils/audio";

// Gamer review 76: travel, wounds, infection, recovery, the deadline and the end of a chapter or a run were silent.
// This listens to the store and plays one short synthesised cue per change. Loading a record or entering a new
// chapter resets the baseline instead of replaying every difference as a sound.
export function SfxDirector(): null {
  const chapterId = useGameStore((state) => state.currentChapterId);
  const nodeId = useGameStore((state) => state.currentNodeId);
  const screenId = useGameStore((state) => state.currentScreenId);
  const injury = useGameStore((state) => Number(state.stats.injury ?? 0));
  const infection = useGameStore((state) => Number(state.stats.infection ?? 0));
  const stamina = useGameStore((state) => Number(state.stats.stamina ?? 0));
  const noise = useGameStore((state) => Number(state.stats.noise ?? 0));
  const evidenceCount = useGameStore((state) => Object.keys(state.evidenceArchive ?? {}).length);
  const hoursLeft = useGameStore((state) => getActiveDeadlines(state, state.currentChapterId)[0]?.hoursLeft ?? null);
  const questsResolved = useGameStore((state) => Object.values(state.questResolutionReceipts ?? {}).filter((entry) => entry.outcome === "successful").length);
  const questsFailed = useGameStore((state) => Object.values(state.questTerminalStates ?? {}).filter((entry) => entry.status === "failed").length);
  const deadlinesExpired = useGameStore((state) => Object.values(state.deadlineFlags ?? {}).filter((value) => value === "expired").length);
  const previous = useRef<{ chapterId: string | null; nodeId: string | null; screenId: string | null; injury: number; infection: number; stamina: number; noise: number; evidenceCount: number; hoursLeft: number | null; questsResolved: number; questsFailed: number; deadlinesExpired: number } | null>(null);

  useEffect(() => {
    const last = previous.current;
    previous.current = { chapterId, nodeId, screenId, injury, infection, stamina, noise, evidenceCount, hoursLeft, questsResolved, questsFailed, deadlinesExpired };
    if (!last || last.chapterId !== chapterId) return;
    // The run-ending and chapter-ending stings come first: death and chapter close write quest records in the same
    // store update, so checking the quest counters first played the small quest sting instead (audio review #3).
    if (screenId === "FAILURE" && last.screenId !== "FAILURE") { playRunLost(); return; }
    if (screenId === "RESULT" && last.screenId !== "RESULT") { playChapterClear(); return; }
    if (deadlinesExpired > last.deadlinesExpired) { playDeadlineExpired(); return; }
    if (questsResolved > last.questsResolved) { playQuestResolved("completed"); return; }
    if (questsFailed > last.questsFailed) { playQuestResolved("failed"); return; }
    if (screenId === "FAILURE" || screenId === "RESULT" || screenId === "PROLOGUE") return;
    if (injury > last.injury) playWoundTaken(injury - last.injury);
    else if (infection > last.infection) playInfectionCreep();
    else if (injury < last.injury || infection < last.infection || stamina >= last.stamina + 10) playRecovery();
    // Running out of breath (stamina reaches 0) has its own cue; a recovery above wins when both happen in one update.
    if (stamina <= 0 && last.stamina > 0 && !(injury < last.injury || infection < last.infection)) playExhaustion();
    if (nodeId && last.nodeId && nodeId !== last.nodeId) playFootsteps(footstepSurfaceForChapter(chapterId));
    // A loud choice (noise +3 or more, or crossing into the danger band) and a newly archived record.
    if (noise >= last.noise + 3 || (noise >= 70 && last.noise < 70)) playNoiseSpike(noise >= 70);
    if (evidenceCount > last.evidenceCount) playEvidenceFound();
    if (hoursLeft !== null && last.hoursLeft !== null && hoursLeft < last.hoursLeft) {
      if (hoursLeft <= 2 && last.hoursLeft > 2) playDeadlineAlarm(true);
      else if (hoursLeft <= 8 && last.hoursLeft > 8) playDeadlineAlarm(false);
    }
  }, [chapterId, nodeId, screenId, injury, infection, stamina, noise, evidenceCount, hoursLeft, questsResolved, questsFailed, deadlinesExpired]);

  return null;
}
