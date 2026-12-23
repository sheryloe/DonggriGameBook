@echo off
setlocal
chcp 65001 >nul
set "TASK_REPO=G:\Donggri_DevDrive\repos\DonggrolGameBook"
pushd "%TASK_REPO%" || exit /b 1
node scripts\ops-part1-semantic-path-authority-refresh-retry-005.mjs %*
set "TASK_RC=%ERRORLEVEL%"
popd
echo [P1 semantic path authority refresh retry 005] exit=%TASK_RC%
exit /b %TASK_RC%
