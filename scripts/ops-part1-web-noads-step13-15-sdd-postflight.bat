@echo off
setlocal
chcp 65001 >nul
cd /d "G:\Donggri_DevDrive\repos\DonggrolGameBook"
node scripts\ops-part1-web-noads-step13-15-sdd-postflight.mjs %*
set "TASK_EXIT=%ERRORLEVEL%"
echo [STEP-13~15 SDD postflight] exit=%TASK_EXIT%
exit /b %TASK_EXIT%
