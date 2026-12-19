@echo off
setlocal
chcp 65001 >nul
set "TASK_REPO=G:\Donggri_DevDrive\repos\DonggrolGameBook"
set "TASK_SCRIPT=%TASK_REPO%\scripts\ops-part1-web-noads-step04-c04-choice-truth-authority.mjs"
cd /d "%TASK_REPO%"
node "%TASK_SCRIPT%" %*
set "TASK_EXIT=%ERRORLEVEL%"
echo [p1-web-noads-step04-c04-choice-truth-authority] exit=%TASK_EXIT%
exit /b %TASK_EXIT%
