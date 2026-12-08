# 재채점 분리 운영 (r192부터)

이 세션은 지휘만 하고, 측정·채점 작업자는 **전부 ksc0 러너**로 돌린다(사용자 지시). 같은 계정이라 한도를 같이 쓰니 5시간 사용량을 보며 돌린다.

## 순서
1. **측정(M)**: `lane-rescore-<rev>-M.md` 한 개, `--effort high`. 완주·프로브를 돌려 `MEASURE_SUMMARY.md`·`MEASURE_REPORT.md` 를 만든다. 점수는 매기지 않는다.
2. **채점(SA·SB)**: M 이 끝난 뒤에만. `lane-rescore-<rev>-SA.md`(행 1~50, 구간 A~E)와 `-SB.md`(행 51~100, 구간 F~J)를 **동시에** 돌린다(`--effort medium`). 브라우저·서버를 띄우지 않고 측정표만 읽는다. 쓰는 파일이 다르다(`SCORE_PART_AE.md`, `SCORE_PART_FJ.md`).
3. **합치기**: `python -X utf8 merge_rescore_parts.py <AE> <FJ> <out.md> [--expect-total N]`. 행 누락·중복, 구간 합계 불일치는 실패(exit 1)로 막는다. 이 스크립트는 r190 채점표를 둘로 쪼갠 시험에서 총점 8,795 를 재현했고, 행 하나를 빼면 거부했다.
4. 지휘 세션이 합친 결과와 두 보고서로 최종 채점표(`GAMER_SCORECARD_100.<rev>-absolute-<date>.md`)와 보고를 쓴다.

## 지시서 만들기
```
python -X utf8 make_rescore_briefs.py --rev r192 --commit <sha> --preview https://<id>.donggrolgamebook.pages.dev/ ^
  --prev-scorecard <이전 채점표 경로> --prev-total <이전 총점> --changes-file <바뀐 것 목록.md> --date <YYYY-MM-DD>
```
기본 바탕은 같은 폴더(`..`)의 가장 최근 `lane-rescore-absolute-r*.md` 이다.

## 러너 명령 (BloggerGent 폴더에서)
```
python -X utf8 scripts\claude_cli_runner.py run --task rescore-<rev>-M --prompt-file <M 지시서> --account ksc0 --model claude-sonnet-5-5 --effort high --cwd G:\Donggri_DevDrive\repos\DonggrolGameBook --timeout 10800
```
채점 둘은 `--task rescore-<rev>-SA`/`-SB`, `--effort medium`, 같은 방식.

## 아직 검증하지 않은 것
분리 방식과 한 작업자가 다 하는 방식의 점수가 같은지는 비교하지 않았다. r192 첫 실행에서 같은 측정 결과로 두 방식을 돌려 점수 차를 확인한다(차가 크면 분리를 접는다).
