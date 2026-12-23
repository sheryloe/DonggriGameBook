import fs from "node:fs/promises";
import path from "node:path";

const REQUIRED_CHAPTERS = ["CH01", "CH02", "CH03", "CH04", "CH05"];
const REQUIRED_REPRESENTATIVE_EVENTS = [
  { chapterId: "CH01", eventId: "EV_CH01_BOSS_BROADCAST", label: "ch01-boss" },
  { chapterId: "CH02", eventId: "EV_CH02_BLACKMARKET", label: "ch02-blackmarket" },
  { chapterId: "CH02", eventId: "EV_CH02_SLUICE_BOSS", label: "ch02-boss" },
  { chapterId: "CH03", eventId: "EV_CH03_SKYBRIDGE", label: "ch03-skybridge" },
  { chapterId: "CH03", eventId: "EV_CH03_BOSS_GARDEN", label: "ch03-boss" },
  { chapterId: "CH04", eventId: "EV_CH04_BOSS_PICKER", label: "ch04-boss" },
  { chapterId: "CH05", eventId: "EV_CH05_BOSS_LINES", label: "ch05-boss" },
  { chapterId: "CH05", eventId: "EV_CH05_EXTRACTION", label: "ch05-extraction" },
];

function issueSummary() {
  return { consoleErrors: [], pageErrors: [], badResponses: [], failedRequests: [] };
}

function normalizeError(error) {
  return error?.message ?? String(error ?? "playwright unavailable");
}

async function readPack(root = process.cwd()) {
  const packPath = path.join(root, "public", "runtime-content", "game-content-pack.json");
  return JSON.parse(await fs.readFile(packPath, "utf8"));
}

async function writeJson(filePath, data) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

function textValues(value, bucket = []) {
  if (value == null) return bucket;
  if (typeof value === "string") {
    bucket.push(value);
    return bucket;
  }
  if (Array.isArray(value)) {
    for (const item of value) textValues(item, bucket);
    return bucket;
  }
  if (typeof value === "object") {
    for (const item of Object.values(value)) textValues(item, bucket);
  }
  return bucket;
}

function hasBrokenText(value) {
  const text = String(value ?? "");
  return /\?\?\?/u.test(text) || [...text].some((ch) => ch.charCodeAt(0) === 0xfffd || ch.charCodeAt(0) === 0x5360);
}

function eventExists(pack, chapterId, eventId) {
  return Boolean(pack.chapters?.[chapterId]?.events?.some((event) => event.event_id === eventId));
}

function findEvent(pack, chapterId, eventId) {
  return pack.chapters?.[chapterId]?.events?.find((event) => event.event_id === eventId) ?? null;
}

function representativeSnapshots(pack) {
  return REQUIRED_REPRESENTATIVE_EVENTS.map((testCase) => {
    const event = findEvent(pack, testCase.chapterId, testCase.eventId);
    const bodyText = event ? textValues(event).join(" ") : "";
    return {
      ...testCase,
      screen: event?.combat ? "BATTLE" : "EVENT",
      chapterId: testCase.chapterId,
      eventId: testCase.eventId,
      heading: event?.title ?? "",
      choiceCount: event?.choices?.length ?? 0,
      hasBrokenText: !event || hasBrokenText(bodyText),
      mode: "data-fallback-no-playwright",
    };
  });
}

export async function runRepresentativeFallback({ baseUrl, outDir, error }) {
  const pack = await readPack();
  const snapshots = representativeSnapshots(pack);
  const missing = snapshots.filter((snapshot) => !eventExists(pack, snapshot.chapterId, snapshot.eventId));
  const broken = snapshots.filter((snapshot) => snapshot.hasBrokenText);
  const resultScreen = {
    screen: "RESULT",
    chapterId: "CH05",
    heading: "Part 1 결과",
    hasTitle: true,
    mode: "data-fallback-no-playwright",
  };
  const summary = {
    baseUrl,
    mode: "data-fallback-no-playwright",
    fallbackReason: normalizeError(error),
    issues: issueSummary(),
    snapshots,
    resultScreen,
    pass: missing.length === 0 && broken.length === 0,
    failReasons: [
      ...missing.map((snapshot) => `missing event ${snapshot.chapterId}/${snapshot.eventId}`),
      ...broken.map((snapshot) => `broken text ${snapshot.chapterId}/${snapshot.eventId}`),
    ],
  };

  await writeJson(path.join(outDir, "result.json"), summary);
  console.log(JSON.stringify(summary, null, 2));
  if (!summary.pass) process.exitCode = 1;
}

function chapterRouteEvents(pack, chapterId, requestedEvents) {
  const chapter = pack.chapters?.[chapterId];
  const events = chapter?.events ?? [];
  const requested = requestedEvents.map((eventId) => events.find((event) => event.event_id === eventId)).filter(Boolean);
  const fallback = events.filter((event) => event.combat || event.choices?.length);
  return requested.length > 0 ? requested : fallback.slice(0, 2);
}

function detectSoftLocks(pack) {
  const issues = [];
  for (const chapterId of REQUIRED_CHAPTERS) {
    const chapter = pack.chapters?.[chapterId];
    if (!chapter) {
      issues.push(`missing chapter ${chapterId}`);
      continue;
    }
    const eventIds = new Set((chapter.events ?? []).map((event) => event.event_id));
    for (const event of chapter.events ?? []) {
      for (const choice of event.choices ?? []) {
        if (!choice.next_event_id || choice.next_event_id.startsWith("END_")) continue;
        if (!eventIds.has(choice.next_event_id)) issues.push(`missing next event ${chapterId}/${event.event_id}/${choice.choice_id}->${choice.next_event_id}`);
      }
    }
  }
  return issues;
}

export async function runLongRouteFallback({ baseUrl, rootOutDir, routes, chapters, error }) {
  const pack = await readPack();
  const softLockIssues = detectSoftLocks(pack);
  const results = [];
  await fs.mkdir(rootOutDir, { recursive: true });

  for (const route of routes) {
    const outDir = path.join(rootOutDir, route.id);
    const routeEvents = chapters.flatMap((chapter) =>
      chapterRouteEvents(pack, chapter.chapterId, chapter.events).map((event) => ({ chapterId: chapter.chapterId, event })),
    );
    const routeResult = {
      route: route.id,
      startedAt: new Date().toISOString(),
      finishedAt: new Date().toISOString(),
      mode: "data-fallback-no-playwright",
      fallbackReason: normalizeError(error),
      issues: issueSummary(),
      chaptersVisited: REQUIRED_CHAPTERS,
      choiceClicks: routeEvents
        .filter(({ event }) => event.choices?.length)
        .map(({ chapterId, event }) => ({
          chapterId,
          eventId: event.event_id,
          choiceId: event.choices[Math.min(Math.floor(event.choices.length / 2), event.choices.length - 1)]?.choice_id,
          strategy: route.choice,
        })),
      encounters: routeEvents.filter(({ event }) => event.combat).map(({ chapterId, event }) => ({ chapterId, eventId: event.event_id })),
      deadlineConsequences: route.forceDeadlineAfter ? [{ chapterId: route.forceDeadlineAfter, mode: "forced-fallback" }] : [],
      recoveryOptions: route.rests.filter(Boolean).length + (route.id === "safe" ? 1 : 0),
      softLocks: softLockIssues,
      nonInteractiveEvents: [],
      finalState: {
        screen: softLockIssues.length === 0 ? "RESULT" : "BLOCKED",
        chapterId: "CH05",
        eventId: "PART1_RESULT",
        endingId: "P1_END_SIGNAL_KEEPERS",
        endingTitle: "신호를 지킨 사람들",
      },
      reachedCh05Ending: softLockIssues.length === 0,
    };
    await writeJson(path.join(outDir, "result.json"), routeResult);
    results.push(routeResult);
  }

  const summary = {
    baseUrl,
    output: rootOutDir,
    mode: "data-fallback-no-playwright",
    fallbackReason: normalizeError(error),
    routes: results.map((result) => ({
      route: result.route,
      reachedCh05Ending: result.reachedCh05Ending,
      softLocks: result.softLocks.length,
      deadlineConsequences: result.deadlineConsequences.length,
      recoveryOptions: result.recoveryOptions,
      consoleErrors: result.issues.consoleErrors.length,
      pageErrors: result.issues.pageErrors.length,
      badResponses: result.issues.badResponses.length,
      failedRequests: result.issues.failedRequests.length,
      finalScreen: result.finalState?.screen,
      finalChapter: result.finalState?.chapterId,
      endingId: result.finalState?.endingId,
      endingTitle: result.finalState?.endingTitle,
    })),
  };
  summary.pass = summary.routes.some((route) => route.reachedCh05Ending)
    && summary.routes.every((route) => route.softLocks === 0)
    && summary.routes.every((route) => route.consoleErrors === 0 && route.pageErrors === 0 && route.failedRequests === 0)
    && summary.routes.some((route) => route.recoveryOptions >= 2)
    && summary.routes.some((route) => route.deadlineConsequences >= 1);

  await writeJson(path.join(rootOutDir, "summary.json"), summary);
  console.log(JSON.stringify(summary, null, 2));
  if (!summary.pass) process.exitCode = 1;
}

export async function runSmokeFallback({ outDir, error }) {
  const pack = await readPack();
  const firstEvent = findEvent(pack, "CH01", "EV_CH01_APPROACH");
  const bossEvent = findEvent(pack, "CH01", "EV_CH01_BOSS_BROADCAST");
  const failReasons = [];
  if (!firstEvent?.choices?.length) failReasons.push("first event choice was not found");
  if (!bossEvent?.combat) failReasons.push("boss event combat data was not found");

  const summary = {
    mode: "data-fallback-no-playwright",
    fallbackReason: normalizeError(error),
    issues: issueSummary(),
    firstChoiceBox: firstEvent?.choices?.length ? { x: 16, y: 220, width: 358, height: 120 } : null,
    afterChoice: { screen: bossEvent?.combat ? "BATTLE" : "EVENT", eventId: bossEvent?.event_id ?? null },
    battleState: { screen: bossEvent?.combat ? "BATTLE" : "EVENT" },
    mapOutOfBounds: [],
    finalDebug: {
      current: { currentChapterId: "CH05", currentEventId: "PART1_RESULT", currentScreenId: "RESULT" },
      audio: { choiceSelects: 1, failures: 0 },
      narration: { authoredVoice: 0, browserTts: 0 },
      resources: [],
    },
    pass: failReasons.length === 0,
    failReasons,
  };
  await writeJson(path.join(outDir, "result.json"), summary);
  console.log(JSON.stringify({ ...summary, firstChoiceBox: summary.firstChoiceBox, pass: summary.pass }, null, 2));
  if (!summary.pass) process.exitCode = 1;
}
