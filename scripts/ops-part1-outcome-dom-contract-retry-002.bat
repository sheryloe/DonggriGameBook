@echo off
setlocal
chcp 65001 >nul
set "TASK_ROOT=G:\Donggri_DevDrive\repos\DonggrolGameBook"
pushd "%TASK_ROOT%" || exit /b 1
node scripts\ops-part1-outcome-dom-contract-retry-002.mjs %*
set "TASK_RC=%ERRORLEVEL%"
popd
echo [P1 outcome DOM contract retry 002] exit=%TASK_RC%
exit /b %TASK_RC%
