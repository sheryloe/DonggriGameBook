---
doc_id: GOV-001
version: V002
date: 260825
version_label: V002 - 260825
status: superseded
superseded_by: private/story/world/story-bible/CANON_VERSION_POLICY.md
supersedes: V001 - 260825
owner_spec: 20260825-donggrolgamebook-p1-p4-storyline-integrity-v1
---

# 문서 거버넌스 — **폐기됨. `CANON_VERSION_POLICY.md`로 통합**

**V002 - 260825**

## 결론

이 문서(V001)와 `docs/story/VERSION_REGISTRY.csv`는 **`private/story/world/story-bible/CANON_VERSION_POLICY.md` + `CANON_VERSION_REGISTRY.csv`로 통합됐다.**

같은 시각(2026-08-25 23:05~23:11)에 두 세션이 각각 문서 버전 관리 체계를 만들었고, 대조 결과 **canon 라인이 모든 핵심 항목에서 우위**였다. 설계문서 라인이 둘로 갈리면 canon 코퍼스와 게임 데이터가 어긋난 것과 같은 사고가 반복되므로 하나로 합친다.

`CANON_VERSION_POLICY.md` §삭제 금지에 따라 이 파일과 `VERSION_REGISTRY.csv`를 삭제하지 않고 스탬프만 남긴다.

## 통합 판정 근거

| 항목 | canon 라인 | 이 문서(V001) | 채택 |
|---|---|---|---|
| 등록 범위 | **81행** — `concept_arc_01_05`(9) · `world/*.md` · `design/`(5) · `presentation/`(6) 포함 | 53행 — `story-bible/` + `docs/ops/`만 | **canon** |
| 버전 승급 | **식별→결정→반영→동결 한 바퀴에 1회.** "결정 1건 = 버전 1개가 아니다" | "의미가 바뀌면 올린다" | **canon** |
| 진행 중 상태 | `V001-draft` + `frozen_on` 공란 | 표현 없음 | **canon** |
| 충돌 추적 | `conflicts` 열 태그 — 대장이 곧 화해 작업목록 | 없음 | **canon** |
| 계층 구분 | `layer` = `1-데이터` / `2-문서` / `3-감사` | 없음 | **canon** |
| 충돌 우선순위 | **자산 > 게임 데이터 > canon 문서** | 게임 데이터 > canon | **canon** |
| 무결성 | `bytes` | `sha256_16` | **이 문서** → canon으로 이관 제안 |
| 작업 생애주기 | 없음 | `DEFECT_REGISTER.csv` Open/Close | **이 문서** → 별도 층으로 존치 |

## 통합 후 문서 층 구조

```
1층 · 문서 대장 (정본)
    private/story/world/story-bible/CANON_VERSION_POLICY.md
    private/story/world/story-bible/CANON_VERSION_REGISTRY.csv     81행
        ↑ 무엇이 있고, 어느 버전이며, 무엇과 충돌하는가

2층 · 작업 대장 (존치)
    docs/story/DEFECT_REGISTER.csv                                 WI-00~30 / D-01~07
        ↑ 그 충돌을 누가 언제 어떻게 닫는가

3층 · SDD spec (존치)
    storage/codex-control/specs/20260825-donggrolgamebook-p1-p4-storyline-integrity-v1/
        ↑ 승인 범위 · 웨이브 순서 · evidence
```

**1층이 "무엇"을, 2층이 "언제 닫히는가"를, 3층이 "무슨 권한으로"를 담는다. 중복이 아니다.**

## canon 라인에 이관을 제안하는 것

### 1. `sha256_16` 열 추가

`bytes`만으로는 **같은 길이의 편집을 탐지하지 못한다.** 대장 밖에서 문서가 수정되면 무결성 주장이 무너진다.

```
version_stamp,frozen_on,doc_id,category,path,layer,status,conflicts,source_of_truth,bytes,sha256_16,notes
```

생성기: `scripts/story/gen-version-registry.mjs` (본 spec 산출, ESM). 현재는 폐기된 53행 대장을 만들지만, canon CSV의 열 구조로 재작성하면 그대로 쓸 수 있다.

### 2. `owner_spec` 열 추가 (선택)

어느 spec이 그 행을 바꿨는지 추적. Control Plane SDD와 연결된다.

## 이 통합이 해결한 것

**D-06 (CH08·CH16 제목 정본)이 canon 라인의 자산 우선 규칙으로 닫혔다.** 생성 자산으로 실증:

- `public/generated/images/bg_ch08_broker_midnight_market_primary.webp` → CH08 = **「브로커 심야시장」**
- `public/generated/images/bg_ch16_fracture_harbor_primary.webp` → CH16 = **「균열 항만」**

이로써 CH08은 3자 충돌(`chapters.index.json` "죽은 행정실" / `ch08.json` "봉쇄선의 방" / 자산 "브로커 심야시장")임이 드러났고, 자산이 정본이 된다.

## 이 통합이 넓힌 것

`DEFECT_REGISTER.csv`의 **WI-00(canon 대조) 범위가 37종 → 81종**으로 확대됐다. 이 문서 V001이 놓쳤던 `private/story/concept_arc_01_05/`(P1 초기 컨셉 9종), `part2-4-ending-matrix-v1.md`, `part2-4-story-contract-v2.md`, `part2-4-playtime-budget-v1.md`가 대상에 들어온다.

마지막 3종은 **D-05(P2~P4 분량 방침)의 직접 입력**이다.
