export type PatternTag = "stealth" | "observe" | "retreat" | "utility" | "weapon" | "armor" | "barrier" | "medical" | "water" | "light" | "decoy" | "signal";
export type BattleAudioAction = "attack" | "guard" | "scan" | "retreat";
export type BossProfile = "editing" | "listening" | "glass" | "picker" | "mirror";

export interface LoadoutBonus {
  weaponChance: number;
  armorReduction: number;
  utilityChance: number;
  medicalChance: number;
  medicalItemId?: string;
  medicalItemLabel?: string;
  sacrificeItemId?: string;
  sacrificeItemLabel?: string;
  mainHandItemId?: string;
  mainHandAmmoItemId?: string;
  labels: string[];
}

export interface EncounterPattern {
  id: string;
  label: string;
  preview: string;
  tags: PatternTag[];
  baseChance: number;
  weight: number;
  relief: [number, number];
  failExposure: { injury: number; infection: number; noise: number; mental?: number; stamina?: number; fatalSeverity: number };
  staminaCost: number;
  audio: BattleAudioAction;
  successLog: string;
  partialLog: string;
  failLog: string;
  observedAfterUse?: boolean;
  contextIncludes?: string[];
  bossProfile?: BossProfile;
}

/** What the threat is about to do. Each chapter's threat has its own habit: the order of its moves (CHAPTER_HABITS), the first one in every second card. */
export type ThreatMove = "rush" | "chase" | "search" | "lure" | "pause";
export const THREAT_MOVES: Readonly<Record<ThreatMove, { label: string; answers: string; tags: readonly PatternTag[] }>> = {
  rush: { label: "돌진", answers: "막거나 밀어내는 카드", tags: ["barrier", "armor", "weapon"] },
  chase: { label: "추격", answers: "물러나는 카드", tags: ["retreat"] },
  search: { label: "수색", answers: "숨는 카드", tags: ["stealth"] },
  lure: { label: "두리번거림", answers: "미끼·빛·물소리 카드", tags: ["utility", "decoy", "light", "water"] },
  pause: { label: "멈춤", answers: "움직임을 읽는 카드", tags: ["observe"] },
};
export const CHAPTER_HABITS: Readonly<Record<string, readonly ThreatMove[]>> = {
  CH01: ["pause", "search", "pause", "rush"],
  CH02: ["search", "lure", "search", "chase"],
  CH03: ["lure", "chase", "lure", "search"],
  CH04: ["rush", "chase", "rush", "pause"],
  CH05: ["chase", "rush", "chase", "pause"],
};
export const DEFAULT_HABIT: readonly ThreatMove[] = ["rush", "search", "lure"];

declare global {
  interface Window {
    __part1EncounterDebug?: {
      chapterId: string | null;
      nodeId: string | null;
      eventId: string | null;
      enemyGroupId: string;
      pressure: number;
      injury: number;
      infection: number;
      noise: number;
      offeredPatterns: Array<{ id: string; label: string; chance: number; tags: PatternTag[] }>;
    };
  }
}

function pattern(
  id: string,
  label: string,
  preview: string,
  tags: PatternTag[],
  baseChance: number,
  weight: number,
  relief: [number, number],
  exposure: EncounterPattern["failExposure"],
  staminaCost: number,
  audio: BattleAudioAction,
  successLog: string,
  partialLog: string,
  failLog: string,
  observedAfterUse = false,
  extra: Partial<Pick<EncounterPattern, "contextIncludes" | "bossProfile">> = {},
): EncounterPattern {
  return { id, label, preview, tags, baseChance, weight, relief, failExposure: exposure, staminaCost, audio, successLog, partialLog, failLog, observedAfterUse, ...extra };
}

export const ENCOUNTER_PATTERNS: EncounterPattern[] = [
  pattern("shadow_pass", "그림자 사이로 빠진다", "몸을 낮추고 사각으로 밀어 넣어 접촉선을 끊는다.", ["stealth"], 0.58, 14, [28, 44], { injury: 10, infection: 7, noise: 4, stamina: -3, fatalSeverity: 8 }, 4, "scan", "[통과] 조명이 흔들리는 틈에 몸을 접어 넣었다.", "[아슬한 통과] 거리는 벌렸지만 발끝 소리가 따라붙었다.", "[노출] 바닥의 금속 조각이 크게 울렸다."),
  pattern("drip_timing", "물방울 박자에 발을 맞춘다", "떨어지는 물소리에 발소리와 숨소리를 묻는다.", ["stealth", "water"], 0.6, 12, [24, 40], { injury: 10, infection: 7, noise: 5, stamina: -4, fatalSeverity: 7 }, 3, "scan", "[박자 성공] 물방울이 떨어지는 순간마다 걸음이 묻혔다.", "[부분 성공] 마지막 발이 젖은 판을 건드렸다.", "[실패] 박자를 놓치자 물길 전체가 울렸다."),
  pattern("desk_crawl", "무너진 집기 밑으로 기어간다", "시야를 버리고 낮은 틈으로 몸을 접는다.", ["stealth"], 0.53, 10, [26, 42], { injury: 14, infection: 7, noise: 3, stamina: -6, fatalSeverity: 9 }, 5, "guard", "[통과] 철제 책상 아래로 숨을 죽이고 빠져나왔다.", "[부분 성공] 빠져나왔지만 모서리가 팔을 긁었다.", "[걸림] 의자 다리가 철근에 걸렸다."),
  pattern("hold_breath", "숨을 멈추고 벽에 붙는다", "움직이지 않고 위협이 지나갈 때까지 기다린다.", ["stealth", "observe"], 0.6, 13, [18, 34], { injury: 8, infection: 6, noise: 2, mental: -5, fatalSeverity: 5 }, 2, "guard", "[대기] 숨을 닫자 위협이 코앞을 지나갔다.", "[부분 성공] 지나가긴 했지만 심장이 너무 크게 뛰었다.", "[흔들림] 참았던 숨이 먼저 새어 나왔다."),
  pattern("throw_debris", "잔해를 반대편으로 굴린다", "금속 조각으로 시선을 다른 통로에 묶는다.", ["utility"], 0.55, 13, [30, 50], { injury: 10, infection: 7, noise: 9, mental: -2, fatalSeverity: 6 }, 2, "retreat", "[유인] 금속 조각이 복도 끝으로 미끄러졌다.", "[부분 성공] 시선은 흔들렸지만 너무 가까운 곳에서 멈췄다.", "[실패] 잔해가 발밑에서 멈췄다."),
  pattern("flash_lure", "빛을 다른 벽에 튕긴다", "작은 반사면으로 시선을 반대편에 붙잡는다.", ["utility", "light"], 0.52, 9, [28, 46], { injury: 10, infection: 7, noise: 5, mental: -2, fatalSeverity: 7 }, 3, "scan", "[시선 유도] 빛이 벽을 스치자 위협이 그쪽으로 기울었다.", "[부분 성공] 시선은 흔들렸지만 몸은 아직 이쪽에 묶였다.", "[실패] 빛이 일행의 위치를 먼저 드러냈다."),
  pattern("smoke_cover", "연막으로 시야를 접는다", "연기를 먼저 보내 길목을 가리고 비집고 나간다.", ["utility"], 0.6, 8, [38, 58], { injury: 11, infection: 6, noise: 8, mental: -2, fatalSeverity: 5 }, 3, "guard", "[연막] 얇은 막이 위협 사이를 갈랐다.", "[부분 성공] 연기가 늦게 퍼져 반걸음은 드러났다.", "[실패] 연기가 너무 얇게 흩어졌다."),
  pattern("quiet_door", "방화문을 조용히 닫는다", "문 하나를 사이에 세우고 접근 압박을 낮춘다.", ["barrier"], 0.58, 10, [34, 54], { injury: 10, infection: 7, noise: 7, stamina: -4, fatalSeverity: 9 }, 4, "guard", "[차단] 잠금쇠가 끝까지 버텼다.", "[부분 성공] 문은 닫혔지만 오래 버티지는 못한다.", "[실패] 문이 비틀리며 틈이 벌어졌다."),
  pattern("bypass_route", "우회 통로로 돌아간다", "시간을 내주고 접촉 자체를 피한다.", ["retreat"], 0.62, 14, [24, 40], { injury: 11, infection: 6, noise: 5, stamina: -6, fatalSeverity: 6 }, 5, "retreat", "[우회] 돌아왔지만 아직 살아 있는 길을 찾았다.", "[부분 성공] 빠져나가긴 했지만 길이 안전하지 않다.", "[실패] 막다른 복도로 너무 깊게 들어왔다."),
  pattern("erase_steps", "발자국을 지우며 물러난다", "추적선을 흐리게 만들고 뒤로 빠진다.", ["retreat", "stealth"], 0.58, 8, [26, 42], { injury: 10, infection: 6, noise: 4, stamina: -5, fatalSeverity: 5 }, 4, "retreat", "[이탈] 발자국이 물 위에서 흐려졌다.", "[부분 성공] 흔적은 줄었지만 시간이 많이 빠졌다.", "[실패] 젖은 바닥이 너를 되비췄다."),
  pattern("watch_cycle", "움직임의 주기를 읽는다", "멈춰서 빈틈을 읽는다. 박자를 놓치면 위협에 노출된다.", ["observe"], 0.70, 12, [12, 26], { injury: 42, infection: 34, noise: 1, mental: -3, fatalSeverity: 2 }, 1, "scan", "[관찰] 적의 빈틈을 포착했다. 다음 대응이 한결 수월해진다.", "[부분 성공] 짧은 빈틈을 봤다. 다음 대응이 조금 수월해진다.", "[실패] 물소리와 숨소리가 섞였다.", true),
  pattern("listen_direction", "소리 방향을 다시 듣는다", "발을 멈추고 귀로 퇴로를 찾는다. 방향을 틀리면 위협에 노출된다.", ["observe", "retreat"], 0.69, 11, [10, 22], { injury: 24, infection: 30, noise: 2, mental: -3, fatalSeverity: 2 }, 0, "retreat", "[청음 이탈] 안전한 방향이 열렸다.", "[부분 이탈] 거리가 생각보다 가깝다.", "[실패] 스피커 잡음이 퇴로의 소리를 덮었다.", true),
  pattern("shelf_block", "선반을 밀어 길을 막는다", "소리는 크지만 거리를 크게 벌릴 수 있다.", ["barrier", "armor"], 0.5, 8, [46, 68], { injury: 14, infection: 8, noise: 12, stamina: -9, fatalSeverity: 12 }, 8, "attack", "[차단] 선반이 무너지며 통로를 막았다.", "[부분 성공] 절반은 막았지만 틈으로 손이 들어온다.", "[실패] 선반이 반대로 기울었다."),
  pattern("rear_break_balance", "뒤에서 균형을 무너뜨린다", "몇 초를 벌려고 뒤에서 균형을 무너뜨린다.", ["weapon"], 0.46, 9, [42, 64], { injury: 17, infection: 11, noise: 8, mental: -4, fatalSeverity: 15 }, 9, "attack", "[제압] 균형이 무너지며 통로가 열렸다.", "[부분 성공] 넘어뜨리진 못했지만 방향을 꺾었다.", "[실패] 거리가 반 박자 모자랐다."),
  pattern("tool_keep_distance", "긴 도구로 거리를 벌린다", "도구 끝을 몸 사이에 넣어 손이 닿지 않게 한다.", ["weapon", "utility"], 0.52, 8, [32, 54], { injury: 13, infection: 8, noise: 7, stamina: -7, fatalSeverity: 11 }, 6, "attack", "[거리 확보] 도구 끝이 몸 사이에 들어갔다.", "[부분 성공] 거리는 벌렸지만 손목이 저렸다.", "[실패] 도구가 벽에 걸렸다."),
  pattern("armor_push", "보호 장비를 앞세워 비켜 간다", "보호구가 있으면 노출을 줄이지만, 없으면 무모하다.", ["armor"], 0.46, 7, [34, 56], { injury: 18, infection: 10, noise: 8, stamina: -8, fatalSeverity: 16 }, 8, "guard", "[버팀] 보호구가 첫 접촉을 막았다.", "[부분 성공] 빠져나왔지만 충격이 남았다.", "[실패] 보호구가 없는 부위가 먼저 눌렸다."),
  pattern("wrap_wound", "상처를 묶고 버틴다", "붕대와 약품으로 찢긴 곳을 틀어막고 악화를 늦춘다.", ["medical"], 0.6, 6, [8, 20], { injury: 12, infection: 7, noise: 2, mental: -2, fatalSeverity: 3 }, 2, "guard", "[응급 처치] 압박이 줄었다. 다음 움직임을 버틸 수 있다.", "[부분 성공] 피는 줄었지만 통증이 남았다.", "[실패] 매듭이 제대로 걸리지 않는다."),
  pattern("flare_or_light", "강한 빛으로 시선을 묶는다", "조명을 켜 반사광을 미끼로 만든다.", ["utility", "light"], 0.52, 8, [34, 56], { injury: 11, infection: 7, noise: 8, mental: -2, fatalSeverity: 7 }, 3, "scan", "[시선 유도] 강한 빛이 먼저 물렸다.", "[부분 성공] 시선은 흔들렸지만 오래 가지 않는다.", "[실패] 빛이 일행의 위치를 드러냈다."),
  pattern("water_cover_noise", "물결에 소리를 묻는다", "찬 물소리로 발소리와 숨소리를 덮는다.", ["utility", "water"], 0.59, 7, [30, 52], { injury: 9, infection: 7, noise: 11, stamina: -5, fatalSeverity: 8 }, 5, "retreat", "[소리 은폐] 물소리가 복도를 삼켰다.", "[부분 성공] 발소리는 묻혔지만 물결은 오래 가지 않는다.", "[실패] 물결의 반사가 먼저 따라왔다."),
  pattern("service_duct", "좁은 배관구로 들어간다", "몸이 걸릴 수 있지만 접촉 거리를 크게 줄인다.", ["retreat", "stealth"], 0.53, 7, [36, 58], { injury: 12, infection: 6, noise: 6, stamina: -7, fatalSeverity: 9 }, 7, "retreat", "[배관구] 철판 안쪽으로 몸이 들어갔다.", "[부분 성공] 빠져나왔지만 늑골이 깊게 눌렸다.", "[실패] 팔꿈치가 걸렸다."),
  pattern("freeze_under_static", "잡음이 커질 때까지 멈춘다", "방송 잡음이 올라오는 순간만 움직인다.", ["stealth", "observe"], 0.6, 9, [20, 38], { injury: 8, infection: 6, noise: 3, mental: -4, fatalSeverity: 5 }, 2, "scan", "[정지] 잡음 아래로 숨소리가 묻혔다.", "[부분 성공] 첫 박자는 맞췄지만 다음 잡음이 늦다.", "[실패] 정적 속에서 발끝 소리만 남았다."),
  pattern("sacrifice_pack", "가방을 미끼로 놓고 빠진다", "의뢰 물품이 아닌 보관함 물자 1개를 실제 미끼로 내주고 큰 거리를 번다.", ["utility", "retreat"], 0.57, 6, [36, 60], { injury: 12, infection: 7, noise: 5, mental: -5, fatalSeverity: 6 }, 3, "retreat", "[미끼] 가방이 먼저 끌려갔다.", "[부분 성공] 미끼는 먹혔지만 물자 하나를 잃었다.", "[실패] 가방끈이 손목에 걸렸다."),
  pattern("call_and_lock", "소리를 내고 잠금장치를 건다", "일부러 유인하고 문 하나를 사이에 둔다.", ["barrier", "utility"], 0.54, 6, [46, 70], { injury: 14, infection: 8, noise: 14, mental: -3, fatalSeverity: 13 }, 6, "guard", "[유인 차단] 문이 바로 뒤에서 잠겼다.", "[부분 성공] 잠금은 걸렸지만 문틀이 흔들린다.", "[실패] 잠금쇠가 헛돌았다."),
  pattern("edit_static_cut", "끊긴 잡음에 몸을 겹친다", "편집괴가 같은 장면을 되감는 순간, 정적 아래로 통과한다.", ["stealth", "observe", "signal"], 0.69, 18, [34, 54], { injury: 7, infection: 4, noise: 3, mental: -3, fatalSeverity: 5 }, 3, "scan", "[편집 틈] 끊긴 프레임 사이로 몸이 빠져나갔다.", "[부분 성공] 잡음은 맞췄지만 마지막 숨이 녹음됐다.", "[노출] 정적이 끝나는 박자를 반 박자 놓쳤다.", true, { bossProfile: "editing", contextIncludes: ["ch01", "broadcast", "editing", "boss"] }),
  pattern("sluice_listen_hold", "수문 울림이 내려갈 때까지 기다린다", "청음낭이 물속 박자를 삼키는 동안 숨을 물 아래에 묻는다.", ["observe", "water", "stealth"], 0.7, 18, [32, 52], { injury: 7, infection: 5, noise: 4, stamina: -3, fatalSeverity: 5 }, 3, "scan", "[청음 회피] 물소리가 숨을 대신 가져갔다.", "[부분 성공] 수문은 속였지만 발목이 늦게 빠졌다.", "[노출] 물속 울림이 일행의 위치를 다시 찍었다.", true, { bossProfile: "listening", contextIncludes: ["ch02", "sluice", "water", "boss"] }),
  pattern("glass_reflection_fold", "반사면을 접어 시선을 빗긴다", "유리정원의 빛을 정면이 아니라 옆 벽으로 흘려보낸다.", ["light", "decoy", "observe"], 0.68, 18, [34, 56], { injury: 8, infection: 5, noise: 5, mental: -3, fatalSeverity: 6 }, 3, "scan", "[반사 교란] 유리 위의 그림자가 다른 방향으로 미끄러졌다.", "[부분 성공] 빛은 꺾였지만 네 어깨가 잠깐 드러났다.", "[노출] 반사광이 네 얼굴을 먼저 보여 줬다.", true, { bossProfile: "glass", contextIncludes: ["ch03", "garden", "glass", "boss"] }),
  pattern("picker_rail_lock", "레일 멈춤핀을 끝까지 밀어 넣는다", "피커가 팔을 뻗는 선로를 잠깐 막고 팔레트 뒤로 빠진다.", ["barrier", "utility"], 0.67, 18, [36, 58], { injury: 10, infection: 4, noise: 9, stamina: -5, fatalSeverity: 7 }, 4, "guard", "[레일 봉쇄] 집게가 빈 선로 위에서 헛돌았다.", "[부분 성공] 레일은 멈췄지만 금속음이 창고를 울렸다.", "[노출] 핀이 끝까지 들어가기 전에 레일이 다시 움직였다.", true, { bossProfile: "picker", contextIncludes: ["ch04", "picker", "rail", "boss"] }),
  pattern("mirror_blind_spot", "감시선의 빈 칸으로 몸을 접는다", "미러 회선이 한 화면을 갱신하는 짧은 틈에 서버 랙 그림자로 빠진다.", ["stealth", "signal", "observe"], 0.71, 20, [36, 60], { injury: 8, infection: 5, noise: 4, mental: -4, fatalSeverity: 6 }, 3, "scan", "[감시선 회피] 회선이 빈 화면을 비추는 사이 몸이 사라졌다.", "[부분 성공] 빈 칸은 맞췄지만 냉각음이 한 번 튀었다.", "[노출] 회선이 네 그림자를 다음 화면으로 복사했다.", true, { bossProfile: "mirror", contextIncludes: ["ch05", "mirror", "server", "boss"] }),
];
