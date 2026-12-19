@echo off
setlocal
chcp 65001 >nul
set "TASK_ROOT=G:\Donggri_DevDrive\repos\DonggrolGameBook"
pushd "%TASK_ROOT%" || exit /b 2
node scripts\ops-part1-web-noads-step11-responsive-audit-retry.mjs %*
set "TASK_EXIT=%ERRORLEVEL%"
popd
echo [STEP-11-AUDIT-RETRY] exit=%TASK_EXIT%
exit /b %TASK_EXIT%
