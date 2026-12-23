@echo off
setlocal
chcp 65001 >nul
set "TASK_ROOT=G:\Donggri_DevDrive\repos\DonggrolGameBook"
cd /d "%TASK_ROOT%"
echo [APR028] Voicebox batch supervisor
node scripts\generate-apr028-voicebox-batch.mjs %*
set "TASK_EXIT=%ERRORLEVEL%"
if not "%TASK_EXIT%"=="0" (
  echo [실패] batch gate 또는 생성 검증이 실패했습니다. 결정적 실패는 자동 재시도하지 않습니다. code=%TASK_EXIT%
) else (
  echo [성공] 기술 생성 결과를 확인하십시오. 사람 청취와 다음 batch 승인은 별도입니다.
)
exit /b %TASK_EXIT%
