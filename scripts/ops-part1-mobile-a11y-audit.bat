@echo off
setlocal
chcp 65001 >nul
set "TASK_ROOT=G:\Donggri_DevDrive\repos\DonggrolGameBook"
cd /d "%TASK_ROOT%"
node scripts\ops-part1-mobile-a11y-audit.mjs %*
set "TASK_RC=%ERRORLEVEL%"
echo [p1-mobile-a11y-audit] exit=%TASK_RC%
exit /b %TASK_RC%
