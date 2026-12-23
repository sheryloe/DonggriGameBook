@echo off
setlocal
chcp 65001 >nul
cd /d "G:\Donggri_DevDrive\repos\DonggrolGameBook"
node scripts\ops-part1-web-noads-step18-rc-verification.mjs %*
set "TASK_EXIT=%ERRORLEVEL%"
echo [STEP-18 RC verification] exit=%TASK_EXIT%
exit /b %TASK_EXIT%
