@echo off
setlocal
chcp 65001 >nul
set "TASK_ROOT=%~dp0.."
pushd "%TASK_ROOT%" || exit /b 1
node scripts\ops-part1-immutable-media-index-retry-004.mjs %*
set "TASK_RC=%ERRORLEVEL%"
popd
echo [p1-immutable-media-index-retry-004] exit=%TASK_RC%
exit /b %TASK_RC%
