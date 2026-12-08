@echo off
setlocal
chcp 65001 >nul
cd /d "G:\Donggri_DevDrive\repos\DonggrolGameBook"
node scripts\ops-part1-web-noads-step16-core-build-retry-005.mjs %*
set "TASK_EXIT=%ERRORLEVEL%"
echo [STEP-16 core build retry-005] exit=%TASK_EXIT%
exit /b %TASK_EXIT%
