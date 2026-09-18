@echo off
setlocal
chcp 65001 >nul
cd /d "G:\Donggri_DevDrive\repos\DonggrolGameBook"
node scripts\ops-part1-web-noads-step15-public-serving-retry-002.mjs %*
set "TASK_EXIT=%ERRORLEVEL%"
echo [STEP-15 public serving retry-002] exit=%TASK_EXIT%
exit /b %TASK_EXIT%
