# 레인 지시: 채점 r192-FJ — 행 51~100 (구간 F~J) 채점만 (측정·브라우저·소스 변경 없음)

먼저 `G:\Donggri_DevDrive\repos\DonggrolGameBook\tools\p1-lanes\cli\P1_LANE_WORKER_BRIEF.md` 를 읽고 규칙을 따른다(커밋·푸시·삭제·production 배포 금지, `rm` 쓰지 않기, 프로세스를 이름으로 죽이지 않기). 이번 실행 계정은 ksc0 이다(브리프의 계정 이름이 달라도 규칙은 같다). 작업 폴더 `G:\Donggri_DevDrive\repos\DonggrolGameBook`, 브랜치 `p1/r129-release`, 최신 커밋 `{a.commit}`(릴리스 {rev}). 이 레인은 **측정하지 않는다.** 브라우저·DEV 서버·QA 서버·프로브를 실행하지 않고, 어떤 추적 파일도 고치지 않는다. 입력은 측정표 `G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/2026-10-31/rescore-r192/MEASURE_SUMMARY.md` (원시 결과 `F:/temp/rescore-r192/`), 이전 채점표, 기준표뿐이다. 만드는 것은 `G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/2026-10-31/rescore-r192/SCORE_PART_FJ.md` 하나이다. 측정표가 아직 없거나 `MEASURE_REPORT.md` 가 없으면 바로 멈추고 그 사실만 보고한다. 같은 일을 하는 다른 채점 레인이 나머지 행을 동시에 채점하니 **행 51~100 밖은 건드리지 않는다**(파일도 다르다).

## 목적
점수는 「바뀐 것만 올리는 델타」가 아니라 95점 기준표를 절대 기준으로 매긴다. 행 51~100 에 대해 r192 점수를 확정하고 이전 채점(8798점)과 비교한다. 측정값은 측정표에서 가져온다 — 측정표에 없는 조건은 새로 재지 말고 **측정 불가로 두고 목록에 모은다**(다음 측정 레인이 채운다). 이전 채점표 값과 같은 증거(변경 없음)는 이어받아도 되지만 근거를 적는다.

## r192 에서 바뀐 것 (측정 대상 힌트 — 믿지 말고 직접 측정할 것)
- r191(커밋 9e5ef3e): 전투 보상 영수증 머리·요약 말줄임 해소(receipt-polish.css), 지도 노드 그림 34px, 잠긴 노드 문장 잘림 수정.
- r192(커밋 28965f0, preview 8fa65b7f): 375px 12px 바닥을 설정·오디오 창, 보관함 탭·물자 메타, 실패 「한계 100%」, 지도 카드 종류 알약까지 확대(chrome-polish.css 끝 r192 블록). 지도 카드 안 여백·줄 간격(map-polish.css): 캔버스 최대 1,199→1,115px, 페이지 최대 2,363→2,285px, 사진 띠 34px 유지. 1280 잠김 문장 좌우 패딩(가로 잘림 1→0). 특히 57·49·64·68·70·50행과 전 화면 12px 미만 글자(설정·오디오·보관함·실패·내 정보·이어하기·서비스 정보·갤러리), 지도 캔버스 최대, 1280 잠김 문장 잘림, 노드 그림 읽힘(34px)을 새로 측정할 것. 행 44는 8판 이상(전략 섞기)으로 다시 셀 것.

## 대상 빌드
preview `https://8fa65b7f.donggrolgamebook.pages.dev/` (r192, 체인 통과). 로컬 작업 트리는 같은 소스(HEAD)다. production(r136)은 비교용으로만 쓴다. 이전 절대 채점은 **8798점**, 채점표 `G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/2026-09-16/gamer-review-r16/GAMER_SCORECARD_100.r191-absolute-20261031.md`.

## 사용자 승인 (이번 채점부터 적용)
`G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/2026-10-28/USER_ASSET_SIGNOFF.md` 를 읽는다. 사용자(2026-10-27 채팅)가 이미지 asset·음성을 「다 되었다」고 승인했다. 기준표 원자 중 **판정 근거가 오직 사용자의 청취·시청·선택·승인인 이미지·음성 자산 원자**(음성 연기·분위기·목소리 선택, 그림 취향·화풍·포스터·흉상·노드 그림 승인 등)는 **충족(Y)** 으로 세고 근거에 이 파일을 적는다. 기계로 측정되는 원자(받아쓰기 CER, 줄 안 무음, 피크·음량, 밝기, 해상도, 중복 그림, 높이·잘림)는 이 승인이 풀지 않으니 그대로 측정한다. UI·문장·규칙·시스템 행의 U 원자(사람 독해, 낭독기, 블라인드, 실기기 WebKit)도 풀지 않는다. 소리를 에이전트가 들은 것으로 쓰지 않는다. 승인으로 Y 처리한 원자는 채점표에 별도 표(행·원자·근거)로 모아서 사용자가 검토할 수 있게 한다.

## 입력 (읽을 것)
1. 측정표 `G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/2026-10-31/rescore-r192/MEASURE_SUMMARY.md` 와 `G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/2026-10-31/rescore-r192/MEASURE_REPORT.md`.
2. 기준표 `G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/2026-10-21/P1_ROW_95_CRITERIA.md` 의 행 51~100. (95점 이상이었던 행 21·69·91·97 은 표에 없으니 이전 채점표 값과 메모로 확인만 한다.)
3. 이전 절대 채점표 `G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/2026-09-16/gamer-review-r16/GAMER_SCORECARD_100.r191-absolute-20261031.md` — 행 이름·번호·이전 점수·행별 조건 상세.
4. 음성 기계 지표 `F:/temp/voice_metrics_all.json` (음성 행 72·73·74~78 의 측정 조건, 파일 읽기만).

## 채점 규칙 (절대 기준)
- 행마다 기준표의 「95점이 되려면」 문장을 **측정 가능한 조건 원자(atom)** 로 쪼갠다(k개). 각 조건을 `충족 / 미충족 / 에이전트 측정 불가` 로 판정하고 **측정값과 임계값, 근거 파일·명령·단계**를 적는다.
- 에이전트가 할 수 없는 것(소리를 듣는 것, 사람 독해, 실기기, 낭독기)은 `측정 불가` 로 두고 **미충족으로 센다.** 소리를 들은 것처럼 쓰지 않는다.
- **행 점수 = 95 − 25 × (미충족+측정불가 수 ÷ k)**, 소수 첫째 자리까지 계산 후 반올림. k=1 인 행은 임계값까지 선형 진척이 측정되면(예: 문서 높이 3,000px→2,400px 기준) 진척 비율로 부분 점수를 주고 그 계산을 적는다.
- 기준표의 「상한」보다 높게 줄 수 없다. 기준이 모호한 행은 해석을 한 줄로 적고 보수적으로 읽는다.
- 이전(r153 절대) 점수와 비교해 **내려가는 행**이 나오면 그대로 적는다(회귀로 보이는 것은 별도 표로 모은다). 이전 채점이 틀렸다고 판단되는 행(측정 방법 문제)은 「이전 채점 정정」 표에 따로 적는다.
- 구간합과 총합을 계산해 검산한다(100행, 95 이상 4행은 이전 점수 유지 후 필요하면 확인해 조정).

## 산출물
1. `G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/2026-10-31/rescore-r192/SCORE_PART_FJ.md` — 다음 모양으로만 쓴다(합치는 스크립트 `rescore-split/merge_rescore_parts.py` 가 읽는다):
   - `## 행 51-100` 제목 아래 표. 열은 이전 채점표의 `## 100행` 표와 **똑같이**(`| 번호 | 이름 | 점수 | 이전 | 차 | 충족 m/k | 미충족(N)·측정불가(U) 항목 | 핵심 측정값 |`), 점수 칸은 `**88**` 처럼 굵게, 행 51~100 전부 한 줄씩.
   - `## 내려간 행` (이전보다 내려간 행만, 원인 한 줄).
   - `## 승인으로 Y 처리한 원자` (행·원자·근거).
   - `## 측정 불가로 둔 조건 (다음 측정 레인이 채울 것)` (행·조건·왜 측정표에 없는지).
   - `## 구간 합계` — 이 레인 구간(F~J)별 점수 합을 한 줄씩(`| A | 894 |` 모양).
2. **최종 메시지(한국어, 250단어 이내)와 같은 내용을 `G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/2026-10-31/rescore-r192/SCORE_REPORT_FJ.md` 에도 쓴다**: 구간별 합, 이전 대비 오른·내려간 행, 가장 큰 격차 5행, 측정 불가 목록 개수.

## 멈춤 조건
`G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/2026-10-31/rescore-r192/SCORE_PART_FJ.md` 를 완성했을 때, 측정표가 없을 때(바로 보고), 한도에 닿았을 때(어느 행까지 했는지 적고 저장).
