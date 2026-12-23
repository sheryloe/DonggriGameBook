import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";

const baseUrl = process.argv[2] ?? "http://127.0.0.1:5181/";
const onlyEnding = process.argv.find((arg) => arg.startsWith("--ending="))?.split("=")[1] ?? null;
const replayPair = process.argv.includes("--replay-pair");
const replayStorageKey = "donggri-part1-replay-discovery-v1";
const rootOutDir = process.env.P1_QA_OUT_DIR || path.join("output", "part1-five-ending-dispatch");
const chapterIds = ["CH01", "CH02", "CH03", "CH04", "CH05"];
const chapters = Object.fromEntries(await Promise.all(chapterIds.map(async (chapterId) => {
  const body = await fs.readFile(path.join("private", "content", "data", "chapters", `${chapterId.toLowerCase()}.json`), "utf8");
  return [chapterId, JSON.parse(body)];
})));
// Independent expectations for these five dispatch plans. A route axis inherited from
// an earlier chapter cannot stand in for the player's CH05 relay decision.
function expectedScene(endingId, authored, state) {
  if (!state.failed.includes("qt_ch05_relay") || state.completed.some((id) =>
    id === "EV_CH05_ARC_RELAY_OUTCOME_CH05_RELAY_LOCK" || id === "EV_CH05_ARC_RELAY_OUTCOME_CH05_RELAY_BYPASS"
  )) return authored;
  const scene = [...authored];
  switch (endingId) {
    case "P1_END_MIRROR_WITNESS":
      scene[0] = "김아라는 중계 기록의 빈칸 앞에서 펜을 멈췄다. 회선을 잠그거나 우회한 기록이 없어, 그 뒤로 누구에게 연락이 닿았는지 적을 수 없었다.";
      break;
    case "P1_END_SMUGGLER_TIDE":
      scene[0] = "위조 통행권으로 검문소는 지났지만, 중계 기록은 끝내 채우지 못했다. 다음 검문소에서도 일행의 이름을 확인하려면 정노아에게 손을 벌려야 했다.";
      scene[1] = "정노아와는 서로의 약점을 아는 거래 상대로 남았다. 빚이 얼마인지는 정노아의 장부에만 적혀 있다.";
      break;
    case "P1_END_SIGNAL_KEEPERS":
      return [
        "사람과 신호를 함께 지켰다. 하지만 중계 임무를 끝내지 못했고, 회선을 잠그거나 우회한 기록도 남지 않았다. 구조 요청이 들어오는 회선을 앞으로 어떻게 다룰지는 정하지 못한 채 길을 나섰다.",
        "김아라는 지켜 낸 신호를 안고 서지훈 일행과 함께 남쪽으로 내려간다. 다시는 한 사람이 구조 순서를 혼자 정하게 두지 않겠다고 했다. 듣던 사람들은 대답 대신 각자 들은 호출부호를 한 번씩 소리 내어 읊었다.",
        "이들은 아직 서로를 다 믿지 않는다. 그래서 회선을 어떻게 다룰지는 누구 한 사람이 정하지 않고, 조건을 모두가 보는 앞에서 적어 두고 정하기로 한다.",
        "하항의 통로는 좁다. 일행은 입구에서 끝내지 못한 중계 임무부터 말하고, 회선을 어떻게 할지는 그 자리에서 벽에 적어 정하기로 했다.",
      ];
    case "P1_END_CONTROLLED_PASSAGE":
      scene[0] = state.stats["route.truth"] === "truth"
        ? "명단을 정리한 덕에 대열은 살았다. 진실은 이미 공개됐지만 중계 임무는 완수하지 못했고, 회선을 잠그거나 우회한 기록도 남지 않았다. 명단 밖에서 기다리던 사람들은 문 바깥에 그대로 남았다. 다음 검문선에도 같은 사정으로 기다리는 사람들이 있을 것이다."
        : "명단을 정리한 덕에 대열은 살았다. 중계 임무는 완수하지 못했고, 회선을 잠그거나 우회한 기록도 남지 않았다. 명단 밖에서 기다리던 사람들은 문 바깥에 그대로 남았다. 다음 검문선에도 같은 사정으로 기다리는 사람들이 있을 것이다.";
      break;
  }
  return scene;
}
const eventById = new Map(Object.values(chapters).flatMap((chapter) => chapter.events).map((event) => [event.event_id, event]));
const titleToEnding = new Map(chapters.CH05.ending_matrix.map((rule) => [rule.title, rule.ending_id]));
function canonicalize(value) {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonicalize(value[key])]));
  }
  return value;
}
const sha = (value) => createHash("sha256").update(JSON.stringify(canonicalize(value))).digest("hex");
const normalizeInventory = (inventory) => [...inventory].sort((left, right) => left.item_id.localeCompare(right.item_id));

const commonTargets = {
  CH01: [],
  CH02: [],
  // 2026-09-15: the garden boss requires ch03_power_stable, which only EV_CH03_BLACKOUT_REPAIR (JS-05) sets.
  // The five plans skipped the blackout on the rail and reached the boss through a chain that ignored the gate.
  CH03: [["JS-05", "EV_CH03_BLACKOUT_REPAIR"]],
  CH04: [],
  CH05: []
};
const nodeRoutes = {
  CH01: ["YD-01", "YD-02", "YD-03", "YD-05"],
  CH02: ["NR-01", "NR-02", "NR-04"],
  CH03: ["JS-01", "JS-02", "JS-05", "JS-06", "JS-07"],
  CH04: ["MJ-01", "MJ-02"],
  CH05: ["PG-01", "PG-02", "PG-03", "PG-06"]
};
const plans = {
  P1_END_MIRROR_WITNESS: {
    choices: {
      EV_CH01_ARCHIVE_DECISION: "ch01_archive_open", EV_CH01_WRITER_RESCUE: "ch01_writer_rescue", EV_CH01_CONTROL_RESTORE: "ch01_control_bypass",
      EV_CH02_BLACKMARKET_LEDGER: "ch02_ledger_take", EV_CH02_BLACKMARKET: "ch02_market_trade", EV_CH02_DRAINAGE_CTRL: "ch02_drainage_bypass",
      EV_CH03_BLACKOUT_REPAIR: "ch03_blackout_fix", EV_CH03_SKYBRIDGE: "ch03_bridge_signal", EV_CH03_BOSS_GARDEN: "ch03_boss_garden_people",
      EV_CH04_COLD_ALLOC: "ch04_cold_record", EV_CH04_SECURITY_BADGES: "ch04_badge_original",
      EV_CH05_LOBBY_CHECKPOINT: "ch05_lobby_bypass", EV_CH05_KIM_ARA: "ch05_ara_first", EV_CH05_ARC_RELAY: "ch05_relay_bypass", EV_CH05_DATA_ACCESS: "ch05_data_broadcast", EV_CH05_BOSS_LINES: "ch05_core_break"
    }
  },
  P1_END_SIGNAL_KEEPERS: {
    choices: {
      EV_CH01_ARCHIVE_DECISION: "ch01_archive_open", EV_CH01_WRITER_RESCUE: "ch01_writer_rescue", EV_CH01_CONTROL_RESTORE: "ch01_control_repair",
      EV_CH02_BLACKMARKET_LEDGER: "ch02_ledger_take", EV_CH02_BLACKMARKET: "ch02_market_trade", EV_CH02_DRAINAGE_CTRL: "ch02_drainage_lock",
      EV_CH03_BLACKOUT_REPAIR: "ch03_blackout_fix", EV_CH03_SKYBRIDGE: "ch03_bridge_signal", EV_CH03_BOSS_GARDEN: "ch03_boss_garden_people",
      EV_CH04_COLD_ALLOC: "ch04_cold_record", EV_CH04_SECURITY_BADGES: "ch04_badge_original",
      EV_CH05_LOBBY_CHECKPOINT: "ch05_lobby_forge", EV_CH05_KIM_ARA: "ch05_ara_first", EV_CH05_ARC_RELAY: "ch05_relay_lock", EV_CH05_DATA_ACCESS: "ch05_data_broadcast", EV_CH05_BOSS_LINES: "ch05_core_preserve"
    }
  },
  P1_END_SMUGGLER_TIDE: {
    choices: {
      EV_CH01_ARCHIVE_DECISION: "ch01_archive_open", EV_CH01_WRITER_RESCUE: "ch01_writer_rescue", EV_CH01_CONTROL_RESTORE: "ch01_control_bypass",
      EV_CH02_BLACKMARKET_LEDGER: "ch02_ledger_take", EV_CH02_BLACKMARKET: "ch02_market_trade", EV_CH02_DRAINAGE_CTRL: "ch02_drainage_bypass",
      EV_CH03_BLACKOUT_REPAIR: "ch03_blackout_bypass", EV_CH03_SKYBRIDGE: "ch03_bridge_signal", EV_CH03_BOSS_GARDEN: "ch03_boss_garden_people",
      EV_CH04_COLD_ALLOC: "ch04_cold_record", EV_CH04_SECURITY_BADGES: "ch04_badge_forge",
      EV_CH05_LOBBY_CHECKPOINT: "ch05_lobby_forge", EV_CH05_KIM_ARA: "ch05_ara_first", EV_CH05_ARC_RELAY: "ch05_relay_bypass", EV_CH05_DATA_ACCESS: "ch05_data_limited", EV_CH05_BOSS_LINES: "ch05_core_preserve"
    }
  },
  P1_END_CONTROLLED_PASSAGE: {
    choices: {
      EV_CH01_ARCHIVE_DECISION: "ch01_archive_open", EV_CH01_WRITER_RESCUE: "ch01_writer_rescue", EV_CH01_CONTROL_RESTORE: "ch01_control_repair",
      EV_CH02_BLACKMARKET_LEDGER: "ch02_ledger_take", EV_CH02_BLACKMARKET: "ch02_market_trade", EV_CH02_DRAINAGE_CTRL: "ch02_drainage_lock",
      EV_CH03_BLACKOUT_REPAIR: "ch03_blackout_fix", EV_CH03_SKYBRIDGE: "ch03_bridge_signal", EV_CH03_BOSS_GARDEN: "ch03_boss_garden_people",
      EV_CH04_COLD_ALLOC: "ch04_cold_record", EV_CH04_SECURITY_BADGES: "ch04_badge_original",
      EV_CH05_LOBBY_CHECKPOINT: "ch05_lobby_forge", EV_CH05_KIM_ARA: "ch05_ara_first", EV_CH05_ARC_RELAY: "ch05_relay_lock", EV_CH05_DATA_ACCESS: "ch05_data_record", EV_CH05_BOSS_LINES: "ch05_core_preserve"
    }
  },
  P1_END_ASHEN_ESCAPE: {
    choices: {
      EV_CH01_ARCHIVE_DECISION: "ch01_archive_skip", EV_CH01_WRITER_RESCUE: "ch01_writer_leave", EV_CH01_CONTROL_RESTORE: "ch01_control_bypass",
      EV_CH02_BLACKMARKET_LEDGER: "ch02_ledger_skip", EV_CH02_BLACKMARKET: "ch02_market_trade", EV_CH02_DRAINAGE_CTRL: "ch02_drainage_bypass",
      // 2026-09-06 variant G: 잿빛 탈출 = route.strain>=7 AND companion dead. ch03_bridge_signal adds +2 strain (5 → 7).
      EV_CH03_BLACKOUT_REPAIR: "ch03_blackout_skip", EV_CH03_SKYBRIDGE: "ch03_bridge_signal", EV_CH03_BOSS_GARDEN: "ch03_boss_garden_people",
      EV_CH04_COLD_ALLOC: "ch04_cold_locals", EV_CH04_SECURITY_BADGES: "ch04_badge_original",
      EV_CH05_LOBBY_CHECKPOINT: "ch05_lobby_bypass", EV_CH05_KIM_ARA: "ch05_ara_wait", EV_CH05_ARC_RELAY: "ch05_relay_bypass", EV_CH05_DATA_ACCESS: "ch05_data_limited", EV_CH05_BOSS_LINES: "ch05_core_preserve"
    }
  }
};
// Preserve the authored control lane when the delayed relay is unavailable.
plans.P1_END_CONTROLLED_PASSAGE.choices.EV_CH04_LINE_DECISION = "ch04_line_on";
plans.P1_END_CONTROLLED_PASSAGE.choices.EV_CH05_COOLING_BREAK = "ch05_cooling_mark";

// Reach the writer before 18 hours; defer the optional bridge wind survey to
// rescue people before 33 hours. Ara-first relay losses remain real failures.
// This is a synthetic DEV test with the existing forced-battle resolution.
const sharedRouteChoices = {
  EV_CH01_LOBBY_SEARCH: "ch01_lobby_corridor",
  EV_CH01_SECURITY_LOCKER: "ch01_locker_writer_skip",
  EV_CH03_BASEMENT_MEET: "ch03_skip_basement",
  EV_CH03_SERVICE_SPIRAL: "ch03_skip_blackout",
  EV_CH03_UPPER_NEGOTIATION: "ch03_skip_upper_supply",
  EV_CH01_LOCKDOWN: "ch01_lockdown_corridor",
  EV_CH02_MARKET_SWEEP: "ch02_market_tents"
};

function choicePenalty(choice, endingId) {
  const body = JSON.stringify(choice.effects ?? []);
  let score = (body.match(/route\.strain/gu)?.length ?? 0) * 10;
  if (endingId !== "P1_END_ASHEN_ESCAPE" && body.includes('"route.compassion","value":"pragmatic"')) score += 30;
  if (endingId === "P1_END_SIGNAL_KEEPERS" && body.includes('"route.control","value":"bypass"')) score += 40;
  return score;
}

async function state(page) {
  return page.evaluate(() => {
    const value = window.__part1Store.getState();
    return {
      screen: value.currentScreenId, chapter: value.currentChapterId, node: value.currentNodeId, event: value.currentEventId,
      completed: value.completedEvents, stats: value.stats, flags: value.flags, failed: value.failedQuestIds,
      inventory: value.inventory, restCount: value.restCount, elapsedHours: value.elapsedHours,
      pendingTravel: value.pendingTravel, chapterEnteredAt: value.chapterEnteredAt,
      deadlineFlags: value.deadlineFlags, questTerminalStates: value.questTerminalStates,
      questResolutionReceipts: value.questResolutionReceipts
    };
  });
}

const deadlineExpectations = [
  { quest: "qt_ch01_writer", chapter: "CH01", event: "EV_CH01_WRITER_RESCUE", hours: 18 },
  { quest: "qt_ch02_scan", chapter: "CH02", event: "EV_CH02_TIDE_SCAN", hours: 18 },
  { quest: "qt_ch02_sluice", chapter: "CH02", event: "EV_CH02_SLUICE_DIAGNOSTIC", hours: 31 },
  // 2026-09-15: with the garden boss gate honoured every plan takes JS-02→JS-05→JS-06 and reaches the skybridge inside
  // the 17h window, so the rescue resolves for all five endings; 잿빛 탈출 still comes from strain>=7 ∧ companion lost.
  { quest: "qt_ch03_rescue", chapter: "CH03", event: "EV_CH03_RESCUE_DETOUR", hours: 33 },
  { quest: "qt_ch04_vendor", chapter: "CH04", event: "EV_CH04_VENDOR_BARTER", hours: 19 },
  // 2026-12-23 (user-approved 14 -> 18): all five plans were rerun at 18h before this row was touched, and the relay still closes in every one of them.
  // They walk the ramp, the lobby, the skywalk and the cooling line before Kim Ara, and the relay scene only opens after her or from one lobby card these plans do not pick;
  // the chapter clock reaches 18h on the way to her. So the row stays expired, `hours` is the new budget, and the close must also have come at or after it (closed_hour).
  { quest: "qt_ch05_relay", chapter: "CH05", event: "EV_CH05_ARC_RELAY", hours: 18, expired: true, absentFlags: ["ch05_relay_locked", "ch05_relay_bypass"] }
];

function deadlineWitnesses(current, endingId) {
  return deadlineExpectations.map((baseRule) => {
    const rule = baseRule;
    const receipt = current.questResolutionReceipts?.[rule.quest] ?? null;
    const terminal = current.questTerminalStates?.[rule.quest] ?? null;
    const enteredAt = current.chapterEnteredAt?.[rule.chapter];
    const relativeHour = receipt && Number.isFinite(enteredAt) ? receipt.elapsedHours - enteredAt : null;
    const closedHour = terminal && Number.isFinite(enteredAt) ? terminal.elapsedHours - enteredAt : null;
    const expected = rule.expired ? "failed" : rule.quest === "qt_ch01_writer" && endingId === "P1_END_ASHEN_ESCAPE" ? "declined" : "successful";
    const pass = rule.expired
      ? current.deadlineFlags?.[rule.quest] === "expired" && current.failed.includes(rule.quest)
        && terminal?.status === "failed" && terminal?.reason === "deadline"
        && closedHour !== null && closedHour >= rule.hours
        && !receipt && !current.completed.includes(rule.event) && (rule.absentFlags ?? []).every((flag) => !current.flags[flag])
      : current.deadlineFlags?.[rule.quest] === "resolved" && !current.failed.includes(rule.quest)
        && receipt?.eventId === rule.event && receipt?.outcome === expected
        && relativeHour !== null && relativeHour >= 0 && relativeHour < rule.hours;
    return { quest_id: rule.quest, expected, budget_hours: rule.hours, relative_receipt_hour: relativeHour, closed_hour: closedHour, receipt, terminal, pass };
  });
}

async function readEndingReceipt(page) {
  return page.evaluate(() => {
    const root = document.querySelector('[data-testid="part1-ending-state-receipt"]');
    if (!root) return null;
    const readRow = (element) => ({
      text: element?.textContent?.trim() ?? "",
      ref_count: Number(element?.getAttribute("data-ref-count") ?? 0),
    });
    return {
      fingerprint: root.getAttribute("data-receipt-fingerprint"),
      source_fingerprint: root.getAttribute("data-source-state-fingerprint"),
      decisive: [...root.querySelectorAll("[data-decisive]")].map(readRow),
      human_cost: readRow(root.querySelector('[data-axis="human-cost"]')),
      surviving_relationship: readRow(root.querySelector('[data-axis="surviving-relationship"]')),
      carry_question: readRow(root.querySelector('[data-axis="carry-question"]')),
    };
  });
}

async function resolveSurface(page, endingId, trace) {
  for (let guard = 0; guard < 80; guard += 1) {
    const current = await state(page);
    trace.push({ elapsed_hours: current.elapsedHours, kind: "surface", screen: current.screen, chapter: current.chapter, node: current.node, event: current.event });
    if (current.screen === "CHAPTER_MAP" || current.screen === "SAFEHOUSE" || current.screen === "RESULT") return current.screen;
    if (current.screen === "FAILURE") throw new Error(`failure:${current.chapter}:${current.event}`);
    if (current.screen === "DEADLINE_CONSEQUENCE") {
      await page.locator("button.primary-action").first().click();
      await page.waitForTimeout(120);
      continue;
    }
    if (current.screen === "BATTLE") {
      await page.evaluate(() => window.__part1EventRunner.finishBattle(true));
      await page.waitForTimeout(120);
      continue;
    }
    if (current.screen !== "EVENT") throw new Error(`unknown_surface:${current.screen}`);
    const event = eventById.get(current.event);
    if (!event) throw new Error(`event_missing:${current.event}`);
    if (String(event.event_type).toLowerCase() === "outcome") {
      const outcomeChoice = event.choices?.[0];
      if (!outcomeChoice) throw new Error(`outcome_choice_missing:${event.event_id}`);
      await page.evaluate((choice) => window.__part1EventRunner.selectChoice(choice), outcomeChoice);
      await page.waitForTimeout(120);
      continue;
    }
    const enabled = await page.evaluate((choices) => choices.map((choice) => window.__part1EventRunner.canSelectChoice(choice)), event.choices);
    const plannedId = plans[endingId].choices[event.event_id] ?? sharedRouteChoices[event.event_id];
    let index = plannedId ? event.choices.findIndex((choice) => choice.choice_id === plannedId) : -1;
    if (index >= 0 && !enabled[index]) throw new Error(`planned_choice_locked:${event.event_id}:${plannedId}`);
    if (index < 0) {
      const candidates = [];
      for (let i = 0; i < event.choices.length; i += 1) if (enabled[i]) candidates.push(i);
      if (candidates.length === 0) throw new Error(`no_enabled_choice:${event.event_id}`);
      index = candidates.sort((left, right) => choicePenalty(event.choices[left], endingId) - choicePenalty(event.choices[right], endingId))[0];
    }
    trace.push({ elapsed_hours: current.elapsedHours, kind: "choice", event_id: event.event_id, choice_id: event.choices[index].choice_id, planned: Boolean(plannedId) });
    await page.evaluate((choice) => window.__part1EventRunner.selectChoice(choice), event.choices[index]);
    await page.waitForTimeout(120);
  }
  throw new Error("surface_guard_exhausted");
}

async function enterNode(page, nodeId, endingId, trace) {
  await page.evaluate((target) => window.__part1EventRunner.enterNode(target), nodeId);
  await page.waitForTimeout(100);
  return resolveSurface(page, endingId, trace);
}

function findNodeRoute(chapterId, fromNodeId, targetNodeId, blockedEdges) {
  const chapter = chapters[chapterId];
  const queue = [[fromNodeId]];
  const visited = new Set([fromNodeId]);
  while (queue.length > 0) {
    const route = queue.shift();
    const currentNodeId = route.at(-1);
    if (currentNodeId === targetNodeId) return route;
    const node = chapter.nodes.find((entry) => entry.node_id === currentNodeId);
    const connections = [...(node?.connections ?? [])].sort((left, right) => Number((left.requires?.length ?? 0) > 0) - Number((right.requires?.length ?? 0) > 0));
    for (const connection of connections) {
      const edgeKey = `${currentNodeId}->${connection.to}`;
      if (blockedEdges.has(edgeKey) || visited.has(connection.to)) continue;
      visited.add(connection.to);
      queue.push([...route, connection.to]);
    }
  }
  return null;
}

async function navigateToNode(page, requestedNodeId, endingId, trace, { preferRequested = false } = {}) {
  const blockedEdges = new Set();
  let enteredRequestedNode = false;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const current = await state(page);
    if (current.screen === "RESULT") return current.screen;
    if (current.screen === "SAFEHOUSE") {
      await page.getByRole("button", { name: "지도로 나가기", exact: true }).click();
      await page.waitForTimeout(100);
      continue;
    }
    if (current.screen !== "CHAPTER_MAP" && current.screen !== "BRIEFING") {
      await resolveSurface(page, endingId, trace);
      continue;
    }

    if (endingId !== "P1_END_ASHEN_ESCAPE" && current.chapter === "CH03" && current.pendingTravel?.eventId === "EV_CH03_SKYBRIDGE_WIND") {
      await page.getByTestId("defer-optional-travel").click();
      trace.push({ kind: "ui-defer-optional-travel", event_id: current.pendingTravel.eventId, elapsed_hours: current.elapsedHours });
      await enterNode(page, "JS-07", endingId, trace);
      continue;
    }
    const pendingTarget = current.pendingTravel?.chapterId === current.chapter ? current.pendingTravel.targetNodeId : null;
    // 2026-09-15 (WI-156/157): an explicit target (ensureTarget) wins over a side rail, and a plain route step
    // ends once its node has been entered instead of riding the rail past the next planned node. A pending
    // target used to carry the walk past JS-05 (blackout repair) and the garden boss then opened through a
    // chain that ignored its condition; with the gate honoured the run must actually visit the node it planned.
    if (current.node === requestedNodeId && enteredRequestedNode) return current.screen;
    const targetNodeId = preferRequested ? (requestedNodeId ?? pendingTarget) : (pendingTarget ?? requestedNodeId);
    if (current.node === targetNodeId) {
      await enterNode(page, targetNodeId, endingId, trace);
      if (targetNodeId === requestedNodeId) enteredRequestedNode = true;
      continue;
    }

    const chapter = chapters[current.chapter];
    if (!chapter) throw new Error(`navigation_chapter_missing:${current.chapter}`);
    if (!current.node) {
      await enterNode(page, chapter.entry_node_id, endingId, trace);
      if (chapter.entry_node_id === requestedNodeId) enteredRequestedNode = true;
      continue;
    }
    const route = findNodeRoute(current.chapter, current.node, targetNodeId, blockedEdges);
    if (!route || route.length < 2) throw new Error(`navigation_route_missing:${current.chapter}:${current.node}->${targetNodeId}`);
    const nextNodeId = route[1];
    const beforeNodeId = current.node;
    await enterNode(page, nextNodeId, endingId, trace);
    const after = await state(page);
    if (after.node === beforeNodeId) {
      blockedEdges.add(`${beforeNodeId}->${nextNodeId}`);
      trace.push({ kind: "blocked-edge", chapter: current.chapter, from: beforeNodeId, to: nextNodeId });
    } else if (nextNodeId === requestedNodeId) {
      enteredRequestedNode = true;
    }
  }
  throw new Error(`navigation_guard_exhausted:${requestedNodeId}`);
}

async function ensureTarget(page, nodeId, eventId, endingId, trace) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const before = await state(page);
    if (before.completed.includes(eventId)) return;
    let surface = before.screen;
    if (surface === "SAFEHOUSE") {
      const event = eventById.get(eventId);
      const button = page.getByRole("button", { name: event.title, exact: true });
      if (await button.count()) {
        await button.click();
        await page.waitForTimeout(100);
        surface = await resolveSurface(page, endingId, trace);
      } else {
        await page.getByRole("button", { name: "지도로 나가기", exact: true }).click();
        surface = "CHAPTER_MAP";
      }
    }
    if (surface === "CHAPTER_MAP") await navigateToNode(page, nodeId, endingId, trace, { preferRequested: true });
    const after = await state(page);
    if (after.completed.includes(eventId)) return;
    if (after.screen === "SAFEHOUSE") continue;
  }
  const finalState = await state(page);
  throw new Error(`target_not_completed:${eventId}:${JSON.stringify({ screen: finalState.screen, node: finalState.node, event: finalState.event, completed: finalState.completed.slice(-20), trace: trace.slice(-20) })}`);
}

async function finishChapter(page, chapterId, endingId, trace) {
  const exitNode = chapters[chapterId].exit_node_ids[0];
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const current = await state(page);
    if (current.screen === "RESULT") return;
    if (current.screen === "SAFEHOUSE") await page.getByRole("button", { name: "지도로 나가기", exact: true }).click();
    await navigateToNode(page, exitNode, endingId, trace);
  }
  throw new Error(`chapter_result_not_reached:${chapterId}`);
}

async function captureEndingFailure(page, endingId, trace, error) {
  const report = { schema: "donggrol.p1_ending_failure_artifacts.v1", ending_id: endingId, original_error: String(error), original_stack: error?.stack ?? null, artifacts: {}, artifact_errors: [] };
  let directory;
  try {
    if (!Object.hasOwn(plans, endingId)) throw new Error("failure_artifact_ending_boundary");
    directory = path.resolve(rootOutDir, endingId, "failure-" + randomUUID());
    if (path.dirname(path.dirname(directory)) !== path.resolve(rootOutDir)) throw new Error("failure_artifact_output_boundary");
    await fs.mkdir(path.dirname(directory), { recursive: true });
    await fs.mkdir(directory, { recursive: false });
    report.directory = directory;
  } catch (captureError) {
    report.artifact_errors.push({ artifact: "directory", error: String(captureError) });
    console.error(JSON.stringify(report));
    return report;
  }
  async function capture(name, produce) {
    try {
      const bytes = await produce();
      const target = path.join(directory, name);
      await fs.writeFile(target, bytes, { flag: "wx" });
      report.artifacts[name] = { path: target, sha256: createHash("sha256").update(bytes).digest("hex") };
    } catch (captureError) {
      report.artifact_errors.push({ artifact: name, error: String(captureError) });
    }
  }
  await capture("trace.json", async () => JSON.stringify(trace, null, 2) + "\n");
  await capture("state.json", async () => {
    const snapshot = page ? await page.evaluate(() => {
      const store = window.__part1Store?.getState?.();
      return { page_available: true, url: location.href, title: document.title, store_available: Boolean(store), store: store ? JSON.parse(JSON.stringify(store)) : null };
    }) : { page_available: false, store_available: false, store: null };
    return JSON.stringify(snapshot, null, 2) + "\n";
  });
  await capture("screenshot.png", async () => {
    if (!page) throw new Error("failure_screenshot_page_unavailable");
    return page.screenshot({ fullPage: true, timeout: 5000 });
  });
  try {
    const manifest = path.join(directory, "failure.json");
    await fs.writeFile(manifest, JSON.stringify(report, null, 2) + "\n", { flag: "wx" });
    report.manifest_path = manifest;
  } catch (captureError) {
    report.artifact_errors.push({ artifact: "failure.json", error: String(captureError) });
  }
  console.error(JSON.stringify(report));
  return report;
}

async function reportEndingFailure(page, endingId, trace, error) {
  try { return await captureEndingFailure(page, endingId, trace, error); }
  catch (captureError) {
    console.error(JSON.stringify({ schema: "donggrol.p1_ending_failure_artifacts.v1", ending_id: endingId, original_error: String(error), artifact_errors: [{ artifact: "capture", error: String(captureError) }] }));
  }
}

async function runEnding(browser, endingId, expectedDiscoveryCount, verifyNewGameReset) {
  let page = null, originalFailure = null;
  let threw = false;
  const trace = [];
  try {
  page = await browser.newPage();
  await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.evaluate(() => localStorage.removeItem("donggri-part1-survival-save-v1"));
  await page.reload({ waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForFunction(() => Boolean(window.__part1Store && window.__part1EventRunner), null, { timeout: 60000 });
  await page.getByRole("button", { name: "기록 재생", exact: true }).click();
  await page.getByRole("button", { name: "건너뛰기", exact: true }).click();
  await page.getByRole("button", { name: "여의도 기록선에 진입", exact: true }).click();
  await page.waitForTimeout(500);
  for (const chapterId of chapterIds) {
    await page.evaluate((id) => window.__part1EventRunner.enterChapter(id), chapterId);
    await page.waitForTimeout(120);
    const targets = commonTargets[chapterId];
    let targetIndex = 0;
    for (const nodeId of nodeRoutes[chapterId]) {
      const matching = [];
      while (targetIndex < targets.length && targets[targetIndex][0] === nodeId) {
        matching.push(targets[targetIndex]);
        targetIndex += 1;
      }
      if (matching.length === 0) {
        const current = await state(page);
        if (current.screen === "SAFEHOUSE") await page.getByRole("button", { name: "지도로 나가기", exact: true }).click();
        if ((await state(page)).screen === "CHAPTER_MAP" || (await state(page)).screen === "BRIEFING") await navigateToNode(page, nodeId, endingId, trace);
      } else {
        for (const [, eventId] of matching) await ensureTarget(page, nodeId, eventId, endingId, trace);
      }
    }
    await finishChapter(page, chapterId, endingId, trace);
    if (chapterId !== "CH05") await page.evaluate(() => window.__part1EventRunner.nextChapter());
  }
  await page.waitForTimeout(300);
  const finalBefore = await state(page);
  const title = (await page.locator("h1").first().textContent())?.trim();
  const actualEndingId = titleToEnding.get(title) ?? null;
  const authoredRule = chapters.CH05.ending_matrix.find((rule) => rule.ending_id === endingId);
  if (!authoredRule?.closing_scene) throw new Error(`closing_scene_missing:${endingId}`);
  const authoredConditionChecks = await page.evaluate((conditions) => conditions.map((condition) => ({
    condition, pass: window.__part1EventRunner.canSelectChoice({ conditions: [condition], effects: [] })
  })), authoredRule.conditions);
  const finalDeadlineWitnesses = deadlineWitnesses(finalBefore, endingId);
  const authoredClosingScene = [authoredRule.closing_scene.human_cost, ...authoredRule.closing_scene.surviving_relationship, authoredRule.closing_scene.carry_question];
  const closingSceneLocator = page.locator('[data-testid="part1-ending-closing-scene"] > div > p');
  await closingSceneLocator.first().waitFor({ state: "visible", timeout: 5000 });
  const visibleClosingScene = (await closingSceneLocator.allTextContents()).map((line) => line.trim());
  const expectedClosingScene = expectedScene(endingId, authoredClosingScene, finalBefore);
  const visibleEndingReceipt = await readEndingReceipt(page);
  if (!visibleEndingReceipt) throw new Error(`ending_receipt_missing:${endingId}`);
  await page.waitForFunction((count) => Number(document.querySelector('[data-testid="part1-replay-discovery-archive"]')?.getAttribute("data-discovered-count")) === count, expectedDiscoveryCount, { timeout: 5000 });
  const step15Surface = await page.evaluate(() => {
    const coda = document.querySelector('[data-testid="part1-ending-coda"]');
    const codaVisual = coda?.querySelector('[data-testid="part1-ending-coda-visual"]');
    const snapshots = document.querySelector('[data-testid="part1-ending-result-snapshots"]');
    const archive = document.querySelector('[data-testid="part1-replay-discovery-archive"]');
    const audit = document.querySelector('[data-testid="part1-ending-state-receipt"] details');
    return {
      coda_ending_id: coda?.getAttribute("data-ending-id") ?? null,
      coda_duration_seconds: Number(coda?.getAttribute("data-duration-seconds") ?? 0),
      visual_slot: coda?.getAttribute("data-visual-slot") ?? null,
      audio_slot: coda?.getAttribute("data-audio-slot") ?? null,
      slot_state: coda?.getAttribute("data-slot-state") ?? null,
      visual_loaded: codaVisual instanceof HTMLImageElement && codaVisual.complete && codaVisual.naturalWidth > 0,
      visual_src: codaVisual instanceof HTMLImageElement ? codaVisual.currentSrc || codaVisual.src : null,
      named_reaction_present: Boolean(coda?.querySelector('[data-testid="part1-ending-named-reaction"]')?.textContent?.trim()),
      snapshot_count: Number(snapshots?.getAttribute("data-snapshot-count") ?? 0),
      rendered_snapshots: snapshots?.querySelectorAll("[data-ending-snapshot]").length ?? 0,
      causal_audit_collapsed: audit instanceof HTMLDetailsElement && !audit.open,
      spoiler_safe: archive?.getAttribute("data-spoiler-safe") === "true",
      hint_level: Number(archive?.getAttribute("data-hint-level") ?? 0),
    };
  });
  const expectedHintLevel = Math.min(3, expectedDiscoveryCount);
  const step15Pass = step15Surface.coda_ending_id === endingId
    && step15Surface.coda_duration_seconds >= 45
    && step15Surface.coda_duration_seconds <= 75
    && String(step15Surface.visual_slot).startsWith("ending_p1_")
    && String(step15Surface.audio_slot).startsWith("ending_coda_p1_")
    && step15Surface.slot_state === "selected-local-visual-audio-bound"
    && step15Surface.visual_loaded
    && String(step15Surface.visual_src).includes(`${step15Surface.visual_slot}_step16_v01.webp`)
    && step15Surface.named_reaction_present
    && step15Surface.snapshot_count === 3
    && step15Surface.rendered_snapshots === 3
    && step15Surface.causal_audit_collapsed
    && step15Surface.spoiler_safe
    && step15Surface.hint_level === expectedHintLevel;
  const replayArchive = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "[]"), replayStorageKey);
  const discoveredIds = replayArchive.map((entry) => entry.endingId);
  const spoilerKeys = replayArchive.flatMap((entry) => Object.keys(entry)).filter((key) => /condition|require|priority/iu.test(key));
  const signatureProjection = {
    screen: finalBefore.screen, chapter: finalBefore.chapter, stats: finalBefore.stats, flags: finalBefore.flags,
    completed: [...finalBefore.completed].sort(), failed: [...finalBefore.failed].sort(), inventory: normalizeInventory(finalBefore.inventory)
  };
  const beforeSha = sha(signatureProjection);
  await page.reload({ waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForFunction(() => Boolean(window.__part1Store), null, { timeout: 60000 });
  const hydratedClosingSceneLocator = page.locator('[data-testid="part1-ending-closing-scene"] > div > p');
  await hydratedClosingSceneLocator.first().waitFor({ state: "visible", timeout: 5000 });
  const hydratedClosingScene = (await hydratedClosingSceneLocator.allTextContents()).map((line) => line.trim());
  const hydratedEndingReceipt = await readEndingReceipt(page);
  if (!hydratedEndingReceipt) throw new Error(`hydrated_ending_receipt_missing:${endingId}`);
  const finalAfter = await state(page);
  const afterProjection = {
    screen: finalAfter.screen, chapter: finalAfter.chapter, stats: finalAfter.stats, flags: finalAfter.flags,
    completed: [...finalAfter.completed].sort(), failed: [...finalAfter.failed].sort(), inventory: normalizeInventory(finalAfter.inventory)
  };
  const result = {
    verification_kind: "synthetic_dev_dispatch_with_forced_battle_wins",
    forced_battle_wins: trace.filter((entry) => entry.kind === "surface" && entry.screen === "BATTLE").length,
    authored_condition_checks: authoredConditionChecks,
    authored_conditions_match: authoredConditionChecks.every((row) => row.pass),
    deadline_witnesses: finalDeadlineWitnesses,
    deadline_witnesses_pass: finalDeadlineWitnesses.every((row) => row.pass),
    expected_ending_id: endingId,
    actual_ending_id: actualEndingId,
    title,
    expected_closing_scene: expectedClosingScene,
    visible_closing_scene: visibleClosingScene,
    hydrated_closing_scene: hydratedClosingScene,
    closing_scene_visible_exact: JSON.stringify(visibleClosingScene) === JSON.stringify(expectedClosingScene),
    closing_scene_hydrate_exact: JSON.stringify(hydratedClosingScene) === JSON.stringify(expectedClosingScene),
    ending_receipt_before: visibleEndingReceipt,
    ending_receipt_after: hydratedEndingReceipt,
    ending_receipt_sha256_before: sha(visibleEndingReceipt),
    ending_receipt_sha256_after: sha(hydratedEndingReceipt),
    ending_receipt_hydrate_exact: sha(visibleEndingReceipt) === sha(hydratedEndingReceipt),
    ending_receipt_decisive_count: visibleEndingReceipt.decisive.length,
    ending_receipt_all_rows_referenced: [...visibleEndingReceipt.decisive, visibleEndingReceipt.human_cost, visibleEndingReceipt.surviving_relationship, visibleEndingReceipt.carry_question].every((row) => row.ref_count > 0),
    replay_archive_discovered_ids: discoveredIds,
    replay_archive_spoiler_keys: spoilerKeys,
    replay_archive_expected_count: expectedDiscoveryCount,
    step15_surface: step15Surface,
    step15_surface_pass: step15Pass,
    no_direct_trigger_event: true,
    no_direct_complete_chapter: true,
    trace_steps: trace.length,
    planned_choice_witnesses: trace.filter((entry) => entry.kind === "choice" && entry.planned).length,
    before_signature: beforeSha,
    after_signature: sha(afterProjection),
    ending_state_before: {
      truth: finalBefore.stats?.["route.truth"],
      compassion: finalBefore.stats?.["route.compassion"],
      control: finalBefore.stats?.["route.control"],
      underworld: finalBefore.stats?.["route.underworld"],
      strain: finalBefore.stats?.["route.strain"],
      evidence_bundle_complete: finalBefore.flags?.part1_evidence_bundle_complete,
      hidden_evidence_ch05: finalBefore.flags?.part1_hidden_evidence_ch05,
      kim_ara_alive: finalBefore.flags?.ch05_kim_ara_alive
    },
    signature_projection_before: signatureProjection,
    signature_projection_after: afterProjection,
    hydrate_equal: beforeSha === sha(afterProjection),
    pass: authoredConditionChecks.every((row) => row.pass) && finalDeadlineWitnesses.every((row) => row.pass) && actualEndingId === endingId && finalBefore.screen === "RESULT" && beforeSha === sha(afterProjection) && JSON.stringify(visibleClosingScene) === JSON.stringify(expectedClosingScene) && JSON.stringify(hydratedClosingScene) === JSON.stringify(expectedClosingScene) && visibleEndingReceipt.decisive.length === 3 && [...visibleEndingReceipt.decisive, visibleEndingReceipt.human_cost, visibleEndingReceipt.surviving_relationship, visibleEndingReceipt.carry_question].every((row) => row.ref_count > 0) && sha(visibleEndingReceipt) === sha(hydratedEndingReceipt) && discoveredIds.length === expectedDiscoveryCount && discoveredIds.includes(endingId) && spoilerKeys.length === 0 && step15Pass
  };
  if (verifyNewGameReset) {
    const expectedAudioPreference = JSON.stringify({ bgm: 0.35, sfx: 0.55, voice: 0.75 });
    await page.evaluate((value) => localStorage.setItem("part1-audio-mix-v1", value), expectedAudioPreference);
    await page.getByTestId("part1-new-game-from-ending").click();
    // r102: the new game from an ending takes a second, explicit confirmation.
    await page.getByTestId("part1-new-game-confirm").click();
    await page.waitForFunction(() => window.__part1Store.getState().currentScreenId === "PROLOGUE");
    const reset = await page.evaluate((input) => {
      const [key, expectedAudioPreference] = input;
      const current = window.__part1Store.getState();
      return {
        chapter: current.currentChapterId, screen: current.currentScreenId, completed: current.completedEvents.length, flags: Object.keys(current.flags).length, inventory: current.inventory.length, failed: current.failedQuestIds.length, missed: current.missedQuestIds.length, terminal: Object.keys(current.questTerminalStates).length, archive: JSON.parse(localStorage.getItem(key) ?? "[]").length, audio_preserved: localStorage.getItem("part1-audio-mix-v1") === expectedAudioPreference,
      };
    }, [replayStorageKey, expectedAudioPreference]);
    result.new_game_reset = reset;
    result.new_game_reset_pass = reset.chapter === "CH01" && reset.screen === "PROLOGUE" && reset.completed === 0 && reset.flags === 0 && reset.inventory === 0 && reset.failed === 0 && reset.missed === 0 && reset.terminal === 0 && reset.archive === expectedDiscoveryCount && reset.audio_preserved;
    result.pass = result.pass && result.new_game_reset_pass;
  }
  if (!result.pass) await reportEndingFailure(page, endingId, trace, new Error(`ending_assertions_failed:${endingId}`));
  await fs.mkdir(path.join(rootOutDir, endingId), { recursive: true });
  await fs.writeFile(path.join(rootOutDir, endingId, "result.json"), `${JSON.stringify({ ...result, trace }, null, 2)}\n`, "utf8");
  const { signature_projection_before: _before, signature_projection_after: _after, ...summary } = result;
  return summary;
  } catch (error) {
    threw = true; originalFailure = error;
    await reportEndingFailure(page, endingId, trace, error);
    throw error;
  } finally {
    if (page) {
      try { await page.close(); }
      catch (closeError) {
        if (!threw) throw closeError;
        console.error(JSON.stringify({ schema: "donggrol.p1_ending_failure_artifacts.v1", ending_id: endingId, original_error: String(originalFailure), artifact_errors: [{ artifact: "page.close", error: String(closeError) }] }));
      }
    }
  }
}

const selected = replayPair ? ["P1_END_MIRROR_WITNESS", "P1_END_SIGNAL_KEEPERS"] : Object.keys(plans).filter((endingId) => !onlyEnding || endingId === onlyEnding);
if (selected.length === 0) throw new Error(`unknown_ending:${onlyEnding}`);
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
const results = [];
try {
  const setup = await context.newPage();
  await setup.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 60000 });
  await setup.evaluate((key) => localStorage.removeItem(key), replayStorageKey);
  await setup.close();
  for (let index = 0; index < selected.length; index += 1) results.push(await runEnding(context, selected[index], index + 1, replayPair && index === 0));
} finally {
  await context.close();
  await browser.close();
}
const report = { schema: replayPair ? "donggrol.p1_replay_discovery_browser.v1" : "donggrol.p1_five_ending_dispatch_browser.v1", base_url: baseUrl, replay_pair: replayPair, results, pass: results.every((result) => result.pass) };
console.log(JSON.stringify(report, null, 2));
if (!report.pass) process.exitCode = 1;
