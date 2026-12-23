@echo off
setlocal
chcp 65001 >nul
set "TASK_REPO=G:\Donggri_DevDrive\repos\DonggrolGameBook"
set "TASK_SCRIPT=%TASK_REPO%\scripts\ops-part1-d07-d17-sdd-terminal-finalization.mjs"
if not exist "%TASK_SCRIPT%" exit /b 2
pushd "%TASK_REPO%"
node "%TASK_SCRIPT%" %*
set "TASK_RC=%ERRORLEVEL%"
popd
exit /b %TASK_RC%
