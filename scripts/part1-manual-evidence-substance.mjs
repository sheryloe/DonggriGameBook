const TTS_MIN_SUBSTANTIVE_NOTES = 10;
const TTS_MIN_DISTINCT_SUBSTANTIVE_NOTES = 8;
const TTS_MAX_DUPLICATE_SUBSTANTIVE_NOTE = 3;
const REGEN_NOTE_MIN_CHARS = 40;
const MOBILE_NOTE_MIN_CHARS = 70;
const MOBILE_MIN_OBSERVATION_CATEGORIES = 4;
const FIRST_THREE_MINUTE_MS = 180000;

const GENERIC_NOTE_PATTERNS = [
  /^(pass|passed|ok|okay|good|fine|clear|none|n\/a|na|done|complete|completed|normal)$/iu,
  /^(통과|완료|정상|좋음|문제없음|문제 없음|없음|이상 없음|확인)$/iu,
  /^self[-\s]?test(?:\s+pass(?:ed)?)?$/iu,
];

const REGEN_KEYWORDS = [
  /runtime|chatterbox|tts|voice|audio|line|waiver|regen|regeneration|candidate|compare|comparison|decision/iu,
  /런타임|채터박스|음성|오디오|대사|비교|결정|선택|면제|재생성|후보/iu,
];

const MOBILE_OBSERVATION_CATEGORIES = [
  { id: "audio", pattern: /audio|sound|voice|tts|bgm|unlock|tap|오디오|소리|음성|브금|해제|탭/iu },
  { id: "navigation", pattern: /back|gesture|history|return|navigation|뒤로|제스처|복귀|이탈|라우팅/iu },
  { id: "scroll", pattern: /scroll|swipe|drag|choice|button|tap|스크롤|스와이프|드래그|선택지|버튼|터치/iu },
  { id: "performance", pattern: /lag|jank|frame|smooth|stutter|load|latency|지연|버벅|끊김|부드럽|프레임|로딩/iu },
  { id: "viewport", pattern: /viewport|width|360|390|430|mobile|phone|pixel|뷰포트|폭|모바일|휴대폰|기기/iu },
  { id: "toss_webview", pattern: /toss|webview|in-app|inapp|browser|토스|웹뷰|인앱|브라우저/iu },
  { id: "asset", pattern: /screenshot|video|sha-?256|hash|manifest|capture|스크린샷|영상|해시|캡처|증거|매니페스트/iu },
];

function normalizeText(value) {
  return String(value ?? "").trim().replace(/\s+/gu, " ");
}

function normalizeComparable(value) {
  return normalizeText(value)
    .toLowerCase()
    .replace(/[!"#$%&'()*+,./:;<=>?@[\\\]^_`{|}~，。？！、]/gu, "")
    .trim();
}

function charLength(value) {
  return [...normalizeText(value)].length;
}

function isGenericNote(value) {
  const normalized = normalizeComparable(value);
  if (!normalized) return true;
  if (GENERIC_NOTE_PATTERNS.some((pattern) => pattern.test(normalized))) return true;
  if (normalized.length < 4) return true;
  return false;
}

function isSubstantiveNote(value, minChars) {
  return charLength(value) >= minChars && !isGenericNote(value);
}

function duplicateSummary(values) {
  const counts = new Map();
  for (const value of values) {
    const key = normalizeComparable(value);
    if (!key) continue;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  let maxDuplicate = 0;
  let maxDuplicateNote = "";
  for (const [note, count] of counts) {
    if (count > maxDuplicate) {
      maxDuplicate = count;
      maxDuplicateNote = note;
    }
  }
  return {
    distinct_count: counts.size,
    max_duplicate_count: maxDuplicate,
    max_duplicate_note: maxDuplicateNote,
  };
}

function validIso(value) {
  const time = Date.parse(String(value ?? ""));
  return Number.isFinite(time) ? time : null;
}

function mobileObservationCategories(notes) {
  return MOBILE_OBSERVATION_CATEGORIES
    .filter((category) => category.pattern.test(String(notes ?? "")))
    .map((category) => category.id);
}

function evaluateTtsSubstance(evidence) {
  const rows = Array.isArray(evidence?.tts?.rows_detail) ? evidence.tts.rows_detail : [];
  const totals = rows.map((row) => Number(row.total)).filter((value) => Number.isFinite(value));
  const distinctTotals = new Set(totals.map((value) => String(value))).size;
  const notes = rows.map((row) => row.note ?? "");
  const substantiveNotes = notes.filter((note) => isSubstantiveNote(note, 14));
  const duplicate = duplicateSummary(substantiveNotes);
  const blockers = [];
  const warnings = [];

  if (rows.length === 20 && totals.length === 20 && distinctTotals <= 1) {
    blockers.push("TTS 20-line totals are all identical; real listening proof needs line-level score variance.");
  } else if (rows.length === 20 && totals.length === 20 && distinctTotals < 3) {
    warnings.push("TTS totals have very low variance; verify they came from real listening.");
  }

  if (substantiveNotes.length < TTS_MIN_SUBSTANTIVE_NOTES) {
    blockers.push(`TTS needs at least ${TTS_MIN_SUBSTANTIVE_NOTES} substantive row notes; found ${substantiveNotes.length}.`);
  }
  if (duplicate.distinct_count < TTS_MIN_DISTINCT_SUBSTANTIVE_NOTES) {
    blockers.push(`TTS needs at least ${TTS_MIN_DISTINCT_SUBSTANTIVE_NOTES} distinct substantive notes; found ${duplicate.distinct_count}.`);
  }
  if (duplicate.max_duplicate_count > TTS_MAX_DUPLICATE_SUBSTANTIVE_NOTE) {
    blockers.push(`TTS note repeated ${duplicate.max_duplicate_count} times; repeated notes look rubber-stamped.`);
  }

  return {
    pass: blockers.length === 0,
    blockers,
    warnings,
    rows: rows.length,
    distinct_total_scores: distinctTotals,
    substantive_note_count: substantiveNotes.length,
    distinct_substantive_note_count: duplicate.distinct_count,
    max_duplicate_note_count: duplicate.max_duplicate_count,
  };
}

function evaluateRegenerationSubstance(evidence) {
  const regeneration = evidence?.regeneration ?? {};
  const notes = regeneration.notes ?? "";
  const blockers = [];
  const warnings = [];

  if (!isSubstantiveNote(notes, REGEN_NOTE_MIN_CHARS)) {
    blockers.push(`Regeneration/waiver notes need a non-generic explanation of at least ${REGEN_NOTE_MIN_CHARS} characters.`);
  }
  if (!REGEN_KEYWORDS.some((pattern) => pattern.test(String(notes ?? "")))) {
    blockers.push("Regeneration/waiver notes must mention the TTS comparison basis, runtime/Chatterbox choice, or waiver reason.");
  }

  return {
    pass: blockers.length === 0,
    blockers,
    warnings,
    note_chars: charLength(notes),
    has_decision_context: REGEN_KEYWORDS.some((pattern) => pattern.test(String(notes ?? ""))),
  };
}

function evaluateMobileSubstance(evidence, options = {}) {
  const mobile = evidence?.mobile ?? {};
  const notes = mobile.notes ?? "";
  const start = validIso(mobile.test_started_at);
  const completed = validIso(mobile.first_three_minute_completed_at);
  const exported = validIso(evidence?.exported_at);
  const now = Date.now();
  const futureSlackMs = 5 * 60 * 1000;
  const categories = mobileObservationCategories(notes);
  const blockers = [];
  const warnings = [];

  if (!isSubstantiveNote(notes, MOBILE_NOTE_MIN_CHARS)) {
    blockers.push(`Mobile notes need non-generic first-three-minute observations of at least ${MOBILE_NOTE_MIN_CHARS} characters.`);
  }
  if (categories.length < MOBILE_MIN_OBSERVATION_CATEGORIES) {
    blockers.push(
      `Mobile notes need at least ${MOBILE_MIN_OBSERVATION_CATEGORIES} observation categories; found ${categories.length}.`,
    );
  }
  if (!categories.includes("audio")) {
    blockers.push("Mobile notes must include an audio unlock/BGM/TTS observation.");
  }
  if (!categories.includes("navigation") && !categories.includes("scroll")) {
    blockers.push("Mobile notes must include back/navigation or scroll/touch behavior.");
  }
  if (completed === null) {
    blockers.push("mobile.first_three_minute_completed_at is required to prove the full first-three-minute session.");
  }
  if (start !== null && completed !== null && completed < start + FIRST_THREE_MINUTE_MS) {
    blockers.push("mobile.first_three_minute_completed_at must be at least 180 seconds after test_started_at.");
  }
  if (exported !== null && completed !== null && exported < completed) {
    blockers.push("exported_at is earlier than mobile.first_three_minute_completed_at.");
  }
  if (options.allowFutureTimestamps !== true && completed !== null && completed > now + futureSlackMs) {
    blockers.push("mobile.first_three_minute_completed_at is in the future.");
  }
  if (start !== null && completed !== null && completed >= start + FIRST_THREE_MINUTE_MS + 10 * 60 * 1000) {
    warnings.push("Mobile first-three-minute completion is much later than start; confirm the session notes explain the gap.");
  }

  return {
    pass: blockers.length === 0,
    blockers,
    warnings,
    note_chars: charLength(notes),
    observation_categories: categories,
    observation_category_count: categories.length,
    first_three_minute_completed_at: mobile.first_three_minute_completed_at ?? "",
    first_three_minute_duration_seconds:
      start !== null && completed !== null ? Number(((completed - start) / 1000).toFixed(1)) : null,
  };
}

export function evaluateManualEvidenceSubstance(evidence, options = {}) {
  const tts = evaluateTtsSubstance(evidence);
  const regeneration = evaluateRegenerationSubstance(evidence);
  const mobile = evaluateMobileSubstance(evidence, options);
  const blockers = [...tts.blockers, ...regeneration.blockers, ...mobile.blockers];
  const warnings = [...tts.warnings, ...regeneration.warnings, ...mobile.warnings];

  return {
    schema: "donggrol.part1.manual_evidence_substance_guard.v1",
    pass: blockers.length === 0,
    status: blockers.length === 0 ? "pass" : "rubber_stamp_or_shallow_evidence",
    blockers,
    warnings,
    tts,
    regeneration,
    mobile,
  };
}
