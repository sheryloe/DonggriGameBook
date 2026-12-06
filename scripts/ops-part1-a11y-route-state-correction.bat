@echo off
setlocal
chcp 65001 >nul
set "TASK_ROOT=G:\Donggri_DevDrive\repos\DonggrolGameBook"
cd /d "%TASK_ROOT%"
node scripts\ops-part1-a11y-route-state-correction.mjs %*
set "TASK_RC=%ERRORLEVEL%"
echo [p1-a11y-route-state-correction] exit=%TASK_RC%
exit /b %TASK_RC%
