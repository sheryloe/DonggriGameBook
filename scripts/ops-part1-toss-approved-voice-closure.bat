@echo off
setlocal
chcp 65001 >nul
set "TASK_REPO=G:\Donggri_DevDrive\repos\DonggrolGameBook"
pushd "%TASK_REPO%"
node scripts\ops-part1-toss-approved-voice-closure.mjs %*
set "TASK_RC=%ERRORLEVEL%"
popd
exit /b %TASK_RC%
