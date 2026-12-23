@echo off
setlocal
chcp 65001 >nul
set "TASK_SCRIPT=G:\Donggri_DevDrive\repos\DonggrolGameBook\scripts\audit-part1-outcome-presentation.mjs"
node "%TASK_SCRIPT%" %*
set "TASK_EXIT=%ERRORLEVEL%"
echo [part1-outcome-presentation] exit=%TASK_EXIT%
exit /b %TASK_EXIT%
