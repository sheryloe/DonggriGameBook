@echo off
setlocal
chcp 65001 >nul
set "TASK_REPO=G:\Donggri_DevDrive\repos\DonggrolGameBook"
pushd "%TASK_REPO%" || exit /b 1
node scripts\ops-part1-c12-current-authority-refresh-002.mjs %*
set "TASK_RC=%ERRORLEVEL%"
popd
echo [P1 C12 current authority refresh 002] exit=%TASK_RC%
exit /b %TASK_RC%
