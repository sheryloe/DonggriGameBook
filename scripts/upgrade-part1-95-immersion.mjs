import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const chapterDir = path.join(root, "private", "content", "data", "chapters");
const outDir = path.join(root, "docs", "ops");
const chapterFiles = ["ch01.json", "ch02.json", "ch03.json", "ch04.json", "ch05.json"];

const chapterTone = {
  CH01: {
    place: "폐방송동",
    route: "끊긴 주파수 복도",
    routeAcc: "끊긴 주파수 복도를",
    lowRoute: "재 묻은 케이블 아래",
    signal: "스피커 잡음",
    object: "녹슨 송출 장비",
    objectAcc: "녹슨 송출 장비를",
    witness: "윤해인",
    threat: "편집괴의 끊긴 목소리",
    gain: "주파수 단서",
    cost: "재 묻은 호흡",
    risk: "방송실 잡음",
  },
  CH02: {
    place: "샛강 시장",
    route: "물에 잠긴 천막 사이",
    routeAcc: "물에 잠긴 천막 사이를",
    lowRoute: "배수로 가장자리",
    signal: "물방울 박자",
    object: "젖은 상인 장부",
    objectAcc: "젖은 상인 장부를",
    witness: "정노아",
    threat: "청음낭의 물속 울림",
    gain: "시장 표식",
    cost: "젖은 신발",
    risk: "수로 반향",
  },
  CH03: {
    place: "잠실 유리정원",
    route: "깨진 쇼윈도 뒤편",
    routeAcc: "깨진 쇼윈도 뒤편을",
    lowRoute: "반사광이 죽은 계단",
    signal: "유리 위의 떨림",
    object: "분양관 전력반",
    objectAcc: "분양관 전력반을",
    witness: "안보경",
    threat: "유리정원의 반사 감염체",
    gain: "상층 진입 각도",
    cost: "흩어진 반사광",
    risk: "반사 시야",
  },
  CH04: {
    place: "문정 물류센터",
    route: "멈춘 컨베이어 옆",
    routeAcc: "멈춘 컨베이어 옆을",
    lowRoute: "팔레트 그림자 아래",
    signal: "레일의 잔진동",
    object: "차가운 송장 묶음",
    objectAcc: "차가운 송장 묶음을",
    witness: "한소명",
    threat: "피커의 집게 소리",
    gain: "물류 동선",
    cost: "굳은 손목",
    risk: "컨베이어 반응",
  },
  CH05: {
    place: "판교 미러센터",
    route: "냉각 라인 사이",
    routeAcc: "냉각 라인 사이를",
    lowRoute: "서버 랙 아래 어둠",
    signal: "미러 회선의 감시음",
    object: "아크-P 인증 로그",
    objectAcc: "아크-P 인증 로그를",
    witness: "김아라",
    threat: "미러 회선의 시선",
    gain: "공개 증거",
    cost: "낮아진 체온",
    risk: "서버실 감시선",
  },
};

const intentMeta = {
  hide: { tags: ["숨기", "거리 확보"], gain: "숨을 곳", cost: "늦어진 발걸음", risk: "시야 밖의 기척" },
  observe: { tags: ["관찰", "판단"], gain: "위협의 박자", cost: "흘러간 시간", risk: "놓친 뒷길" },
  bypass: { tags: ["우회", "거리 확보"], gain: "좁은 탈출선", cost: "늘어난 이동 시간", risk: "길 잃음" },
  decoy: { tags: ["미끼", "교란"], gain: "흩어진 시선", cost: "버린 물자", risk: "커진 반향" },
  barrier: { tags: ["봉쇄", "버티기"], gain: "닫힌 문 하나", cost: "무거워진 팔", risk: "갇힌 동선" },
  bargain: { tags: ["협상", "신뢰"], gain: "빌린 통로", cost: "남은 빚", risk: "흔들린 약속" },
  rescue: { tags: ["구조", "신뢰"], gain: "살아 있는 이름", cost: "느려진 대열", risk: "따라붙은 그림자" },
  abandon: { tags: ["포기", "절단"], gain: "가벼워진 짐", cost: "남겨진 목소리", risk: "깊어진 죄책감" },
  force: { tags: ["강행", "노출"], gain: "빠른 돌파", cost: "커진 발소리", risk: "정면 노출" },
  search: { tags: ["수색", "단서"], gain: "손에 잡힌 증거", cost: "남은 흔적", risk: "지체된 이동" },
};

const intentTemplates = {
  hide: [
    (t, e) => `${t.lowRoute}로 몸을 낮춘다`,
    (t, e) => `${e.shortTitle}의 어둠에 숨을 붙인다`,
    (t, e) => `${t.signal}이 지나갈 때까지 멈춘다`,
  ],
  observe: [
    (t, e) => `${t.signal} 간격을 세어 본다`,
    (t, e) => `${e.shortTitle} 가장자리에서 움직임을 읽는다`,
    (t, e) => `${t.threat}이 고개 돌리는 순간을 기다린다`,
    (t, e) => `${t.route}의 멈춘 박자를 먼저 듣는다`,
    (t, e) => `${e.shortTitle} 너머의 빈틈을 눈으로 묶는다`,
  ],
  bypass: [
    (t, e) => `${t.route}로 발자국을 접는다`,
    (t, e) => `${e.shortTitle}을 비켜 낮은 길로 빠진다`,
    (t, e) => `${t.lowRoute}를 따라 돌아간다`,
  ],
  decoy: [
    (t, e) => `${t.objectAcc} 미끼로 밀어 보낸다`,
    (t, e) => `${t.signal} 쪽으로 작은 소리를 던진다`,
    (t, e) => `${e.shortTitle} 반대편에 흔적을 남긴다`,
  ],
  barrier: [
    (t, e) => `${e.shortTitle} 문턱을 걸어 잠근다`,
    (t, e) => `${t.objectAcc} 밀어 통로를 막는다`,
    (t, e) => `${t.route} 뒤에 임시 벽을 세운다`,
  ],
  bargain: [
    (t, e) => `${t.witness}의 이름으로 조건을 낮춘다`,
    (t, e) => `${e.shortTitle} 앞에서 표식을 먼저 내민다`,
    (t, e) => `목소리를 낮춰 빚의 값을 묻는다`,
  ],
  rescue: [
    (t, e) => `${t.witness} 쪽으로 먼저 손을 뻗는다`,
    (t, e) => `넘어진 사람을 대열 안으로 끌어들인다`,
    (t, e) => `${e.shortTitle}에 남은 이름을 부른다`,
  ],
  abandon: [
    (t, e) => `${t.object}만 품고 뒤를 끊는다`,
    (t, e) => `${e.shortTitle}의 마지막 목소리를 놓는다`,
    (t, e) => `돌아보지 않고 젖은 표식을 지운다`,
  ],
  force: [
    (t, e) => `${t.threat}보다 먼저 정면을 지난다`,
    (t, e) => `${e.shortTitle}의 좁은 틈을 어깨로 연다`,
    (t, e) => `${t.routeAcc} 멈추지 않고 가른다`,
  ],
  search: [
    (t, e) => `${t.objectAcc} 품 안쪽에 접는다`,
    (t, e) => `${e.shortTitle} 아래 남은 기록을 접어 넣는다`,
    (t, e) => `${t.place}의 표식을 손끝으로 확인한다`,
    (t, e) => `${t.lowRoute}에 남은 물자를 조용히 건진다`,
    (t, e) => `${t.signal}이 끊긴 사이 서랍을 연다`,
  ],
};

const previewTemplates = {
  hide: [
    (t) => `바닥에 무릎을 대고 숨을 눌러 둔다. ${t.threat}은 지나가지만, 등 뒤의 시간은 조금 더 얇아진다.`,
    (t) => `${t.signal}이 한 번 끊기는 틈에 몸을 붙인다. 살아남을 여지는 생기지만, 손에 닿던 단서는 멀어진다.`,
  ],
  observe: [
    (t) => `움직이기 전에 ${t.signal} 박자를 듣는다. 길은 늦게 열리지만, 다음 발을 어디에 둘지 선명해진다.`,
    (t) => `${t.threat}이 비는 순간을 기다린다. 얻는 것은 확신이고, 잃는 것은 남은 온기다.`,
    (t) => `${t.route}의 멈춤을 눈으로 붙잡는다. 한 박자 늦게 움직이는 대신, 헛발을 줄인다.`,
  ],
  bypass: [
    (t) => `${t.lowRoute}로 몸을 접어 빠진다. 목적지는 돌아가지만, 정면의 기척은 잠시 등을 잃는다.`,
    (t) => `밝은 길을 포기하고 낮은 선을 잡는다. 발걸음은 느려져도 ${t.risk}은 한 박자 늦게 따라온다.`,
  ],
  decoy: [
    (t) => `${t.object}가 먼저 소리를 낸다. 시선은 흔들리지만, 버린 물건의 빈자리가 손목을 가볍게 만든다.`,
    (t) => `작은 소리를 다른 쪽으로 굴린다. ${t.threat}은 고개를 돌리고, 네 위치도 조금 더 크게 번진다.`,
  ],
  barrier: [
    (t) => `문과 짐을 밀어 틈을 막는다. 몇 초는 벌 수 있지만, 닫힌 길 안쪽의 공기도 같이 탁해진다.`,
    (t) => `${t.object}가 바닥을 긁으며 통로를 가린다. 뒤는 늦춰지고, 앞은 더 좁아진다.`,
  ],
  bargain: [
    (t) => `무기를 보이기 전에 표식을 꺼낸다. 길은 살 수 있지만, 이 약속은 다음 밤까지 따라온다.`,
    (t) => `상대가 원하는 값을 듣는다. 싸움은 피하지만, 네 쪽에서 먼저 내어 줄 이름이 생긴다.`,
  ],
  rescue: [
    (t) => `손을 뻗는 순간 대열이 무거워진다. 그래도 기록에 남길 이름 하나가 어둠 밖으로 나온다.`,
    (t) => `쓰러진 호흡을 네 박자에 맞춘다. 물자는 줄어도, 다음 문 앞에서 혼자가 아니게 된다.`,
  ],
  abandon: [
    (t) => `남길 것을 정하고 손을 뗀다. 발은 빨라지지만, 뒤에서 끊긴 목소리가 오래 따라붙는다.`,
    (t) => `짐을 덜어 길을 산다. 지금은 가벼워져도, 다음 선택의 대가는 더 선명해진다.`,
  ],
  force: [
    (t) => `망설임을 버리고 정면을 찢는다. 빠르게 지나갈 수 있지만, ${t.risk}이 네 위치를 먼저 배운다.`,
    (t) => `어깨로 틈을 벌려 몸을 밀어 넣는다. 길은 열리고, 그 소리도 같이 열린다.`,
  ],
  search: [
    (t) => `손끝에 걸린 기록을 품에 넣는다. 단서는 남지만, 머문 자리에 네 온기도 남는다.`,
    (t) => `${t.object} 사이를 더듬는다. 얻는 것은 작아도, 나중에 닫힐 문 하나를 미리 붙잡는다.`,
    (t) => `${t.signal}이 끊긴 사이 손을 뻗는다. 손에 쥔 것은 작지만, 다음 문 앞의 망설임이 줄어든다.`,
  ],
};

const intentCounters = new Map();

function eventContext(event) {
  const shortTitle = String(event.title ?? "현장").replace(/\s+/g, " ").trim();
  return { shortTitle };
}

function hasEffect(choice, op) {
  return (choice.effects ?? []).some((effect) => effect.op === op);
}

function effectTargets(choice) {
  return (choice.effects ?? []).map((effect) => `${effect.op}:${effect.target}:${effect.value ?? ""}`).join(" ");
}

function classifyIntent(event, choice, index) {
  const type = String(event.event_type ?? "").toLowerCase();
  const effects = effectTargets(choice);
  const id = String(choice.choice_id ?? "").toLowerCase();
  const next = String(choice.next_event_id ?? "");

  if (/rescue|compassion|alive|trust.*[1-9]/u.test(effects) || /rescue|ara|save/u.test(id)) return "rescue";
  if (/delayed|false|strain|pragmatic/u.test(effects) || /skip|leave|break/u.test(id)) return "abandon";
  if (/barter|bargain|trust|rep\.|reputation/u.test(effects) || type === "dialogue") return index % 3 === 0 ? "bargain" : index % 3 === 1 ? "observe" : "rescue";
  if (hasEffect(choice, "grant_loot_table") || hasEffect(choice, "grant_item")) return index % 3 === 0 ? "search" : index % 3 === 1 ? "observe" : "force";
  if (/loop$/u.test(id) || next === event.event_id) return index % 2 === 0 ? "decoy" : "rescue";
  if (type === "boss") return ["observe", "barrier", "decoy", "bypass"][index % 4];
  if (type === "danger" || type === "combat") return ["hide", "observe", "bypass", "decoy", "barrier", "force"][index % 6];
  if (type === "extraction") return index % 2 === 0 ? "bypass" : "rescue";
  if (type === "scene") return ["observe", "bypass", "rescue", "abandon"][index % 4];
  if (type === "choice") return ["observe", "bypass", "force", "barrier", "search"][index % 5];
  if (type === "exploration") return ["search", "observe", "bypass", "hide", "decoy"][index % 5];
  return ["observe", "bypass", "search", "hide"][index % 4];
}

function uniqueText(base, event, choice, used, suffixes) {
  let text = base;
  const count = used.get(text) ?? 0;
  if (count >= 2) {
    const suffix = suffixes[(count - 2) % suffixes.length];
    text = `${base} ${suffix}`;
  }
  if ((used.get(text) ?? 0) >= 2) {
    const eventTitle = String(event.title ?? "현장").replace(/\s+/g, " ").trim();
    text = `${eventTitle} 쪽에서 ${base}`;
  }
  used.set(text, (used.get(text) ?? 0) + 1);
  return text;
}

function patchEffects(effects = []) {
  return effects.map((effect) => {
    if (effect.target === "hp") {
      const amount = Math.max(1, Math.ceil(Number(effect.value ?? 1) * 0.65));
      if (effect.op === "sub_stat") return { ...effect, op: "add_stat", target: "injury", value: amount };
      if (effect.op === "add_stat") return { ...effect, op: "sub_stat", target: "injury", value: amount };
      return { ...effect, target: "injury" };
    }
    return effect;
  }).filter((effect) => Number(effect.value ?? 1) !== 0);
}

function safeCondition(intent, chapterId, index) {
  const conditions = {
    hide: ["infection<98", "noise<120"],
    observe: ["mental>=5", "infection<98"],
    bypass: ["stamina>=5", "injury<98"],
    decoy: ["noise<140", "stamina>=5"],
    barrier: ["stamina>=5", "injury<98"],
    bargain: ["mental>=5", "noise<140"],
    rescue: ["injury<98", "mental>=5"],
    abandon: ["mental>=5", "infection<99"],
    force: ["stamina>=5", "injury<98"],
    search: ["noise<140", "infection<98"],
  }[intent] ?? ["stamina>=5"];
  if (chapterId === "CH05" && intent === "force") return "infection<99";
  return conditions[index % conditions.length];
}

function patchPresentation(presentation) {
  if (!presentation) return presentation;
  const widget_overrides = (presentation.widget_overrides ?? []).map((widget) => widget === "boss_hp" ? "threat_pressure" : widget);
  return { ...presentation, widget_overrides };
}

function polishTextBlocks(event, tone) {
  const text = event.text;
  if (!text) return text;
  const next = { ...text };
  if (typeof next.carry_line === "string") {
    next.carry_line = next.carry_line
      .replace(/이동선은 열리지만, 다음 선택의 빚도 함께 따라붙는다\./gu, `${tone.route}는 열리지만, 네가 남긴 온기도 함께 기록된다.`)
      .replace(/공개 범위이/gu, "공개 범위가")
      .replace(/살린 설비는 문을 열고, 그 소리는 닫혀 있던 위협도 깨운다\./gu, `문은 열리고 ${tone.threat}도 동시에 눈을 뜬다.`);
  }
  if (Array.isArray(next.scene_blocks)) {
    next.scene_blocks = next.scene_blocks.map((block) => ({
      ...block,
      lines: (block.lines ?? []).map((line) => String(line)
        .replace(/공개 범위이/gu, "공개 범위가")
        .replace(/다음 선택의 빚도 함께 따라붙는다\./gu, "남겨 둔 선택의 온도도 함께 따라온다.")
        .replace(/한 번 크게 움직이면 서버는 침묵하지만/gu, "한 번 크게 움직이면 회선은 침묵하지만")),
      emphasis: block.emphasis ? String(block.emphasis).replace(/다음 선택의 빚도 함께 따라붙는다\./gu, "남겨 둔 선택의 온도도 함께 따라온다.") : block.emphasis,
    }));
  }
  return next;
}

function dedupeLocalChoices(event) {
  const labelCounts = new Map();
  const previewCounts = new Map();
  for (const choice of event.choices ?? []) {
    labelCounts.set(choice.label, (labelCounts.get(choice.label) ?? 0) + 1);
    previewCounts.set(choice.preview, (previewCounts.get(choice.preview) ?? 0) + 1);
  }
  const seenLabels = new Map();
  const seenPreviews = new Map();
  (event.choices ?? []).forEach((choice, index) => {
    const labelSeen = seenLabels.get(choice.label) ?? 0;
    if ((labelCounts.get(choice.label) ?? 0) > 1 && labelSeen > 0) {
      choice.label = `${choice.label} ${index + 1}번째 숨으로`;
    }
    seenLabels.set(choice.label, labelSeen + 1);

    const previewSeen = seenPreviews.get(choice.preview) ?? 0;
    if ((previewCounts.get(choice.preview) ?? 0) > 1 && previewSeen > 0) {
      choice.preview = `${choice.preview} 이번 선택은 같은 길을 다른 대가로 지난다.`;
    }
    seenPreviews.set(choice.preview, previewSeen + 1);
  });
}

function updateChapter(file, labelUsed, previewUsed, conditionBudget) {
  const fullPath = path.join(chapterDir, file);
  const chapter = JSON.parse(fs.readFileSync(fullPath, "utf8"));
  const tone = chapterTone[chapter.chapter_id];
  let conditionsAdded = 0;
  let rewrittenChoices = 0;
  let loopChoicesRedirected = 0;
  let hpTargetsReplaced = 0;

  for (const event of chapter.events ?? []) {
    const context = eventContext(event);
    event.presentation = patchPresentation(event.presentation);
    event.text = polishTextBlocks(event, tone);
    event.on_enter_effects = patchEffects(event.on_enter_effects);
    event.on_complete_effects = patchEffects(event.on_complete_effects);
    if (event.combat) {
      const before = JSON.stringify(event.combat);
      event.combat.victory_effects = patchEffects(event.combat.victory_effects);
      event.combat.defeat_effects = patchEffects(event.combat.defeat_effects);
      hpTargetsReplaced += (before.match(/"hp"/gu) ?? []).length;
    }

    const forwardChoice = (event.choices ?? []).find((candidate) => candidate.next_event_id && candidate.next_event_id !== event.event_id);

    (event.choices ?? []).forEach((choice, index) => {
      const before = JSON.stringify(choice.effects ?? []);
      const intent = classifyIntent(event, choice, index);
      const counterKey = `${chapter.chapter_id}:${intent}`;
      const intentIndex = intentCounters.get(counterKey) ?? 0;
      intentCounters.set(counterKey, intentIndex + 1);
      const labelBase = intentTemplates[intent][intentIndex % intentTemplates[intent].length](tone, context);
      const previewBase = previewTemplates[intent][intentIndex % previewTemplates[intent].length](tone, context);
      choice.label = uniqueText(labelBase, event, choice, labelUsed, ["무전이 끊기기 전", "난간 아래로", "불빛 바깥에서"]);
      choice.preview = uniqueText(previewBase, event, choice, previewUsed, ["무전이 끊기기 전에.", "다음 소리가 오기 전에.", "등 뒤의 빛이 식기 전에."]);
      choice.intent_tags = intentMeta[intent].tags;
      choice.gain_label = intentMeta[intent].gain === "손에 잡힌 증거" ? tone.gain : intentMeta[intent].gain;
      choice.cost_label = intentMeta[intent].cost === "낮아진 체온" ? tone.cost : intentMeta[intent].cost;
      choice.risk_label = intentMeta[intent].risk === "정면 노출" || intentMeta[intent].risk === "시야 밖의 기척" ? tone.risk : intentMeta[intent].risk;
      choice.effects = patchEffects(choice.effects);
      hpTargetsReplaced += (before.match(/"hp"/gu) ?? []).length;

      if ((choice.conditions ?? []).length === 0 && conditionBudget.value > 0 && (event.choices ?? []).length >= 2) {
        const shouldGate = (rewrittenChoices + index + chapter.chapter_id.charCodeAt(3)) % 3 === 0;
        if (shouldGate) {
          choice.conditions = [safeCondition(intent, chapter.chapter_id, index)];
          conditionBudget.value -= 1;
          conditionsAdded += 1;
        }
      }

      if (choice.next_event_id === event.event_id) {
        choice.next_event_id = chapter.chapter_id === "CH05" && event.event_id === "EV_CH05_LOBBY_SCAN" && choice.choice_id.includes("rescue")
          ? "EV_CH05_KIM_ARA"
          : forwardChoice?.next_event_id ?? event.next_event_id ?? null;
        choice.effects = (choice.effects ?? []).map((effect) => {
          if (effect.target === "contamination" && Number(effect.value ?? 0) > 0) return { ...effect, value: 0 };
          return effect;
        }).filter((effect) => Number(effect.value ?? 1) !== 0);
        loopChoicesRedirected += 1;
      }

      rewrittenChoices += 1;
    });

    dedupeLocalChoices(event);
  }

  fs.writeFileSync(fullPath, `${JSON.stringify(chapter, null, 2)}\n`, "utf8");
  return { chapterId: chapter.chapter_id, rewrittenChoices, conditionsAdded, loopChoicesRedirected, hpTargetsReplaced };
}

fs.mkdirSync(outDir, { recursive: true });
const labelUsed = new Map();
const previewUsed = new Map();
const conditionBudget = { value: 48 };
const chapters = chapterFiles.map((file) => updateChapter(file, labelUsed, previewUsed, conditionBudget));

const repeatedLabels = [...labelUsed.entries()].filter(([, count]) => count > 2);
const repeatedPreviews = [...previewUsed.entries()].filter(([, count]) => count > 2);
const report = {
  generated_at: new Date().toISOString(),
  target: "Part 1 95+ immersion upgrade",
  chapters,
  totals: {
    rewritten_choices: chapters.reduce((sum, item) => sum + item.rewrittenChoices, 0),
    conditions_added: chapters.reduce((sum, item) => sum + item.conditionsAdded, 0),
    ch05_loop_choices_redirected: chapters.reduce((sum, item) => sum + item.loopChoicesRedirected, 0),
    hp_targets_replaced: chapters.reduce((sum, item) => sum + item.hpTargetsReplaced, 0),
    repeated_labels_over_limit: repeatedLabels.length,
    repeated_previews_over_limit: repeatedPreviews.length,
  },
  repeated_labels: repeatedLabels,
  repeated_previews: repeatedPreviews,
};

fs.writeFileSync(path.join(outDir, "PART1_95_IMMERSION_UPGRADE.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
fs.writeFileSync(path.join(outDir, "PART1_95_IMMERSION_UPGRADE.md"), [
  "# Part 1 95+ Immersion Upgrade",
  "",
  `- generated_at: ${report.generated_at}`,
  `- rewritten_choices: ${report.totals.rewritten_choices}`,
  `- conditions_added: ${report.totals.conditions_added}`,
  `- ch05_loop_choices_redirected: ${report.totals.ch05_loop_choices_redirected}`,
  `- hp_targets_replaced: ${report.totals.hp_targets_replaced}`,
  `- repeated_labels_over_limit: ${report.totals.repeated_labels_over_limit}`,
  `- repeated_previews_over_limit: ${report.totals.repeated_previews_over_limit}`,
  "",
  "## Chapter Summary",
  "",
  "| chapter | choices | conditions | CH05 loop redirects | hp replacements |",
  "|---|---:|---:|---:|---:|",
  ...chapters.map((item) => `| ${item.chapterId} | ${item.rewrittenChoices} | ${item.conditionsAdded} | ${item.loopChoicesRedirected} | ${item.hpTargetsReplaced} |`),
  "",
].join("\n"), "utf8");

console.log(JSON.stringify(report.totals, null, 2));
