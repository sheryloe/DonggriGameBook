@echo off
setlocal
chcp 65001 >nul
cd /d "G:\Donggri_DevDrive\repos\DonggrolGameBook"
node scripts\ops-part1-web-noads-step18-node-runner-env-fix.mjs %*
set "TASK_EXIT=%ERRORLEVEL%"
echo [STEP-18 node runner env fix] exit=%TASK_EXIT%
exit /b %TASK_EXIT%
