@echo off
setlocal
chcp 65001 >nul
set "TASK_ROOT=G:\Donggri_DevDrive\repos\DonggrolGameBook"
if not exist "%TASK_ROOT%\scripts\run-apr028-toss-evidence-build.mjs" (
  echo [실패] evidence build runner를 찾을 수 없습니다.
  exit /b 2
)
cd /d "%TASK_ROOT%"
echo [APR028] Toss evidence-only build preflight
node scripts\run-apr028-toss-evidence-build.mjs %*
set "TASK_EXIT=%ERRORLEVEL%"
if not "%TASK_EXIT%"=="0" (
  echo [실패] 결정적 사전조건 또는 build gate가 실패했습니다. 자동 재시도하지 않습니다. code=%TASK_EXIT%
) else (
  echo [성공] evidence-only technical build가 새 F staging 경로에 생성됐습니다.
)
exit /b %TASK_EXIT%
