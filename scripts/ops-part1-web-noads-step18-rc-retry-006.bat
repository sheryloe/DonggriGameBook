@echo off
setlocal
chcp 65001 >nul
cd /d "G:\Donggri_DevDrive\repos\DonggrolGameBook"
node scripts\ops-part1-web-noads-step18-rc-retry-006.mjs %*
set "TASK_EXIT=%ERRORLEVEL%"
echo [STEP-18 RC retry-006] exit=%TASK_EXIT%
exit /b %TASK_EXIT%
