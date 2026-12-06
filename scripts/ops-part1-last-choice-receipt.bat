@echo off
setlocal
chcp 65001 >nul
set "TASK_ROOT=%~dp0.."
pushd "%TASK_ROOT%" || exit /b 1
node scripts\ops-part1-last-choice-receipt.mjs %*
set "TASK_RC=%ERRORLEVEL%"
popd
echo [part1-last-choice-receipt] exit=%TASK_RC%
exit /b %TASK_RC%
