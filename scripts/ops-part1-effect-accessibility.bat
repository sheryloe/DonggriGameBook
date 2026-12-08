@echo off
setlocal
chcp 65001 >nul
set "TASK_REPO=G:\Donggri_DevDrive\repos\DonggrolGameBook"
cd /d "%TASK_REPO%"
node scripts\ops-part1-effect-accessibility.mjs %*
set "TASK_RC=%ERRORLEVEL%"
echo [p1-effect-accessibility] exit=%TASK_RC%
exit /b %TASK_RC%
