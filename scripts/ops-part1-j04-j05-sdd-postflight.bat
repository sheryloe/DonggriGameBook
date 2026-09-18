@echo off
setlocal
chcp 65001 >nul
set "TASK_ROOT=%~dp0.."
pushd "%TASK_ROOT%" || exit /b 1
node scripts\ops-part1-j04-j05-sdd-postflight.mjs %*
set "TASK_RC=%ERRORLEVEL%"
popd
echo [p1-j04-j05-sdd-postflight] exit=%TASK_RC%
exit /b %TASK_RC%
