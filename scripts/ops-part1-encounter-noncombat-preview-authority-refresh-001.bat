@echo off
setlocal
chcp 65001 >nul
set "TASK_REPO=G:\Donggri_DevDrive\repos\DonggrolGameBook"
set "TASK_SCRIPT=%TASK_REPO%\scripts\ops-part1-encounter-noncombat-preview-authority-refresh-001.mjs"
cd /d "%TASK_REPO%"
node "%TASK_SCRIPT%" %*
set "TASK_EXIT=%ERRORLEVEL%"
echo [p1-encounter-noncombat-preview-authority-refresh-001] exit=%TASK_EXIT%
exit /b %TASK_EXIT%
