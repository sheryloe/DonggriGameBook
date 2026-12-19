@echo off
setlocal
chcp 65001 >nul
set "TASK_ROOT=G:\Donggri_DevDrive\repos\DonggrolGameBook"
set "TASK_SCRIPT=%TASK_ROOT%\scripts\ops-part1-web-local-closeout.mjs"

if not exist "%TASK_SCRIPT%" (
  echo [P1 T-011] FAIL: Node 작업 도구를 찾을 수 없습니다.
  exit /b 2
)

echo [P1 T-011] CMD supervisor
echo [P1 T-011] root=%TASK_ROOT%
echo [P1 T-011] args=%*
pushd "%TASK_ROOT%"
node "%TASK_SCRIPT%" %*
set "TASK_EXIT=%ERRORLEVEL%"
popd
echo [P1 T-011] exit=%TASK_EXIT%
exit /b %TASK_EXIT%
