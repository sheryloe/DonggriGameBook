@echo off
setlocal
chcp 65001 >nul
set "TASK_ROOT=%~dp0.."
pushd "%TASK_ROOT%" || exit /b 1
node scripts\ops-part1-cloudflare-r2.mjs %*
set "TASK_EXIT=%ERRORLEVEL%"
popd
echo [P1 Cloudflare R2] exit=%TASK_EXIT%
exit /b %TASK_EXIT%
