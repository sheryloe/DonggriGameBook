#!/usr/bin/env python
"""Builds the three r192+ rescore briefs (measure, score rows 1-50, score rows 51-100) from the last full rescore brief.

Usage (from anywhere):
  python -X utf8 make_rescore_briefs.py --rev r192 --commit <sha> --preview https://<id>.donggrolgamebook.pages.dev/ \
      --prev-scorecard <path to previous GAMER_SCORECARD_100.*.md> --prev-total 8795 --changes-file <md with the "what changed" bullets> --date 2026-10-31

Output: lane-rescore-<rev>-M.md, lane-rescore-<rev>-SA.md (rows 1-50, bands A-E), lane-rescore-<rev>-SB.md (rows 51-100, bands F-J) in tools/p1-lanes/cli/.
All three run on the ksc0 runner (user decision 2026-10-31: this session only commands; every worker is ksc0).
"""
import argparse, re, pathlib

CLI = pathlib.Path(__file__).resolve().parent.parent
EVID = "G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook"
CRIT = "G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/2026-10-21/P1_ROW_95_CRITERIA.md"
SC_DIR = EVID + "/2026-09-16/gamer-review-r16"


def sections(text):
    parts = re.split(r"(?m)^## ", text)
    intro = parts[0]
    out = {}
    for p in parts[1:]:
        head, _, body = p.partition("\n")
        out[head.strip()] = "## " + head.strip() + "\n" + body.rstrip() + "\n"
    return intro, out


def pick(secs, prefix):
    for k, v in secs.items():
        if k.startswith(prefix):
            return v
    raise SystemExit(f"base brief has no section starting with: {prefix}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--rev", required=True)
    ap.add_argument("--commit", required=True)
    ap.add_argument("--preview", required=True)
    ap.add_argument("--prev-scorecard", required=True)
    ap.add_argument("--prev-total", required=True)
    ap.add_argument("--changes-file", required=True)
    ap.add_argument("--date", required=True)
    ap.add_argument("--base-brief", default=None, help="default: newest lane-rescore-absolute-r*.md next to this folder")
    a = ap.parse_args()

    base = pathlib.Path(a.base_brief) if a.base_brief else sorted(CLI.glob("lane-rescore-absolute-r*.md"))[-1]
    text = base.read_text(encoding="utf-8")
    intro, secs = sections(text)
    changes = pathlib.Path(a.changes_file).read_text(encoding="utf-8").strip()
    rev = a.rev
    ev_dir = f"{EVID}/{a.date}/rescore-{rev}"
    tmp = f"F:/temp/rescore-{rev}"
    measure_md = f"{ev_dir}/MEASURE_SUMMARY.md"

    worker = "먼저 `G:\\Donggri_DevDrive\\repos\\DonggrolGameBook\\tools\\p1-lanes\\cli\\P1_LANE_WORKER_BRIEF.md` 를 읽고 규칙을 따른다(커밋·푸시·삭제·production 배포 금지, `rm` 쓰지 않기, 프로세스를 이름으로 죽이지 않기). 이번 실행 계정은 ksc0 이다(브리프의 계정 이름이 달라도 규칙은 같다). 작업 폴더 `G:\\Donggri_DevDrive\\repos\\DonggrolGameBook`, 브랜치 `p1/r129-release`, 최신 커밋 `{a.commit}`(릴리스 {rev})."
    changes_sec = f"## {rev} 에서 바뀐 것 (측정 대상 힌트 — 믿지 말고 직접 측정할 것)\n{changes}\n"
    build = f"## 대상 빌드\npreview `{a.preview}` ({rev}, 체인 통과). 로컬 작업 트리는 같은 소스(HEAD)다. production(r136)은 비교용으로만 쓴다. 이전 절대 채점은 **{a.prev_total}점**, 채점표 `{a.prev_scorecard}`.\n"

    # ---------- M: measure only ----------
    # the base brief's 「입력」 items 2 and 3 name the previous release's scorecard and preview; the 「대상 빌드」 section above replaces them
    inputs_m = "\n".join(l for l in pick(secs, "입력").splitlines() if not re.match(r"^[23]\. ", l)) + "\n"
    m = f"""# 레인 지시: 측정 {rev} — 점수 없이 측정값만 (소스·장 데이터 변경 없음)

{worker} 이 레인은 **점수를 매기지 않는다**(점수는 다음 채점 레인 2개가 이 측정표로 매긴다). 어떤 추적 파일도 고치지 않는다(`apps/`·`packages/`·`scripts/`·`docs/`·`private/`·`public/` 읽기만). 만들 수 있는 것은 `tools/p1-lanes/measure/` 의 새 프로브(필요할 때)와 `{tmp}/` 결과물, 증거 폴더 `{ev_dir}/` 의 `MEASURE_SUMMARY.md` 뿐이다. 시작 전에 이 저장소를 쓰는 다른 작업자·서버가 없는지 확인한다(`Get-CimInstance Win32_Process`, 명령줄에 `DonggrolGameBook` 이 든 node·python·claude, 자기 자신 제외). 브라우저는 한 번에 하나만 띄운다.

## 목적
기준표 {CRIT} 의 「95점이 되려면」 조건 중 **에이전트가 기계로 잴 수 있는 것**을 이번 빌드에서 모두 재서, 행 번호별 측정표를 만든다. 채점 레인 2개(행 1~50, 51~100)는 브라우저를 띄우지 않고 이 표와 이전 채점표만 읽는다. 그래서 측정이 빠진 조건은 채점에서 「측정 불가」로 깎인다. 빠뜨리지 않는 것이 이 레인의 일이다.

{changes_sec}
{build}
{inputs_m}
{pick(secs, "측정 (")}
{pick(secs, "측정 도구 메모")}
## 산출물
1. `{measure_md}` — 행 번호 1~100 순서로, 행마다 아래 열의 표 한 줄 이상: `행 | 조건(기준표 문장 일부) | 측정값 | 임계값 | 판정 힌트(통과/미달/잴 수 없음) | 근거(파일·명령·단계)`. **변경이 없고 이번에 새로 재지 않은 행**은 「이번에 안 잼 — 이전 값 이어받음(어느 채점표 몇 행)」이라고 쓴다. 소리·실기기·낭독기·사람 독해는 「잴 수 없음」으로 적는다(소리를 들은 것처럼 쓰지 않는다).
2. 원시 결과(`summary.json`, 프로브 출력, 캡처)는 `{tmp}/` 아래에 두고 표에서 경로로 가리킨다.
3. 끝에 「새로 찾은 결함(재현 절차)」, 「한계」, 「측정에 쓴 완주 판 목록(전략·화면 폭·결과)」을 적는다.
4. **최종 메시지(한국어, 250단어 이내)와 같은 내용을 `{ev_dir}/MEASURE_REPORT.md` 에도 쓴다**(마지막 메시지가 사라질 수 있다): 측정한 행 수, 새로 안 잰 행 수, 새 결함, 완주 판 수와 결과.

## 멈춤 조건
측정표를 완성했을 때, 같은 이유로 측정이 두 번 실패했을 때, 한도에 닿았을 때(어느 행까지 했는지 적고 저장), 메모리 부족(`ArrayMemoryError`, 커밋 메모리 60GB 이상)이면 5분 쉬고 한 번만 다시. 브라우저·DEV 서버를 남기지 않는다.
"""
    (CLI / f"lane-rescore-{rev}-M.md").write_text(m, encoding="utf-8", newline="")

    # ---------- S: score only ----------
    def score(tag, lo, hi, bands):
        part = f"{ev_dir}/SCORE_PART_{tag}.md"
        return f"""# 레인 지시: 채점 {rev}-{tag} — 행 {lo}~{hi} (구간 {bands}) 채점만 (측정·브라우저·소스 변경 없음)

{worker} 이 레인은 **측정하지 않는다.** 브라우저·DEV 서버·QA 서버·프로브를 실행하지 않고, 어떤 추적 파일도 고치지 않는다. 입력은 측정표 `{measure_md}` (원시 결과 `{tmp}/`), 이전 채점표, 기준표뿐이다. 만드는 것은 `{part}` 하나이다. 측정표가 아직 없거나 `MEASURE_REPORT.md` 가 없으면 바로 멈추고 그 사실만 보고한다. 같은 일을 하는 다른 채점 레인이 나머지 행을 동시에 채점하니 **행 {lo}~{hi} 밖은 건드리지 않는다**(파일도 다르다).

## 목적
점수는 「바뀐 것만 올리는 델타」가 아니라 95점 기준표를 절대 기준으로 매긴다. 행 {lo}~{hi} 에 대해 {rev} 점수를 확정하고 이전 채점({a.prev_total}점)과 비교한다. 측정값은 측정표에서 가져온다 — 측정표에 없는 조건은 새로 재지 말고 **측정 불가로 두고 목록에 모은다**(다음 측정 레인이 채운다). 이전 채점표 값과 같은 증거(변경 없음)는 이어받아도 되지만 근거를 적는다.

{changes_sec}
{build}
{pick(secs, "사용자 승인")}
## 입력 (읽을 것)
1. 측정표 `{measure_md}` 와 `{ev_dir}/MEASURE_REPORT.md`.
2. 기준표 `{CRIT}` 의 행 {lo}~{hi}. (95점 이상이었던 행 21·69·91·97 은 표에 없으니 이전 채점표 값과 메모로 확인만 한다.)
3. 이전 절대 채점표 `{a.prev_scorecard}` — 행 이름·번호·이전 점수·행별 조건 상세.
4. 음성 기계 지표 `F:/temp/voice_metrics_all.json` (음성 행 72·73·74~78 의 측정 조건, 파일 읽기만).

{pick(secs, "채점 규칙")}
## 산출물
1. `{part}` — 다음 모양으로만 쓴다(합치는 스크립트 `rescore-split/merge_rescore_parts.py` 가 읽는다):
   - `## 행 {lo}-{hi}` 제목 아래 표. 열은 이전 채점표의 `## 100행` 표와 **똑같이**(`| 번호 | 이름 | 점수 | 이전 | 차 | 충족 m/k | 미충족(N)·측정불가(U) 항목 | 핵심 측정값 |`), 점수 칸은 `**88**` 처럼 굵게, 행 {lo}~{hi} 전부 한 줄씩.
   - `## 내려간 행` (이전보다 내려간 행만, 원인 한 줄).
   - `## 승인으로 Y 처리한 원자` (행·원자·근거).
   - `## 측정 불가로 둔 조건 (다음 측정 레인이 채울 것)` (행·조건·왜 측정표에 없는지).
   - `## 구간 합계` — 이 레인 구간({bands})별 점수 합을 한 줄씩(`| A | 894 |` 모양).
2. **최종 메시지(한국어, 250단어 이내)와 같은 내용을 `{ev_dir}/SCORE_REPORT_{tag}.md` 에도 쓴다**: 구간별 합, 이전 대비 오른·내려간 행, 가장 큰 격차 5행, 측정 불가 목록 개수.

## 멈춤 조건
`{part}` 를 완성했을 때, 측정표가 없을 때(바로 보고), 한도에 닿았을 때(어느 행까지 했는지 적고 저장).
"""

    (CLI / f"lane-rescore-{rev}-SA.md").write_text(score("AE", 1, 50, "A~E"), encoding="utf-8", newline="")
    (CLI / f"lane-rescore-{rev}-SB.md").write_text(score("FJ", 51, 100, "F~J"), encoding="utf-8", newline="")
    print("wrote", [f"lane-rescore-{rev}-{x}.md" for x in ("M", "SA", "SB")])


if __name__ == "__main__":
    main()
