import { approvedVoiceCueForPrologueBeat } from "../content/approvedVoiceManifest";
import { playVoiceLine } from "./audio";

export const CH01_PROLOGUE_VOICE_BEAT_ID = "city";

export function playCh01PrologueVoice(): HTMLAudioElement | null {
  const cue = approvedVoiceCueForPrologueBeat(CH01_PROLOGUE_VOICE_BEAT_ID);
  return cue ? playVoiceLine(cue.runtimePath, 0.9) : null;
}
