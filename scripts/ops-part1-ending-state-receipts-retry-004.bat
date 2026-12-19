@echo off
setlocal
chcp 65001 >nul
set "TASK_ROOT=G:\Donggri_DevDrive\repos\DonggrolGameBook"
pushd "%TASK_ROOT%" || exit /b 1
if "%~1"=="" (
  node scripts\ops-part1-ending-state-receipts-retry-004.mjs
) else (
  node scripts\ops-part1-ending-state-receipts-retry-004.mjs %*
)
set "TASK_EXIT=%ERRORLEVEL%"
popd
echo [P1 ending state receipts retry 004] exit=%TASK_EXIT%
exit /b %TASK_EXIT%
