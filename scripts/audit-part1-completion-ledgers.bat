@echo off
setlocal
chcp 65001 >nul
set "TASK_REPO=G:\Donggri_DevDrive\repos\DonggrolGameBook"
set "TASK_SCRIPT=%TASK_REPO%\scripts\audit-part1-completion-ledgers.mjs"

cd /d "%TASK_REPO%" || exit /b 1
node "%TASK_SCRIPT%" %*
set "TASK_EXIT=%ERRORLEVEL%"
echo [audit-part1-completion-ledgers] exit=%TASK_EXIT%
exit /b %TASK_EXIT%
