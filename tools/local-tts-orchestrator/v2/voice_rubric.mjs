// Voice judging rubric v2 (2026-10-16). One place for: the prompt an agy judge receives, the allowed answers, and the arithmetic
// that turns answers into the 0-10 scores decide_b2.mjs works with. The judge never gives a holistic number; it answers anchored
// questions (levels 0-3, a fixed defect list, a ranking) and THIS FILE computes the scores, so a different model tier can only
// differ by what it hears, not by how it maps impressions to numbers. Documentation for the user: VOICE_RUBRIC_V2.md.
export const RUBRIC_VERSION = "v2";
export const FLAG_PENALTY = { breath_noise: 1.0, odd_pause: 1.5, robotic: 3.0, artifact: 3.0, cutoff: 2.0, too_fast: 1.5, too_slow: 1.5 };
export const MOOD_SCORE = { 3: 10, 2: 7, 1: 4, 0: 1 };
export const VOICE_SCORE = { 3: 10, 2: 8, 1: 5, 0: 2 };

export function buildPrompt(line, entries) {
  return `You are a native Korean drama voice director scoring takes of ONE spoken line. The current folder holds ref.wav and the candidate wav files listed below. Open and listen to every file with your file viewing tool. Never run shell commands and never open other files. Judge only what you hear.

ref.wav = the character's established voice (use it only for question 3).
ACTING DIRECTION (what the performance must convey):
  ${line.direction}
  tone: ${line.tone}    pace: ${line.pace}

Candidates (some may be another character or another line; score each clip on its own):
${entries.map((e, i) => `${i + 1}. ${e.name}`).join("\n")}

Answer these questions for EVERY candidate.

1. words: the Korean words you actually hear, exactly.
2. mood (0-3): how well the ACTING DIRECTION is performed. Ignore voice identity and ignore sound defects here.
   3 = clearly performed: the tone named in the direction is plainly audible from start to end, and any change the direction describes happens where described. A listener who never saw the direction would name that mood.
   2 = partly: the tone is there but weak or generic, or a described change is missing or in the wrong place.
   1 = neutral reading: could be any mood; the words are delivered but no mood is.
   0 = wrong: audibly a different mood than the direction asks for.
   mood_evidence: 6-20 Korean words naming WHAT you heard that justifies the level (for example where the voice drops, tightens or rises).
3. voice (0-3): is the speaker the same person as ref.wav? Ignore the acting.
   3 = the same person without doubt (timbre, age, sex, pitch range). 2 = probably the same, small difference. 1 = doubtful. 0 = clearly a different person.
4. flags: list EVERY defect you can point to, using only this fixed list; [] if there is none.
   breath_noise  an audible inhale, exhale, gasp or lip smack that an editor would cut
   odd_pause     silence longer than about 0.6 s inside a phrase, or a pause where no speaker would pause
   robotic       flat monotone, a repeating sing-song pitch pattern, or machine-like rhythm
   artifact      click, buzz, hiss, echo, metallic or warbling sound
   cutoff        a word start or end is clipped, or the clip ends abruptly or trails off into noise
   too_fast / too_slow   speed clearly outside what the pace asks for
5. rank: order ALL candidates from best to worst as a performance of the direction (1 = best, no ties).

Keep your thinking under 150 words. Your final message must start with [ and be ONLY a JSON array with one object per candidate, in the order listed:
[{"file":"name.wav","words":"...","mood":3,"mood_evidence":"...","voice":3,"flags":[],"rank":1}]`;
}

const int = (v, lo, hi) => { const n = Number(v); return Number.isInteger(n) && n >= lo && n <= hi ? n : null; };
// raw judge answer -> validated row fields, or null when the answer is unusable
export function scoreRaw(r) {
  const mood = int(r?.mood, 0, 3), voice = int(r?.voice, 0, 3);
  if (mood == null || voice == null) return null;
  const evidence = String(r.mood_evidence ?? "").trim();
  if (evidence.length < 4) return null;                       // a score without something heard is not accepted
  const flags = [...new Set((Array.isArray(r.flags) ? r.flags : []).map(String).filter((f) => f in FLAG_PENALTY))];
  const natural = Math.max(0, 10 - flags.reduce((s, f) => s + FLAG_PENALTY[f], 0));
  return { rubric: RUBRIC_VERSION, transcript: String(r.words ?? r.transcript ?? ""), mood_level: mood, voice_level: voice, flags, rank: Number.isFinite(Number(r.rank)) ? Number(r.rank) : null, mood_evidence: evidence,
    mood: MOOD_SCORE[mood], voice: VOICE_SCORE[voice], natural, issue: (flags.length ? flags.join(",") + " | " : "") + evidence };
}
