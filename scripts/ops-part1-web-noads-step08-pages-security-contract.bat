@echo off
setlocal
chcp 65001 >nul
set "TASK_ROOT=G:\Donggri_DevDrive\repos\DonggrolGameBook"
cd /d "%TASK_ROOT%"
node scripts\ops-part1-web-noads-step08-pages-security-contract.mjs %*
set "TASK_RC=%ERRORLEVEL%"
echo [STEP-08 Pages security] exit=%TASK_RC%
exit /b %TASK_RC%
