@echo off
setlocal
chcp 65001 >nul
set "TASK_REPO=G:\Donggri_DevDrive\repos\DonggrolGameBook"
cd /d "%TASK_REPO%"
node scripts\ops-part1-c12-current-authority.mjs %*
set "TASK_RC=%ERRORLEVEL%"
echo [P1 C12 current authority] exit=%TASK_RC%
exit /b %TASK_RC%
