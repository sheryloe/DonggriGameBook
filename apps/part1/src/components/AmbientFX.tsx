import React from "react";
import { useGameStore } from "../store/gameStore";
import { derivePart1Atmosphere } from "../utils/atmosphere";
import { prefersReducedMotion } from "../utils/frameFx";
import { contentLoader } from "../loaders/contentLoader";
import "../styles/feedback-polish.css";

interface ParticleSeed {
  left: number;
  top: number;
  delay: number;
  duration: number;
}

function particleCount(intensity: number): number {
  if (typeof window === "undefined") return 12;
  if (prefersReducedMotion()) return 0;
  const base = window.innerWidth <= 560 ? 6 : 12;
  return Math.min(window.innerWidth <= 560 ? 12 : 22, base + intensity * 2);
}

function seededRandom(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function makeParticles(count: number, seedText: string): ParticleSeed[] {
  const seed = [...seedText].reduce(
    (value, character) => (value * 31 + character.charCodeAt(0)) >>> 0,
    2166136261,
  );
  const random = seededRandom(seed);
  return Array.from({ length: count }, () => ({
    left: random() * 100,
    top: random() * 100,
    delay: random() * 5,
    duration: 3 + random() * 5,
  }));
}

function usePart1Atmosphere() {
  const { currentChapterId, currentScreenId, currentEventId, stats } = useGameStore();
  return React.useMemo(
    () =>
      derivePart1Atmosphere({
        chapterId: currentChapterId,
        screenId: currentScreenId,
        currentEventId,
        stats,
      }),
    [currentChapterId, currentEventId, currentScreenId, stats],
  );
}

export const AmbientFX: React.FC = () => {
  const atmosphere = usePart1Atmosphere();
  const { currentChapterId } = useGameStore();
  const [count, setCount] = React.useState(() =>
    particleCount(atmosphere?.intensity ?? 1),
  );
  const particles = React.useMemo(
    () =>
      makeParticles(
        count,
        `${currentChapterId ?? "none"}:${atmosphere?.intensity ?? 1}`,
      ),
    [atmosphere?.intensity, count, currentChapterId],
  );

  React.useEffect(() => {
    const update = () => setCount(particleCount(atmosphere?.intensity ?? 1));
    update();
    window.addEventListener("resize", update);
    const media = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    media?.addEventListener?.("change", update);
    return () => {
      window.removeEventListener("resize", update);
      media?.removeEventListener?.("change", update);
    };
  }, [atmosphere?.intensity]);

  if (!atmosphere) return null;

  return (
    <div
      className={`ambient-container ${atmosphere.motion}`}
      data-environment={atmosphere.environmentId}
      data-light={atmosphere.light}
      data-intensity={atmosphere.intensity}
      data-state={atmosphere.state}
      data-stage={atmosphere.stage}
      data-visual-signature={atmosphere.visualSignature.signatureId}
      style={
        {
          position: "fixed",
          inset: 0,
          pointerEvents: "none",
          zIndex: 5,
          "--part1-atmosphere-hue": `${atmosphere.visualSignature.hueShift}deg`,
          "--part1-atmosphere-angle": `${atmosphere.visualSignature.signalAngle}deg`,
          "--part1-atmosphere-grain": `${atmosphere.visualSignature.grainSize}px`,
        } as React.CSSProperties
      }
      aria-hidden="true"
    >
      <div className="ambient-field">
        {count > 0
          ? particles.map((particle, i) => (
              <div
                key={`${currentChapterId}-${i}`}
                className="particle"
                style={{
                  left: `${particle.left}%`,
                  top: `${particle.top}%`,
                  animationDelay: `${particle.delay}s`,
                  animationDuration: `${particle.duration}s`,
                }}
              />
            ))
          : null}
      </div>
    </div>
  );
};

// r124 review 14/19 (2026-10-03): the strip printed the engine readback (「현재 계기: 송신 소음 83 · 실제 생존 부담 83」)
// with no full stop before the next sentence, and its 「생존 부담」 was just the largest of 소음·부상·감염 — the noise
// value again. The player now reads sentences: the place, how the chapter's own pressure feels at this moment (two
// levels, no numbers), a warning only when 부상 or 감염 위험 is near the 100% that ends the run, then the stage line.
// `sensoryReadback` itself is unchanged (utils/atmosphere.ts and its tests keep the numeric cue).
type ReadoutChapterId = "CH01" | "CH02" | "CH03" | "CH04" | "CH05";
const READOUT_PRESSURE: Record<ReadoutChapterId, { keys: readonly string[]; neutral: number; lowerIsWorse?: boolean; severeAt: number; rising: string; severe: string }> = {
  CH01: { keys: ["noise"], neutral: 0, severeAt: 70, rising: "발소리와 잡음이 조금씩 쌓이고 있다.", severe: "낸 소리가 너무 커져, 어둠 속 무언가가 이쪽을 듣고 있다." },
  CH02: { keys: ["infection", "contamination"], neutral: 0, severeAt: 70, rising: "젖은 옷에 오염된 물이 스며들기 시작했다.", severe: "오염된 물이 몸 깊이 배어들었다." },
  CH03: { keys: ["injury"], neutral: 0, severeAt: 70, rising: "다친 곳이 걸음을 조금씩 늦춘다.", severe: "다친 몸이 더는 오래 버티지 못한다." },
  CH04: { keys: ["noise"], neutral: 0, severeAt: 70, rising: "경보음이 창고 안쪽까지 번지고 있다.", severe: "경보가 창고 전체를 깨워 놓았다." },
  CH05: { keys: ["mental"], neutral: 100, lowerIsWorse: true, severeAt: 40, rising: "되풀이되는 오류음에 머리가 조금씩 무거워진다.", severe: "오류음이 생각을 자꾸 끊어 놓는다." },
};

function readStat(stats: Record<string, unknown>, keys: readonly string[]): number | null {
  for (const key of keys) {
    const value = stats[key];
    if (value === undefined || value === null || value === "") continue;
    const number = Number(value);
    if (Number.isFinite(number)) return number;
  }
  return null;
}

// r125 review 14 / bug 2 (2026-10-03): the strip kept the chapter's one sensory sentence, so 41 of 70 CH01 steps read the
// same three sentences while the scene changed underneath. It now follows the scene: the place name is the node the
// player stands on, the first sentence is that place's own description (the map's), and the sensory sentence rotates
// through a small chapter pool keyed to the current scene — a new scene never repeats the previous scene's sentence.
// Plain sentences, no numbers. The profile's own sentence stays the first entry of each pool.
// r126 review (2026-10-03): the pool was per chapter only, so an open road (「국회 앞 잿길」) drew 「꺼진 모니터 유리에…」.
// Each sentence now says where it can be heard — under a roof (indoor), in the open (outdoor), or either (any) — and a
// place only draws sentences that fit it. Screens away from a place (briefing, result) draw only 「any」 sentences.
// Every chapter keeps at least three sentences for each kind of place, so the no-repeat rule below still has a choice.
type PlaceKind = "indoor" | "outdoor";
type SensoryLine = { text: string; kind: PlaceKind | "any" };
const SENSORY_POOL: Record<ReadoutChapterId, readonly SensoryLine[]> = {
  CH01: [
    { kind: "outdoor", text: "젖은 재가 신발 밑창에 달라붙고, 멀리서 철판이 바람에 한 번씩 운다." },
    { kind: "outdoor", text: "하늘이 잿빛으로 낮게 내려앉았고, 숨을 쉴 때마다 탄내가 목에 걸린다." },
    { kind: "outdoor", text: "바람이 방향을 바꿀 때마다 흩날리던 재가 얼굴로 날아든다." },
    { kind: "indoor", text: "꺼진 모니터 유리에 불빛이 스치자, 떠 있던 먼지가 천천히 가라앉는다." },
    { kind: "indoor", text: "끊어진 케이블 끝에서 가끔 불꽃이 튀고, 그때마다 벽이 잠깐 밝아진다." },
    { kind: "indoor", text: "천장에서 떨어진 석고 조각이 발밑에서 바스러진다." },
    { kind: "indoor", text: "닫힌 문 너머에서 꺼진 줄 알았던 스피커가 짧게 지직거린다." },
    { kind: "any", text: "귀에 남은 잡음이 한동안 가시지 않는다." },
    { kind: "any", text: "숨을 죽이자 내 심장 소리가 먼저 들린다." },
    { kind: "any", text: "옷에 밴 탄내가 어디를 가든 따라온다." },
  ],
  CH02: [
    { kind: "outdoor", text: "비닐 천막에서 빗물이 쉬지 않고 떨어지고, 물 위로 기름 무늬가 번진다." },
    { kind: "outdoor", text: "빗줄기가 수면을 두드려, 발밑 물이 얼마나 깊은지 보이지 않는다." },
    { kind: "outdoor", text: "물 위로 떠내려온 간판 하나가 천천히 돌며 지나간다." },
    { kind: "indoor", text: "벽에 남은 물때 자국이 물이 어디까지 찼었는지 알려 준다." },
    { kind: "indoor", text: "닫힌 공간에 물 떨어지는 소리가 울려, 어디서 나는지 가늠이 안 된다." },
    { kind: "indoor", text: "천장 배관을 타고 흘러내린 물이 바닥 웅덩이를 조금씩 키운다." },
    { kind: "any", text: "물에 뜬 상자들이 서로 부딪히며 둔한 소리를 낸다." },
    { kind: "any", text: "젖은 생선 비린내와 녹 냄새가 한데 섞여 코끝에 남는다." },
    { kind: "any", text: "젖은 신발 속에서 발가락이 점점 감각을 잃는다." },
  ],
  CH03: [
    { kind: "outdoor", text: "발을 옮길 때마다 유리 가루가 사각거리고, 강바람이 옷깃을 세게 당긴다." },
    { kind: "outdoor", text: "높은 곳의 바람이 귓가를 때려, 옆 사람 말소리도 잘 들리지 않는다." },
    { kind: "outdoor", text: "아래를 내려다보자 강물이 멀고 작게 반짝인다." },
    { kind: "indoor", text: "정전된 복도 끝에서 비상등 하나가 느리게 깜박인다." },
    { kind: "indoor", text: "위층 어딘가에서 무언가 끌리는 소리가 천장을 타고 내려온다." },
    { kind: "indoor", text: "닫힌 공기 속에 먼지와 곰팡이 냄새가 고여 있다." },
    { kind: "any", text: "멀리서 유리가 깨지는 소리가 한 번 나고, 다시 조용해진다." },
    { kind: "any", text: "높이 올라와 있다는 생각에 발바닥이 자꾸 저릿하다." },
    { kind: "any", text: "마른 입안에 먼지 맛이 남아, 침을 삼켜도 가시지 않는다." },
  ],
  CH04: [
    { kind: "outdoor", text: "찢어진 비닐이 철망에 걸려 바람에 쉬지 않고 펄럭인다." },
    { kind: "outdoor", text: "흐린 하늘 아래, 버려진 화물차 문이 바람에 열렸다 닫힌다." },
    { kind: "outdoor", text: "젖은 흙냄새 사이로 상한 냉장품 냄새가 바람을 타고 실려 온다." },
    { kind: "indoor", text: "천장에서 녹은 물방울이 떨어져 바닥 웅덩이에 둥근 물결을 만든다." },
    { kind: "indoor", text: "기울어진 선반 위 상자들이 금방이라도 쏟아질 듯 서 있다." },
    { kind: "indoor", text: "어딘가에서 전선이 튀는 소리가 나고, 비닐 커튼이 천천히 흔들린다." },
    { kind: "any", text: "코끝에 상한 고기 냄새가 희미하게 걸려 떠나지 않는다." },
    { kind: "any", text: "손이 시려 주머니에 넣었다가, 다시 꺼내 쥔다." },
    { kind: "any", text: "멀리서 무언가 무너지는 소리가 나고, 한참 동안 아무 소리도 없다." },
  ],
  CH05: [
    { kind: "outdoor", text: "유리 외벽마다 흐린 하늘이 비쳐, 어느 쪽이 길인지 헷갈린다." },
    { kind: "outdoor", text: "건물 사이로 바람이 몰려들어 귀가 먹먹해진다." },
    { kind: "outdoor", text: "아무도 돌보지 않은 화단의 풀이 바람에 한쪽으로 눕는다." },
    { kind: "indoor", text: "깨끗한 바닥에 발소리가 지나치게 또렷하게 울린다." },
    { kind: "indoor", text: "꺼지지 않은 안내 화면이 아무도 없는 쪽을 향해 같은 문구를 되풀이한다." },
    { kind: "indoor", text: "벽 너머에서 팬 소리가 낮게 이어지고, 공기가 이상하게 따뜻하다." },
    { kind: "any", text: "어디선가 짧은 알림음이 울리고, 대답 없이 끊긴다." },
    { kind: "any", text: "너무 조용해서 내 숨소리가 남의 것처럼 들린다." },
    { kind: "any", text: "발밑 어딘가에서 낮은 진동이 올라왔다가 사라진다." },
  ],
};

/** Where each chapter's profile sentence (utils/atmosphere.ts, the pool's first entry) can be heard. */
const PROFILE_LINE_KIND: Record<ReadoutChapterId, PlaceKind | "any"> = {
  CH01: "outdoor", // 바람이 안테나를 긁고…
  CH02: "outdoor", // 천막 밑 물결이…
  CH03: "outdoor", // 난간의 유리 조각이 바람 방향을…
  CH04: "indoor", // 비닐 커튼 뒤에서 녹은 물이…
  CH05: "indoor", // 무인 게이트의 녹색 선이… 천장 스피커는…
};

/** Places in the open air. Anything not named here is read from the place itself (an `outdoor` tag, or its name). */
const OUTDOOR_NODES = new Set([
  "YD-02", "YD-07", "YD-08", // 국회 앞 잿길 · 옥상 송신기 · 샛강 비상계단
  "NR-01", "NR-02", "NR-04", "NR-05", // 샛강 둔치 진입로 · 수몰시장 입구 · 암시장 천막촌 · 폐선착장
  "JS-07", "JS-08", // 스카이브리지 · 옥상 송신정원
  "MJ-01", "MJ-04", // 탄천 둑길 · 철도 인계장
  "PG-01", "PG-03", // 판교 외곽 인터체인지 · 공중 보행로 가든
]);
const INDOOR_NODES = new Set([
  "YD-01", "YD-03", "YD-04", "YD-05", "YD-06",
  "NR-03", "NR-06", "NR-07",
  "JS-01", "JS-02", "JS-03", "JS-04", "JS-05", "JS-06",
  "MJ-02", "MJ-03", "MJ-05", "MJ-06", "MJ-07",
  "PG-02", "PG-04", "PG-05", "PG-06", "PG-07",
]);

function placeKind(node: { node_id: string; name?: string; tags?: readonly string[] } | null): PlaceKind | null {
  if (!node) return null;
  if (OUTDOOR_NODES.has(node.node_id)) return "outdoor";
  if (INDOOR_NODES.has(node.node_id)) return "indoor";
  if (node.tags?.includes("outdoor")) return "outdoor";
  return /길|둑|둔치|진입로|인터체인지|선착장|천막촌|보행로|브리지|옥상|정원|골목|인계장|광장|교량|다리/u.test(node.name ?? "") ? "outdoor" : "indoor";
}

function hashText(text: string): number {
  let hash = 2166136261;
  for (const character of text) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** The map's own description of the place, first sentence only (some carry a second, navigational sentence). */
function placeSentence(description: string | null | undefined): string | null {
  const text = String(description ?? "").trim();
  if (!text) return null;
  const match = /^(.+?[.!?])(\s|$)/u.exec(text);
  return (match ? match[1] : text).trim();
}

// Module scope, not a ref: the strip is remounted when the screen changes (event → map), and a ref forgot the sentence
// the previous screen showed.
// r298 (r296 evals A, B and C): 「젖은 옷에 오염된 물이…」 stood on every scene of a chapter. A sentence is now said once in a chapter, and the pressure sentence again only when its degree changes.
// The strip and the phone fold keep their own record (one of them is hidden at any width). A reload starts over.
type SenseMemory = { chapterId: string; sceneKey: string; since: number; place: string | null; sensory: string | null; stage: string | null; pressure: string | null; said: string | null; saidBefore: string | null; spent: Set<string> };
const senseMemory: Partial<Record<"strip" | "fold", SenseMemory>> = {};
/** A scene change often passes through a one-frame state (outcome → map → next event); what stood there was not read. */
const SENSE_READ_MS = 800;

/** Picks the sensory sentence for this scene from the sentences that fit the place (indoor/outdoor; 「any」 off-place) and were not said in this chapter. */
function sceneSensoryLine(chapterId: string, fallback: string, sceneKey: string, kind: PlaceKind | null, spent: ReadonlySet<string>): string | null {
  const id = chapterId as ReadoutChapterId;
  const lines: SensoryLine[] = [{ text: fallback, kind: PROFILE_LINE_KIND[id] ?? "any" }, ...(SENSORY_POOL[id] ?? [])];
  const fitting = lines.filter((line) => line.kind === "any" || line.kind === kind).map((line) => line.text);
  const pool = fitting.length ? fitting : lines.map((line) => line.text);
  const start = hashText(sceneKey) % pool.length;
  return [...pool.slice(start), ...pool.slice(0, start)].find((text) => !spent.has(text)) ?? null;
}

function describePart1ReadoutProse(
  where: "strip" | "fold",
  atmosphere: { chapterId: string; sensoryLine: string; stageLine: string },
  stats: Record<string, unknown>,
  scene: { sceneKey: string; kind: PlaceKind | null; placeLine: string | null },
): string {
  const pressure = READOUT_PRESSURE[atmosphere.chapterId as ReadoutChapterId];
  let pressureLine: string | null = null;
  let pressureKey: string | null = null;
  if (pressure) {
    const value = readStat(stats, pressure.keys);
    if (value !== null && value !== pressure.neutral) {
      const severe = pressure.lowerIsWorse ? value <= pressure.severeAt : value >= pressure.severeAt;
      const worse = pressure.lowerIsWorse ? value < pressure.neutral : value > pressure.neutral;
      if (worse) {
        pressureLine = severe ? pressure.severe : pressure.rising;
        pressureKey = severe ? pressure.keys[0] : null;
      }
    }
  }
  // Only 부상 and 감염 위험 end the run at 100% — noise does not, so it never raises this line.
  const injury = readStat(stats, ["injury"]) ?? 0;
  const infection = readStat(stats, ["infection", "contamination"]) ?? 0;
  const survivalLine =
    injury >= 70 && pressureKey !== "injury"
      ? "부상이 한계에 가까워, 쉬거나 치료할 곳부터 찾아야 한다."
      : infection >= 70 && pressureKey !== "infection"
        ? "감염 위험이 한계에 가까워, 소독하거나 쉴 곳부터 찾아야 한다."
        : null;
  // At most three short sentences, so the strip stays one line on a desktop and is never cut mid-sentence: the place,
  // the senses, then the pressure that matters now (a near-limit 부상·감염 first). The chapter's stage line only fills
  // in where no place sentence is shown (map, briefing, result).
  const now = Date.now();
  const bodyLine = survivalLine ?? pressureLine;
  let memory = senseMemory[where];
  if (!memory || memory.chapterId !== atmosphere.chapterId) {
    memory = { chapterId: atmosphere.chapterId, sceneKey: "", since: 0, place: null, sensory: null, stage: null, pressure: null, said: null, saidBefore: null, spent: new Set() };
    senseMemory[where] = memory;
  }
  if (memory.sceneKey !== scene.sceneKey) {
    if (now - memory.since >= SENSE_READ_MS) for (const line of [memory.place, memory.sensory, memory.stage]) { if (line) memory.spent.add(line); }
    else memory.said = memory.saidBefore;
    const { spent } = memory;
    const unsaid = (line: string | null) => (line && !spent.has(line) ? line : null);
    Object.assign(memory, {
      sceneKey: scene.sceneKey, since: now, saidBefore: memory.said, pressure: null, place: unsaid(scene.placeLine), stage: scene.placeLine ? null : unsaid(atmosphere.stageLine),
      sensory: sceneSensoryLine(atmosphere.chapterId, atmosphere.sensoryLine, scene.sceneKey, scene.kind, spent),
    });
  }
  if (bodyLine !== memory.said) { memory.pressure = bodyLine; memory.said = bodyLine; }
  return [memory.place, memory.sensory, memory.pressure ?? (bodyLine ? null : memory.stage)]
    .filter((line): line is string => Boolean(line))
    .map((line) => line.trim())
    .join(" ");
}

/** r270: on a phone's event screen the 「현장 감각」 strip is folded away (event-polish.css); the scene's 「참고」 fold carries this same line. */
export const Part1AtmosphereFoldLine: React.FC = () => {
  const atmosphere = usePart1Atmosphere();
  const { currentScreenId, currentChapterId, currentNodeId, currentEventId, stats } = useGameStore();
  const chapter = contentLoader.getChapter(currentChapterId ?? "");
  const node = chapter?.nodes.find((entry) => entry.node_id === currentNodeId) ?? null;
  const atPlace = Boolean(node) && ["EVENT", "CHAPTER_MAP", "BATTLE", "SAFEHOUSE", "DEADLINE_CONSEQUENCE"].includes(String(currentScreenId));
  const sceneKey = `${currentChapterId ?? "none"}|${atPlace ? node?.node_id : "none"}|${currentEventId ?? currentScreenId ?? "none"}`;
  if (!atmosphere || currentScreenId === "PROLOGUE") return null;
  const placeLine = atPlace && currentScreenId !== "CHAPTER_MAP" ? placeSentence(node?.description) : null;
  const prose = describePart1ReadoutProse("fold", atmosphere, stats, { sceneKey, kind: atPlace ? placeKind(node) : null, placeLine });
  if (!prose) return null;
  const placeName = atPlace && node ? node.name : atmosphere.place;
  const stageLabel = atmosphere.stage === "payoff" ? "후폭풍" : atmosphere.stage === "pressure" ? "고조" : "진입";
  return (
    <p className="receipt-scene-sense" data-receipt-scene-sense="true"><b>현장 감각 · {stageLabel}</b> <span>{placeName}</span> {prose}</p>
  );
};

export const Part1AtmosphereReadout: React.FC = () => {
  const atmosphere = usePart1Atmosphere();
  const { currentScreenId, currentChapterId, currentNodeId, currentEventId, stats } = useGameStore();
  const chapter = contentLoader.getChapter(currentChapterId ?? "");
  const node = chapter?.nodes.find((entry) => entry.node_id === currentNodeId) ?? null;
  // The node only names the scene on screens that happen at that place.
  const atPlace = Boolean(node) && ["EVENT", "CHAPTER_MAP", "BATTLE", "SAFEHOUSE", "DEADLINE_CONSEQUENCE"].includes(String(currentScreenId));
  // A fight is one scene: its sentence stands through every exchange.
  const fightBeat = currentScreenId === "BATTLE" ? "|fight" : "";
  const sceneKey = `${currentChapterId ?? "none"}|${atPlace ? node?.node_id : "none"}|${currentEventId ?? currentScreenId ?? "none"}${fightBeat}`;
  if (currentScreenId === "PROLOGUE") { delete senseMemory.strip; delete senseMemory.fold; }
  if (!atmosphere || currentScreenId === "PROLOGUE") return null;
  // The map already prints the place's description beside the board.
  const placeLine = atPlace && currentScreenId !== "CHAPTER_MAP" ? placeSentence(node?.description) : null;
  const prose = describePart1ReadoutProse("strip", atmosphere, stats, { sceneKey, kind: atPlace ? placeKind(node) : null, placeLine });
  const placeName = atPlace && node ? node.name : atmosphere.place;

  const stageLabel =
    atmosphere.stage === "payoff"
      ? "후폭풍"
      : atmosphere.stage === "pressure"
        ? "고조"
        : "진입";

  return (
    <aside
      className="part1-atmosphere-readout"
      data-environment={atmosphere.environmentId}
      data-state={atmosphere.state}
      data-stage={atmosphere.stage}
      data-visual-signature={atmosphere.visualSignature.signatureId}
      aria-label={`${atmosphere.place} 현장 환경`}
      title={[prose, atmosphere.soundscape].filter(Boolean).join("\n")}
      data-scene-node={atPlace && node ? node.node_id : undefined}
    >
      <span>현장 감각 · {stageLabel}</span>
      <strong>{placeName}</strong>
      {/* r295: the screen header says the place line too, so it was read twice from 561px up; phones already hide this line. */}
      {prose ? <p aria-hidden="true">{prose}</p> : null}
      <small>{atmosphere.soundscape}</small>
    </aside>
  );
};
