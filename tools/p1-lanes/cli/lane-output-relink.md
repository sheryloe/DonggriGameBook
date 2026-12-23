# 레인 지시: output 링크 문제 해결 (파일 시스템 작업만, 소스 변경 없음)

먼저 `G:\Donggri_DevDrive\repos\DonggrolGameBook\tools\p1-lanes\cli\P1_LANE_WORKER_BRIEF.md` 의 「절대 하지 않는 것」을 읽고 따른다(커밋·푸시·삭제·production 배포 금지 등). 이번 레인은 **소스 파일을 하나도 고치지 않는다**(`apps/`·`packages/`·`scripts/`·`docs/`·`private/` 읽기만). 공통 규정 `G:\Donggri_DevDrive\AGENTS.md` 의 「삭제·이동·광범위 경로 변경 전에는 절대 경로, 대상 범위, 백업과 복구 경로를 확인한다」「정션이나 reparse point는 링크와 대상 경로를 확인한 후 처리한다」를 따른다. 작업 폴더 `G:\Donggri_DevDrive\repos\DonggrolGameBook`, 브랜치 `p1/r129-release`, 최신 커밋 `b31067d`. 시작 전에 이 저장소를 쓰는 다른 작업자·서버가 없는지 확인한다(`Get-CimInstance Win32_Process` 로 명령줄에 `DonggrolGameBook` 이 든 node·python·claude, 자기 자신 제외). `tools/p1-lanes/measure/_m.mjs`·`_s.mjs` 는 옛 임시 파일이니 건드리지 않는다.

## 사실 (앱 세션이 직접 확인함, 2026-10-26)
- `G:\Donggri_DevDrive\repos\DonggrolGameBook\output` 은 **2026-10-22 23:14 에 junction 으로 바뀌었다.** 대상 `E:\DonggriPlatform_Asset\repo-data\DonggrolGameBook\output`. 저장소의 다른 폴더(`apps`, `packages`, `docs`, `public`, `private`, `node_modules`)는 전부 G: 의 실제 폴더다. 같은 날 밤 다른 프로젝트 폴더도 `E:\DonggriPlatform_Asset\repo-data\<프로젝트>` 로 옮겨졌다.
- **옮긴 이유는 용량이다(사용자 확인).** E: 대상은 28,537 폴더·66,181 파일·14,981,256,341 바이트(약 15GB), 최상위 항목 105개. 그래서 **전체를 G: 로 되돌려 복사하지 않는다.** G: 여유는 약 108GB 지만 사용자가 부피 큰 것은 E: 에 두기를 원한다.
- 품질 계약 검사가 이것 때문에 막힌다. `npm run -s qa:part1:9500-quality-contract` 결과: `Error: quality_closure_realpath_escape:output/part1-flow-audit/browser-01-briefing.png`. 원인 코드는 `scripts/audit-part1-9500-quality-contract.mjs` 의 `readRegular`(약 475~480행): 파일의 `fs.realpathSync.native` 가 저장소 루트(G:) 아래가 아니면 거절한다. 이 검사가 릴리스 체인의 content-guard 마지막에 들어 있어서 새 릴리스를 배포할 수 없다. 검사 코드는 고정 계약에 묶여 있으니 **고치지 않는다.**
- 이 감사가 읽는 폴더: `output/part1-flow-audit`(6파일), `output/part1-long-route`, `output/part1-quality-evidence`. 오탐 없이 통과하려면 이 폴더들의 **실제 경로가 G: 안**이어야 한다. 이 외에 content-guard 안의 다른 검사(예: `qa:part1:bounded-state-reachability` 가 `output/part1-five-ending-dispatch/<엔딩>/result.json` 을 읽고 소스 파일과 mtime 으로 신선도를 비교한다)도 `output` 아래를 읽거나 쓴다.

## 목표 상태
`G:\...\output` 이 **실제 폴더**이고,
1. 검사가 읽거나 쓰는 폴더는 **G: 에 실제 폴더**로 있다(내용은 E: 에서 복사, 수정 시각 보존).
2. 나머지 최상위 폴더는 **E: 의 같은 이름 폴더를 가리키는 junction** 으로 유지한다(경로가 끊기지 않게). 최상위 낱개 파일은 G: 로 복사한다(합계가 1GB 를 넘으면 멈추고 보고).
3. E: 는 **읽기만** 한다(쓰기·삭제·이름 변경 금지).
4. 옛 junction 은 삭제하지 않고 **이름만 바꿔 보존**한다.

## 절차 (순서대로, 한 단계씩)
0. **기록**: `Get-Item output -Force | Format-List *` 의 LinkType·Target·Attributes 와 `E:\...\output` 최상위 항목 목록(이름·종류)을 영수증에 남긴다. 재귀 크기 계산은 하지 않는다(15GB, 66k 파일이라 느림).
1. **옛 링크 이름 바꾸기**: `Rename-Item -LiteralPath output -NewName output.__e_link_20261026`. 바꾼 뒤 `E:\...\output` 이 그대로이고 이 링크가 같은 대상을 가리키는지 확인.
2. **실제 폴더 만들기**: `New-Item -ItemType Directory output`.
3. **필수 폴더 복사**(PowerShell 에서 `robocopy`; Git Bash 는 `/E` 를 경로로 바꾸니 쓰지 않는다): `part1-flow-audit`, `part1-long-route`, `part1-quality-evidence`, `part1-five-ending-dispatch`, 그리고 사용자가 쓰는 작은 폴더 `b2-listen-all`, `oh-voice-compare`, `seo-voice-compare`, `han-voice-compare`, `b2-gap-sample`, `b2-sample`. 옵션은 `/E /COPY:DAT /DCOPY:T /R:1 /W:1 /NFL /NDL /NP`. **`/MIR`·`/PURGE`·`/MOVE` 는 절대 쓰지 않는다.** 폴더가 E: 에 없으면 건너뛰고 기록.
4. **검사로 나머지 필수 폴더 찾기**: `npm run -s qa:part1:9500-quality-contract < /dev/null`(Bash) 이 통과하는지 본다. 실패 메시지가 가리키는 폴더를 3번과 같은 방식으로 G: 로 복사하고 다시 한다(최대 3회, 그래도 안 되면 멈추고 보고).
5. **나머지 최상위 폴더를 junction 으로**: E: 최상위 폴더 중 G: 에 아직 없는 이름마다 `cmd /c mklink /J "G:\...\output\<이름>" "E:\...\output\<이름>"`. 기존 이름 위에 덮어쓰지 않는다. 낱개 파일은 복사.
6. **최종 검증**: (a) `npm run -s qa:part1:9500-quality-contract` 통과, (b) `npm run qa:part1:content-guard < /dev/null > F:\temp\output_relink_guard.log 2>&1` 를 **한 번**, 백그라운드로 돌려 마지막 줄이 `exit` 0 인지 확인(약 5~8분. 메모리 부족 `ArrayMemoryError` 가 나면 5분 뒤 한 번만 다시), (c) 3개 감사 폴더의 realpath 가 G: 안인지 `node` 로 확인, (d) junction 모두 대상이 존재하는지 확인, (e) `git status --short` 에 내가 건드리지 않은 추적 파일 변경이 없는지(content-guard 가 `docs/ops/*AUDIT*.json|md` 의 `generated_at` 만 바꾸는 것은 정상이다. 그것들은 `git show HEAD:<경로> > <경로>` 로 HEAD 바이트로 되돌린다). `runtimeClosure.json`·`PART1_CHAPTER_QUALITY.json` 등이 바뀌었다면 보고만 하고 되돌리지 않는다.
7. **영수증**: `G:\Donggri_DevDrive\storage\codex-control\specs\20260907-donggrolgamebook-p1-quest-redesign-v1\evidence\DonggrolGameBook\2026-10-26\output-relink-receipt.json` 에 한 일(명령, 시각, 복사한 폴더와 파일 수, 만든 junction 목록, 보존한 옛 링크 이름)과 **되돌리는 법**(새 `output` 의 이름을 바꾸고 `output.__e_link_20261026` 을 원래 이름으로)을 적는다.

## 멈춤 조건
검사가 `quality_closure_realpath_escape` 외의 이유로 실패할 때(이유와 함께 보고), 복사 용량이 예상(필수 폴더 합 수백 MB)을 크게 넘을 때, E: 쪽에서 읽기 오류가 날 때, 규정과 충돌하는 상황을 만났을 때. 멈추면 그 시점 상태를 영수증에 적고 보고한다. 중간까지 한 일을 되돌리지 않는다.

## 최종 보고 (한국어, 350단어 이내)
단계별 한 일, G: 에 실제로 둔 폴더 목록과 크기, 만든 junction 수, 검사 결과(9500 계약 통과 여부, content-guard exit), 예상 밖 발견, 되돌리는 법, 남은 위험.
