@echo off
setlocal
chcp 65001 >nul
set "TASK_ROOT=G:\Donggri_DevDrive\repos\DonggrolGameBook"
cd /d "%TASK_ROOT%"
node scripts\ops-part1-web-noads-step07-public-data-contract.mjs %*
set "TASK_RC=%ERRORLEVEL%"
echo [STEP-07 public data contract] exit=%TASK_RC%
exit /b %TASK_RC%
