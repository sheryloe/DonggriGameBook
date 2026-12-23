@echo off
setlocal
chcp 65001 >nul
set "TASK_ROOT=G:\Donggri_DevDrive\repos\DonggrolGameBook"
pushd "%TASK_ROOT%" || exit /b 1
if "%~1"=="" (
  node scripts\ops-part1-replay-discovery.mjs
) else (
  node scripts\ops-part1-replay-discovery.mjs %*
)
set "TASK_EXIT=%ERRORLEVEL%"
popd
echo [P1 replay discovery] exit=%TASK_EXIT%
exit /b %TASK_EXIT%
