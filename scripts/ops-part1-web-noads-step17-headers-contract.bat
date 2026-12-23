@echo off
setlocal
chcp 65001 >nul
cd /d "G:\Donggri_DevDrive\repos\DonggrolGameBook"
node scripts\ops-part1-web-noads-step17-headers-contract.mjs %*
set "TASK_EXIT=%ERRORLEVEL%"
echo [STEP-17 headers contract] exit=%TASK_EXIT%
exit /b %TASK_EXIT%
