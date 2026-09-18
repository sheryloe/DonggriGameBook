@echo off
setlocal
chcp 65001 >nul
set "TASK_ROOT=G:\Donggri_DevDrive\repos\DonggrolGameBook"
cd /d "%TASK_ROOT%"
node scripts\ops-part1-web-noads-step05-c12-25-cell-coverage.mjs %*
set "TASK_RC=%ERRORLEVEL%"
echo [STEP-05 C12 25-cell coverage] exit=%TASK_RC%
exit /b %TASK_RC%
