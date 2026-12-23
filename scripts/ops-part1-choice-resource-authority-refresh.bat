@echo off
setlocal
chcp 65001 >nul
set "TASK_ROOT=G:\Donggri_DevDrive\repos\DonggrolGameBook"
pushd "%TASK_ROOT%" || exit /b 1
if "%~1"=="" (
  node scripts\ops-part1-choice-resource-authority-refresh.mjs
) else (
  node scripts\ops-part1-choice-resource-authority-refresh.mjs %*
)
set "TASK_EXIT=%ERRORLEVEL%"
popd
echo [P1 choice resource authority refresh] exit=%TASK_EXIT%
exit /b %TASK_EXIT%
